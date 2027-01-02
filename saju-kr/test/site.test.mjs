// 여덟조각 사주 테스트. 실행: node --test test/*.test.mjs (전역 Playwright와 Chromium을 쓴다)
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import * as S from "../site/js/saju.js";
import { DAY_MASTERS } from "../site/js/texts.js";

const { chromium } = createRequire(import.meta.url)("playwright");
const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../site");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
const chart = (y, m, d, minutes = null, lateNight) => { const c = S.fourPillars({ y, m, d, minutes, lateNight }); return ["year", "month", "day", "hour"].map(k => c[k] && S.name(c[k])).join(" ").trim(); };

test("알려진 사주와 경계", () => {
  // manseryeok 2.0.0(한국천문연구원 자료 기반)으로 확인한 값
  assert.equal(chart(1992, 10, 24, 330), "임신 경술 계유 갑인"); // 시각 보정으로 묘시가 아닌 인시
  assert.equal(chart(2000, 1, 1, 720), "기묘 병자 무오 무오");
  // 2024년 입춘은 2월 4일 17시 27분
  assert.match(chart(2024, 2, 4, 17 * 60 + 20), /^계묘 을축/);
  assert.match(chart(2024, 2, 4, 17 * 60 + 35), /^갑진 병인/);
  // 자시: 다음 날로 보는 방법과 그날로 보는 방법
  assert.equal(chart(2024, 3, 10, 1435), "갑진 정묘 갑술 갑자");
  assert.equal(chart(2024, 3, 10, 1435, "same"), "갑진 정묘 계유 갑자");
});
test("음력과 윤달", () => {
  assert.deepEqual(S.lunarToSolar(2027, 1, 1), { y: 2027, m: 2, d: 7 }); // 설날
  assert.deepEqual(S.lunarToSolar(2026, 8, 15), { y: 2026, m: 9, d: 25 }); // 추석
  assert.deepEqual(S.lunarToSolar(2025, 6, 1, true), { y: 2025, m: 7, d: 25 });
  assert.equal(S.lunarToSolar(2026, 6, 1, true), null);
});
test("2027년 글의 십성이 계산과 같다", () => {
  DAY_MASTERS.forEach((t, i) => {
    assert.equal(t.key, S.STEMS[i] + S.ELEMENTS[S.stemElement(i)]);
    const [a, b] = [S.tenGod(i, 3), S.branchGod(i, 7)]; // 정, 미
    assert.match(t.year, new RegExp(`에게 ${a}[과와] ${b}입니다`), t.key);
  });
});

let server, base, browser, page;
const requests = [], errors = [];
test.before(async () => {
  server = http.createServer((req, res) => {
    const file = path.join(SITE, decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/\/$/, "/index.html"));
    if (!file.startsWith(SITE) || !fs.existsSync(file)) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" }).end(fs.readFileSync(file));
  });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 360, height: 760 } });
  page.on("request", r => requests.push(r.url()));
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => m.type() === "error" && errors.push(m.text()));
});
test.after(async () => { await browser?.close(); server?.close(); });

const fill = async (birth, time, calendar = "solar") => {
  await page.goto(base);
  await page.fill("#birth", birth);
  await page.check(`[name=calendar][value=${calendar}]`);
  if (time) await page.fill("#time", time); else await page.check("#unknown");
  await page.click(".main-button");
};
const glyphs = () => page.$$eval("#cloth li", li => li.map(x => [...x.querySelectorAll(".patch:not(.label) b")].map(b => b.textContent).join("")));

test("풀이를 보여 준다", async () => {
  await fill("19921024", "0530");
  assert.deepEqual(await glyphs(), ["갑인", "계유", "경술", "임신"]);
  assert.equal(await page.textContent("#r-title"), "나는 계수, 봄비와 샘물");
  await fill("1992-10-24", "");
  assert.deepEqual(await glyphs(), ["시각모름", "계유", "경술", "임신"]);
});
test("음력 생일은 양력과 같은 결과다", async () => {
  await fill("19920929", "0530", "lunar");
  assert.deepEqual(await glyphs(), ["갑인", "계유", "경술", "임신"]);
});
test("잘못된 입력을 알려 준다", async () => {
  for (const [b, t, c, id, re] of [["1992", "0530", "solar", "birth", /여덟 자리/], ["19920230", "0530", "solar", "birth", /없는 날짜/], ["19921024", "2560", "solar", "time", /24시간제/], ["20260601", "0100", "leap", "birth", /윤달/], ["20991231", "0100", "solar", "birth", /사이의 생일/]]) {
    await fill(b, t, c);
    assert.match(await page.textContent(`#${id}-error`), re);
    assert.equal(await page.isVisible("#reading"), false);
  }
});
test("자시 보는 방법을 바꿀 수 있다", async () => {
  await fill("20240310", "2355");
  assert.equal((await glyphs())[1], "갑술");
  await page.click("#late-button");
  assert.equal((await glyphs())[1], "계유");
});
test("모든 쪽: 가로 넘침, 오류, 끊긴 링크가 없다", async () => {
  for (const p of ["", "ilgan.html", "guide.html"]) for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(base + p);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${p} ${width}`);
    for (const href of await page.$$eval("a[href], link[href]:not([rel=canonical])", a => a.map(x => x.href))) assert.equal((await page.request.get(href)).status(), 200, href);
  }
  await page.setViewportSize({ width: 320, height: 800 });
  await fill("19921024", "0530");
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
});
test("밖으로 보내거나 저장하지 않는다", async () => {
  assert.ok(requests.every(u => u.startsWith(base) && !u.includes("1992")));
  assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length + document.cookie.length), 0);
});
test("글꼴에 없는 글자가 없다", async () => {
  const { execFileSync } = await import("node:child_process");
  let out;
  try {
    out = execFileSync("python3", ["-c", `
import glob,sys
from fontTools.ttLib import TTFont
s=sys.argv[1]
t=set("".join(open(f,encoding="utf8").read() for f in glob.glob(s+"/*.html")+[s+"/js/app.js",s+"/js/texts.js",s+"/js/saju.js"]))
t={c for c in t if "가"<=c<="힣"}
for f in ["hahmlet","plex-400","plex-600"]: print(f,"".join(sorted(c for c in t if ord(c) not in TTFont(s+"/fonts/"+f+".woff2").getBestCmap())))
`, SITE], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch { return; } // fonttools가 없으면 건너뛴다
  for (const line of out.trim().split("\n")) assert.equal(line.split(" ")[1] ?? "", "", line);
});
