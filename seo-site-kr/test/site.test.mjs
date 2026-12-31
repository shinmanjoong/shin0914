// 약도 첫 페이지 테스트. 실행: node --test test/*.test.mjs
// 전역으로 설치된 Playwright와 Chromium을 쓴다.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const WWW = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../www");
const read = (f) => fs.readFileSync(path.join(WWW, f), "utf8");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const LONG = "비누를 만드는 과정과 재료를 자세히 적은 글이에요. ".repeat(12);
const GOOD = `<!doctype html><html lang="ko"><head><title>예시 비누 | 수제 비누</title><meta name="description" content="작은 작업실에서 만드는 비누예요.">
<meta name="viewport" content="width=device-width"><meta property="og:title" content="a"><meta property="og:description" content="b"><meta property="og:image" content="c">
<link rel="canonical" href="https://soap.example/"><script type="application/ld+json">{"@type":"LocalBusiness"}</script></head><body><h1>비누</h1><img src="a.jpg" alt="비누"><p>${LONG}</p></body></html>`;

let server, base, browser, page, problems, requests;
test.before(async () => {
  server = http.createServer((req, res) => {
    const file = path.join(WWW, new URL(req.url, "http://x").pathname.replace(/^\/$/, "/index.html"));
    if (!file.startsWith(WWW) || !fs.existsSync(file)) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" }).end(fs.readFileSync(file));
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
});
test.after(async () => { await browser?.close(); server?.close(); });
test.beforeEach(async () => {
  page = await browser.newPage({ reducedMotion: "reduce" });
  problems = []; requests = [];
  page.on("pageerror", (e) => problems.push(String(e)));
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("request", (r) => requests.push(r.url()));
  await page.goto(base);
});
test.afterEach(async () => {
  await page.close();
  assert.deepEqual(problems, []);
  assert.deepEqual(requests.filter((u) => !u.startsWith(base) && !u.startsWith("data:")), [], "다른 서버로 보내는 요청이 없다");
});
const levels = (html) => page.evaluate((h) => Object.fromEntries(PageCheck.analyze(h).items.map((i) => [i.id, i.level])), html);

test("잘 만든 페이지는 열 가지가 모두 통과한다", async () => {
  const r = await levels(GOOD);
  assert.equal(Object.keys(r).length, 10);
  assert.deepEqual([...new Set(Object.values(r))], ["ok"]);
});

test("문제마다 알맞은 항목이 걸린다", async () => {
  const cases = [
    ["index", "block", GOOD.replace("<title>", '<meta name="robots" content="NOINDEX, follow"><title>')],
    ["index", "block", GOOD.replace("<title>", '<meta name="yeti" content="none"><title>')],
    ["title", "fix", GOOD.replace(/<title>.*?<\/title>/, "")],
    ["title", "fix", GOOD.replace(/<title>.*?<\/title>/, "").replace("<h1>", "<svg><title>아이콘</title></svg><h1>")],
    ["title", "fix", GOOD.replace("예시 비누 |", "가".repeat(41))],
    ["desc", "fix", GOOD.replace("작은 작업실", "가".repeat(80))],
    ["h1", "fix", GOOD.replace("<h1>비누</h1>", "")],
    ["h1", "fix", GOOD.replace("<h1>비누</h1>", "<h1>a</h1><h1>b</h1>")],
    ["alt", "fix", GOOD.replace(' alt="비누"', "")],
    ["alt", "ok", GOOD.replace(' alt="비누"', ' alt=""')],
    ["text", "look", GOOD.replace(LONG, "<script>" + LONG + "</script>")],
    ["viewport", "fix", GOOD.replace("width=device-width", "width=1024")],
    ["lang", "look", GOOD.replace(' lang="ko"', "")],
    ["og", "look", GOOD.replace("og:image", "x")],
    ["ld", "fix", GOOD.replace('"LocalBusiness"', "LocalBusiness")],
    ["ld", "look", GOOD.replace("application/ld+json", "text/plain")],
  ];
  for (const [id, level, html] of cases) assert.equal((await levels(html))[id], level, `${id} → ${level}`);
});

test("주소나 일반 글을 넣으면 이유를 알려 주고 결과를 보여 주지 않는다", async () => {
  for (const [input, expected] of [["", /붙여 넣은 뒤/], ["https://soap.example/shop", /주소만으로는/], ["soap.example", /주소만으로는/], ["안녕하세요", /보이지 않아요/]]) {
    await page.fill("#source", input);
    await page.click("#form button[type=submit]");
    assert.match(await page.textContent("#error"), expected);
    assert.equal(await page.isVisible("#result"), false);
  }
});

test("예시 결과에는 예시라고 표시한다", async () => {
  await page.click("#hero-sample");
  assert.match(await page.textContent("#result h3"), /^예시 결과: 손볼 곳이 7가지/);
});

test("붙여 넣은 내용의 태그는 실행되지 않는다", async () => {
  await page.fill("#source", GOOD.replace("예시 비누", "&lt;img src=x onerror=window.hit=1&gt;").replace("<h1>", "<script>window.hit=1</script><img src=y onerror=window.hit=1><h1>"));
  await page.click("#form button[type=submit]");
  await page.waitForSelector("#result h3");
  assert.equal(await page.evaluate(() => window.hit), undefined);
  assert.equal(await page.locator("#result img").count(), 0);
});

test("EUC-KR 파일도 글자가 깨지지 않는다", async () => {
  const head = Buffer.from('<html><head><meta charset="euc-kr"><title>'), tail = Buffer.from("</title></head><body></body></html>");
  await page.setInputFiles("#file", { name: "old.html", mimeType: "text/html", buffer: Buffer.concat([head, Buffer.from([0xb0, 0xa1, 0xb0, 0xd4]), tail]) });
  await page.waitForSelector(".p-title");
  assert.equal(await page.textContent(".p-title"), "가게");
});

test("첫 페이지도 자기 점검을 통과한다 (공개 주소가 정해져야 넣을 수 있는 항목 제외)", async () => {
  const r = await levels(read("index.html"));
  const left = Object.entries(r).filter(([, v]) => v !== "ok").map(([k]) => k).sort();
  assert.deepEqual(left, ["ld", "og"]);
});

test("휴대폰부터 데스크톱까지 가로로 넘치지 않는다", async () => {
  await page.click("#hero-sample");
  for (const width of [320, 375, 640, 800, 861, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px`);
  }
});

test("휴대폰에서 지도가 버튼을 덮지 않는다", async () => {
  await page.setViewportSize({ width: 375, height: 800 });
  const [map, btn] = await page.evaluate(() => {
    const svg = document.querySelector(".map");
    return [[getComputedStyle(svg).overflowY, svg.getBoundingClientRect().top], document.getElementById("hero-sample").getBoundingClientRect().bottom];
  });
  assert.equal(map[0], "hidden");
  assert.ok(map[1] >= btn);
  await page.click("#hero-sample", { timeout: 3000 });
  assert.ok(await page.isVisible("#result"));
});

test("웹폰트에 화면 문구의 글자가 모두 들어 있다", () => {
  const have = new Set(read("fonts/chars.txt"));
  const missing = new Set([...read("index.html") + read("check.js") + read("site.js")].filter((c) => /[가-힣]/.test(c) && !have.has(c)));
  assert.deepEqual([...missing], [], "tools/build-fonts.py를 다시 실행하세요");
});

test("페이지 안의 링크가 모두 이어진다", async () => {
  const dead = await page.$$eval('a[href^="#"]', (as) => as.map((a) => a.getAttribute("href")).filter((h) => !document.querySelector(h)));
  assert.deepEqual(dead, []);
});
