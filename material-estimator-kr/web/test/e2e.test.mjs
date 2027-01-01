// 화면 전체 흐름 테스트: 실제 앱 번들(app.js)을 브라우저에 띄우고,
// Anthropic API 는 가짜 스트리밍 응답으로 대신합니다. (API 키·비용 없이 실행)
//   npm run build && npm test
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

// Playwright 는 전역 설치본을 씁니다(npm i -g playwright && npx playwright install chromium).
const { chromium } = createRequire(import.meta.url)("playwright");

const here = path.dirname(fileURLToPath(import.meta.url));
const WWW = path.resolve(here, "../../site");
const FIXTURES = path.resolve(here, "fixtures");

const SAMPLE = {
  drawing: {
    drawing_type: "구조평면도",
    building_use: "단독주택",
    structure_type: "철근콘크리트 벽식",
    scale: "표기 없음",
    overall_dimensions: "14,700 × 7,200 mm",
    summary: "fck 24MPa, 슬래브 210mm, 벽 200mm인 철근콘크리트 구조평면도입니다.",
  },
  base_quantities: [
    { item: "슬래브 면적", value: 98.04, unit: "㎡", basis: "(14.7+0.5)×6.0 + 5.8×1.2" },
    { item: "외벽 길이", value: 43.8, unit: "m", basis: "14.7+7.2+5.8+1.2+8.9+6.0" },
  ],
  materials: [
    { trade: "골조", name: "레미콘", spec: "25-24-150", unit: "㎥", quantity: 56.5, waste_rate: 1, basis: "슬래브 19.1 + 벽 33 + 보 4 + SS1 0.45", confidence: "medium" },
    { trade: "골조", name: "이형철근", spec: "SD400 D10", unit: "ton", quantity: 3.98, waste_rate: 3, basis: "슬래브 1.27 + 벽 2.23 + 보 0.5", confidence: "low" },
    { trade: "골조", name: "합판 거푸집", spec: "12mm, 3회 전용", unit: "㎡", quantity: 452, waste_rate: 0, basis: "슬래브 94 + 벽 330 + 보 28", confidence: "medium" },
    { trade: "단열", name: "압출법 단열재 <b>", spec: "100mm", unit: "㎡", quantity: 100, waste_rate: 10, basis: "외벽 43.8×2.79 − 개구부 22", confidence: "low" },
  ],
  assumptions: ["층고 3.0m로 가정"],
  warnings: ["상단 큰 개구부 치수는 판독 불가"],
  missing_info: ["기초평면도", "벽 배근표"],
  accuracy_note: "레미콘 ±10%, 철근 ±25% 수준",
};

/** Anthropic Messages 스트리밍(SSE) 응답 흉내 */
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

test("도면을 올리면 요청을 보내고 결과·CSV·기록을 보여준다", async () => {
  const { page, context, errors, requests } = await newPage();
  const btn = page.locator("#btn-run");
  assert.equal(await btn.isDisabled(), true, "파일이 없으면 버튼이 비활성");

  await page.setInputFiles("#in-files", [path.join(FIXTURES, "floorplan.jpg"), path.join(FIXTURES, "structure.png")]);
  await page.waitForFunction(() => document.querySelectorAll(".file-item:not(.loading)").length === 2);
  assert.equal(await btn.isDisabled(), false);

  await page.click('[data-trade="기초·골조"]');
  await page.fill("#opt-height", "3.0");
  await btn.click();
  await page.waitForSelector("#view-result:not([hidden])", { timeout: 15000 });

  // 요청 내용 확인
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
  assert.match(userText, /기초·골조/);
  assert.match(userText, /층고: 3\.0 m/);

  // 결과 화면
  const mats = page.locator(".mat");
  assert.equal(await mats.count(), 4);
  const first = await mats.first().locator(".mat-qty b").textContent();
  assert.equal(first, "57.07"); // 56.5 × 1.01
  assert.equal(await page.locator(".mat-name", { hasText: "압출법 단열재 <b>" }).count(), 1, "모델 출력은 글자 그대로 표시(HTML 해석 안 함)");
  await mats.first().locator("[data-basis]").click();
  assert.equal(await mats.first().locator(".basis").isVisible(), true);
  await page.click('[data-seg="notes"]');
  assert.match(await page.locator("#seg-notes").textContent(), /벽 배근표/);
  await page.screenshot({ path: path.join(os.tmpdir(), "me-result.png"), fullPage: true });

  // CSV 저장
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#btn-export")]);
  const csv = fs.readFileSync(await download.path(), "utf8");
  assert.ok(csv.startsWith("﻿"), "엑셀용 BOM");
  assert.match(csv, /레미콘,25-24-150,㎥,56\.5,1,57\.07,기준값 적용/);
  assert.match(download.suggestedFilename(), /^material_estimate_\d{8}_\d{4}\.csv$/);

  // 기록
  await page.click('.tab[data-tab="history"]');
  assert.equal(await page.locator("#history-list li").count(), 1);
  await page.click("#history-list li");
  assert.equal(await page.locator("#view-result").isVisible(), true);

  // 뒤로가기(Android 버튼과 같은 동작): 결과 → 기록 → 분석 첫 화면 → 앱 종료
  assert.equal(await page.evaluate(() => window.__onBack()), true);
  assert.equal(await page.locator("#view-history").isVisible(), true);
  assert.equal(await page.evaluate(() => window.__onBack()), true);
  assert.equal(await page.locator("#view-new").isVisible(), true);
  assert.equal(await page.evaluate(() => window.__onBack()), false, "첫 화면에서는 앱 종료로 넘김");

  assert.deepEqual(errors, []);
  await context.close();
});

test("API 키가 틀리면 알기 쉬운 오류를 보여준다", async () => {
  const { page, context } = await newPage({
    respond: (r) => r.fulfill({ status: 401, headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } }) }),
  });
  await page.setInputFiles("#in-files", path.join(FIXTURES, "floorplan.jpg"));
  await page.waitForFunction(() => !document.querySelector("#btn-run").disabled);
  await page.click("#btn-run");
  await page.waitForSelector("#toast.error:not([hidden])");
  assert.match(await page.locator("#toast").textContent(), /API 키가 올바르지 않습니다/);
  assert.equal(await page.locator("#overlay").isHidden(), true);
  await context.close();
});

test("키가 없으면 설정 화면으로 안내하고, 저장하면 유지된다", async () => {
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

test("분석 중 취소할 수 있다", async () => {
  const { page, context } = await newPage({ respond: () => new Promise(() => {}) }); // 응답 없음
  await page.setInputFiles("#in-files", path.join(FIXTURES, "floorplan.jpg"));
  await page.waitForFunction(() => !document.querySelector("#btn-run").disabled);
  await page.click("#btn-run");
  await page.waitForSelector("#overlay:not([hidden])");
  await page.click("#btn-cancel");
  await page.waitForSelector("#overlay", { state: "hidden" });
  assert.match(await page.locator("#toast").textContent(), /취소/);
  await context.close();
});

// ---------------------------------------------------------------------------
// 검수에서 찾은 버그 재현 테스트
// ---------------------------------------------------------------------------

/** 첫 모델이 중간에 거절하고 대체 모델이 이어서 답한 스트림 */
// 대체 모델(fallback) 응답 흉내. 공식 문서(Refusals and fallback → Streaming):
//  - "continue": 출력 도중 거절 → 대체 모델이 앞 모델의 글에 "이어서" 씀 (스트리밍의 실제 동작)
//  - "before":   출력 전 거절 → fallback 블록이 맨 앞, 대체 모델이 처음부터 씀
//  - "restart":  문서에 없는 경우(대체 모델이 처음부터 다시 씀). 방어용으로만 확인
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
  ["continue", "출력 도중 대체 모델이 이어서 쓴 응답(실제 스트리밍 동작)"],
  ["before", "출력 전에 대체 모델로 넘어간 응답"],
  ["restart", "대체 모델이 처음부터 다시 쓴 응답(방어용)"],
]) {
  test(`[3차] ${label}도 결과를 정확히 읽는다`, async () => {
    const { page, context } = await newPage({ respond: sseRoute(sseFallbackBody(SAMPLE, mode)) });
    await analyze(page);
    await page.waitForSelector("#view-result:not([hidden]), #toast.error:not([hidden])");
    assert.equal(await page.locator("#view-result").isVisible(), true, await page.locator("#toast").textContent());
    assert.equal(await page.locator(".mat").count(), SAMPLE.materials.length);
    await context.close();
  });
}

test("[버그] 장·개·본 같은 낱개 단위는 소요 수량을 올림한다", async () => {
  const sample = { ...SAMPLE, materials: [{ trade: "내장", name: "석고보드", spec: "9.5T 900×1800", unit: "장", quantity: 115, waste_rate: 5, basis: "-", confidence: "high" }] };
  const { page, context } = await newPage({ respond: sseRoute(sseBody(sample)) });
  await analyze(page);
  await page.waitForSelector("#view-result:not([hidden])");
  assert.equal(await page.locator(".mat-qty b").first().textContent(), "121");
  await context.close();
});

test("[버그] 파일을 연달아 추가해도 최대 10개를 넘지 않는다", async () => {
  const { page, context } = await newPage();
  const img = fs.readFileSync(path.join(FIXTURES, "floorplan.jpg"));
  const batch = (p) => Array.from({ length: 6 }, (_, i) => ({ name: `${p}${i}.jpg`, mimeType: "image/jpeg", buffer: img }));
  await page.setInputFiles("#in-files", batch("a"));
  await page.setInputFiles("#in-files", batch("b"));
  await page.waitForFunction(() => !document.querySelector(".file-item.loading"), null, { timeout: 30000 });
  await page.waitForTimeout(300);
  assert.ok((await page.locator(".file-item").count()) <= 10, `${await page.locator(".file-item").count()}개`);
  await context.close();
});

test("[버그] 기록에서 연 결과는 뒤로가기 시 기록으로 돌아간다", async () => {
  const { page, context } = await newPage();
  await analyze(page);
  await page.waitForSelector("#view-result:not([hidden])");
  await page.click('.tab[data-tab="history"]');
  await page.click("#history-list li .h-main");
  await page.click("#btn-back");
  assert.equal(await page.locator("#view-history").isVisible(), true);
  await context.close();
});

test("[버그] CSV 에서 =, +, @ 로 시작하는 글자는 수식으로 실행되지 않게 한다", async () => {
  const sample = { ...SAMPLE, materials: [{ ...SAMPLE.materials[0], basis: "=HYPERLINK(\"http://x\")" }] };
  const { page, context } = await newPage({ respond: sseRoute(sseBody(sample)) });
  await analyze(page);
  await page.waitForSelector("#view-result:not([hidden])");
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#btn-export")]);
  const csv = fs.readFileSync(await download.path(), "utf8");
  assert.ok(!/,"?=HYPERLINK/.test(csv), "수식이 그대로 들어감");
  await context.close();
});

test("[버그] 확장자·형식 정보가 없는 PDF 도 PDF 로 인식한다", async () => {
  const { page, context } = await newPage();
  await page.setInputFiles("#in-files", { name: "document_123", mimeType: "", buffer: Buffer.from("%PDF-1.4\n%fake\n") });
  await page.waitForFunction(() => !document.querySelector(".file-item.loading"));
  assert.equal(await page.locator(".file-item").count(), 1, await page.locator("#toast").textContent());
  await context.close();
});

test("[버그] 전체 용량이 요청 한도를 넘으면 미리 막는다", async () => {
  const { page, context } = await newPage();
  const big = Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(14 * 1024 * 1024, 32)]);
  await page.setInputFiles("#in-files", [1, 2].map((i) => ({ name: `big${i}.pdf`, mimeType: "application/pdf", buffer: big })));
  await page.waitForFunction(() => !document.querySelector(".file-item.loading"), null, { timeout: 30000 });
  assert.equal(await page.locator(".file-item").count(), 1);
  assert.match(await page.locator("#toast").textContent(), /용량/);
  await context.close();
});

test("[버그] 깨진 기록이 있어도 기록 화면이 열린다", async () => {
  const { page, context, errors } = await newPage();
  await page.evaluate(() => localStorage.setItem("me-kr.history.v1", JSON.stringify([{ id: "1", title: "x", createdAt: 1 }, null])));
  await page.click('.tab[data-tab="history"]');
  assert.deepEqual(errors, []);
  await context.close();
});

test("[버그] 중계 서버 주소는 https 만 저장한다", async () => {
  const { page, context } = await newPage();
  await page.click('.tab[data-tab="settings"]');
  await page.fill("#set-base", "http://192.168.0.10:8080");
  await page.click("#btn-save-settings");
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("me-en.settings.v1")).baseURL), "");
  await context.close();
});

test("[개선] 이미지는 서버 처리 한도(약 375만 화소) 안으로 줄여 보낸다", async () => {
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

test("[버그] 좁은 화면(320px)에서 긴 자재명·규격이 있어도 가로로 넘치지 않는다", async () => {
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
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320, `${seg} 탭이 가로로 넘침`);
  }
  await context.close();
});

// ---------- 2차 검수 ----------

test("[2차] CSV 에서 -로 시작하는 계산식(-1+2)도 수식으로 실행되지 않는다", async () => {
  const sample = { ...SAMPLE, materials: [{ ...SAMPLE.materials[0], spec: "-1+2", basis: "-5" }] };
  const { page, context } = await newPage({ respond: sseRoute(sseBody(sample)) });
  await analyze(page);
  await page.waitForSelector("#view-result:not([hidden])");
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#btn-export")]);
  const csv = fs.readFileSync(await download.path(), "utf8");
  assert.ok(csv.includes(",'-1+2,"), "-1+2 가 수식으로 남음");
  assert.ok(/,-5(,|\r?\n|$)/m.test(csv), "숫자 -5 는 그대로 둬야 함");
  await context.close();
});

test("[2차] 파일을 연달아 두 번 골라도 전체 용량 한도를 넘지 않는다", async () => {
  const { page, context } = await newPage();
  const big = Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(14 * 1024 * 1024, 32)]);
  // 두 번째 선택이 첫 번째 파일 준비가 끝나기 전에 들어오는 상황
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

test("[2차] 층고·층수에 음수나 0을 넣으면 보내지 않는다", async () => {
  const { page, context, requests } = await newPage();
  await page.fill("#opt-height", "-3");
  await page.fill("#opt-floors", "0");
  await analyze(page);
  await page.waitForSelector("#view-result:not([hidden])");
  const text = requests[0].body.messages[0].content.at(-1).text;
  assert.match(text, /층고: 도면에서 읽거나 가정/);
  assert.match(text, /층수: 도면에서 읽거나 가정/);
  await context.close();
});

test("[2차] HEIC 사진은 이유와 해결 방법을 알려준다", async () => {
  const { page, context } = await newPage();
  await page.setInputFiles("#in-files", { name: "IMG_0001.HEIC", mimeType: "image/heic", buffer: Buffer.from("....ftypheic....") });
  await page.waitForFunction(() => !document.querySelector(".file-item.loading"));
  assert.match(await page.locator("#toast").textContent(), /HEIC/);
  await context.close();
});

test("[2차] API 키 입력칸은 키보드 자동 수정·학습을 끈다", async () => {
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

test("[2차] 보안 정책(CSP)으로 끼어든 스크립트는 실행되지 않는다", async () => {
  const { page, context, errors } = await newPage();
  await page.evaluate(() => {
    document.body.insertAdjacentHTML("beforeend", '<img src="x" onerror="window.__pwned = 1">');
  });
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.__pwned), undefined);
  // 정상 흐름은 정책에 막히지 않아야 함
  await analyze(page);
  await page.waitForSelector("#view-result:not([hidden])");
  assert.deepEqual(errors, []);
  await context.close();
});

test("[2차] 분석하는 동안 화면이 꺼지지 않게 하고, 끝나면 되돌린다", async () => {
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

test("[2차] 두 번째 분석은 경과 시간이 0초부터 시작한다", async () => {
  let n = 0;
  const { page, context } = await newPage({
    respond: async (r) => {
      n++;
      if (n === 1) {
        await new Promise((res) => setTimeout(res, 2200));
        return r.fulfill({ status: 200, headers: { "content-type": "text/event-stream" }, body: sseBody(SAMPLE) });
      }
      // 두 번째는 응답하지 않고 대기
    },
  });
  await analyze(page);
  await page.waitForSelector("#view-result:not([hidden])");
  await page.click("#btn-back");
  await page.click("#btn-run");
  assert.equal(await page.locator("#ov-time").textContent(), "0초");
  await page.click("#btn-cancel");
  await context.close();
});

// ---------- 3차 검수(독립 검수자 보고 재현) ----------

test("[3차] 기록에서 연 결과의 '새 분석'은 입력 화면에 준비해 둔 도면을 지우지 않는다", async () => {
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

test("[3차] 할증을 끄면 응답에 할증률이 와도 0으로 계산한다", async () => {
  const sample = { ...SAMPLE, materials: [{ ...SAMPLE.materials[0], unit: "장", quantity: 100, waste_rate: 5 }] };
  const { page, context } = await newPage({ respond: sseRoute(sseBody(sample)) });
  await page.uncheck("#opt-waste");
  await analyze(page);
  await page.waitForSelector("#view-result:not([hidden])");
  assert.equal(await page.locator(".mat-qty b").first().textContent(), "100");
  await context.close();
});

test("[3차] 분석 도중 서버 과부하 오류는 한국어로 안내한다", async () => {
  const body = sseBody(SAMPLE).split("event: content_block_stop")[0] +
    'event: error\ndata: {"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}\n\n';
  const { page, context } = await newPage({ respond: sseRoute(body) });
  await analyze(page);
  await page.waitForSelector("#toast.error:not([hidden])");
  const msg = await page.locator("#toast").textContent();
  assert.match(msg, /혼잡/, msg);
  await context.close();
});

test("[3차] API 키에 섞인 줄바꿈·공백은 지우고, 한글 등 잘못된 글자는 저장하지 않는다", async () => {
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

test("[3차] 화면 낭독기(TalkBack)가 알림·선택 상태를 읽을 수 있다", async () => {
  const { page, context } = await newPage();
  assert.equal(await page.getAttribute("#toast", "role"), "status");
  await page.click('[data-trade="단열"]');
  assert.equal(await page.getAttribute('[data-trade="단열"]', "aria-pressed"), "true");
  assert.equal(await page.getAttribute('[data-trade="창호"]', "aria-pressed"), "false");
  assert.equal(await page.getAttribute("#overlay", "role"), "dialog");
  // 촬영·파일 선택은 키보드(스위치)로도 누를 수 있어야 함
  await page.focus("#in-files");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "in-files");
  await analyze(page);
  await page.waitForSelector("#view-result:not([hidden])");
  assert.equal(await page.getAttribute('[data-seg="materials"]', "aria-selected"), "true");
  assert.equal(await page.getAttribute('[data-seg="base"]', "aria-selected"), "false");
  await context.close();
});

test("[3차] 가로 화면·큰 글꼴에서도 분석 취소 버튼까지 스크롤할 수 있다", async () => {
  const { page, context } = await newPage({ respond: () => {} });
  await page.setViewportSize({ width: 740, height: 330 });
  await analyze(page);
  // 시스템 글꼴 200% 를 흉내 냅니다(CSP 때문에 <style> 대신 CSSOM 으로 지정).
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

// ---------- 4차 검수(직접 2차) ----------

test("[4차] 응답이 중간에 끊기면(연결 종료) 영어 오류 대신 한국어로 안내한다", async () => {
  const full = sseBody(SAMPLE);
  const cut = full.slice(0, full.indexOf("event: content_block_stop")); // message_stop 없이 끝남
  const { page, context } = await newPage({ respond: sseRoute(cut) });
  await analyze(page);
  await page.waitForSelector("#toast.error:not([hidden])");
  const msg = await page.locator("#toast").textContent();
  assert.match(msg, /연결/, msg);
  assert.doesNotMatch(msg, /[A-Za-z]{4,}/, msg);
  await context.close();
});

test("[4차] 분석 도중 네트워크가 끊기면(와이파이→LTE 전환 등) 한국어로 안내한다", async () => {
  const { page, context } = await newPage();
  // 응답 본문을 몇 조각 받은 뒤 네트워크 오류로 끊습니다.
  await page.evaluate(() => {
    const orig = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const res = await orig(input, init);
      if (!String(input?.url ?? input).includes("anthropic")) return res;
      const reader = res.body.getReader();
      let n = 0;
      const body = new ReadableStream({
        async pull(c) {
          // 가짜 응답은 한 덩어리로 오므로 앞 절반만 넘기고 끊습니다.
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
  assert.match(msg, /연결/, msg);
  assert.doesNotMatch(msg, /[A-Za-z]{4,}/, msg);
  await context.close();
});

test("[4차] 분석 진행 창이 열리면 초점이 취소 버튼으로 간다(화면 낭독기)", async () => {
  const { page, context } = await newPage({ respond: () => new Promise(() => {}) });
  await analyze(page);
  await page.waitForSelector("#overlay:not([hidden])");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "btn-cancel");
  await context.close();
});

test("[4차] 형식이 어긋난 결과(빠진 칸·null 항목)도 화면이 멈추지 않는다", async () => {
  const bad = { ...SAMPLE, materials: [null, { trade: "골조", name: "레미콘", quantity: 3 }], warnings: ["주의", 3], base_quantities: [null] };
  const { page, context, errors } = await newPage({ respond: sseRoute(sseBody(bad)) });
  await analyze(page);
  await page.waitForSelector("#view-result:not([hidden])");
  assert.equal(await page.locator(".mat").count(), 1);
  assert.deepEqual(errors, []);
  await context.close();
});

// ---------- 한국어 사이트에서 새로 넣은 기능 ----------
const { PDFDocument } = createRequire(import.meta.url)("pdf-lib");

/** 쪽마다 압축되지 않는 그림을 넣은 PDF. 쪽 너비(100+쪽번호)로 어느 쪽인지 구분합니다. */
async function makePdf(pageCount, bytesPerPage = 0) {
  const doc = await PDFDocument.create();
  for (let i = 1; i <= pageCount; i++) {
    const page = doc.addPage([100 + i, 200]);
    if (bytesPerPage) {
      const ref = doc.context.register(doc.context.stream(crypto.randomBytes(bytesPerPage), { Type: "XObject", Subtype: "Image", Width: 1, Height: 1 }));
      page.node.newXObject("Im", ref);
    }
  }
  return Buffer.from(await doc.save());
}
const ready = (page) => page.waitForFunction(() => document.querySelector(".file-item") && !document.querySelector(".file-item.loading"), null, { timeout: 30000 });
const sentPdf = async (req) => PDFDocument.load(Buffer.from(req.body.messages[0].content.find((b) => b.type === "document").source.data, "base64"));

test("[쪽 고르기] 한도를 넘는 PDF도 올린 뒤 필요한 쪽만 골라 분석한다", async () => {
  const { page, context, errors, requests } = await newPage();
  const big = await makePdf(12, 3 * 1024 * 1024); // 36MB
  assert.ok(big.length > 30 * 1024 * 1024);
  const file = path.join(os.tmpdir(), `me-kr-big-${process.pid}.pdf`);
  fs.writeFileSync(file, big);
  await page.setInputFiles("#in-files", file);
  await ready(page);
  assert.match(await page.locator(".fi-size").textContent(), /12쪽.*쓸 쪽을 골라/);
  assert.equal(await page.locator("#btn-run").isDisabled(), true, "고르기 전에는 분석할 수 없음");

  // 너무 많이 고르면 이유를 알려 주고 그대로 둔다
  await page.fill("[data-pages]", "1-11");
  await page.click("[data-apply]");
  await page.waitForFunction(() => /한도/.test(document.querySelector("#toast").textContent));
  assert.equal(await page.locator("#btn-run").isDisabled(), true);

  await page.fill("[data-pages]", "8~9, 3");
  await page.press("[data-pages]", "Enter");
  await page.waitForFunction(() => /12쪽 중 3쪽 사용/.test(document.querySelector(".fi-size")?.textContent));
  assert.equal(await page.inputValue("[data-pages]"), "3, 8-9");
  await page.click("#btn-run");
  await page.waitForSelector("#view-result:not([hidden])");
  const sent = await sentPdf(requests[0]);
  assert.deepEqual(sent.getPages().map((p) => p.getWidth()), [103, 108, 109], "고른 쪽만 보냄");
  assert.match(requests[0].body.messages[0].content.at(-1).text, /원본 3, 8-9쪽/);

  // 올린 뒤 파일을 지웠으면 그렇게 안내한다
  await page.evaluate(() => window.__onBack());
  fs.unlinkSync(file);
  await page.fill("[data-pages]", "5");
  await page.click("[data-apply]");
  await page.waitForFunction(() => /다시 올려 주세요/.test(document.querySelector("#toast").textContent));
  assert.deepEqual(errors, []);
  await context.close();
});

test("[쪽 고르기] 작은 PDF는 고르지 않으면 전체를 보내고, 잘못 적은 쪽은 알려 준다", async () => {
  const { page, context, requests } = await newPage();
  await page.setInputFiles("#in-files", { name: "도면.pdf", mimeType: "application/pdf", buffer: await makePdf(5) });
  await ready(page);
  for (const [text, msg] of [["7", /1~5쪽/], ["가", /읽을 수 없습니다/], ["4-2", /1~5쪽/]]) {
    await page.fill("[data-pages]", text);
    await page.click("[data-apply]");
    await page.waitForFunction((s) => new RegExp(s).test(document.querySelector("#toast").textContent), msg.source);
  }
  // 적기만 하고 적용하지 않으면 조용히 전체를 보내지 않는다
  await page.fill("[data-pages]", "2");
  await page.click("#btn-run");
  assert.match(await page.locator("#toast").textContent(), /적용/);
  assert.equal(requests.length, 0);
  await page.fill("[data-pages]", "");
  await page.click("#btn-run");
  await page.waitForSelector("#view-result:not([hidden])");
  assert.equal((await sentPdf(requests[0])).getPageCount(), 5);
  await context.close();
});

test("[쪽 고르기] 한 쪽짜리 PDF에는 쪽 입력칸이 없다", async () => {
  const { page, context } = await newPage();
  await page.setInputFiles("#in-files", { name: "a.pdf", mimeType: "application/pdf", buffer: await makePdf(1) });
  await ready(page);
  assert.equal(await page.locator("[data-pages]").count(), 0);
  assert.equal(await page.locator("#btn-run").isDisabled(), false);
  await context.close();
});

test("결과와 CSV에 분석 시간과 토큰 사용량을 남긴다", async () => {
  const { page, context } = await newPage();
  await page.setInputFiles("#in-files", path.join(FIXTURES, "floorplan.jpg"));
  await ready(page);
  await page.click("#btn-run");
  await page.waitForSelector("#view-result:not([hidden])");
  assert.match(await page.locator("#res-usage").textContent(), /입력 5,000 \/ 출력 900 토큰/);
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#btn-export")]);
  assert.match(fs.readFileSync(await download.path(), "utf8"), /입력 5000 \/ 출력 900,claude-opus-5-5/);
  await context.close();
});

test("지시문이 공종 이름과 빠뜨림 확인을 담고, 저장이 안 되면 알려 준다", async () => {
  const { page, context, requests } = await newPage();
  await page.evaluate(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k.includes("history")) throw new DOMException("full", "QuotaExceededError");
      return set.call(this, k, v);
    };
  });
  await page.setInputFiles("#in-files", path.join(FIXTURES, "floorplan.jpg"));
  await ready(page);
  await page.click("#btn-run");
  await page.waitForSelector("#view-result:not([hidden])");
  assert.match(await page.locator("#toast").textContent(), /기록에 저장하지 못했습니다/);
  const sys = JSON.stringify(requests[0].body.system);
  assert.match(sys, /위생기구/);
  for (const t of await page.locator("[data-trade]").evaluateAll((els) => els.map((e) => e.dataset.trade))) assert.ok(sys.includes(t), t);
  await context.close();
});

test("철골조(H형강)를 고르면 그대로 요청에 담는다", async () => {
  const { page, context, requests } = await newPage();
  await page.setInputFiles("#in-files", path.join(FIXTURES, "floorplan.jpg"));
  await ready(page);
  await page.selectOption("#opt-structure", "hsteel");
  await page.click("#btn-run");
  await page.waitForSelector("#view-result:not([hidden])");
  assert.match(requests[0].body.messages[0].content.at(-1).text, /구조 방식: 철골조\(H형강 기둥·보\)/);
  await context.close();
});

test("층고에 면적을 적으면 분석하지 않고 알려 준다", async () => {
  const { page, context, requests } = await newPage();
  await page.setInputFiles("#in-files", path.join(FIXTURES, "floorplan.jpg"));
  await ready(page);
  await page.fill("#opt-height", "77.94");
  await page.click("#btn-run");
  assert.match(await page.locator("#toast").textContent(), /77\.94m.*면적이 아니라/);
  assert.equal(requests.length, 0);
  await page.fill("#opt-height", "3");
  await page.click("#btn-run");
  await page.waitForSelector("#view-result:not([hidden])");
  assert.equal(requests.length, 1);
  await context.close();
});

test("도면이 한 장뿐이면 함께 올릴 도면을 안내한다", async () => {
  const { page, context } = await newPage();
  assert.equal(await page.locator("#one-page").isVisible(), false);
  await page.setInputFiles("#in-files", { name: "a.pdf", mimeType: "application/pdf", buffer: await makePdf(1) });
  await ready(page);
  assert.equal(await page.locator("#one-page").isVisible(), true);
  await page.setInputFiles("#in-files", { name: "b.pdf", mimeType: "application/pdf", buffer: await makePdf(3) });
  await page.waitForFunction(() => document.querySelectorAll(".file-item:not(.loading)").length === 2);
  assert.equal(await page.locator("#one-page").isVisible(), false);
  await context.close();
});

test("잔액이 부족하면 파일이 아니라 충전을 안내한다", async () => {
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
  assert.match(msg, /잔액이 부족/);
  assert.ok(!msg.includes("파일이 너무 크"), msg);
  assert.equal(await page.locator(".file-item").count(), 1);
  await context.close();
});

test("계산식을 수량보다 먼저 받는다(숫자를 먼저 적으면 틀려도 고칠 수 없다)", async () => {
  const { page, context, requests } = await newPage();
  await page.setInputFiles("#in-files", path.join(FIXTURES, "floorplan.jpg"));
  await ready(page);
  await page.click("#btn-run");
  await page.waitForSelector("#view-result:not([hidden])");
  const { base_quantities, materials } = requests[0].body.output_config.format.schema.properties;
  for (const [{ items }, num] of [[base_quantities, "value"], [materials, "quantity"]]) {
    for (const keys of [Object.keys(items.properties), items.required]) assert.ok(keys.indexOf("basis") < keys.indexOf(num), num);
    assert.deepEqual([...items.required].sort(), Object.keys(items.properties).sort());
  }
  await context.close();
});

test("확정이 아닌 항목은 이유와 필요한 도면을 바로 보여 주고, 눌러서 모아 볼 수 있다", async () => {
  const mk = (name, confidence, reason, needed) => ({ trade: "기초·골조", name, spec: "", unit: "EA", basis: "1", quantity: 1, waste_rate: 0, reason, confidence, needed });
  const result = { ...SAMPLE, materials: [
    mk("기둥", "high", "", ""),
    mk("테두리 콘크리트", "low", "폭 0.6m로 가정했습니다. <b>", "기초 상세도"),
    mk("테두리 거푸집", "low", "깊이 0.7m로 가정했습니다.", "기초 상세도"),
    mk("지붕재", "medium", "처마를 0.4m로 가정했습니다.", "지붕 평면도·상세도"),
    mk("이상한 값", "medium", "이유", "없는 도면 이름"),
  ] };
  const { page, context, errors, requests } = await newPage({ respond: (r) => r.fulfill({ status: 200, headers: { "content-type": "text/event-stream" }, body: sseBody(result) }) });
  await page.setInputFiles("#in-files", path.join(FIXTURES, "floorplan.jpg"));
  await ready(page);
  await page.click("#btn-run");
  await page.waitForSelector("#view-result:not([hidden])");
  assert.deepEqual(await page.locator(".stat").allTextContents(), ["1도면 확인", "2기준값 적용", "2상세도 추천"]);
  assert.equal(await page.locator(".why").count(), 4, "이유는 누르지 않아도 보인다");
  assert.match(await page.locator(".why").first().innerText(), /폭 0\.6m로 가정했습니다\. <b>\s*더하면 좋은 자료 기초 상세도/);
  assert.deepEqual(await page.locator("[data-need] span:first-child").allTextContents(), ["기초 상세도", "지붕 평면도·상세도"]);

  await page.click('[data-filter="low"]');
  assert.equal(await page.locator(".mat:visible").count(), 2);
  await page.click('[data-need="지붕 평면도·상세도"]');
  assert.deepEqual(await page.locator(".mat:visible .mat-name").allTextContents(), ["지붕재"]);
  await page.click("#btn-filter-off");
  assert.equal(await page.locator(".mat:visible").count(), 5);

  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#btn-export")]);
  assert.match(fs.readFileSync(await download.path(), "utf8"), /상세도 추천,1,깊이 0\.7m로 가정했습니다\.,기초 상세도/);
  assert.match(JSON.stringify(requests[0].body.system), /예상 오차 범위\(±%\)는 빠짐없이/);
  assert.deepEqual(errors, []);
  await context.close();
});

test("이유가 없는 예전 기록도 열리고, 모든 항목이 확정이면 안내를 띄우지 않는다", async () => {
  const { page, context, errors } = await newPage();
  await page.evaluate((s) => {
    const item = (id, m) => ({ id, title: id, createdAt: 1, thumb: "", fileNames: ["a"], options: {}, result: { ...s, materials: m } });
    localStorage.setItem("me-kr.history.v1", JSON.stringify([item("old", s.materials), item("sure", [{ ...s.materials[0], confidence: "high" }])]));
  }, SAMPLE);
  await page.click('.tab[data-tab="history"]');
  await page.click('[data-open="old"]');
  assert.match(await page.locator(".why").first().innerText(), /새로 분석하면 항목마다 설명/);
  assert.equal(await page.locator("[data-need]").count(), 0);
  await page.click('.tab[data-tab="history"]');
  await page.click('[data-open="sure"]');
  assert.equal(await page.locator("#status-guide").count(), 0);
  assert.deepEqual(errors, []);
  await context.close();
});

test("결과, 기록, CSV에 도면 파일 이름과 분석한 쪽수를 남긴다", async () => {
  const { page, context, errors } = await newPage();
  const pdf = async (name, n) => ({ name, mimeType: "application/pdf", buffer: await makePdf(n) });
  await page.setInputFiles("#in-files", [await pdf("집<b>.pdf", 12), await pdf("전체.pdf", 5), await pdf("한장.pdf", 1)]);
  await page.setInputFiles("#in-files", path.join(FIXTURES, "floorplan.jpg"));
  await page.waitForFunction(() => document.querySelectorAll(".file-item").length === 4 && !document.querySelector(".file-item.loading"));
  await page.fill("[data-pages] >> nth=0", "3, 8-9");
  await page.press("[data-pages] >> nth=0", "Enter");
  await page.waitForFunction(() => /12쪽 중 3쪽 사용/.test(document.querySelector(".fi-size")?.textContent));
  await page.click("#btn-run");
  await page.waitForSelector("#view-result:not([hidden])");
  const names = ["집<b>.pdf (12쪽 중 3쪽: 3, 8-9)", "전체.pdf (5쪽 전체)", "한장.pdf (1쪽)", "floorplan.jpg"];
  assert.deepEqual(await page.locator("#res-files div").allTextContents(), names);
  assert.match(await page.locator(".sum-sub").textContent(), /도면 4개, 10쪽/);
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#btn-export")]);
  const csv = fs.readFileSync(await download.path(), "utf8");
  assert.ok(csv.includes('도면 파일 1,"집<b>.pdf (12쪽 중 3쪽: 3, 8-9)"'));
  assert.ok(csv.includes("도면 파일 4,floorplan.jpg"));
  assert.match(csv, /분석한 쪽수,10\r\n/);
  await page.click('.tab[data-tab="history"]');
  assert.equal(await page.locator(".h-file").textContent(), names.join(", "));
  assert.deepEqual(errors, []);
  await context.close();
});
