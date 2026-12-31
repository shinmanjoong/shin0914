// 간판불 테스트. 실행: node --test test/*.test.mjs (전역 Playwright와 Chromium을 쓴다)
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../site");
const PAGES = ["index.html", "about.html", "guide/search-basics.html", "guide/ai-answers.html", "guide/register.html"];
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };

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
  page = await browser.newPage();
  page.on("request", r => requests.push(r.url()));
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => m.type() === "error" && errors.push(m.text()));
  await page.goto(base);
});
test.after(async () => { await browser?.close(); server?.close(); });

const GOOD = `<!DOCTYPE html><html lang="ko"><head><title>모퉁이꽃집 | 망원동 당일 꽃다발</title>
<meta name="description" content="망원동 골목 모퉁이에 있는 작은 꽃집입니다. 오후 세 시까지 예약하면 그날 꽃다발을 가져갈 수 있습니다.">
<meta name="viewport" content="width=device-width, initial-scale=1"><link rel="canonical" href="https://example.com/">
<meta property="og:title" content="모퉁이꽃집"><meta property="og:description" content="당일 꽃다발"><meta property="og:image" content="https://example.com/a.jpg">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"Florist","name":"모퉁이꽃집"}</script></head>
<body><h1>오늘 만든 꽃다발</h1><h2>예약</h2><p>${"계절마다 다른 꽃을 골라 묶어 드립니다. ".repeat(40)}</p>
<img src="a.jpg" alt="분홍 작약 꽃다발"><a href="/map">오시는 길과 주차</a>
<p>서울 마포구 망원로 12 전화 02-000-0000</p></body></html>`;

const statusOf = (html, id) => page.evaluate(([h, i]) => {
  const item = window.SignCheck.run(h).items.find(x => x.id === i);
  return item.status;
}, [html, id]);

test("잘 만든 페이지는 열세 항목을 모두 통과한다", async () => {
  const r = await page.evaluate(h => window.SignCheck.run(h), GOOD);
  assert.deepEqual(r.items.filter(i => i.status !== "pass").map(i => [i.id, i.found]), []);
  assert.equal(r.counts.pass, 13);
});

test("항목마다 문제를 찾아낸다", async () => {
  const swap = (a, b) => { assert.ok(GOOD.includes(a), a); return GOOD.replace(a, b); };
  const cases = [
    ["title", GOOD.replace(/<title>.*<\/title>/, ""), "fail"],
    ["title", GOOD.replace(/<title>.*<\/title>/, "<title>홈</title>"), "fail"],
    ["title", GOOD.replace(/<title>.*<\/title>/, "<title>꽃집 꽃집 꽃집 추천 망원동</title>"), "warn"],
    ["description", GOOD.replace(/<meta name="description"[^>]*>/, ""), "fail"],
    ["canonical", swap('href="https://example.com/"', 'href="/home"'), "warn"],
    ["canonical", swap("</head>", '<link rel="canonical" href="https://other.example/"></head>'), "fail"],
    ["robots", swap("</head>", '<meta name="robots" content="NOINDEX, follow"></head>'), "fail"],
    ["robots", swap("</head>", '<meta name="Yeti" content="nofollow"></head>'), "warn"],
    ["headings", swap("<h1>오늘 만든 꽃다발</h1>", ""), "fail"],
    ["headings", swap("<h2>예약</h2>", "<h4>예약</h4>"), "warn"],
    ["text", GOOD.replace(/<p>계절[^<]*<\/p>/, ""), "fail"],
    ["alt", swap(' alt="분홍 작약 꽃다발"', ""), "fail"],
    ["alt", swap("분홍 작약 꽃다발", "IMG_2041.jpg"), "fail"],
    ["links", swap("오시는 길과 주차", "여기"), "fail"],
    ["links", swap("오시는 길과 주차", ""), "fail"],
    ["share", swap("https://example.com/a.jpg", "/a.jpg"), "warn"],
    ["share", GOOD.replace(/<meta property[^>]*>/g, ""), "fail"],
    ["schema", swap('"name":"모퉁이꽃집"}', '"name":"모퉁이꽃집",}'), "fail"],
    ["schema", GOOD.replace(/<script.*<\/script>/, ""), "warn"],
    ["contact", swap("서울 마포구 망원로 12 전화 02-000-0000", ""), "warn"],
    ["viewport", GOOD.replace(/<meta name="viewport"[^>]*>/, ""), "fail"],
    ["viewport", swap("initial-scale=1", "user-scalable=no"), "warn"],
    ["lang", swap('lang="ko"', 'lang="en"'), "warn"],
    ["lang", swap(' lang="ko"', ""), "warn"]
  ];
  for (const [id, html, want] of cases) assert.equal(await statusOf(html, id), want, `${id}: ${want}`);
});

test("주소와 전화번호를 엉뚱한 글에서 찾지 않는다", async () => {
  const wrap = t => `<html lang="ko"><head><title>가게</title><meta property="og:site_name" content="가게"></head><body><p>${t}</p></body></html>`;
  assert.equal(await statusOf(wrap("부산 해운대구 달맞이길 30 / 1588-0000"), "contact"), "pass");
  assert.equal(await statusOf(wrap("친구와 함께 세트로 2인분 주문, 2026-12-31까지"), "contact"), "warn");
});

test("점검할 수 없는 입력은 이유를 알려 준다", async () => {
  const problem = s => page.evaluate(x => window.SignCheck.inputProblem(x), s);
  assert.match(await problem("  "), /먼저 붙여/);
  assert.match(await problem("https://example.com/shop"), /주소만으로는/);
  assert.match(await problem("example.co.kr"), /주소만으로는/);
  assert.match(await problem("우리 가게는 빵집입니다"), /HTML이 아닌/);
  assert.equal(await problem(GOOD), "");
});

test("붙여 넣은 페이지는 실행되지 않고 네트워크도 쓰지 않는다", async () => {
  requests.length = 0;
  await page.fill("#html", `<html><head><title>시험</title></head><body><img src="https://evil.example/x.png" onerror="window.hacked=1"><script>window.hacked=1</script><h1><img src=x onerror="window.hacked=1">큰 제목</h1></body></html>`);
  await page.click("button.main");
  await page.waitForSelector("#result:not([hidden])");
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.hacked), undefined);
  assert.deepEqual(requests, []);
});

test("예시를 누르면 간판과 결과가 함께 바뀐다", async () => {
  await page.click("#again");
  assert.equal(await page.locator("#result").isVisible(), false);
  await page.click("#sample");
  await page.waitForFunction(() => document.querySelectorAll(".sign a[data-state]").length === 13);
  const lit = await page.locator('.sign a[data-state="pass"]').count();
  assert.match(await page.textContent("#result-count"), new RegExp(`가운데 ${lit}개가 켜졌습니다`));
  assert.ok(lit > 2 && lit < 11, `예시에는 켜진 글자와 꺼진 글자가 섞여 있어야 한다: ${lit}`);
  assert.equal(await page.locator("#result-list li").count(), 13);
  assert.ok(await page.locator("#result-sample").isVisible(), "지어낸 예시라고 밝혀야 한다");
  await page.click(".sign li:nth-child(4) a");
  assert.equal(await page.locator("#result-robots").getAttribute("open"), "");
});

test("첫 화면의 항목 이름과 글자가 점검 엔진과 같다", async () => {
  await page.goto(base);
  const items = await page.evaluate(() => window.SignCheck.ITEMS.map(i => [i.id, i.letter, i.name]));
  const intro = await page.$$eval(".group dl > div", ds => ds.map(d => [d.id.replace("item-", ""), d.querySelector(".lamp").textContent, d.querySelector("dt").textContent]));
  const sign = await page.$$eval(".sign a", as => as.map(a => a.textContent));
  assert.deepEqual(intro, items);
  assert.deepEqual(sign, items.map(i => i[1]));
  assert.equal(sign.join(""), "우리가게여기예요어서오세요");
});

test("우리 페이지도 스스로 점검을 통과한다(매장 연락처 제외)", async () => {
  for (const p of PAGES) {
    const bad = await page.evaluate(h => window.SignCheck.run(h).items.filter(i => i.status !== "pass").map(i => `${i.id}: ${i.found}`), fs.readFileSync(path.join(SITE, p), "utf8"));
    assert.deepEqual(bad.filter(b => !b.startsWith("contact")), [], p);
  }
});

test("페이지 안의 링크와 파일이 모두 있고, 좁은 화면과 넓은 화면에서 옆으로 넘치지 않는다", async () => {
  for (const p of PAGES) {
    await page.goto(base + p);
    const urls = await page.$$eval("a[href],link[rel=stylesheet],link[rel=icon],script[src]", ns => ns.map(n => n.href || n.src));
    for (const u of urls.filter(u => u.startsWith(base))) {
      const { pathname, hash } = new URL(u);
      const file = path.join(SITE, pathname.replace(/\/$/, "/index.html"));
      assert.ok(fs.existsSync(file), `${p} → ${u}`);
      if (hash) assert.ok(fs.readFileSync(file, "utf8").includes(`id="${hash.slice(1)}"`), `${p} → ${u}`);
    }
    for (const width of [320, 900, 1280]) {
      await page.setViewportSize({ width, height: 700 });
      const sw = await page.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(sw <= width, `${p}: ${sw} > ${width}`);
    }
  }
  assert.ok(fs.existsSync(path.join(SITE, "share.png")));
});

test("화면 오류가 없다", () => assert.deepEqual(errors, []));
