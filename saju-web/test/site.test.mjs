// 쉬운 사주 노트 공개 쪽 테스트. 실행: node --test test/*.test.mjs (전역 Playwright와 Chromium을 쓴다)
// 유료 풀이 화면 테스트는 비공개 저장소 saju-app의 web/test/에 있다.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import * as S from "../site/js/saju.js";
import * as KO from "../site/js/texts.js";
import * as EN from "../site/js/texts-en.js";
import * as DK from "../site/js/daily-ko.js";
import * as DE from "../site/js/daily-en.js";
import { CARDS } from "../site/js/tarot-texts.js";
import { CITIES } from "../site/js/cities.js";
import { WAY_PAGES } from "../tools/ways.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../site");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2" };
const chart = (y, m, d, minutes = null, lateNight, place) => { const c = S.fourPillars({ y, m, d, minutes, lateNight, place }); return ["year", "month", "day", "hour"].map(k => c[k] && S.name(c[k])).join(" ").trim(); };

test("알려진 사주", () => {
  // manseryeok 2.0.0(한국천문연구원 자료 기반)으로 확인한 값
  assert.equal(chart(1992, 10, 24, 330), "임신 경술 계유 갑인"); // 시각 보정으로 묘시가 아닌 인시
  assert.equal(chart(2000, 1, 1, 720), "기묘 병자 무오 무오");
});
test("입춘 전후: 절입 시각에 연주와 월주가 함께 바뀐다", () => {
  // 한국천문연구원 역서의 입춘 시각: 2024-02-04 17:27, 2027-02-04 10:46
  for (const [y, h, mi, before, after] of [[2024, 17, 27, /^계묘 을축/, /^갑진 병인/], [2027, 10, 46, /^병오 신축/, /^정미 임인/]]) {
    assert.match(chart(y, 2, 4, h * 60 + mi - 3), before);
    assert.match(chart(y, 2, 4, h * 60 + mi + 3), after);
  }
  for (const [f, text] of [["guide.html", "2027년 입춘은 2월 4일 오전 10시 46분"], ["en/guide.html", "February 4 at 10:46 AM"]]) assert.ok(fs.readFileSync(path.join(SITE, f), "utf8").includes(text), f);
  // 모든 해: 2월 2일에는 앞 해의 축월, 2월 6일에는 그해의 인월이고 경계는 한 번뿐이다
  for (let y = 1921; y <= 2049; y++) {
    const a = S.fourPillars({ y, m: 2, d: 2, minutes: 720 }), b = S.fourPillars({ y, m: 2, d: 6, minutes: 720 });
    assert.deepEqual([a.year.n, a.month.branch, b.year.n, b.month.branch], [(y - 5) % 60, 1, (y - 4) % 60, 2], y);
  }
  // 같은 순간이면 태어난 나라가 달라도 연주가 같다: 2024-02-04 17:30 서울 = 03:30 뉴욕
  const ny = { zone: "America/New_York", lon: -74 };
  assert.match(chart(2024, 2, 4, 210, "next", ny), /^갑진 병인/);
  assert.match(chart(2024, 2, 4, 200, "next", ny), /^계묘 을축/);
});
test("밤 11시부터 새벽 1시: 서울 시계로 23시 32분에 자시가 시작된다", () => {
  assert.equal(chart(2024, 3, 10, 23 * 60 + 31), "갑진 정묘 계유 계해");
  assert.equal(chart(2024, 3, 10, 23 * 60 + 32), "갑진 정묘 갑술 갑자");
  assert.equal(chart(2024, 3, 11, 15), "갑진 정묘 갑술 갑자"); // 0시 15분
  assert.equal(chart(2024, 3, 11, 91), "갑진 정묘 갑술 갑자"); // 1시 31분까지 자시
  assert.equal(chart(2024, 3, 11, 92), "갑진 정묘 갑술 을축");
  // 자정까지 그날로 보는 방법. 시계로 0시 32분에 날이 바뀐다
  assert.equal(chart(2024, 3, 10, 23 * 60 + 55, "same"), "갑진 정묘 계유 갑자");
  assert.equal(chart(2024, 3, 11, 31, "same"), "갑진 정묘 계유 갑자");
  assert.equal(chart(2024, 3, 11, 32, "same"), "갑진 정묘 갑술 갑자");
});
test("음력과 윤달", () => {
  assert.deepEqual(S.lunarToSolar(2027, 1, 1), { y: 2027, m: 2, d: 7 }); // 설날
  assert.deepEqual(S.lunarToSolar(2026, 8, 15), { y: 2026, m: 9, d: 25 }); // 추석
  assert.deepEqual(S.lunarToSolar(2025, 6, 1), { y: 2025, m: 6, d: 25 }); // 평달과
  assert.deepEqual(S.lunarToSolar(2025, 6, 1, true), { y: 2025, m: 7, d: 25 }); // 윤달은 다른 날
  assert.deepEqual(S.lunarToSolar(2020, 4, 1, true), { y: 2020, m: 5, d: 23 });
  assert.equal(S.lunarToSolar(2026, 6, 1, true), null);
  // 양력에서 음력으로 갔다가 돌아오면 같은 날이다
  assert.deepEqual(S.solarToLunar(1992, 10, 24), { y: 1992, m: 9, d: 29, leap: false });
  for (let t = Date.UTC(1921, 0, 1); t < Date.UTC(2049, 0, 1); t += 864e5 * 7) {
    const d = new Date(t), a = { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }, l = S.solarToLunar(a.y, a.m, a.d);
    assert.deepEqual(S.lunarToSolar(l.y, l.m, l.d, l.leap), a);
  }
});
test("태어난 시각 모름: 시주가 없고 절입일이면 알린다", () => {
  const c = S.fourPillars({ y: 1992, m: 10, d: 24 });
  assert.equal(c.hour, null);
  assert.equal([c.year, c.month, c.day].map(S.name).join(" "), "임신 경술 계유");
  assert.equal(c.termToday, false);
  assert.equal(S.fourPillars({ y: 2024, m: 2, d: 4 }).termToday, true);
});
test("도시 목록의 시간대가 모두 맞고 경도와 어긋나지 않는다", () => {
  for (const [, , list] of CITIES) for (const [name, ko, zone, lon] of list) {
    assert.ok(name && ko, zone);
    assert.ok(Math.abs(S.zoneOffset(zone, Date.UTC(2026, 0, 1) / 6e4) - lon * 4) < 200, name);
  }
});
test("두 언어의 글 모양이 같고 2027년 십성이 계산과 같다", () => {
  for (const m of [KO, EN]) { assert.equal(m.DAY_MASTERS.length, 10); for (const d of m.DAY_MASTERS) for (const k of ["key", "hanja", "image", "lead", "body", "good", "care", "year"]) assert.ok(d[k], k); }
  KO.DAY_MASTERS.forEach((t, i) => assert.match(t.year, new RegExp(`에게 ${S.tenGod(i, 3)}[과와] ${S.branchGod(i, 7)}입니다`), t.key));
  for (const m of [DK, DE]) { assert.deepEqual([m.ANIMALS.length, m.BRANCHES.length, m.LINES.length], [12, 12, 10]); assert.ok(m.LINES.every(x => x.length === 3)); }
  assert.deepEqual(Object.keys(DK.DAYS), Object.keys(DE.DAYS));
});

let server, base, browser, page, answer = { error: "closed" };
const requests = [], errors = [];
test.before(async () => {
  server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://x").pathname;
    if (url === "/api/saju-unlock") return res.writeHead(503, { "content-type": "application/json" }).end(JSON.stringify(answer));
    const file = path.join(SITE, decodeURIComponent(url).replace(/\/$/, "/index.html"));
    if (!file.startsWith(SITE) || !fs.existsSync(file)) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" }).end(fs.readFileSync(file));
  });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 360, height: 760 } });
  page.on("request", r => requests.push(r.url()));
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => m.type() === "error" && !/503/.test(m.text()) && errors.push(m.text()));
});
test.after(async () => { await browser?.close(); server?.close(); });
const go = async p => { await page.goto(base + p); if (!/ilgan|guide/.test(p)) await page.waitForSelector("html[data-ready]"); };
const PAGES = ["", "tarot.html", "read.html", "ilgan.html", "guide.html", ...WAY_PAGES.map(k => `${k}.html`)];

test("첫 화면: 띠를 고르면 오늘의 운세가 나오고 언어를 바꿔도 이어진다", async () => {
  await page.clock.setFixedTime(new Date(2027, 0, 2, 12));
  await go("");
  assert.equal(await page.textContent("#day"), `오늘은 ${S.name(S.fourPillars({ y: 2027, m: 1, d: 2 }).day)}일, ${S.ANIMALS[S.fourPillars({ y: 2027, m: 1, d: 2 }).day.branch]}의 날입니다.`);
  const seen = new Set();
  for (let i = 0; i < 12; i++) {
    await page.click(`#animals li:nth-child(${i + 1}) button`);
    seen.add(await page.textContent("#fortune"));
    assert.match(await page.textContent("#f-title"), new RegExp(`^${i === 2 ? "범" : S.ANIMALS[i]}띠, `));
  }
  assert.equal(seen.size, 12);
  await page.click("#animals li:nth-child(5) button");
  await page.click(".langs a");
  await page.waitForSelector("html[lang=en][data-ready]");
  assert.match(await page.textContent("#f-title"), /^Dragon: /);
  assert.match(await page.textContent("#f-years"), /2024/);
});
test("첫 화면: 점술 열두 가지와 그림 카드 열두 장이 네 묶음으로 나뉘고 그림이 모두 나온다", async () => {
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const dir of ["", "en/"]) {
    await go(dir);
    assert.deepEqual(await page.$$eval(".group", l => l.map(x => [x.id, x.querySelectorAll("a").length])), [["ways", 12], ["classic", 5], ["everyday", 4], ["love", 3]]);
    assert.ok(await page.$$eval(".cards img", l => Promise.all(l.map(x => { x.loading = "eager"; return x.decode().then(() => x.naturalWidth === 960 && x.naturalHeight === +x.getAttribute("height")); })).then(r => r.length === 24 && r.every(Boolean))));
    assert.ok((await page.$$eval(".cards a > span:last-child", l => l.map(x => x.textContent))).every(x => x.endsWith("?")));
    const a = page.locator('#classic a[href$="#tojeong"]'), name = await a.locator("b").textContent(); await a.click();
    await page.waitForSelector("html[data-ready]"); assert.equal(await page.textContent("#t-title"), name);
    await page.click(".langs a"); await page.waitForSelector(`html[lang=${dir ? "ko" : "en"}][data-ready]`);
    assert.match(await page.textContent("#t-title"), dir ? /토정비결/ : /Tojeong/);
  }
  await page.setViewportSize({ width: 360, height: 760 });
});
test("오늘의 타로: 하루에 한 장이고 언어를 바꿔도 같은 카드다", async () => {
  assert.equal(CARDS.length, 22); for (const c of CARDS) for (const l of c) { assert.equal(l.length, 4); assert.ok(l.every(Boolean)); }
  await page.clock.setFixedTime(new Date(2027, 0, 2, 12)); await go("tarot.html"); await page.waitForSelector("html[data-ready]");
  assert.equal(await page.locator("#deck button").count(), 5);
  await page.click("#deck li:nth-child(3) button"); const name = await page.textContent("#drawn h2"), i = CARDS.findIndex(c => c[0][0] === name); assert.ok(i >= 0);
  await page.click(".langs a"); await page.waitForSelector("html[lang=en][data-ready]"); assert.equal(await page.textContent("#drawn h2"), CARDS[i][1][0]);
  await page.clock.setFixedTime(new Date(2027, 0, 3, 12)); await go("tarot.html"); assert.equal(await page.isVisible("#deck"), true);
  await page.clock.setFixedTime(new Date(2027, 0, 2, 12));
});
test("모든 쪽: 언어 단추가 맨 위에 있고 같은 쪽으로 이어진다. 저절로 옮기지 않는다", async () => {
  for (const p of PAGES) for (const [dir, lang] of [["", "ko"], ["en/", "en"]]) {
    await go(dir + p);
    assert.equal(page.url(), base + dir + p); // 언어 선택 화면이나 자동 이동이 없다
    assert.equal(await page.getAttribute("html", "lang"), lang);
    const box = await page.locator(".langs").boundingBox();
    assert.ok(box.y < 120, `${dir}${p}`);
    assert.equal(await page.$eval(".langs a", a => a.href), base + (dir ? "" : "en/") + p);
  }
});
test("Gumroad 연결과 유료 풀이 글이 공개 파일에 없다", () => {
  const files = fs.readdirSync(SITE, { recursive: true }).filter(f => /\.(html|js|css|xml)$/.test(f) && !/free-(ko|en)\.js$/.test(f)); // free-*.js는 비공개 저장소에서 시험한다
  for (const f of files) {
    const s = fs.readFileSync(path.join(SITE, f), "utf8");
    assert.doesNotMatch(s, /saju-2027-reading|지장간들|해중금 노중화|정보가 없는/, f);
  }
});
test("풀이 쪽: 열 가지 소개가 두 언어에 모두 있고 구매 안내가 먼저 나오지 않는다", () => {
  const [ko, en] = ["read.html", "en/read.html"].map(f => fs.readFileSync(path.join(SITE, f), "utf8"));
  const [a, b] = [ko, en].map(x => JSON.parse(x.match(/id="topics">(.+?)<\/script>/)[1]));
  assert.deepEqual(Object.keys(a), Object.keys(b)); assert.equal(Object.keys(a).length, 10);
  for (const k of Object.keys(a)) { for (const x of [a[k], b[k]]) { assert.equal(x.length, 4); assert.ok(x[1].endsWith("?")); } assert.equal(a[k][3].length, b[k][3].length, k); }
  for (const x of [ko, en]) assert.doesNotMatch(x, /gumroad|구매/i);
});
test("모든 쪽: 가로 넘침, 오류, 끊긴 링크가 없다", async () => {
  for (const dir of ["", "en/"]) for (const p of PAGES) for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await go(dir + p);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${dir}${p} ${width}`);
    if (width === 320) for (const href of await page.$$eval("a[href], link[href]:not([rel=canonical]):not([rel=alternate])", a => a.map(x => x.href).filter(h => h.startsWith(location.origin)))) assert.equal((await page.request.get(href)).status(), 200, href);
  }
  assert.deepEqual(errors, []);
  assert.ok(requests.every(u => u.startsWith(base)));
});
