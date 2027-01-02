// 열두 가지 점술 가운데 이 저장소에서 계산하는 아홉 가지의 시험. 기준값은 2027-01-02에 npm astronomy-engine 2.1, iztro 2.7.1로 뽑았다.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import * as C from "../site/js/ways/calc.js";
import { LAT } from "../site/js/ways/lat.js";
import { CITIES } from "../site/js/cities.js";
import { HEX } from "../site/js/ways/iching.js";
import { RUNES } from "../site/js/ways/runes.js";
import { FLAGS } from "../site/js/ways/sinjeom.js";
import { STARS } from "../site/js/ways/ziwei.js";
import { NAK } from "../site/js/ways/jyotish.js";
import { TEXT } from "../site/js/ways/astrology.js";
import { PATH } from "../site/js/ways/numerology.js";
import { GROUPS as PALM } from "../site/js/ways/palm.js";
import { GROUPS as FACE } from "../site/js/ways/face.js";
import { WAYS, WAY_PAGES } from "../tools/ways.mjs";
import * as S from "../site/js/saju.js";
const { chromium } = createRequire(import.meta.url)("playwright");
const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../site");
const SKY = [["1925-03-01T00:00:00Z",339.906,53.137],["1950-06-25T12:00:00Z",93.354,213.421],["1992-10-23T20:30:00Z",210.687,183.576],["2000-01-01T12:00:00Z",280.369,223.324],["2027-01-02T03:00:00Z",281.467,218.68]];
const BOARD = [[1992,10,24,2,"5 신파군 미 오자미권 사천기 진칠살 묘천량록태양 인무곡기천상 축거문천동 자*탐랑 해태음 술염정천부 유"],[1975,5,5,0,"4 진*태양 묘무곡칠살 인천동천량권 축천상 자거문 해염정탐랑 술태음기 유천부 신 미자미과파군 오천기록 사"],[1988,6,17,7,"2 해무곡파군 술천동 유 신 미염정칠살 오천량 사천상 진거문 묘자미탐랑록 인천기기태음권 축*천부 자태양"],[2001,11,30,11,"5 자천량 해천상 술*거문록 유자미탐랑 신천기태음 미천부 오태양권 사무곡파군 진천동 묘 인 축염정칠살"],[1966,8,9,5,"3 인칠살 축천량 자*염정기천상 해거문 술탐랑 유태음 신자미천부 미천기권 오파군 사태양 진무곡 묘천동록"]];
const near = (a, b, d, m) => assert.ok(Math.abs(((a - b + 540) % 360) - 180) < d, `${m}: ${a} ${b}`);

test("해와 달의 자리가 천문 계산과 같다", () => {
  for (const [iso, sun, moon] of SKY) { const u = Date.parse(iso) / 6e4; near(C.sunLongitude(u), sun, 0.02, iso); near(C.moonLongitude(u), moon, 0.05, iso); }
});
test("상승점: 해가 뜰 때는 해의 자리와 같다", () => {
  // 2027년 춘분 무렵 적도에서는 지방시 6시에 해가 동쪽 지평선에 있다
  const u = Date.parse("2027-03-20T20:25:00Z") / 6e4, lon = (6 * 60 - (20 * 60 + 25) + 7.4) / 4 + 360;
  near(C.ascendant(u, 0, lon - 360), C.sunLongitude(u), 0.3, "일출");
});
test("모든 도시에 위도가 있다", () => { for (const [n] of CITIES.flatMap(c => c[2])) assert.ok(Math.abs(LAT[n]) < 65, n); });
test("자미두수: 열두 궁의 별 배치가 기준과 같다", () => {
  for (const [y, m, d, h, want] of BOARD) {
    const z = C.ziwei({ hour: { branch: h }, lateNightBorn: false, utc: Date.UTC(y, m - 1, d) / 6e4 + 212 }, S.KOREA);
    assert.equal([z.bureau, ...z.palaces.map(p => `${S.BRANCHES[p.branch]}${p.body ? "*" : ""}${p.stars.filter(x => x.s < 14).map(x => STARS[x.s][0] + (x.change < 0 ? "" : "록권과기"[x.change])).sort().join("")}`)].join(" "), want);
  }
});
test("주역: 예순네 괘가 한 번씩 나오고 알려진 괘와 세효가 맞다", () => {
  const lines = k => [0, 1, 2, 3, 4, 5].map(i => (k >> i) & 1);
  assert.equal(new Set(Array.from({ length: 64 }, (_, k) => C.hexagram(lines(k)))).size, 64);
  for (const [l, n, self, branches] of [["111111", 1, 6, "자인진오신술"], ["000000", 2, 6, "미사묘축해유"], ["101010", 63, 3, "묘축해신술자"], ["010101", 64, 3, "인진오유미사"], ["111000", 11, 3, "자인진축해유"], ["000111", 12, 3, "미사묘오신술"], ["111101", 14, 3, "자인진유미사"], ["000101", 35, 4, "미사묘유미사"], ["011111", 44, 1, "축해유오신술"]]) {
    const a = [...l].map(Number), x = C.najia(a);
    assert.equal(C.hexagram(a), n); assert.equal(x.self, self, n); assert.equal(Math.abs(x.self - x.other), 3);
    assert.equal(x.lines.map(y => S.BRANCHES[y.branch]).join(""), branches, n);
  }
  // 본궁은 팔궁마다 여덟 괘
  const palaces = {}; for (let k = 0; k < 64; k++) { const p = C.najia(lines(k)).palace; palaces[p] = (palaces[p] ?? 0) + 1; } assert.deepEqual(Object.values(palaces), Array(8).fill(8));
  // 달과 날의 도움: 유금은 진토가 낳고(+), 오화가 누르고(-), 자수로 새어 나간다(0)
  assert.deepEqual([C.support(9, 4), C.support(9, 8), C.support(9, 6), C.support(9, 0), C.support(9, 2)], [1, 1, -1, 0, 0]);
});
test("수비학과 다샤", () => {
  assert.equal(C.lifePath({ y: 1992, m: 10, d: 24 }), 1); assert.equal(C.lifePath({ y: 2000, m: 1, d: 8 }), 11); assert.equal(C.personalYear({ m: 10, d: 24 }, 2027), 9);
  assert.equal(C.DASHA_YEARS.reduce((a, b) => a + b), 120);
  const d = C.dasha(0, 0, 8 * 525960); assert.deepEqual([d.lord, d.start / 525960, d.end / 525960], [1, 7, 27]); // 케투 7년 다음은 금성 20년
});
test("두 언어의 글이 빠짐없이 있다", () => {
  for (const [list, n, w] of [[HEX, 64, 7], [RUNES, 24, 7], [STARS, 14, 11], [NAK, 27, 6]]) { assert.equal(list.length, n); for (const x of list) { assert.equal(x.length, w, x[0]); assert.ok(x.every(Boolean), x[0]); } }
  assert.deepEqual([FLAGS.length, TEXT.length, Object.keys(PATH).length], [5, 12, 12]);
  for (const g of [...PALM, ...FACE]) for (const x of g.items) for (const k of ["name", "text"]) assert.ok(x[k].length === 2 && x[k].every(Boolean));
  assert.equal(Object.keys(WAYS).length, 12); assert.equal(WAY_PAGES.length, 9);
});

let server, base, browser; const errors = [], sent = [];
test.before(async () => {
  const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2" };
  server = http.createServer((q, r) => { const f = path.join(SITE, new URL(q.url, "http://x").pathname.replace(/\/$/, "/index.html")); fs.existsSync(f) ? r.writeHead(200, { "content-type": TYPES[path.extname(f)] ?? "application/octet-stream" }).end(fs.readFileSync(f)) : r.writeHead(404).end(); });
  await new Promise(r => server.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${server.address().port}/`; browser = await chromium.launch();
});
test.after(async () => { await browser?.close(); server?.close(); });
const open = async (width = 360) => { const c = await browser.newContext({ viewport: { width, height: 800 }, reducedMotion: "reduce" }), p = await c.newPage(); p.on("pageerror", e => errors.push(e.message)); p.on("request", r => sent.push(r.method() + r.url() + (r.postData() ?? ""))); p.visit = async u => { await p.goto(base + u); await p.waitForSelector("html[data-ready]"); }; return p; };
const born = async (p, v) => { for (const [id, x] of Object.entries(v)) await p.selectOption(`#${id}`, x); await p.click(".main-button"); };
const wide = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

test("생일로 보는 네 가지: 한 번 넣으면 다른 점술과 다른 언어로 이어진다", async () => {
  const p = await open(320); await p.visit("astrology.html");
  await p.click(".main-button"); assert.match(await p.textContent("#date-error"), /생년월일/); assert.ok(await p.isHidden("#reading"));
  await born(p, { year: "1992", month: "10", day: "24", hour: "5", minute: "30" });
  assert.deepEqual(await p.$$eval("#reading .three h2", l => l.map(x => x.textContent.split(" ")[0])), ["전갈자리", "천칭자리", "천칭자리"]);
  await p.visit("ziwei.html"); assert.equal(await p.locator(".board li").count(), 13); assert.match(await p.textContent(".board .life"), /파군/); assert.ok(await wide(p));
  await p.click(".langs a"); await p.waitForSelector("html[lang=en][data-ready]"); assert.match(await p.textContent(".board .life"), /Breaker/); assert.ok(await wide(p));
  await p.visit("en/jyotish.html"); assert.match(await p.textContent("#reading"), /Uttara Phalguni[\s\S]*Rahu/);
  await p.visit("numerology.html"); assert.equal(await p.textContent(".numbers .big"), "1");
  await p.visit("read.html"); assert.equal(await p.inputValue("#year"), "1992"); // 사주 풀이로도 이어진다
  assert.ok(sent.every(x => x.startsWith(`GET${base}`) && !/1992/.test(x)));
});
test("태어난 시각을 모르면: 자미두수는 까닭을 알리고 점성술은 상승궁을 뺀다", async () => {
  const p = await open(); await p.visit("ziwei.html"); await born(p, { year: "1992", month: "10", day: "24", hour: "x" });
  assert.match(await p.textContent("#time-error"), /태어난 시각이 있어야/); assert.ok(await p.isHidden("#reading"));
  await p.visit("astrology.html"); await p.click(".main-button"); assert.match(await p.textContent("#reading"), /태어난 시각이 있어야/);
  await p.visit("jyotish.html"); await p.click(".main-button"); assert.match(await p.textContent("#reading"), /다샤는/);
  await born(p, { calendar: "leap", year: "2026", month: "6", day: "1" }); assert.match(await p.textContent("#date-error"), /윤달/); assert.ok(await p.isHidden("#reading"));
});
test("뽑아서 보는 세 가지", async () => {
  const p = await open(); await p.visit("iching.html"); for (let i = 0; i < 6; i++) { assert.ok(await p.isHidden("#reading")); await p.click("#throw"); }
  assert.match(await p.textContent("#reading"), /지금의 괘[\s\S]*육효로 본 답/); assert.equal(await p.locator("#built .hexa li").count(), 6);
  for (const v of "012345") { await p.selectOption("#ask", v); assert.match(await p.textContent("#reading"), /읽습니다|움직이세요/); }
  await p.click("#throw"); assert.ok(await p.isHidden("#reading"));
  await p.visit("sinjeom.html"); await p.click(".sticks li:nth-child(2) button"); const name = await p.textContent("#reading h2"), i = FLAGS.findIndex(f => f[0][0] === name); assert.ok(i >= 0);
  await p.click(".langs a"); await p.waitForSelector("html[lang=en][data-ready]"); assert.equal(await p.textContent("#reading h2"), FLAGS[i][1][0]); // 그날은 같은 깃발
  await p.visit("runes.html"); for (const k of [1, 1, 4, 9]) await p.click(`.stones button:nth-child(${k})`); // 같은 돌은 두 번 세지 않는다
  assert.equal(await p.locator("#reading .three section").count(), 3); assert.ok(await wide(p));
});
test("그림에서 고르는 두 가지", async () => {
  const p = await open(320);
  for (const k of ["palm", "face"]) { await p.visit(`${k}.html`); await p.click(".main-button"); assert.match(await p.textContent("#pick-error"), /골라 주세요/); for (let g = 0; g < 5; g++) await p.check(`[name=g${g}][value="1"]`); await p.click(".main-button"); assert.equal(await p.locator(".picked > div").count(), 5); assert.ok(await wide(p)); }
  assert.deepEqual(errors, []);
});
