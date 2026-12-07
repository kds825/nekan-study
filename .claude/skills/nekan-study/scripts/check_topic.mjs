// 토픽 JSON 하나(또는 여러 개)를 검사한다. 실행: node check_topic.mjs <topic.json> [...]
// 실패하면 종료 코드 1. 정답 보기 길이 편향은 경고만 한다.
import { readFileSync } from "node:fs";
import { basename } from "node:path";

const files = process.argv.slice(2);
if (!files.length) { console.error("사용법: node check_topic.mjs <topic.json> [...]"); process.exit(2); }
const BLOCKS = ["h", "p", "formula", "list", "callout", "table"];
const validId = id => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(id ?? "");
const errors = [], warns = [];

for (const file of files) {
  let t;
  try { t = JSON.parse(readFileSync(file, "utf8")); } catch (e) { errors.push(`${file}: JSON을 읽지 못함 (${e.message})`); continue; }
  const id = t.id ?? basename(file, ".json");
  const need = (ok, m) => { if (!ok) errors.push(`${id}: ${m}`); };
  need(validId(id), `토픽 id 형식 오류 '${id}' (영문 소문자·숫자·하이픈, '--' 금지)`);
  need(t.title, "title 없음");
  need(t.addedAt && !Number.isNaN(Date.parse(t.addedAt)), "addedAt 없음 또는 날짜 형식 오류");
  need(Array.isArray(t.scenarios) && t.scenarios.length, "scenarios(챕터) 없음");
  const sids = new Set();
  for (const s of t.scenarios ?? []) {
    const at = `${s.id}`, n = (m, ok) => need(ok, `${at}: ${m}`);
    n("챕터 id 형식 오류 또는 중복", validId(s.id) && !sids.has(s.id)); sids.add(s.id);
    n("title 또는 situation 없음", s.title && s.situation);
    const theory = s.theory ?? [], secs = theory.filter(b => b.t === "h").length;
    n("이론 소제목(h) 없음", secs >= 1);
    for (const b of theory) {
      n(`알 수 없는 이론 블록 '${b.t}'`, BLOCKS.includes(b.t));
      if (b.t === "list") n("list에 items 없음", b.items?.length);
      else if (b.t === "table") n("table에 head·rows 없음", b.head?.length && b.rows?.length);
      else n(`${b.t} 블록에 text 없음`, typeof b.text === "string" && b.text);
    }
    if (secs > 5) warns.push(`${id}/${at}: 이론 묶음 ${secs}개 (3~4개 권장, 챕터를 나누는 것을 고려)`);
    const qs = s.quiz ?? [];
    n(`문제가 10개보다 적음 (${qs.length}개)`, qs.length >= 10);
    n("from은 같은 토픽의 다른 챕터 id여야 함", s.from === undefined || t.scenarios.some(x => x.id === s.from && x !== s));
    const ids = new Set(), texts = new Set();
    for (const q of qs) {
      const qa = `${at}/${q.id}`;
      need(q.id && !ids.has(q.id), `${qa}: 문제 id 없음 또는 중복`); ids.add(q.id);
      need(q.q && q.why, `${qa}: 질문 또는 해설 없음`);
      need(!texts.has(q.q), `${qa}: 질문이 중복됨`); texts.add(q.q);
      need([1, 2, 3].includes(q.level), `${qa}: level은 1, 2, 3 중 하나`);
      need(Array.isArray(q.options) && q.options.length >= 2, `${qa}: 보기 부족`);
      need(new Set(q.options ?? []).size === (q.options ?? []).length, `${qa}: 같은 보기가 두 번 있음`);
      need(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < (q.options?.length ?? 0), `${qa}: answer 범위 오류`);
      need(q.code === undefined || typeof q.code === "string", `${qa}: code는 문자열`);
      if (q.sec !== undefined) need(Number.isInteger(q.sec) && q.sec >= 1 && q.sec <= secs, `${qa}: sec는 1~${secs}`);
      if (q.ref !== undefined) need(Array.isArray(q.ref) && q.ref.every(r => Number.isInteger(r) && r >= 1 && r <= secs), `${qa}: ref는 1~${secs} 번호 배열`);
    }
    for (const p of s.practice ?? []) {
      const pa = `${at}/${p.id}`;
      need(p.id && !ids.has(p.id), `${pa}: 실습 id 없음 또는 문제·실습 id 중복`); ids.add(p.id);
      need(p.prompt && p.solution, `${pa}: prompt 또는 solution 없음`);
      if (p.type === "number") { need(Number.isFinite(p.answer), `${pa}: 숫자 답 없음`); if (p.answer < 0) need(p.signed === true, `${pa}: 음수 답에는 "signed": true`); }
      else if (p.type === "text") need(p.accept?.length, `${pa}: accept 없음`);
      else if (p.type === "order") need(p.items?.length > 1, `${pa}: items 부족`);
      else need(false, `${pa}: 알 수 없는 실습 유형 '${p.type}'`);
    }
    if (s.apply !== undefined) need(s.apply?.prompt && s.apply?.model && s.apply?.rubric?.length, `${at}: apply에 prompt·model·rubric 중 빠진 것이 있음`);
    // 경고: 정답이 가장 긴 보기로 쏠리면 내용을 몰라도 맞힐 수 있다.
    if (qs.length) {
      const longest = qs.filter(q => { const l = (q.options ?? []).map(o => String(o).length); return l[q.answer] === Math.max(...l); }).length;
      const pos = [0, 1, 2, 3].map(i => qs.filter(q => q.answer === i).length);
      if (longest / qs.length > 0.3) warns.push(`${id}/${at}: 정답이 가장 긴 보기인 문제 ${Math.round(longest / qs.length * 100)}% (30% 이하 권장)`);
      if (Math.max(...pos) > qs.length * 0.4) warns.push(`${id}/${at}: 정답 위치가 한쪽으로 쏠림 ${pos.join("/")}`);
    }
  }
  console.log(`${id}: 챕터 ${(t.scenarios ?? []).length}개, 문제 ${(t.scenarios ?? []).reduce((n, s) => n + (s.quiz ?? []).length, 0)}개`);
}
for (const w of warns) console.warn("경고 " + w);
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
console.log(`검사 통과 (${files.length}개)`);
