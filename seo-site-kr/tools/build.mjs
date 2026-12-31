// src/pages/*.html 본문에 공통 머리글과 바닥글을 붙여 www/*.html 을 만든다.
// 사용법: node tools/build.mjs          (파일 쓰기)
//         node tools/build.mjs --check  (www가 최신인지 확인만)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PAGES = path.join(ROOT, "src/pages"), WWW = path.join(ROOT, "www");
export const NAV = [
  ["how", "작동 방식"], ["report", "샘플 리포트"], ["languages", "언어"], ["stories", "후기"], ["pricing", "요금"],
  ["learn", "배우기"], ["research", "리서치"], ["tools", "무료 도구"], ["faq", "자주 묻는 질문"],
];
const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

export function render(name, src) {
  const [, head, body] = src.match(/^<!--\n([\s\S]*?)\n-->\n([\s\S]*)$/) || [];
  if (!head) throw new Error(`${name}: 맨 위에 title, desc를 적은 주석이 필요합니다`);
  const meta = Object.fromEntries(head.split("\n").map((l) => [l.slice(0, l.indexOf(":")).trim(), l.slice(l.indexOf(":") + 1).trim()]));
  if (!meta.title || !meta.desc) throw new Error(`${name}: title과 desc가 필요합니다`);
  const home = name === "index";
  const check = home ? "#check" : "index.html#check";
  const links = NAV.map(([id, label]) => `<a href="${id}.html"${meta.nav === id ? ` aria-current="${name === id ? "page" : "true"}"` : ""}>${label}</a>`).join("\n        ");
  const scripts = (meta.scripts || "").split(/\s+/).filter(Boolean).map((s) => `  <script src="${s}"></script>\n`).join("");
  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self';${meta.connect ? ` connect-src ${meta.connect};` : ""} base-uri 'none'; form-action 'none'">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(meta.title)}</title>
  <meta name="description" content="${esc(meta.desc)}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${esc(meta.title)}">
  <meta property="og:description" content="${esc(meta.desc)}">
  <meta name="theme-color" content="#ffffff">
  <link rel="icon" href="favicon.svg" type="image/svg+xml">
  <link rel="preload" href="fonts/yakdo.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="site.css">
  <script src="menu.js"></script>
</head>
<body>
  <a class="skip" href="#main">본문으로 건너뛰기</a>
  <header class="site">
    <div class="wrap bar">
      <a class="logo" href="index.html" aria-label="약도 첫 화면"><img src="favicon.svg" alt="" width="34" height="34">약도</a>
      <button class="menu-btn" type="button" aria-expanded="false" aria-controls="menu">메뉴</button>
      <nav id="menu" aria-label="주요 메뉴">
        ${links}
      </nav>
      <a class="bar-cta" href="${check}">점검하기</a>
    </div>
  </header>
  <main id="main">
${body.trimEnd()}
  </main>
  <footer>
    <div class="wrap">
      <div>
        <p class="logo"><img src="favicon.svg" alt="" width="34" height="34">약도</p>
        <p>검색에서 우리 가게까지 오는 길을 살피는 도구예요. Moon &amp; Calm이 만들어요.</p>
      </div>
      <nav aria-label="바닥글 메뉴">
        ${links.replace(/ aria-current="\w+"/g, "")}
      </nav>
    </div>
  </footer>
${scripts}</body>
</html>
`;
}

export const build = () => fs.readdirSync(PAGES).filter((f) => f.endsWith(".html")).sort()
  .map((f) => [f, render(f.slice(0, -5), fs.readFileSync(path.join(PAGES, f), "utf8"))]);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const old = build().filter(([f, html]) => { try { return fs.readFileSync(path.join(WWW, f), "utf8") !== html; } catch { return true; } });
  if (process.argv.includes("--check")) {
    if (old.length) { console.error("다시 만들어야 할 페이지:", old.map(([f]) => f).join(", ")); process.exit(1); }
  } else {
    for (const [f, html] of old) fs.writeFileSync(path.join(WWW, f), html);
    console.log(`${old.length}개 페이지를 새로 썼습니다`);
  }
}
