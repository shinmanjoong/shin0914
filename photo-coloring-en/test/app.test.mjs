// Tests for Photo Coloring Pages. Run: node --test test/
// Uses a global Playwright install with Chromium.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const WWW = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../app/src/main/assets/www");
const LineArt = require(path.join(WWW, "lineart.js"));
const CleanArt = require(path.join(WWW, "cleanart.js"));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json" };

/** White picture with a black square in the middle. */
function squareImage(w, h) {
  const px = new Uint8ClampedArray(w * h * 4).fill(255);
  for (let y = h / 4; y < (3 * h) / 4; y++)
    for (let x = w / 4; x < (3 * w) / 4; x++) {
      const i = (y * w + x) * 4;
      px[i] = px[i + 1] = px[i + 2] = 20;
    }
  return px;
}

test("line art: draws the outline of a shape and leaves blank paper blank", () => {
  const w = 400, h = 300;
  const { gray, inkRatio } = LineArt.toLineArt(squareImage(w, h), w, h, LineArt.PRESETS.classic);
  assert.equal(gray.length, w * h);
  assert.ok(inkRatio > 0.005 && inkRatio < 0.2, `ink ratio ${inkRatio}`);
  const at = (x, y) => gray[y * w + x];
  assert.equal(at(20, 20), 255, "corner stays white");
  assert.equal(at(200, 150), 255, "inside of the square is left to colour");
  let edgeInk = 0;
  for (let y = 70; y < 230; y++) for (let x = 95; x < 106; x++) if (at(x, y) < 128) edgeInk++;
  assert.ok(edgeInk > 100, "left edge of the square is drawn");
});

test("line art: blank photo gives a blank page; bad sizes are refused", () => {
  const w = 50, h = 40;
  const { inkRatio } = LineArt.toLineArt(new Uint8ClampedArray(w * h * 4).fill(255), w, h, {});
  assert.equal(inkRatio, 0);
  assert.throws(() => LineArt.toLineArt(new Uint8ClampedArray(10), 10, 10, {}));
});

test("line art: heavier line weight adds ink", () => {
  const w = 400, h = 300, px = squareImage(w, h);
  const thin = LineArt.toLineArt(px, w, h, { detail: 3, thickness: 1, cleanup: 2 }).inkRatio;
  const bold = LineArt.toLineArt(px, w, h, { detail: 3, thickness: 3, cleanup: 2 }).inkRatio;
  assert.ok(bold > thin * 1.3, `thin ${thin} bold ${bold}`);
});

/** Number of separate ink marks (8-connected) in a gray page. */
function inkPieces(gray, w, h) {
  const seen = new Uint8Array(w * h), stack = [];
  let n = 0;
  for (let s = 0; s < w * h; s++) {
    if (gray[s] >= 128 || seen[s]) continue;
    n++; seen[s] = 1; stack.push(s);
    while (stack.length) {
      const i = stack.pop(), x = i % w, y = (i / w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy, j = yy * w + xx;
        if (xx >= 0 && yy >= 0 && xx < w && yy < h && !seen[j] && gray[j] < 128) { seen[j] = 1; stack.push(j); }
      }
    }
  }
  return n;
}

/** A grainy photo: noisy grey background with a noisy darker disc, like fur or grass. */
function grainyImage(w, h) {
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const inDisc = (x - w / 2) ** 2 + (y - h / 2) ** 2 < (h / 3) ** 2;
    const v = (inDisc ? 90 : 190) + (rnd() - 0.5) * 80, i = (y * w + x) * 4;
    px[i] = v; px[i + 1] = inDisc ? v * 0.8 : v; px[i + 2] = inDisc ? v * 0.6 : v; px[i + 3] = 255;
  }
  return px;
}

test("clean outlines: one closed outline around a shape, blank stays blank, bad sizes refused", () => {
  const w = 400, h = 300;
  const { gray, inkRatio } = CleanArt.toCleanArt(squareImage(w, h), w, h, LineArt.PRESETS.classic);
  assert.equal(gray.length, w * h);
  assert.ok(inkRatio > 0.005 && inkRatio < 0.2, `ink ratio ${inkRatio}`);
  assert.equal(gray[20 * w + 20], 255, "corner stays white");
  assert.equal(gray[150 * w + 200], 255, "inside of the square is left to colour");
  assert.equal(inkPieces(gray, w, h), 1, "the outline is one unbroken line");
  assert.equal(CleanArt.toCleanArt(new Uint8ClampedArray(50 * 40 * 4).fill(255), 50, 40, {}).inkRatio, 0);
  assert.equal(CleanArt.toCleanArt(new Uint8ClampedArray(50 * 40 * 4), 50, 40, {}).inkRatio, 0, "transparent = paper");
  assert.throws(() => CleanArt.toCleanArt(new Uint8ClampedArray(10), 10, 10, {}));
});

test("clean outlines: a grainy photo gives a few joined lines, not specks", () => {
  const w = 480, h = 360, px = grainyImage(w, h);
  const clean = inkPieces(CleanArt.toCleanArt(px, w, h, LineArt.PRESETS.classic).gray, w, h);
  const sketch = inkPieces(LineArt.toLineArt(px, w, h, LineArt.PRESETS.classic).gray, w, h);
  assert.ok(clean <= 3, `clean outlines: ${clean} pieces`);
  assert.ok(sketch > clean * 5, `sketch ${sketch} vs clean ${clean}`);
});

test("clean outlines: heavier line weight adds ink", () => {
  const w = 400, h = 300, px = squareImage(w, h);
  const thin = CleanArt.toCleanArt(px, w, h, { detail: 3, thickness: 1, cleanup: 2 }).inkRatio;
  const bold = CleanArt.toCleanArt(px, w, h, { detail: 3, thickness: 3, cleanup: 2 }).inkRatio;
  assert.ok(bold > thin * 1.3, `thin ${thin} bold ${bold}`);
});

let server, base, browser;
test.before(async () => {
  server = http.createServer((req, res) => {
    // /kr/… and /vn/… serve that edition: its own files first, then the shared ones (as the app build does).
    let rel = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const m = rel.match(/^\/(kr|vn)(\/.*)$/);
    if (m) rel = m[2];
    if (rel.endsWith("/")) rel += "index.html";
    const own = m && path.join(WWW, "../../..", m[1], "assets/www", rel);
    const file = own && fs.existsSync(own) ? own : path.join(WWW, rel);
    if (!file.startsWith(path.resolve(WWW, "../../..")) || !fs.existsSync(file)) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" }).end(fs.readFileSync(file));
  });
  await new Promise((r) => server.listen(0, r));
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
});
test.after(async () => {
  await browser?.close();
  server?.close();
});

async function openPage(init, { at = "", locale = "en-US" } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true, locale });
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(base + at);
  return { page, errors, context };
}

/** Builds a photo in the page and opens it as if the user picked it. */
async function pickPhoto(page, w = 600, h = 600) {
  await page.evaluate(async ([w, h]) => {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const x = c.getContext("2d");
    x.fillStyle = "#dfe9f5"; x.fillRect(0, 0, w, h);
    x.fillStyle = "#a33"; x.beginPath(); x.arc(w / 2, h / 2, Math.min(w, h) / 4, 0, 7); x.fill();
    const blob = await new Promise((r) => c.toBlob(r, "image/png"));
    await window.__openPhoto(new File([blob], "test.png", { type: "image/png" }));
  }, [w, h]);
  await page.waitForFunction(() => document.getElementById("busy").hidden && document.getElementById("out").width > 0);
}

test("app: pick a photo, change settings, save, go back", async () => {
  const { page, errors, context } = await openPage();
  assert.equal(await page.isVisible("#pick"), true);
  assert.equal(await page.isVisible("#edit"), false);
  await pickPhoto(page);
  assert.equal(await page.isVisible("#edit"), true);
  assert.deepEqual(await page.evaluate(() => [out.width, out.height]), [1700, 2200], "US Letter portrait at 200 dpi");
  assert.equal(await page.getAttribute('[data-preset="classic"]', "aria-checked"), "true");
  assert.equal(await page.getAttribute('[data-method="clean"]', "aria-checked"), "true", "clean outlines by default");
  await page.click('[data-method="sketch"]');
  await page.waitForFunction(() => document.getElementById("busy").hidden);
  assert.equal(await page.getAttribute('[data-method="sketch"]', "aria-checked"), "true");

  await page.click('[data-paper="a4"]');
  assert.deepEqual(await page.evaluate(() => [out.width, out.height]), [1654, 2338]);

  await page.click('[data-preset="simple"]');
  await page.waitForFunction(() => document.getElementById("busy").hidden);
  assert.equal(await page.inputValue("#thickness"), "3");

  await page.fill("#title", "Grandma's Garden");
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#save")]);
  assert.equal(download.suggestedFilename(), "grandmas-garden.png");

  // Settings are remembered for next time.
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("photo-coloring.settings.v1")));
  assert.equal(saved.paper, "a4");
  assert.equal(saved.preset, "simple");
  assert.equal(saved.method, "sketch");

  assert.equal(await page.evaluate(() => window.__onBack()), true);
  assert.equal(await page.isVisible("#pick"), true);
  assert.equal(await page.evaluate(() => window.__onBack()), false, "Back on the first screen leaves the app");
  assert.deepEqual(errors, []);
  await context.close();
});

test("app: wide photos print in landscape", async () => {
  const { page, errors, context } = await openPage();
  await pickPhoto(page, 900, 500);
  assert.deepEqual(await page.evaluate(() => [out.width, out.height]), [2200, 1700]);
  assert.deepEqual(errors, []);
  await context.close();
});

test("app: inside the Android app, save/print/share go to the native bridge", async () => {
  const { page, errors, context } = await openPage(() => {
    window.__calls = [];
    window.MoonCalmAndroid = {
      saveImage: (d, n) => { window.__calls.push(["save", d.slice(0, 22), n]); return "saved"; },
      printImage: (d, j) => window.__calls.push(["print", d.slice(0, 22), j]),
      shareImage: (d, n) => window.__calls.push(["share", d.slice(0, 22), n]),
    };
  });
  await pickPhoto(page);
  assert.equal(await page.isVisible("#share"), true, "Share shows when the app can share");
  await page.click("#save");
  await page.click("#print");
  await page.click("#share");
  const calls = await page.evaluate(() => window.__calls);
  assert.deepEqual(calls.map((c) => c[0]), ["save", "print", "share"]);
  for (const c of calls) assert.equal(c[1], "data:image/png;base64,");
  assert.equal(calls[1][2], "Coloring page");
  assert.match(await page.textContent("#toast"), /Moon and Calm album/);
  assert.deepEqual(errors, []);
  await context.close();
});

test("app: a file that is not a photo shows a friendly message", async () => {
  const { page, errors, context } = await openPage();
  await page.evaluate(() => window.__openPhoto(new File(["hello"], "notes.txt", { type: "text/plain" })));
  assert.match(await page.textContent("#toast"), /not a photo/);
  await page.evaluate(() => window.__openPhoto(new File(["broken"], "x.jpg", { type: "image/jpeg" })));
  await page.waitForFunction(() => /can't be opened/.test(document.getElementById("toast").textContent));
  assert.equal(await page.isVisible("#pick"), true);
  assert.deepEqual(errors, []);
  await context.close();
});

test("Korea edition: Korean screen, A4 paper, no language menu", async () => {
  const { page, errors, context } = await openPage(null, { at: "kr/", locale: "en-US" });
  assert.equal(await page.getAttribute("html", "lang"), "ko");
  assert.equal(await page.textContent("h1"), "사진 색칠 도안");
  assert.equal(await page.isVisible("#lang-box"), false);
  assert.equal(await page.isVisible("#books"), false, "the English books are not offered");
  await pickPhoto(page);
  assert.deepEqual(await page.evaluate(() => [out.width, out.height]), [1654, 2338], "A4 even on an en-US device");
  assert.equal(await page.textContent("#print"), "인쇄");
  await page.fill("#title", "할머니의 정원");
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#save")]);
  assert.equal(download.suggestedFilename(), "coloring-page.png", "browsers drop non-ASCII names, so a plain name is used");
  assert.match(await page.textContent("#toast"), /저장했습니다/);
  assert.ok(await page.evaluate(() => localStorage.getItem("photo-coloring.settings.v1.kr")), "settings kept apart from other editions");
  assert.deepEqual(errors, []);
  await context.close();
});

test("Vietnam edition: Vietnamese first, switch to English and Korean", async () => {
  const { page, errors, context } = await openPage(null, { at: "vn/", locale: "en-US" });
  assert.equal(await page.isVisible("#lang-box"), true);
  assert.deepEqual(await page.$$eval("#lang option", (o) => o.map((x) => x.value)), ["vi", "en", "ko"]);
  assert.equal(await page.getAttribute("html", "lang"), "en", "an English device starts in English");
  await page.selectOption("#lang", "vi");
  assert.equal(await page.textContent("h1"), "Tranh tô màu từ ảnh");
  assert.equal(await page.textContent(".drop-title"), "Chọn ảnh");
  await pickPhoto(page);
  assert.deepEqual(await page.evaluate(() => [out.width, out.height]), [1654, 2338]);
  assert.equal(await page.textContent("#save"), "Lưu ảnh");
  await page.fill("#title", "Khu vườn của Bà");
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#save")]);
  assert.equal(download.suggestedFilename(), "khu-vuon-cua-ba.png");
  await page.selectOption("#lang", "ko");
  assert.equal(await page.textContent("#save"), "이미지 저장");
  await page.reload();
  assert.equal(await page.getAttribute("html", "lang"), "ko", "the chosen language is remembered");
  assert.deepEqual(errors, []);
  await context.close();
});

test("Vietnam edition: a Vietnamese device starts in Vietnamese; Android messages follow the language", async () => {
  const { page, errors, context } = await openPage(() => {
    window.MoonCalmAndroid = { saveImage: () => "saved", printImage: () => {}, shareImage: () => {} };
  }, { at: "vn/", locale: "vi-VN" });
  assert.equal(await page.getAttribute("html", "lang"), "vi");
  await pickPhoto(page);
  await page.click("#save");
  assert.equal(await page.textContent("#toast"), "Đã lưu vào album Moon and Calm (thư mục Pictures).");
  assert.deepEqual(errors, []);
  await context.close();
});

test("app: the app refusing to save shows no false 'saved' message", async () => {
  const { page, errors, context } = await openPage(() => {
    window.MoonCalmAndroid = { saveImage: () => "", printImage: () => {}, shareImage: () => {} };
  });
  await pickPhoto(page);
  await page.click("#save");
  assert.equal(await page.textContent("#toast"), "");
  assert.deepEqual(errors, []);
  await context.close();
});

test("Vietnam edition: the device language is followed until a language is picked", async () => {
  const { page, errors, context } = await openPage(null, { at: "vn/", locale: "vi-VN" });
  await pickPhoto(page);
  await page.click('[data-paper="letter"]'); // saves settings
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("photo-coloring.settings.v1.vn")).lang), undefined, "a guessed language is not saved");
  await page.selectOption("#lang", "en");
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("photo-coloring.settings.v1.vn")).lang), "en");
  assert.deepEqual(errors, []);
  await context.close();
});
