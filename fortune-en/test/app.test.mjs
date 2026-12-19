// UI + logic tests for the Fortune app. Run: node --test test/
// Uses a global Playwright install (npm i -g playwright && npx playwright install chromium).
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const WWW = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../app/src/main/assets/www");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json" };

let server, base, browser;
test.before(async () => {
  server = http.createServer((req, res) => {
    const file = path.join(WWW, decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/$/, "/index.html"));
    if (!file.startsWith(WWW) || !fs.existsSync(file)) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" }).end(fs.readFileSync(file));
  });
  await new Promise((r) => server.listen(0, r));
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
});
test.after(async () => {
  await browser.close();
  server.close();
});

async function newPage(opts = {}) {
  const context = await browser.newContext({ viewport: { width: opts.width ?? 390, height: 844 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  if (opts.profile) await context.addInitScript((p) => localStorage.setItem("fortune-en.profile.v1", JSON.stringify(p)), opts.profile);
  page.on("dialog", (d) => d.accept());
  await page.goto(base);
  return { page, context, errors };
}

test("Saju pillars match known reference dates", async () => {
  const { page, context } = await newPage();
  const r = await page.evaluate(() => {
    const F = window.__fortune, P = F.parseDate;
    const name = (pl) => pl.stem.ko + pl.branch.ko;
    return {
      d20000101: name(F.dayPillar(P("2000-01-01"))), // 무오
      d20240101: name(F.dayPillar(P("2024-01-01"))), // 갑자
      y20240210: name(F.yearPillar(P("2024-02-10"))), // 갑진
      y20240203: name(F.yearPillar(P("2024-02-03"))), // 계묘 (before 입춘)
      m20240210: name(F.monthPillar(P("2024-02-10"))), // 병인
      m20240103: name(F.monthPillar(P("2024-01-03"))), // 갑자 (Rat month of 2023 year)
      m20241215: name(F.monthPillar(P("2024-12-15"))), // 병자
      y1984: name(F.yearPillar(P("1984-06-01"))), // 갑자
      // 입춘 fell on Feb 3 in 2021 and 2025: the new year and the Tiger month begin that day
      y20210203: name(F.yearPillar(P("2021-02-03"))), // 신축
      m20210203: name(F.monthPillar(P("2021-02-03"))), // 경인
      y20250203: name(F.yearPillar(P("2025-02-03"))), // 을사
      m20250203: name(F.monthPillar(P("2025-02-03"))), // 무인
      m20200105: name(F.monthPillar(P("2020-01-05"))), // 병자 (소한 began Jan 6, 2020)
      m20200106: name(F.monthPillar(P("2020-01-06"))), // 정축
      sign1: F.westernSign(P("1990-12-25")).name, // Capricorn
      sign2: F.westernSign(P("1990-08-30")).name, // Virgo
      sign3: F.westernSign(P("1990-01-19")).name, // Capricorn
      bad: F.parseDate("2023-02-30"),
    };
  });
  assert.deepEqual(r, {
    d20000101: "무오", d20240101: "갑자", y20240210: "갑진", y20240203: "계묘", m20240210: "병인",
    m20240103: "갑자", m20241215: "병자", y1984: "갑자",
    y20210203: "신축", m20210203: "경인", y20250203: "을사", m20250203: "무인", m20200105: "병자", m20200106: "정축",
    sign1: "Capricorn", sign2: "Virgo", sign3: "Capricorn", bad: null,
  });
  await context.close();
});

test("lottery odds match the official jackpot odds", async () => {
  const { page, context } = await newPage();
  const odds = await page.evaluate(() => Object.fromEntries(LOTTO_GAMES.map((g) => [g.id, window.__fortune.jackpotOdds(g)])));
  assert.equal(odds.powerball, 292201338);
  assert.equal(odds.megamillions, 290472336);
  assert.equal(odds.millionaire, 22910580);
  assert.equal(odds.lottoamerica, 25989600);
  assert.equal(odds.superlotto, 41416353);
  assert.equal(odds.lottotexas, 25827165);
  assert.equal(odds.floridalotto, 22957480);
  assert.equal(odds.nylotto, 45057474);
  assert.equal(odds.pick3, 1000);
  await context.close();
});

test("generated lines follow each game's rules", async () => {
  const { page, context } = await newPage();
  const bad = await page.evaluate(() => {
    const out = [];
    for (const g of LOTTO_GAMES) {
      for (let i = 0; i < 300; i++) {
        const l = window.__fortune.generateLine(g, Math.random);
        if (g.digits) {
          if (l.main.length !== g.digits || l.main.some((d) => d < 0 || d > 9 || !Number.isInteger(d))) out.push(g.id);
          continue;
        }
        const ok =
          l.main.length === g.main.count && new Set(l.main).size === g.main.count &&
          l.main.every((n, j) => n >= 1 && n <= g.main.max && (j === 0 || n > l.main[j - 1])) &&
          l.bonus.length === (g.bonus ? 1 : 0) && l.bonus.every((n) => n >= 1 && n <= g.bonus.max);
        if (!ok) out.push(g.id);
      }
    }
    return out;
  });
  assert.deepEqual(bad, []);
  await context.close();
});

test("first run asks for a birthday, then shows today's reading", async () => {
  const { page, context, errors } = await newPage();
  assert.equal(await page.locator("#today-setup").isVisible(), true);
  await page.fill("#setup-birth", "1990-06-15");
  await page.fill("#setup-name", "Alex <b>");
  await page.click("#btn-setup-save");
  await page.waitForSelector(".score-ring");
  assert.match(await page.locator(".hero-greet").textContent(), /Alex <b>, today is a/);
  assert.equal(await page.locator(".meter").count(), 4);
  const w = await page.locator(".meter .bar i").first().evaluate((el) => getComputedStyle(el).width);
  assert.notEqual(w, "0px", "CSS variables applied despite CSP");
  await page.screenshot({ path: path.join(os.tmpdir(), "fortune-today.png"), fullPage: true });
  assert.deepEqual(errors, []);
  await context.close();
});

test("the daily reading is stable for the same person and day", async () => {
  const { page, context } = await newPage({ profile: { birth: "1985-03-02", name: "" } });
  const a = await page.locator("#today-content").innerHTML();
  await page.reload();
  assert.equal(await page.locator("#today-content").innerHTML(), a);
  await context.close();
});

test("tarot draws distinct cards for each spread", async () => {
  const { page, context, errors } = await newPage();
  await page.click('.tab[data-tab="tarot"]');
  await page.click('[data-spread="three"]');
  await page.fill("#tarot-question", "Will it <i>work</i>?");
  await page.click("#btn-draw");
  const names = await page.locator(".tarot-card .tc-name").allTextContents();
  assert.equal(names.length, 3);
  assert.equal(new Set(names).size, 3);
  assert.match(await page.locator(".question").textContent(), /<i>work<\/i>/);
  await page.screenshot({ path: path.join(os.tmpdir(), "fortune-tarot.png"), fullPage: true });
  await page.click('[data-spread="yesno"]');
  await page.click("#btn-draw");
  assert.equal(await page.locator(".answer").count(), 1);
  assert.deepEqual(errors, []);
  await context.close();
});

test("lotto: generate, save, delete; lucky mode needs a birthday", async () => {
  const { page, context, errors } = await newPage();
  await page.click('.tab[data-tab="lotto"]');
  await page.selectOption("#lotto-game", "megamillions");
  assert.match(await page.locator("#game-info").textContent(), /1 in 290,472,336/);
  await page.selectOption("#lotto-lines", "3");
  await page.click("#btn-generate");
  assert.equal(await page.locator(".lines li").count(), 3);
  assert.equal(await page.locator(".lines li .ball.bonus.gold").count(), 3);
  await page.click("#btn-save-pick");
  assert.equal(await page.locator("#saved-list li").count(), 1);
  await page.click("#btn-save-pick");
  assert.equal(await page.locator("#saved-list li").count(), 1, "same pick not saved twice");
  await page.screenshot({ path: path.join(os.tmpdir(), "fortune-lotto.png"), fullPage: true });
  await page.click("#saved-list [data-del]");
  assert.equal(await page.locator("#saved-card").isVisible(), false);

  await page.selectOption("#lotto-mode", "lucky");
  await page.click("#btn-generate");
  assert.match(await page.locator("#toast").textContent(), /birthday/);
  assert.deepEqual(errors, []);
  await context.close();
});

test("lucky numbers are the same all day for the same person and game", async () => {
  const { page, context } = await newPage({ profile: { birth: "1992-11-20", name: "" } });
  await page.click('.tab[data-tab="lotto"]');
  await page.selectOption("#lotto-mode", "lucky");
  await page.click("#btn-generate");
  const a = await page.locator(".lines").textContent();
  await page.click("#btn-generate");
  assert.equal(await page.locator(".lines").textContent(), a);
  await context.close();
});

test("Back returns to Today, then hands control to the OS", async () => {
  const { page, context } = await newPage();
  await page.click('.tab[data-tab="me"]');
  assert.equal(await page.evaluate(() => window.__onBack()), true);
  assert.equal(await page.locator("#view-today").isVisible(), true);
  assert.equal(await page.evaluate(() => window.__onBack()), false);
  await context.close();
});

test("Me shows the chart and erase removes everything", async () => {
  const { page, context, errors } = await newPage({ profile: { birth: "1990-06-15", name: "Sam" } });
  await page.click('.tab[data-tab="me"]');
  assert.equal(await page.locator(".pillar").count(), 3);
  await page.screenshot({ path: path.join(os.tmpdir(), "fortune-me.png"), fullPage: true });
  await page.click("#btn-reset");
  assert.equal(await page.evaluate(() => localStorage.getItem("fortune-en.profile.v1")), null);
  assert.equal(await page.locator("#pillars-card").isVisible(), false);
  assert.deepEqual(errors, []);
  await context.close();
});

test("no horizontal overflow on a 320px screen", async () => {
  const { page, context } = await newPage({ width: 320, profile: { birth: "1990-06-15", name: "A very long name for testing" } });
  for (const t of ["today", "tarot", "lotto", "me"]) {
    await page.click(`.tab[data-tab="${t}"]`);
    if (t === "tarot") await page.click('[data-spread="three"]'), await page.click("#btn-draw");
    if (t === "lotto") await page.selectOption("#lotto-lines", "10"), await page.click("#btn-generate");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320, `${t} overflows`);
  }
  await context.close();
});

test("rejects future birth dates and reports storage failures instead of crashing", async () => {
  const { page, context, errors } = await newPage();
  await page.fill("#setup-birth", "2090-01-01");
  await page.click("#btn-setup-save");
  assert.equal(await page.locator("#setup-birth").isVisible(), true);
  assert.match(await page.locator("#toast").textContent(), /future/);

  await page.fill("#setup-birth", "1990-05-15");
  await page.click("#btn-setup-save");
  await page.click('.tab[data-tab="lotto"]');
  await page.click("#btn-generate");
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
  });
  await page.click("#btn-save-pick");
  assert.match(await page.locator("#toast").textContent(), /Could not save/);
  assert.deepEqual(errors, []);
  await context.close();
});

test("e-book card shows on the website and stays hidden inside the app shells", async () => {
  const { page, context, errors } = await newPage({ profile: { birth: "1990-05-15" } });
  await page.click('.tab[data-tab="me"]');
  const card = page.locator("#book-card");
  assert.equal(await card.isVisible(), true);
  const links = await card.locator("a").evaluateAll((as) => as.map((a) => [a.href, a.target, a.rel]));
  assert.deepEqual(links, [
    ["https://shinspire535.gumroad.com/l/saju-starter", "_blank", "noopener"],
    ["https://shinspire535.gumroad.com/l/saju", "_blank", "noopener"],
  ]);
  assert.deepEqual(errors, []);
  await context.close();

  // The Android shell serves the app from appassets.androidplatform.net.
  const shell = await browser.newContext();
  await shell.route("https://appassets.androidplatform.net/**", async (route) => {
    const res = await fetch(base + new URL(route.request().url()).pathname.replace(/^\/assets\/www\//, ""));
    await route.fulfill({ status: res.status, headers: { "content-type": res.headers.get("content-type") || "" }, body: Buffer.from(await res.arrayBuffer()) });
  });
  const p = await shell.newPage();
  await p.goto("https://appassets.androidplatform.net/assets/www/index.html");
  assert.equal(await p.locator("#book-card").isHidden(), true);
  assert.equal(await p.locator("#view-me").count(), 1);
  await shell.close();
});
