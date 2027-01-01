// End-to-end UI tests: load the real app bundle (app.js) in a browser and
// replace the Anthropic API with fake streaming responses (no API key or cost).
//   npm run build && npm test
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

// Uses a global Playwright install (npm i -g playwright && npx playwright install chromium).
const { chromium } = createRequire(import.meta.url)("playwright");

const here = path.dirname(fileURLToPath(import.meta.url));
const WWW = path.resolve(here, "../../app/src/main/assets/www");
const FIXTURES = path.resolve(here, "fixtures");

const SAMPLE = {
  drawing: {
    drawing_type: "Structural floor plan",
    building_use: "Single-family house",
    structure_type: "Reinforced concrete bearing wall",
    scale: "Not stated",
    overall_dimensions: "48'-3\" × 23'-7\"",
    summary: "RC structural plan, f'c 3,500 psi, 8\" slab, 8\" walls.",
  },
  base_quantities: [
    { item: "Slab area", value: 1055.3, unit: "sq ft", basis: "(48.25+1.6)×19.7 + 19×3.9" },
    { item: "Exterior wall length", value: 143.7, unit: "ft", basis: "48.25+23.6+19+3.9+29.2+19.7" },
  ],
  materials: [
    { trade: "Concrete", name: "Ready-mix concrete", spec: "3500 psi", unit: "cu yd", quantity: 56.5, waste_rate: 1, basis: "slab 19.1 + walls 33 + beams 4 + stairs 0.45", confidence: "medium" },
    { trade: "Concrete", name: "Rebar", spec: "Grade 60 #3", unit: "ton", quantity: 3.98, waste_rate: 3, basis: "slab 1.27 + walls 2.23 + beams 0.5", confidence: "low" },
    { trade: "Concrete", name: "Plywood formwork", spec: "3/4 in, 3 reuses", unit: "sq ft", quantity: 452, waste_rate: 0, basis: "slab 94 + walls 330 + beams 28", confidence: "medium" },
    { trade: "Insulation", name: "XPS rigid insulation <b>", spec: "4 in", unit: "sq ft", quantity: 100, waste_rate: 10, basis: "ext. wall 143.7×9 − openings 22", confidence: "low" },
  ],
  assumptions: ["Assumed 10 ft floor-to-floor height"],
  warnings: ["Large opening at top is not legible"],
  missing_info: ["Foundation plan", "Wall reinforcement schedule"],
  accuracy_note: "Concrete ±10%, rebar ±25%",
};

/** Fake Anthropic Messages streaming (SSE) response */
function sseBody(json) {
  const ev = (type, data) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
  const text = JSON.stringify(json);
  const chunks = text.match(/.{1,120}/gs);
  return [
    ev("message_start", {
      message: { id: "msg_test", type: "message", role: "assistant", model: "claude-opus-5-5", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 5000, output_tokens: 1 } },
    }),
    ev("content_block_start", { index: 0, content_block: { type: "text", text: "" } }),
    ...chunks.map((c) => ev("content_block_delta", { index: 0, delta: { type: "text_delta", text: c } })),
    ev("content_block_stop", { index: 0 }),
    ev("message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 900 } }),
    ev("message_stop", {}),
  ].join("");
}

let server, base, browser;

before(async () => {
  server = http.createServer((req, res) => {
    const p = path.join(WWW, decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/$/, "/index.html"));
    if (!p.startsWith(WWW) || !fs.existsSync(p)) return res.writeHead(404).end();
    const type = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" }[path.extname(p)] ?? "application/octet-stream";
    res.writeHead(200, { "content-type": `${type}; charset=utf-8` }).end(fs.readFileSync(p));
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  server?.close();
});

async function newPage({ apiKey = "sk-ant-test-key", respond } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  if (apiKey) {
    await context.addInitScript((k) => localStorage.setItem("me-en.settings.v1", JSON.stringify({ apiKey: k, baseURL: "" })), apiKey);
  }
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const requests = [];
  await page.route("https://api.anthropic.com/**", async (route) => {
    const req = route.request();
    requests.push({ url: req.url(), headers: await req.allHeaders(), body: req.postDataJSON() });
    await (respond ?? ((r) => r.fulfill({ status: 200, headers: { "content-type": "text/event-stream" }, body: sseBody(SAMPLE) })))(route);
  });
  await page.goto(base);
  return { page, context, errors, requests };
}

test("uploading drawings sends the request and shows result, CSV and history", async () => {
  const { page, context, errors, requests } = await newPage();
  const btn = page.locator("#btn-run");
  assert.equal(await btn.isDisabled(), true, "button disabled without files");

  await page.setInputFiles("#in-files", [path.join(FIXTURES, "floorplan.jpg"), path.join(FIXTURES, "structure.png")]);
  await page.waitForFunction(() => document.querySelectorAll(".file-item:not(.loading)").length === 2);
  assert.equal(await btn.isDisabled(), false);

  await page.click('[data-trade="Concrete & rebar"]');
  await page.fill("#opt-height", "3.0");
  await btn.click();
  await page.waitForSelector("#view-result:not([hidden])", { timeout: 15000 });

  // check the request
  assert.equal(requests.length, 1);
  const { url, headers, body } = requests[0];
  assert.match(url, /\/v1\/messages(\?|$)/);
  assert.equal(body.model, "claude-opus-5-5");
  assert.equal(body.stream, true);
  assert.equal(body.fallbacks, "default");
  assert.match(headers["anthropic-beta"], /server-side-fallback-2026-07-01/);
  assert.equal(headers.authorization, "Bearer sk-ant-test-key");
  assert.equal(headers["anthropic-dangerous-direct-browser-access"], "true");
  assert.equal(body.output_config.format.type, "json_schema");
  assert.equal(body.output_config.effort, "high");
  const blocks = body.messages[0].content;
  const images = blocks.filter((b) => b.type === "image");
  assert.equal(images.length, 2);
  assert.ok(images.every((b) => b.source.media_type === "image/jpeg" && b.source.data.length > 1000));
  const userText = blocks.at(-1).text;
  assert.match(userText, /Concrete & rebar/);
  assert.match(userText, /Units: Imperial/);
  assert.match(userText, /Floor-to-floor height: 3\.0 ft/);

  // result screen
  const mats = page.locator(".mat");
  assert.equal(await mats.count(), 4);
  const first = await mats.first().locator(".mat-qty b").textContent();
  assert.equal(first, "57.07"); // 56.5 × 1.01
  assert.equal(await page.locator(".mat-name", { hasText: "XPS rigid insulation <b>" }).count(), 1, "model output is shown as text (not parsed as HTML)");
  await mats.first().locator("[data-basis]").click();
  assert.equal(await mats.first().locator(".basis").isVisible(), true);
  await page.click('[data-seg="notes"]');
  assert.match(await page.locator("#seg-notes").textContent(), /Wall reinforcement schedule/);
  await page.screenshot({ path: path.join(os.tmpdir(), "me-result.png"), fullPage: true });

  // CSV export
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#btn-export")]);
  const csv = fs.readFileSync(await download.path(), "utf8");
  assert.ok(csv.startsWith("﻿"), "BOM for Excel");
  assert.match(csv, /Ready-mix concrete,3500 psi,cu yd,56\.5,1,57\.07,Medium/);
  assert.match(download.suggestedFilename(), /^material_estimate_\d{8}_\d{4}\.csv$/);

  // history
  await page.click('.tab[data-tab="history"]');
  assert.equal(await page.locator("#history-list li").count(), 1);
  await page.click("#history-list li");
  assert.equal(await page.locator("#view-result").isVisible(), true);

  // Back (same as the Android button): result → history → first screen → exit app
  assert.equal(await page.evaluate(() => window.__onBack()), true);
  assert.equal(await page.locator("#view-history").isVisible(), true);
  assert.equal(await page.evaluate(() => window.__onBack()), true);
  assert.equal(await page.locator("#view-new").isVisible(), true);
  assert.equal(await page.evaluate(() => window.__onBack()), false, "first screen hands Back to the OS");

  assert.deepEqual(errors, []);
  await context.close();
});

test("a wrong API key shows a clear error", async () => {
  const { page, context } = await newPage({
    respond: (r) => r.fulfill({ status: 401, headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } }) }),
  });
  await page.setInputFiles("#in-files", path.join(FIXTURES, "floorplan.jpg"));
  await page.waitForFunction(() => !document.querySelector("#btn-run").disabled);
  await page.click("#btn-run");
  await page.waitForSelector("#toast.error:not([hidden])");
  assert.match(await page.locator("#toast").textContent(), /API key is invalid/);
  assert.equal(await page.locator("#overlay").isHidden(), true);
  await context.close();
});

test("without a key, sends user to Settings; saved key persists", async () => {
  const { page, context, requests } = await newPage({ apiKey: "" });
  await page.setInputFiles("#in-files", path.join(FIXTURES, "floorplan.jpg"));
  await page.waitForFunction(() => !document.querySelector("#btn-run").disabled);
  await page.click("#btn-run");
  assert.equal(await page.locator("#view-settings").isVisible(), true);
  assert.equal(requests.length, 0);
  await page.fill("#set-key", "sk-ant-new");
  await page.click("#btn-save-settings");
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("me-en.settings.v1")).apiKey), "sk-ant-new");
  await context.close();
});

test("analysis can be cancelled", async () => {
  const { page, context } = await newPage({ respond: () => new Promise(() => {}) }); // never responds
  await page.setInputFiles("#in-files", path.join(FIXTURES, "floorplan.jpg"));
  await page.waitForFunction(() => !document.querySelector("#btn-run").disabled);
  await page.click("#btn-run");
  await page.waitForSelector("#overlay:not([hidden])");
  await page.click("#btn-cancel");
  await page.waitForSelector("#overlay", { state: "hidden" });
  assert.match(await page.locator("#toast").textContent(), /cancelled/);
  await context.close();
});

// ---------------------------------------------------------------------------
// Regression tests for bugs found in review
// ---------------------------------------------------------------------------

/** Stream where the first model refuses midway and a fallback model continues */
// Fake fallback-model responses. Docs (Refusals and fallback → Streaming):
//  - "continue": refusal mid-output → fallback continues the earlier text (actual streaming behaviour)
//  - "before":   refusal before output → fallback block first, fallback writes from scratch
//  - "restart":  undocumented case (fallback rewrites from scratch); defensive only
function sseFallbackBody(json, mode = "continue") {
  const ev = (type, data) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
  const full = JSON.stringify(json);
  const cut = 40;
  const fb = (i) => [
    ev("content_block_start", { index: i, content_block: { type: "fallback", from: { model: "claude-opus-5-5" }, to: { model: "claude-opus-5" }, trigger: { type: "refusal", category: null } } }),
    ev("content_block_stop", { index: i }),
  ];
  const text = (i, t) => [
    ev("content_block_start", { index: i, content_block: { type: "text", text: "" } }),
    ev("content_block_delta", { index: i, delta: { type: "text_delta", text: t } }),
    ev("content_block_stop", { index: i }),
  ];
  const blocks =
    mode === "before" ? [...fb(0), ...text(1, full)]
    : mode === "restart" ? [...text(0, full.slice(0, cut)), ...fb(1), ...text(2, full)]
    : [...text(0, full.slice(0, cut)), ...fb(1), ...text(2, full.slice(cut))];
  return [
    ev("message_start", { message: { id: "m", type: "message", role: "assistant", model: "claude-opus-5-5", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } }),
    ...blocks,
    ev("message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 9 } }),
    ev("message_stop", {}),
  ].join("");
}

const sseRoute = (body) => (r) => r.fulfill({ status: 200, headers: { "content-type": "text/event-stream" }, body });

async function analyze(page, file = path.join(FIXTURES, "floorplan.jpg")) {
  await page.setInputFiles("#in-files", file);
  await page.waitForFunction(() => !document.querySelector("#btn-run").disabled);
  await page.click("#btn-run");
}

for (const [mode, label] of [
  ["continue", "a response continued by the fallback mid-output (real streaming behaviour)"],
  ["before", "a response that switched to the fallback before output"],
  ["restart", "a response rewritten from scratch by the fallback (defensive)"],
]) {
  test(`[review 3] ${label} is parsed correctly`, async () => {
    const { page, context } = await newPage({ respond: sseRoute(sseFallbackBody(SAMPLE, mode)) });
    await analyze(page);
    await page.waitForSelector("#view-result:not([hidden]), #toast.error:not([hidden])");
    assert.equal(await page.locator("#view-result").isVisible(), true, await page.locator("#toast").textContent());
    assert.equal(await page.locator(".mat").count(), SAMPLE.materials.length);
    await context.close();
  });
}

test("[bug] piece units such as sheets round order quantity up", async () => {
  const sample = { ...SAMPLE, materials: [{ trade: "Drywall", name: "Gypsum board", spec: "1/2 in 4×8 ft", unit: "sheets", quantity: 115, waste_rate: 5, basis: "-", confidence: "high" }] };
  const { page, context } = await newPage({ respond: sseRoute(sseBody(sample)) });
  await analyze(page);
  await page.waitForSelector("#view-result:not([hidden])");
  assert.equal(await page.locator(".mat-qty b").first().textContent(), "121");
  await context.close();
});

test("[bug] rapid adds never exceed 10 files", async () => {
  const { page, context } = await newPage();
  const img = fs.readFileSync(path.join(FIXTURES, "floorplan.jpg"));
  const batch = (p) => Array.from({ length: 6 }, (_, i) => ({ name: `${p}${i}.jpg`, mimeType: "image/jpeg", buffer: img }));
  await page.setInputFiles("#in-files", batch("a"));
  await page.setInputFiles("#in-files", batch("b"));
  await page.waitForFunction(() => !document.querySelector(".file-item.loading"), null, { timeout: 30000 });
  await page.waitForTimeout(300);
  assert.ok((await page.locator(".file-item").count()) <= 10, `${await page.locator(".file-item").count()} files`);
  await context.close();
});

test("[bug] Back from a History result returns to History", async () => {
  const { page, context } = await newPage();
  await analyze(page);
  await page.waitForSelector("#view-result:not([hidden])");
  await page.click('.tab[data-tab="history"]');
  await page.click("#history-list li .h-main");
  await page.click("#btn-back");
  assert.equal(await page.locator("#view-history").isVisible(), true);
  await context.close();
});

test("[bug] CSV cells starting with =, +, @ are not run as formulas", async () => {
  const sample = { ...SAMPLE, materials: [{ ...SAMPLE.materials[0], basis: "=HYPERLINK(\"http://x\")" }] };
  const { page, context } = await newPage({ respond: sseRoute(sseBody(sample)) });
  await analyze(page);
  await page.waitForSelector("#view-result:not([hidden])");
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#btn-export")]);
  const csv = fs.readFileSync(await download.path(), "utf8");
  assert.ok(!/,"?=HYPERLINK/.test(csv), "formula left as is");
  await context.close();
});

test("[bug] a PDF without name or type is still recognised", async () => {
  const { page, context } = await newPage();
  await page.setInputFiles("#in-files", { name: "document_123", mimeType: "", buffer: Buffer.from("%PDF-1.4\n%fake\n") });
  await page.waitForFunction(() => !document.querySelector(".file-item.loading"));
  assert.equal(await page.locator(".file-item").count(), 1, await page.locator("#toast").textContent());
  await context.close();
});

test("[bug] total size over the request limit is blocked up front", async () => {
  const { page, context } = await newPage();
  const big = Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(14 * 1024 * 1024, 32)]);
  await page.setInputFiles("#in-files", [1, 2].map((i) => ({ name: `big${i}.pdf`, mimeType: "application/pdf", buffer: big })));
  await page.waitForFunction(() => !document.querySelector(".file-item.loading"), null, { timeout: 30000 });
  assert.equal(await page.locator(".file-item").count(), 1);
  assert.match(await page.locator("#toast").textContent(), /too large/);
  await context.close();
});

test("[bug] History opens even with corrupt records", async () => {
  const { page, context, errors } = await newPage();
  await page.evaluate(() => localStorage.setItem("me-en.history.v1", JSON.stringify([{ id: "1", title: "x", createdAt: 1 }, null])));
  await page.click('.tab[data-tab="history"]');
  assert.deepEqual(errors, []);
  await context.close();
});

test("[bug] only https proxy URLs are saved", async () => {
  const { page, context } = await newPage();
  await page.click('.tab[data-tab="settings"]');
  await page.fill("#set-base", "http://192.168.0.10:8080");
  await page.click("#btn-save-settings");
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("me-en.settings.v1")).baseURL), "");
  await context.close();
});

test("[improvement] images are downscaled to the server limit (~3.75 MP)", async () => {
  const { page, context, requests } = await newPage();
  await analyze(page);
  await page.waitForSelector("#view-result:not([hidden])");
  const img = requests[0].body.messages[0].content.find((b) => b.type === "image");
  const [w, h] = await page.evaluate(async (d) => {
    const i = new Image();
    i.src = `data:image/jpeg;base64,${d}`;
    await i.decode();
    return [i.naturalWidth, i.naturalHeight];
  }, img.source.data);
  assert.ok(Math.max(w, h) <= 2576 && w * h <= 4784 * 784, `${w}×${h}`);
  await context.close();
});

test("[bug] long names/specs do not overflow a 320px screen", async () => {
  const long = "아주긴자재이름이들어가는경우를시험하는문자열ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  const sample = {
    ...SAMPLE,
    base_quantities: [{ item: long, value: 123456.78, unit: "㎡", basis: long }],
    materials: [{ trade: long, name: long, spec: long, unit: "ton", quantity: 12345.6, waste_rate: 3, basis: long, confidence: "low" }],
    assumptions: [long], warnings: [long], missing_info: [long],
  };
  const { page, context } = await newPage({ respond: sseRoute(sseBody(sample)) });
  await page.setViewportSize({ width: 320, height: 640 });
  await analyze(page);
  await page.waitForSelector("#view-result:not([hidden])");
  for (const seg of ["materials", "base", "notes"]) {
    await page.click(`[data-seg="${seg}"]`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320, `${seg} tab overflows horizontally`);
  }
  await context.close();
});

// ---------- review 2 ----------

test("[review 2] CSV expressions starting with - (-1+2) are not run as formulas", async () => {
  const sample = { ...SAMPLE, materials: [{ ...SAMPLE.materials[0], spec: "-1+2", basis: "-5" }] };
  const { page, context } = await newPage({ respond: sseRoute(sseBody(sample)) });
  await analyze(page);
  await page.waitForSelector("#view-result:not([hidden])");
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#btn-export")]);
  const csv = fs.readFileSync(await download.path(), "utf8");
  assert.ok(csv.includes(",'-1+2,"), "-1+2 left as a formula");
  assert.ok(/,-5\r?\n|,-5$/m.test(csv), "number -5 must stay as is");
  await context.close();
});

test("[review 2] two quick picks never exceed the total size limit", async () => {
  const { page, context } = await newPage();
  const big = Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(14 * 1024 * 1024, 32)]);
  // second pick arrives before the first file is prepared
  await page.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const input = document.getElementById("in-files");
    for (const n of [1, 2]) {
      const dt = new DataTransfer();
      dt.items.add(new File([bytes], `big${n}.pdf`, { type: "application/pdf" }));
      input.files = dt.files;
      input.dispatchEvent(new Event("change"));
    }
  }, big.toString("base64"));
  await page.waitForFunction(() => !document.querySelector(".file-item.loading"), null, { timeout: 30000 });
  assert.equal(await page.locator(".file-item").count(), 1);
  await context.close();
});

test("[review 2] negative or zero height/storeys are not sent", async () => {
  const { page, context, requests } = await newPage();
  await page.fill("#opt-height", "-3");
  await page.fill("#opt-floors", "0");
  await analyze(page);
  await page.waitForSelector("#view-result:not([hidden])");
  const text = requests[0].body.messages[0].content.at(-1).text;
  assert.match(text, /Floor-to-floor height: read from drawings or assume/);
  assert.match(text, /Number of storeys: read from drawings or assume/);
  await context.close();
});

test("[review 2] HEIC photos explain why and how to fix", async () => {
  const { page, context } = await newPage();
  await page.setInputFiles("#in-files", { name: "IMG_0001.HEIC", mimeType: "image/heic", buffer: Buffer.from("....ftypheic....") });
  await page.waitForFunction(() => !document.querySelector(".file-item.loading"));
  assert.match(await page.locator("#toast").textContent(), /HEIC/);
  await context.close();
});

test("[review 2] API key field disables autocorrect and learning", async () => {
  const { page, context } = await newPage();
  for (const id of ["set-key", "set-base"]) {
    const attrs = await page.evaluate((i) => {
      const el = document.getElementById(i);
      return [el.getAttribute("autocapitalize"), el.getAttribute("autocorrect"), el.getAttribute("spellcheck")];
    }, id);
    assert.deepEqual(attrs, ["off", "off", "false"], id);
  }
  await context.close();
});

test("[review 2] CSP blocks injected scripts", async () => {
  const { page, context, errors } = await newPage();
  await page.evaluate(() => {
    document.body.insertAdjacentHTML("beforeend", '<img src="x" onerror="window.__pwned = 1">');
  });
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.__pwned), undefined);
  // the normal flow must not be blocked by the policy
  await analyze(page);
  await page.waitForSelector("#view-result:not([hidden])");
  assert.deepEqual(errors, []);
  await context.close();
});

test("[review 2] keeps the screen on during analysis and restores it after", async () => {
  const { page, context } = await newPage();
  await page.evaluate(() => {
    window.__calls = [];
    window.AndroidBridge = { shareFile() {}, keepScreenOn: (on) => window.__calls.push(on) };
  });
  await analyze(page);
  await page.waitForSelector("#view-result:not([hidden])");
  assert.deepEqual(await page.evaluate(() => window.__calls), [true, false]);
  await context.close();
});

test("[review 2] second analysis timer starts at 0s", async () => {
  let n = 0;
  const { page, context } = await newPage({
    respond: async (r) => {
      n++;
      if (n === 1) {
        await new Promise((res) => setTimeout(res, 2200));
        return r.fulfill({ status: 200, headers: { "content-type": "text/event-stream" }, body: sseBody(SAMPLE) });
      }
      // the second one never responds
    },
  });
  await analyze(page);
  await page.waitForSelector("#view-result:not([hidden])");
  await page.click("#btn-back");
  await page.click("#btn-run");
  assert.equal(await page.locator("#ov-time").textContent(), "0s");
  await page.click("#btn-cancel");
  await context.close();
});

// ---------- review 3 (independent reviewer reports) ----------

test("[review 3] 'New analysis' from a History result keeps prepared drawings", async () => {
  const { page, context } = await newPage();
  await analyze(page);
  await page.waitForSelector("#view-result:not([hidden])");
  await page.click("#btn-new");
  await page.setInputFiles("#in-files", [path.join(FIXTURES, "floorplan.jpg"), path.join(FIXTURES, "structure.png")]);
  await page.waitForFunction(() => document.querySelectorAll(".file-item:not(.loading)").length === 2);
  await page.click('.tab[data-tab="history"]');
  await page.click("#history-list li .h-main");
  await page.click("#btn-new");
  assert.equal(await page.locator(".file-item").count(), 2);
  await context.close();
});

test("[review 3] with waste off, any returned waste rate counts as 0", async () => {
  const sample = { ...SAMPLE, materials: [{ ...SAMPLE.materials[0], unit: "sheets", quantity: 100, waste_rate: 5 }] };
  const { page, context } = await newPage({ respond: sseRoute(sseBody(sample)) });
  await page.uncheck("#opt-waste");
  await analyze(page);
  await page.waitForSelector("#view-result:not([hidden])");
  assert.equal(await page.locator(".mat-qty b").first().textContent(), "100");
  await context.close();
});

test("[review 3] server overload mid-analysis shows a friendly message", async () => {
  const body = sseBody(SAMPLE).split("event: content_block_stop")[0] +
    'event: error\ndata: {"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}\n\n';
  const { page, context } = await newPage({ respond: sseRoute(body) });
  await analyze(page);
  await page.waitForSelector("#toast.error:not([hidden])");
  const msg = await page.locator("#toast").textContent();
  assert.match(msg, /busy/, msg);
  await context.close();
});

test("[review 3] strips whitespace from the key and rejects non-ASCII characters", async () => {
  const { page, context } = await newPage({ apiKey: "" });
  await page.click('.tab[data-tab="settings"]');
  await page.fill("#set-key", "sk-ant-abc\n def ");
  await page.click("#btn-save-settings");
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("me-en.settings.v1")).apiKey), "sk-ant-abcdef");
  await page.fill("#set-key", "sk-ant-키값");
  await page.click("#btn-save-settings");
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("me-en.settings.v1")).apiKey), "sk-ant-abcdef");
  await page.fill("#set-base", "https://exa mple.com");
  await page.click("#btn-save-settings");
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("me-en.settings.v1")).baseURL), "");
  await context.close();
});

test("[review 3] screen readers (TalkBack) can read toasts and selection state", async () => {
  const { page, context } = await newPage();
  assert.equal(await page.getAttribute("#toast", "role"), "status");
  await page.click('[data-trade="Insulation"]');
  assert.equal(await page.getAttribute('[data-trade="Insulation"]', "aria-pressed"), "true");
  assert.equal(await page.getAttribute('[data-trade="Doors & windows"]', "aria-pressed"), "false");
  assert.equal(await page.getAttribute("#overlay", "role"), "dialog");
  // Camera and file pickers must be reachable by keyboard (switch access)
  await page.focus("#in-files");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "in-files");
  await analyze(page);
  await page.waitForSelector("#view-result:not([hidden])");
  assert.equal(await page.getAttribute('[data-seg="materials"]', "aria-selected"), "true");
  assert.equal(await page.getAttribute('[data-seg="base"]', "aria-selected"), "false");
  await context.close();
});

test("[review 3] Cancel is reachable in landscape with large fonts", async () => {
  const { page, context } = await newPage({ respond: () => {} });
  await page.setViewportSize({ width: 740, height: 330 });
  await analyze(page);
  // Simulate 200% system font (via CSSOM, since CSP blocks <style>).
  await page.evaluate(() => {
    document.querySelectorAll(".overlay-box, .overlay-box *").forEach((e) => (e.style.fontSize = "34px"));
  });
  await page.waitForSelector("#overlay:not([hidden])");
  await page.locator("#btn-cancel").scrollIntoViewIfNeeded();
  const box = await page.locator("#btn-cancel").boundingBox();
  assert.ok(box && box.y >= 0 && box.y + box.height <= 330, JSON.stringify(box));
  await page.click("#btn-cancel");
  await context.close();
});

// ---------- review 4 ----------

test("[review 4] a stream cut off midway shows a friendly message, not the raw SDK error", async () => {
  const full = sseBody(SAMPLE);
  const cut = full.slice(0, full.indexOf("event: content_block_stop")); // ends without message_stop
  const { page, context } = await newPage({ respond: sseRoute(cut) });
  await analyze(page);
  await page.waitForSelector("#toast.error:not([hidden])");
  const msg = await page.locator("#toast").textContent();
  assert.match(msg, /connection/i, msg);
  assert.doesNotMatch(msg, /stream ended|request ended|without sending|failed to fetch|Unexpected event/i, msg); // friendly text, not the raw SDK error
  await context.close();
});

test("[review 4] network loss mid-analysis (Wi-Fi to LTE etc.) shows a friendly message", async () => {
  const { page, context } = await newPage();
  // Receive a few chunks, then fail with a network error.
  await page.evaluate(() => {
    const orig = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const res = await orig(input, init);
      if (!String(input?.url ?? input).includes("anthropic")) return res;
      const reader = res.body.getReader();
      let n = 0;
      const body = new ReadableStream({
        async pull(c) {
          // The fake response is one chunk, so pass the first half and cut.
          if (n++ > 0) return c.error(new TypeError("network error"));
          const { value } = await reader.read();
          c.enqueue(value.slice(0, Math.floor(value.length / 2)));
        },
      });
      return new Response(body, { status: res.status, headers: res.headers });
    };
  });
  await analyze(page);
  await page.waitForSelector("#toast.error:not([hidden])");
  const msg = await page.locator("#toast").textContent();
  assert.match(msg, /connection/i, msg);
  assert.doesNotMatch(msg, /stream ended|request ended|without sending|failed to fetch|Unexpected event/i, msg); // friendly text, not the raw SDK error
  await context.close();
});

test("[review 4] focus moves to Cancel when the progress dialog opens (screen readers)", async () => {
  const { page, context } = await newPage({ respond: () => new Promise(() => {}) });
  await analyze(page);
  await page.waitForSelector("#overlay:not([hidden])");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "btn-cancel");
  await context.close();
});

test("[review 4] malformed results (missing fields, null items) never break the UI", async () => {
  const bad = { ...SAMPLE, materials: [null, { trade: "Concrete", name: "Ready-mix", quantity: 3 }], warnings: ["Warning", 3], base_quantities: [null] };
  const { page, context, errors } = await newPage({ respond: sseRoute(sseBody(bad)) });
  await analyze(page);
  await page.waitForSelector("#view-result:not([hidden])");
  assert.equal(await page.locator(".mat").count(), 1);
  assert.deepEqual(errors, []);
  await context.close();
});

// ---------- backup: phone app <-> website ----------

test("[sync] backup exported on one device imports on another (no API key in the file)", async () => {
  // device A: make one analysis, export the backup
  const a = await newPage({ apiKey: "sk-ant-secret-A" });
  await analyze(a.page);
  await a.page.waitForSelector("#view-result:not([hidden])");
  await a.page.click('.tab[data-tab="settings"]');
  const [download] = await Promise.all([a.page.waitForEvent("download"), a.page.click("#btn-backup-export")]);
  assert.match(download.suggestedFilename(), /^material_estimator_backup_\d{8}_\d{4}\.json$/);
  const text = fs.readFileSync(await download.path(), "utf8");
  assert.ok(!text.includes("sk-ant-secret-A"), "API key must not be in the backup");
  const backup = JSON.parse(text);
  assert.equal(backup.app, "plan-material-estimator");
  assert.equal(backup.history.length, 1);
  await a.context.close();

  // device B (empty): import it, the record shows up and opens
  const b = await newPage({ apiKey: "sk-ant-key-B" });
  await b.page.click('.tab[data-tab="settings"]');
  await b.page.setInputFiles("#in-backup", { name: "backup.json", mimeType: "application/json", buffer: Buffer.from(text) });
  await b.page.waitForFunction(() => /Imported: 1 added/.test(document.querySelector("#toast").textContent));
  assert.equal(await b.page.evaluate(() => JSON.parse(localStorage.getItem("me-en.settings.v1")).apiKey), "sk-ant-key-B", "own key kept");
  await b.page.click('.tab[data-tab="history"]');
  assert.equal(await b.page.locator("#history-list li").count(), 1);
  await b.page.click("#history-list li .h-main");
  assert.equal(await b.page.locator(".mat").count(), 4);

  // importing the same file again adds nothing
  await b.page.click('.tab[data-tab="settings"]');
  await b.page.setInputFiles("#in-backup", { name: "backup.json", mimeType: "application/json", buffer: Buffer.from(text) });
  await b.page.waitForFunction(() => /already here/.test(document.querySelector("#toast").textContent));
  assert.equal(await b.page.evaluate(() => JSON.parse(localStorage.getItem("me-en.history.v1")).length), 1);
  assert.deepEqual(b.errors, []);
  await b.context.close();
});

test("[sync] merging keeps both devices' records, newest first, and the newer copy of the same record", async () => {
  const { page, context } = await newPage();
  const rec = (id, t, title) => ({ id, title, createdAt: t, thumb: "", fileNames: ["a.pdf"], options: {}, result: SAMPLE });
  await page.evaluate((list) => localStorage.setItem("me-en.history.v1", JSON.stringify(list)), [rec("same", 100, "old copy"), rec("mine", 200, "mine")]);
  const file = { app: "plan-material-estimator", version: 1, exportedAt: 1, history: [rec("same", 300, "new copy"), rec("theirs", 150, "theirs")] };
  await page.click('.tab[data-tab="settings"]');
  await page.setInputFiles("#in-backup", { name: "b.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(file)) });
  await page.waitForFunction(() => /Imported: 1 added, 1 updated/.test(document.querySelector("#toast").textContent));
  const titles = await page.evaluate(() => JSON.parse(localStorage.getItem("me-en.history.v1")).map((h) => h.title));
  assert.deepEqual(titles, ["new copy", "mine", "theirs"]);
  await context.close();
});

test("[sync] wrong or corrupt files are refused with a clear message and change nothing", async () => {
  const { page, context, errors } = await newPage();
  await page.click('.tab[data-tab="settings"]');
  const cases = [
    ["not json", /not a backup/],
    [JSON.stringify({ hello: 1 }), /not a backup/],
    [JSON.stringify({ app: "plan-material-estimator", version: 9, history: [] }), /newer version/],
    [JSON.stringify({ app: "plan-material-estimator", version: 1, history: [null, { id: 3 }] }), /no records/],
  ];
  for (const [body, re] of cases) {
    await page.evaluate(() => (document.querySelector("#toast").textContent = ""));
    await page.setInputFiles("#in-backup", { name: "x.json", mimeType: "application/json", buffer: Buffer.from(body) });
    await page.waitForFunction(() => document.querySelector("#toast").textContent.length > 0);
    assert.match(await page.locator("#toast").textContent(), re);
  }
  assert.equal(await page.evaluate(() => localStorage.getItem("me-en.history.v1")), null);

  // malformed fields inside a record do not break the screen; script-like thumbnails are dropped
  const bad = { id: "x", title: 5, createdAt: "soon", thumb: "javascript:alert(1)", fileNames: ["a", 7], result: { materials: [{ name: "<img src=x onerror=alert(1)>" }] } };
  await page.setInputFiles("#in-backup", { name: "x.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ app: "plan-material-estimator", version: 1, history: [bad] })) });
  await page.waitForFunction(() => /1 added/.test(document.querySelector("#toast").textContent));
  await page.click('.tab[data-tab="history"]');
  assert.equal(await page.locator("#history-list img").getAttribute("src"), "");
  await page.click("#history-list li .h-main");
  assert.equal(await page.locator(".mat-name").textContent(), "<img src=x onerror=alert(1)>");
  assert.deepEqual(errors, []);
  await context.close();
});

test("[sync] exporting with no history explains why", async () => {
  const { page, context } = await newPage();
  await page.click('.tab[data-tab="settings"]');
  await page.click("#btn-backup-export");
  assert.match(await page.locator("#toast").textContent(), /No history/);
  await context.close();
});

// ---------- example ----------
test("[example] opens without a key, says when it was analyzed, and is never sent or saved", async () => {
  const { page, context, errors, requests } = await newPage({ apiKey: "" });
  await page.setInputFiles("#in-files", path.join(FIXTURES, "structure.png"));
  await page.waitForSelector(".file-item:not(.loading)");
  await page.click("#btn-sample");
  assert.equal(await page.textContent("#title"), "Example Take-off");
  assert.match(await page.innerText("#sample-note"), /real AI analysis[\s\S]*December 31, 2026/);
  assert.match(await page.innerText("#res-disclaimer"), /fictional building/);
  await page.waitForFunction(() => document.getElementById("plan-img").naturalWidth > 0);
  await page.click("#btn-plan");
  assert.ok(await page.evaluate(() => document.getElementById("plan").scrollWidth > 1000));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "page itself must not scroll sideways");

  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#btn-export")]);
  assert.equal(download.suggestedFilename(), "material_estimate_example.csv");
  const csv = fs.readFileSync(await download.path(), "utf8");
  // Same numbers and wording as the file the app exported after the real analysis (only the title and last line differ).
  const real = fs.readFileSync(path.resolve(here, "../../../marketing/estimator-reel/sample-plan/ai-result-2026-12-31.csv"), "utf8");
  const body = (s) => s.split(/\r?\n/).slice(1).filter((l) => !l.startsWith("* "));
  assert.deepEqual(body(csv), body(real));

  await page.click("#btn-new");
  assert.equal(await page.locator(".file-item").count(), 1, "the user's own drawing is kept");
  assert.equal(await page.evaluate(() => localStorage.getItem("me-en.history.v1")), null);
  assert.equal(requests.length, 0);
  assert.deepEqual(errors, []);
  await context.close();
});

test("[example] the AI's quantities are within 5% of the answer key", () => {
  const { materials } = JSON.parse(fs.readFileSync(path.resolve(here, "../src/sample-result.json"), "utf8"));
  const net = (name) => materials.find((m) => m.name === name).quantity;
  const key = fs.readFileSync(path.resolve(here, "../../../marketing/estimator-reel/sample-plan/answer-key.md"), "utf8");
  const find = (re) => Number(re.exec(key)[1].replace(",", ""));
  for (const [name, got, want] of [
    ["concrete", materials[0].quantity, find(/\*\*([\d.]+) cu yd/)],
    ["gypsum board", net("Gypsum board, regular") * 32, find(/일반 석고보드 \| \*\*([\d,]+)/)],
    ["MR gypsum board", net("Gypsum board, moisture-resistant") * 32, find(/방습 석고보드 \| \*\*([\d,]+)/)],
    ["insulation", net("Exterior wall batt insulation"), find(/단열재 \| (\d+) sq ft/)],
  ])
    assert.ok(Math.abs(got / want - 1) <= 0.05, `${name}: ${got} vs ${want}`);
});

test("long drawing descriptions give a short title", async () => {
  const { building_use, drawing_type } = JSON.parse(fs.readFileSync(path.resolve(here, "../src/sample-result.json"), "utf8")).drawing;
  const wordy = { ...SAMPLE, drawing: { ...SAMPLE.drawing, building_use, drawing_type } };
  const { page, context } = await newPage({ respond: (r) => r.fulfill({ status: 200, headers: { "content-type": "text/event-stream" }, body: sseBody(wordy) }) });
  await page.setInputFiles("#in-files", path.join(FIXTURES, "structure.png"));
  await page.waitForFunction(() => !document.getElementById("btn-run").disabled);
  await page.click("#btn-run");
  await page.waitForSelector("#view-result:not([hidden])");
  assert.equal(await page.textContent("#res-summary h2"), "Residential cabin Architectural floor plan");
  await context.close();
});

test("[example] a real result after the example shows no example label", async () => {
  const { page, context } = await newPage();
  await page.click("#btn-sample");
  await page.click("#btn-back");
  await page.setInputFiles("#in-files", path.join(FIXTURES, "structure.png"));
  await page.waitForFunction(() => !document.getElementById("btn-run").disabled);
  await page.click("#btn-run");
  await page.waitForSelector("#view-result:not([hidden])");
  assert.equal(await page.isVisible("#sample-note"), false);
  assert.equal(await page.textContent("#title"), "Take-off Result");
  assert.match(await page.innerText("#res-disclaimer"), /calculated by AI/);
  assert.equal(await page.textContent("#btn-new"), "New analysis");
  await context.close();
});

test("a low credit balance (HTTP 400) points to billing, not the file", async () => {
  const { page, context } = await newPage({
    respond: (r) =>
      r.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits." } }),
      }),
  });
  await page.setInputFiles("#in-files", path.join(FIXTURES, "floorplan.jpg"));
  await page.waitForFunction(() => document.querySelector(".file-item:not(.loading)"));
  await page.click("#btn-run");
  await page.waitForFunction(() => document.querySelector("#toast.error:not([hidden])"));
  const msg = await page.locator("#toast").textContent();
  assert.match(msg, /credit balance is too low\. Check billing/);
  assert.ok(!msg.includes("too large"), msg);
  assert.equal(await page.locator(".file-item").count(), 1);
  await context.close();
});
