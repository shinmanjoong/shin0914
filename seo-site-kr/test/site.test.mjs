// 약도 사이트 테스트. 실행: node --test test/*.test.mjs
// 전역으로 설치된 Playwright와 Chromium을 쓴다.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { build, NAV } from "../tools/build.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const WWW = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../www");
const read = (f) => fs.readFileSync(path.join(WWW, f), "utf8");
const PAGES = fs.readdirSync(WWW).filter((f) => f.endsWith(".html"));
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
    ["index", "block", GOOD.replace("<title>", '<meta name="robots" content="index"><meta name="robots" content="noindex"><title>')],
    ["title", "fix", GOOD.replace(/<title>.*?<\/title>/, "")],
    ["title", "fix", GOOD.replace(/<title>.*?<\/title>/, "").replace("<h1>", "<svg><title>아이콘</title></svg><h1>")],
    ["title", "look", GOOD.replace("예시 비누 |", "가".repeat(41))],
    ["desc", "look", GOOD.replace("작은 작업실", "가".repeat(80))],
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

test("구조화 데이터는 적힌 종류를 보여 주고, 코드 틀은 읽을 수 있는 JSON이다", async () => {
  const ld = (html) => page.evaluate((h) => PageCheck.analyze(h).items.find((i) => i.id === "ld"), html);
  const crumb = await ld(GOOD.replace('{"@type":"LocalBusiness"}', '{"@graph":[{"@type":"BreadcrumbList"},{"@type":["WebSite"]}]}'));
  assert.match(crumb.text, /BreadcrumbList, WebSite/);
  assert.doesNotMatch(crumb.title + crumb.text, /가게 정보/);
  const { fix } = await ld(GOOD.replace("application/ld+json", "text/plain"));
  assert.equal(JSON.parse(fix.replace(/<\/?script[^>]*>/g, "")).address["@type"], "PostalAddress");
});

test("외부 링크는 https이고, 없어진 구글 문서를 가리키지 않는다", () => {
  for (const f of PAGES) {
    assert.doesNotMatch(read(f), /appearance\/ai-features/, f);
    assert.doesNotMatch(read(f), /href="http:/, f);
  }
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
  await page.click("#sample");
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
  await page.waitForSelector("#result .p-title");
  assert.equal(await page.textContent("#result .p-title"), "가게");
});

test("www의 페이지는 src/pages로 만든 최신 결과다", () => {
  const made = build();
  assert.deepEqual(made.filter(([f, html]) => read(f) !== html).map(([f]) => f), [], "node tools/build.mjs를 실행하세요");
  assert.deepEqual(made.map(([f]) => f).sort(), [...PAGES].sort());
});

test("모든 페이지가 자기 점검을 통과한다 (공개 주소가 정해져야 넣을 수 있는 항목 제외)", async () => {
  for (const f of PAGES) {
    const left = Object.entries(await levels(read(f))).filter(([, v]) => v !== "ok").map(([k]) => k).sort();
    assert.deepEqual(left, ["ld", "og"], f);
  }
  const titles = PAGES.map((f) => read(f).match(/<title>(.*?)<\/title>/)[1]);
  assert.equal(new Set(titles).size, PAGES.length, "제목이 겹치지 않는다");
});

test("모든 페이지가 휴대폰부터 데스크톱까지 가로로 넘치지 않는다", async () => {
  for (const f of PAGES) {
    await page.goto(base + f);
    if (f === "index.html") await page.click("#sample");
    for (const width of [320, 375, 641, 861, 1141, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${f} ${width}px`);
    }
  }
});

test("상단 메뉴에 아홉 페이지가 있고 휴대폰에서는 버튼으로 연다", async () => {
  assert.equal(NAV.length, 9);
  assert.deepEqual(await page.$$eval("#menu a", (as) => as.map((a) => a.getAttribute("href"))), NAV.map(([id]) => id + ".html"));
  await page.setViewportSize({ width: 375, height: 800 });
  assert.equal(await page.isVisible("#menu"), false);
  await page.click(".menu-btn");
  assert.ok(await page.isVisible("#menu"));
  await page.keyboard.press("Escape");
  assert.equal(await page.isVisible("#menu"), false);
});

test("첫 화면의 버튼을 모든 폭에서 누를 수 있다", async () => {
  for (const width of [320, 375, 800, 1000, 1200, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.fill("#address", "");
    await page.click("#address-form button", { timeout: 3000 });
    await page.click("input[value=cafe]", { timeout: 3000 });
  }
});

test("업종을 바꾸면 예시 카드가 함께 바뀐다", async () => {
  await page.click("input[value=craft]");
  assert.match(await page.textContent("#g-title"), /공방/);
  assert.match(await page.textContent("#ai-a"), /도자기|수업/);
  assert.match(await page.textContent("#g-query"), /도자기/);
  assert.match(await page.textContent(".note"), /지어낸 가게/);
});

test("주소를 넣으면 그 주소로 직접 확인할 곳을 만든다", async () => {
  await page.fill("#address", "https://www.soap.example/shop/?a=1");
  await page.click("#address-form button");
  const links = await page.$$eval(".place-list a", (as) => as.map((a) => a.href));
  assert.deepEqual(links, [
    "https://www.google.com/search?q=site%3Awww.soap.example%2Fshop",
    "https://search.naver.com/search.naver?query=site%3Awww.soap.example%2Fshop",
    "https://www.soap.example/robots.txt", "https://www.soap.example/sitemap.xml",
    "https://pagespeed.web.dev/analysis?url=https%3A%2F%2Fwww.soap.example%2Fshop",
  ]);
  for (const bad of ["", "비누 가게", "javascript:alert(1)", "localhost", "http://user:pw@soap.example", "192.168.0.1", "soap"]) {
    await page.fill("#address", bad);
    await page.click("#address-form button");
    assert.match(await page.textContent("#address-error"), /알아볼 수 없어요/, bad);
    assert.equal(await page.isVisible("#places"), false, bad);
  }
  assert.ok(await page.evaluate(() => Address.parse("예시가게.kr")?.host.startsWith("xn--")), "한글 주소");
});

test("robots.txt를 표준 규칙대로 읽는다", async () => {
  const ask = (text, bot, path) => page.evaluate(([t, b, p]) => { const r = Tools.robotAccess(Tools.parseRobots(t), b, p); return r.allowed; }, [text, bot, path]);
  const cases = [
    ["", "Yeti", "/", true],
    ["User-agent: *\nDisallow: /", "Yeti", "/", false],
    ["User-agent: *\nDisallow:", "Yeti", "/", true],
    ["User-agent: *\nDisallow: /\n\nUser-agent: yeti\nAllow: /", "Yeti", "/a", true],
    ["User-agent: *\nDisallow: /\n\nUser-agent: yeti\nAllow: /", "Googlebot", "/a", false],
    ["User-agent: GPTBot\nUser-agent: ClaudeBot\nDisallow: /", "ClaudeBot", "/", false],
    ["User-agent: *\nDisallow: /shop\nAllow: /shop/soap", "Yeti", "/shop/soap/1", true],
    ["User-agent: *\nDisallow: /a\nAllow: /a", "Yeti", "/a", true],
    ["User-agent: *\nDisallow: /*.pdf$", "Yeti", "/x/menu.pdf", false],
    ["User-agent: *\nDisallow: /*.pdf$", "Yeti", "/x/menu.pdf?a", true],
    ["User-agent: *\nDisallow: /관리", "Yeti", "/%EA%B4%80%EB%A6%AC/x", false],
    ["User-agent: Googlebot*\nDisallow: /", "Googlebot", "/", false],
    ["User-agent: Googlebot/2.1\nDisallow: /", "Googlebot", "/", false],
    ["User-agent: * # 모두\r\nDisallow: / # 닫음", "Yeti", "/", false],
    ["User-agent: Yeti\nDisallow: /a\n\nUser-agent: *\nDisallow: /\n\nUser-agent: Yeti\nDisallow: /b", "Yeti", "/b", false],
  ];
  for (const [text, bot, path, want] of cases) assert.equal(await ask(text, bot, path), want, JSON.stringify([text, bot, path]));
});

test("robots.txt 검사기 화면이 로봇 여덟 가지를 보여 준다", async () => {
  await page.goto(base + "tool-robots.html");
  await page.click("#robots-sample");
  assert.equal(await page.locator(".bots li").count(), 8);
  assert.deepEqual(await page.$$eval(".bots .no strong", (n) => n.map((e) => e.textContent)), ["GPTBot"]);
  await page.fill("#robots", "<!doctype html><html>");
  await page.click("#robots-form button[type=submit]");
  assert.match(await page.textContent("#tool-error"), /웹페이지 소스/);
  assert.equal(await page.isVisible("#tool-result"), false);
});

test("구조화 데이터는 채운 칸만 담고 태그를 끊지 않는다", async () => {
  await page.goto(base + "tool-schema.html");
  await page.click("#schema-form button[type=submit]");
  assert.match(await page.textContent("#tool-error"), /가게 이름/);
  await page.fill("#s-name", "예시</script><b>꽃집");
  await page.selectOption("#s-type", "Florist");
  await page.fill("#s-locality", "마포구");
  await page.click("input[value=Monday]");
  await page.fill("#s-opens", "09:00");
  await page.fill("#s-closes", "18:00");
  await page.click("#schema-form button[type=submit]");
  assert.match(await page.textContent("#tool-result"), /시와 도, 나머지 주소 칸이 비어/);
  const code = await page.textContent("#tool-result code");
  assert.equal(code.match(/<\/script>/g).length, 1);
  const data = JSON.parse(code.replace(/^<script[^>]*>|<\/script>$/g, ""));
  assert.equal(data.name, "예시</script><b>꽃집");
  assert.deepEqual(data.address, { "@type": "PostalAddress", addressCountry: "KR", addressLocality: "마포구" });
  assert.deepEqual(data.openingHoursSpecification[0].dayOfWeek, ["Monday"]);
  assert.equal("telephone" in data, false);
});

test("미리보기, llms.txt, 언어 표시 코드가 동작한다", async () => {
  await page.goto(base + "tool-preview.html");
  await page.fill("#p-title", "가".repeat(43));
  assert.match(await page.textContent("#p-title-count"), /43자예요\. 3자 줄여/);
  assert.equal(await page.textContent("#card-title"), "가".repeat(43));

  await page.goto(base + "tool-llms.html");
  await page.fill("#l-name", "예시 가게");
  await page.fill("#l-links", "오시는 길 | 주소없음");
  await page.click("#llms-form button");
  assert.match(await page.textContent("#tool-error"), /1번째 줄/);
  await page.fill("#l-links", "오시는 길 | https://a.example/map | 주차");
  await page.click("#llms-form button");
  assert.equal(await page.textContent("#tool-result code"), "# 예시 가게\n\n## 주요 페이지\n\n- [오시는 길](https://a.example/map): 주차\n");

  await page.goto(base + "languages.html");
  await page.fill("[data-lang=ko]", "https://a.example/");
  await page.fill("[data-lang=en]", "https://a.example/en/?a=1&b=2");
  await page.click("#lang-form button");
  assert.equal(await page.textContent("#tool-result code"), '<link rel="alternate" hreflang="ko" href="https://a.example/">\n<link rel="alternate" hreflang="en" href="https://a.example/en/?a=1&amp;b=2">\n<link rel="alternate" hreflang="x-default" href="https://a.example/en/?a=1&amp;b=2">');
});

test("샘플 리포트와 후기 페이지의 점검 결과는 실제 규칙으로 만든다", async () => {
  await page.goto(base + "report.html");
  assert.match(await page.textContent("#report h3"), /^예시 결과: 손볼 곳이 7가지/);
  await page.goto(base + "stories.html");
  await page.waitForSelector(".self-list li");
  assert.equal(await page.locator(".self-list li").count(), 10);
  assert.equal(await page.locator(".self-list span:first-of-type").first().textContent(), "10가지 중 8가지 통과");
});

test("웹폰트에 화면 문구의 글자가 모두 들어 있다", () => {
  const have = new Set(read("fonts/chars.txt"));
  const text = fs.readdirSync(WWW).filter((f) => /\.(html|js)$/.test(f)).map(read).join("");
  assert.deepEqual([...new Set([...text].filter((c) => /[가-힣]/.test(c) && !have.has(c)))], [], "tools/build-fonts.py를 다시 실행하세요");
});

test("사이트 안의 링크가 모두 이어지고 준비 중 기능에는 버튼이 없다", () => {
  const ids = Object.fromEntries(PAGES.map((f) => [f, new Set([...read(f).matchAll(/ id="([^"]+)"/g)].map((m) => m[1]))]));
  for (const f of PAGES) for (const [, href] of read(f).matchAll(/<a\b[^>]*? href="([^"]+)"/g)) {
    if (/^https:/.test(href)) continue;
    const [file, hash] = href.split("#");
    assert.ok(ids[file || f], `${f}: ${href}`);
    if (hash) assert.ok(ids[file || f].has(hash), `${f}: ${href}`);
  }
  for (const f of PAGES) for (const [block] of read(f).matchAll(/<(li|tr)\b[^>]*>(?:(?!<\/\1>)[\s\S])*?준비 중(?:(?!<\/\1>)[\s\S])*?<\/\1>/g)) assert.doesNotMatch(block, /<button|class="btn/, f);
});
