// 학습 앱(apps/nekan/index.html)을 고친 뒤 스킬의 player.html에 같은 코드를 넣는다. 실행: node scripts/sync-skill.mjs
import { copyFileSync, readFileSync } from "node:fs";
const from = new URL("../apps/nekan/index.html", import.meta.url), to = new URL("../.claude/skills/nekan-study/assets/player.html", import.meta.url);
copyFileSync(from, to);
console.log(readFileSync(to, "utf8") === readFileSync(from, "utf8") ? "스킬 player.html을 앱과 맞췄습니다" : "복사 실패");
