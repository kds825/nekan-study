// 토픽 JSON을 한 파일짜리 학습 페이지로 만든다.
// 실행: node build_page.mjs <out.html> <topic.json> [topic2.json ...]
// 학습 앱(assets/player.html)에 토픽을 window.NEKAN_TOPICS로 넣는다. 인터넷 없이도 열린다(글꼴만 기본 글꼴로 바뀜).
import { readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [out, ...files] = process.argv.slice(2);
if (!out || !files.length || !out.endsWith(".html")) { console.error("사용법: node build_page.mjs <out.html> <topic.json> [...]"); process.exit(2); }
const here = dirname(fileURLToPath(import.meta.url));
let html = readFileSync(join(here, "../assets/player.html"), "utf8");
const topics = files.map(f => { const t = JSON.parse(readFileSync(f, "utf8")); return { ...t, id: t.id ?? basename(f, ".json") }; });
// </script> 같은 글자가 본문에 있어도 스크립트가 끊기지 않게 '<'를 이스케이프한다.
const data = JSON.stringify(topics).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
const title = topics.length === 1 ? topics[0].title : "네칸 공부";
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
if (!html.includes("<body>")) throw new Error("player.html에 <body>가 없습니다");
html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
  .replace("<body>", `<body>\n<script>window.NEKAN_TOPICS = ${data};</script>`);
writeFileSync(out, html);
console.log(`${out} 만듦: 토픽 ${topics.length}개, 챕터 ${topics.reduce((n, t) => n + (t.scenarios ?? []).length, 0)}개, ${Math.round(html.length / 1024)}KB`);
