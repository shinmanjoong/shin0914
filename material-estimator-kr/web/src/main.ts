import {
  TRADES,
  describeError,
  makeClient,
  orderQuantity,
  runEstimate,
  type EstimateOptions,
  type EstimateResult,
  type Material,
} from "./estimate";
import { MAX_FILES, MAX_TOTAL_BASE64, applyPages, fileLabel, prepareFile, sendName, usedPages, type PreparedFile } from "./files";
import { pagesLabel } from "./pdf";
import { CONFIDENCE_LABEL, formatNumber, groupByTrade, toCsv } from "./report";
import {
  addHistory,
  deleteHistory,
  loadHistory,
  loadSettings,
  saveSettings,
  type HistoryItem,
} from "./storage";

declare global {
  interface Window {
    /** Android 앱에서 주입하는 브리지(브라우저에서는 없음) */
    AndroidBridge?: {
      shareFile(name: string, mime: string, content: string): void;
      keepScreenOn?(on: boolean): void;
    };
    /** Android 뒤로가기 버튼이 누르면 호출. 처리했으면 true */
    __onBack?: () => boolean;
  }
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// ---------- 상태 ----------
type Tab = "new" | "history" | "settings";
let tab: Tab = "new";
let showingResult = false;
let resultFrom: Tab = "new"; // 결과를 연 화면(뒤로가기 시 돌아갈 곳)
let files: PreparedFile[] = [];
let pending = 0;
const selectedTrades = new Set<string>();
let current: HistoryItem | null = null;
let abort: AbortController | null = null;

// ---------- 공통 ----------
let toastTimer = 0;
function toast(msg: string, isError = false) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.toggle("error", isError);
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (el.hidden = true), isError ? 6000 : 2500);
}

function render() {
  const onResult = tab === "new" && showingResult;
  $("view-new").hidden = !(tab === "new" && !showingResult);
  $("view-result").hidden = !onResult;
  $("view-history").hidden = tab !== "history";
  $("view-settings").hidden = tab !== "settings";
  $("action-new").hidden = !(tab === "new" && !showingResult);
  $("action-result").hidden = !onResult;
  $("btn-back").hidden = !onResult;
  $("title").textContent =
    tab === "history" ? "분석 기록" : tab === "settings" ? "설정" : onResult ? "산출 결과" : "도면 자재 산출";
  document.querySelectorAll<HTMLButtonElement>(".tab").forEach((b) =>
    b.classList.toggle("active", b.dataset.tab === tab),
  );
  if (tab === "history") renderHistory();
}

function go(next: Tab) {
  tab = next;
  render();
  window.scrollTo(0, 0);
}

// ---------- 파일 ----------
function renderFiles() {
  const list = $("file-list");
  list.innerHTML = files
    .map(
      (f) => `<li class="file-item">
        <img src="${f.thumb}" alt="">
        <div class="fi-name">${esc(f.name)}<span class="fi-size${f.data ? "" : " need-pages"}">${esc(f.sizeLabel)}${f.data ? "" : " · 너무 큽니다. 쓸 쪽을 골라 주세요"}</span></div>
        <button class="rm" data-rm="${f.id}" aria-label="삭제"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
        ${
          f.pdf
            ? `<div class="pages">
          <label for="pg-${f.id}">쓸 쪽 번호</label>
          <input type="text" id="pg-${f.id}" data-pages="${f.id}" value="${esc(f.pdf.draft)}" autocomplete="off" placeholder="전체 (예: 3, 5, 8-10)">
          <button type="button" class="btn" data-apply="${f.id}">적용</button>
        </div>`
            : ""
        }
      </li>`,
    )
    .join("");
  if (pending) list.insertAdjacentHTML("beforeend", `<li class="file-item loading"><div class="fi-name">파일 준비 중… (${pending})</div></li>`);
  $("file-count").textContent = files.length ? `${files.length}개` : "";
  $("file-hint").hidden = files.length > 0;
  const pages = files.reduce((n, f) => n + (f.pdf ? f.pdf.used?.length ?? f.pdf.pageCount : 1), 0);
  $("one-page").hidden = pages !== 1 || pending > 0;
  ($("btn-run") as HTMLButtonElement).disabled = files.length === 0 || pending > 0 || files.some((f) => !f.data);
}

// 파일 선택이 연달아 들어와도 한 번에 하나씩 처리해야 남은 용량 계산이 맞습니다.
let addQueue: Promise<void> = Promise.resolve();
function addFiles(list: FileList | null): Promise<void> {
  const picked = list ? [...list] : [];
  addQueue = addQueue.then(() => addFilesNow(picked));
  return addQueue;
}

async function addFilesNow(list: File[]) {
  if (!list.length) return;
  // 아직 준비 중인 파일(pending)도 개수에 넣어야 연달아 추가할 때 한도를 넘지 않습니다.
  const incoming = [...list].slice(0, Math.max(0, MAX_FILES - files.length - pending));
  if (incoming.length < list.length) toast(`도면은 최대 ${MAX_FILES}개까지 올릴 수 있습니다.`, true);
  pending += incoming.length;
  renderFiles();
  for (const f of incoming) {
    try {
      const used = files.reduce((sum, x) => sum + x.data.length, 0);
      files.push(await prepareFile(f, MAX_TOTAL_BASE64 - used));
    } catch (e) {
      toast(describeError(e), true);
    } finally {
      pending--;
      renderFiles();
    }
  }
}

/** PDF에서 쓸 쪽을 적용합니다. 파일 추가와 같은 줄에 세워 남은 용량 계산이 맞게 합니다. */
function choosePages(id: string): Promise<void> {
  addQueue = addQueue.then(async () => {
    const f = files.find((x) => x.id === id);
    if (!f?.pdf) return;
    pending++;
    renderFiles();
    try {
      const others = files.reduce((sum, x) => sum + (x === f ? 0 : x.data.length), 0);
      await applyPages(f, f.pdf.draft, MAX_TOTAL_BASE64 - others);
      toast(f.pdf.used ? `${f.pdf.used.length}쪽만 분석합니다.` : "전체 쪽을 분석합니다.");
    } catch (e) {
      toast(describeError(e), true);
    } finally {
      pending--;
      renderFiles();
    }
  });
  return addQueue;
}

/** 적용을 누르지 않고 바로 분석하면, 적어 둔 쪽 번호가 조용히 무시되지 않게 알려 줍니다. */
const hasUnappliedPages = () => files.some((f) => f.pdf && f.pdf.draft.trim() !== (f.pdf.used ? pagesLabel(f.pdf.used) : ""));

function isHttpsUrl(v: string): boolean {
  if (/\s/.test(v)) return false;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && !!u.hostname;
  } catch {
    return false;
  }
}

// ---------- 옵션 ----------
function renderChips() {
  $("trade-chips").innerHTML = TRADES.map(
    (t) => `<button type="button" class="chip${selectedTrades.has(t) ? " on" : ""}" aria-pressed="${selectedTrades.has(t)}" data-trade="${esc(t)}">${esc(t)}</button>`,
  ).join("");
}

/** 0보다 큰 숫자만 보내고, 나머지(빈칸·음수·0)는 "모름"으로 처리합니다. */
function positive(v: string): string {
  const n = Number(v.trim());
  return v.trim() && Number.isFinite(n) && n > 0 ? v.trim() : "";
}

function readOptions(): EstimateOptions {
  return {
    trades: TRADES.filter((t) => selectedTrades.has(t)),
    structure: ($("opt-structure") as HTMLSelectElement).value,
    floorHeight: positive(($("opt-height") as HTMLInputElement).value),
    floors: positive(($("opt-floors") as HTMLInputElement).value),
    includeWaste: ($("opt-waste") as HTMLInputElement).checked,
    note: ($("opt-note") as HTMLTextAreaElement).value,
  };
}

// ---------- 분석 실행 ----------
const duration = (s: number) => (s < 60 ? `${s}초` : `${Math.floor(s / 60)}분 ${s % 60}초`);
const MAX_FLOOR_HEIGHT = 15; // 창고·공장까지 넉넉히 허용
const STEPS = ["치수와 범례를 읽고 있습니다", "기본 수량을 계산하고 있습니다", "자재 목록을 만들고 있습니다"];

async function run() {
  const settings = loadSettings();
  if (!settings.apiKey && !settings.baseURL) {
    toast("먼저 설정에서 Claude API 키를 입력해 주세요.", true);
    fillSettings();
    go("settings");
    return;
  }
  if (hasUnappliedPages()) {
    toast("쪽 번호를 적은 뒤 ‘적용’을 눌러 주세요.", true);
    return;
  }
  const options = readOptions();
  // 층고 칸에 면적을 적는 일이 실제로 있었습니다. 돈이 드는 분석을 시작하기 전에 알려 줍니다.
  if (Number(options.floorHeight) > MAX_FLOOR_HEIGHT) {
    toast(`층고가 ${options.floorHeight}m로 적혀 있습니다. 면적이 아니라 한 층의 높이(보통 3m 안팎)를 적거나 비워 두세요.`, true);
    $("opt-height").focus();
    return;
  }
  const started = Date.now();
  $("overlay").hidden = false;
  // 화면 낭독기·키보드 사용자가 진행 창 안(취소 버튼)에서 시작하도록 초점을 옮깁니다.
  $("btn-cancel").focus();
  $("ov-step").textContent = STEPS[0];
  $("ov-time").textContent = "0초";
  // 분석은 4~5분 걸립니다. 그사이 화면이 꺼지면 연결이 끊길 수 있어 켜 둡니다.
  window.AndroidBridge?.keepScreenOn?.(true);
  const timer = window.setInterval(() => {
    const s = Math.round((Date.now() - started) / 1000);
    $("ov-time").textContent = duration(s);
  }, 500);
  abort = new AbortController();
  try {
    const client = makeClient(settings.apiKey || "proxy", settings.baseURL);
    const { result, usage } = await runEstimate(
      client,
      files.map((f) => ({ name: sendName(f), mediaType: f.mediaType, data: f.data })),
      options,
      ({ materials }) => {
        $("ov-step").textContent = materials > 0 ? `자재 ${materials}개 산출 중` : STEPS[1];
      },
      abort.signal,
    );
    const item: HistoryItem = {
      id: String(started),
      title: makeTitle(result, files),
      createdAt: started,
      thumb: files.find((f) => f.mediaType !== "application/pdf")?.thumb ?? files[0].thumb,
      fileNames: files.map(sendName),
      fileLabels: files.map(fileLabel),
      ...(files.every(usedPages) ? { pageTotal: files.reduce((n, f) => n + usedPages(f), 0) } : {}),
      options,
      result,
      usage,
    };
    const stored = addHistory(item);
    showResult(item, "new");
    if (!stored) toast("결과는 보이지만 기록에 저장하지 못했습니다. 저장 공간이 없거나 꺼져 있으니 엑셀(CSV)로 저장해 주세요.", true);
  } catch (e) {
    toast(describeError(e), true);
  } finally {
    clearInterval(timer);
    window.AndroidBridge?.keepScreenOn?.(false);
    $("overlay").hidden = true;
    abort = null;
    // 결과 화면이면 제목으로, 실패해 입력 화면에 남았으면 실행 버튼으로 초점을 돌려 둡니다.
    if (document.activeElement === $("btn-cancel") || document.activeElement === document.body)
      (showingResult ? $("title") : $("btn-run")).focus();
  }
}

function makeTitle(r: EstimateResult, fs: { name: string }[]): string {
  // 모델이 긴 문장을 적어도 제목에는 첫 구절만 씁니다.
  const short = (s: string) => s.split(/[(,;:]|\.\s/)[0].trim().slice(0, 30).trim();
  const parts = [r.drawing.building_use, r.drawing.drawing_type].map(short).filter((s) => s && s !== "미상");
  return parts.join(" ") || fs[0]?.name || "도면 분석";
}

// ---------- 결과 ----------
const filesSummary = (h: HistoryItem) => `도면 ${h.fileNames.length}개${h.pageTotal ? `, ${h.pageTotal}쪽` : ""}`;

function showResult(item: HistoryItem, from: Tab) {
  current = item;
  showingResult = true;
  resultFrom = from;
  tab = "new";
  const r = item.result;
  const count = (c: Confidence) => r.materials.filter((m) => m.confidence === c).length;

  $("res-summary").innerHTML = `
    <div class="sum-head"><div>
      <h2>${esc(item.title)}</h2>
      <div class="sum-sub">${new Date(item.createdAt).toLocaleString("ko-KR")} · ${filesSummary(item)}</div>
    </div></div>
    ${r.drawing.summary ? `<p class="sum-text">${esc(r.drawing.summary)}</p>` : ""}
    <dl class="kv">
      <dt>파일</dt><dd id="res-files">${(item.fileLabels ?? item.fileNames).map((n) => `<div>${esc(n)}</div>`).join("")}</dd>
      <dt>도면</dt><dd>${esc(r.drawing.drawing_type)}</dd>
      <dt>구조</dt><dd>${esc(r.drawing.structure_type)}</dd>
      <dt>축척</dt><dd>${esc(r.drawing.scale)}</dd>
      <dt>치수</dt><dd>${esc(r.drawing.overall_dimensions)}</dd>
    </dl>
    <div class="stats">
      ${(["high", "medium", "low"] as const)
        .map(
          (c) =>
            `<button type="button" class="stat ${c}" data-filter="${c}" aria-pressed="false"><b>${count(c)}</b><span>${CONFIDENCE_LABEL[c]}</span></button>`,
        )
        .join("")}
    </div>
    <p class="hint">자재 ${r.materials.length}개, 공종 ${groupByTrade(r.materials).length}개. 숫자를 누르면 그 항목만 볼 수 있습니다.</p>
    ${statusGuide(r)}
    ${item.usage ? `<p class="hint" id="res-usage">분석 ${duration(item.usage.seconds)} · 사용량 입력 ${formatNumber(item.usage.inputTokens)} / 출력 ${formatNumber(item.usage.outputTokens)} 토큰</p>` : ""}`;

  $("seg-materials").innerHTML = r.materials.length
    ? groupByTrade(r.materials)
        .map(
          ([trade, ms]) => `<div class="trade-group">
        <div class="trade-head">${esc(trade)} <span>${ms.length}개</span></div>
        ${ms
          .map(
            (m) => `<div class="mat" data-conf="${esc(m.confidence)}" data-needed="${esc(m.needed ?? "")}">
            <div class="mat-top">
              <div><div class="mat-name">${esc(m.name)}</div><div class="mat-spec">${esc(m.spec)}</div></div>
              <div class="mat-qty"><b>${formatNumber(orderQuantity(m))}</b> ${esc(m.unit)}
                <small>${m.waste_rate > 0 ? `정미 ${formatNumber(m.quantity)} + 할증 ${formatNumber(m.waste_rate)}%` : "할증 없음"}</small></div>
            </div>
            <div class="mat-foot">
              <span class="badge ${esc(m.confidence)}">${esc(CONFIDENCE_LABEL[m.confidence] ?? m.confidence)}</span>
              <button class="basis-btn" data-basis>산출 근거</button>
            </div>
            ${whyHtml(m)}
            <div class="basis" hidden>${esc(m.basis)}</div>
          </div>`,
          )
          .join("")}
      </div>`,
        )
        .join("")
    : `<p class="empty">산출된 자재가 없습니다. ‘기준·확인’ 탭을 봐 주세요.</p>`;

  $("seg-base").innerHTML = r.base_quantities.length
    ? `<div class="card"><table class="tbl">${r.base_quantities
        .map(
          (q) => `<tr><td>${esc(q.item)}<span class="b">${esc(q.basis)}</span></td>
          <td class="v">${formatNumber(q.value)} ${esc(q.unit)}</td></tr>`,
        )
        .join("")}</table></div>`
    : `<p class="empty">기본 수량이 없습니다.</p>`;

  const list = (title: string, items: string[], cls = "") =>
    items.length
      ? `<div class="card ${cls}"><div class="card-title">${title}</div><ul class="note-list">${items
          .map((t) => `<li>${esc(t)}</li>`)
          .join("")}</ul></div>`
      : "";
  $("seg-notes").innerHTML =
    list("함께 확인할 점", r.warnings, "warn") +
    list("적용한 기준값", r.assumptions) +
    list("더 정확하게 하려면", r.missing_info, "need") +
    (r.accuracy_note ? `<div class="card"><div class="card-title">예상 정확도</div><p class="flush">${esc(r.accuracy_note)}</p></div>` : "");

  setFilter(null);
  selectSeg("materials");
  render();
  window.scrollTo(0, 0);
}

// ---------- 확인 상태: 왜 확정값이 아닌지, 무엇을 더하면 정확해지는지 ----------
type Confidence = Material["confidence"];

/** 자재마다 바로 보이는 이유. 눌러야 나오면 못 찾으므로 접지 않습니다. */
function whyHtml(m: Material): string {
  if (m.confidence === "high") return "";
  // 이유를 받기 전에 만든 기록
  const reason = m.reason || "일반적인 기준값을 적용했습니다. 자세한 내용은 산출 근거와 ‘기준·확인’ 탭에 있습니다. 새로 분석하면 항목마다 설명이 나옵니다.";
  return `<div class="why ${esc(m.confidence)}"><b>적용한 기준</b> ${esc(reason)}${m.needed ? `<br><b>더하면 좋은 자료</b> ${esc(m.needed)}` : ""}</div>`;
}

/** 필요한 것별로 묶어, 무엇을 더 준비하면 몇 개가 확정되는지 보여 줍니다. */
function statusGuide(r: EstimateResult): string {
  const open = r.materials.filter((m) => m.confidence !== "high");
  if (!open.length) return "";
  const groups = new Map<string, { all: number; low: number }>();
  for (const m of open) {
    if (!m.needed) continue;
    const g = groups.get(m.needed) ?? { all: 0, low: 0 };
    g.all++;
    if (m.confidence === "low") g.low++;
    groups.set(m.needed, g);
  }
  const rows = [...groups].sort(([, a], [, b]) => b.low - a.low || b.all - a.all);
  return `<div class="guide" id="status-guide">
      <b>이 표시는 이런 뜻입니다</b>
      <ul>
        <li><span class="badge high">${CONFIDENCE_LABEL.high}</span> 도면에 적힌 치수와 일람표만으로 계산</li>
        <li><span class="badge medium">${CONFIDENCE_LABEL.medium}</span> 도면 치수에 일반적인 기준값을 일부 더해 계산</li>
        <li><span class="badge low">${CONFIDENCE_LABEL.low}</span> 일반적인 기준값으로 먼저 계산. 상세도를 더하면 실제 치수로 맞출 수 있으니 발주 전에 확인해 주세요</li>
      </ul>
      ${
        rows.length
          ? `<b>이 도면을 더하면 더 정확해집니다</b>
      <div class="need-list">${rows
        .map(
          ([name, g]) =>
            `<button type="button" data-need="${esc(name)}" aria-pressed="false"><span>${esc(name)}</span><span>${g.all}개 항목</span></button>`,
        )
        .join("")}</div>`
          : ""
      }
    </div>`;
}

let filter: { key: "conf" | "needed"; value: string } | null = null;

/** 자재 목록을 확인 상태나 필요한 도면으로 거릅니다. 같은 것을 다시 누르면 풀립니다. */
function setFilter(next: typeof filter) {
  filter = next;
  document.querySelectorAll<HTMLElement>("#seg-materials .mat").forEach((el) => (el.hidden = !!next && el.dataset[next.key] !== next.value));
  document.querySelectorAll<HTMLElement>("#seg-materials .trade-group").forEach((g) => (g.hidden = !g.querySelector(".mat:not([hidden])")));
  document.querySelectorAll<HTMLElement>("[data-filter]").forEach((b) => b.setAttribute("aria-pressed", String(next?.key === "conf" && b.dataset.filter === next.value)));
  document.querySelectorAll<HTMLElement>("[data-need]").forEach((b) => b.setAttribute("aria-pressed", String(next?.key === "needed" && b.dataset.need === next.value)));
  const shown = document.querySelectorAll("#seg-materials .mat:not([hidden])").length;
  $("filter-bar").hidden = !next;
  if (next) $("filter-label").textContent = `${next.key === "conf" ? CONFIDENCE_LABEL[next.value] : `${next.value}로 더 정확해지는 항목`} ${shown}개만 보는 중`;
}

function toggleFilter(key: "conf" | "needed", value: string) {
  const off = filter?.key === key && filter.value === value;
  setFilter(off ? null : { key, value });
  selectSeg("materials");
  if (!off) $("filter-bar").scrollIntoView({ block: "center" });
}

function selectSeg(name: string) {
  document.querySelectorAll<HTMLButtonElement>(".seg-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.seg === name);
    b.setAttribute("aria-selected", String(b.dataset.seg === name));
  });
  for (const s of ["materials", "base", "notes"]) $(`seg-${s}`).hidden = s !== name;
}

function exportCsv() {
  if (!current) return;
  const csv = toCsv(current.result, current.title, current.usage, current.fileLabels ?? current.fileNames, current.pageTotal);
  const d = new Date(current.createdAt);
  const p2 = (v: number) => String(v).padStart(2, "0");
  // 일부 브라우저는 한글 파일명을 무시하므로 영문으로 저장합니다.
  const name = `material_estimate_${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}_${p2(d.getHours())}${p2(d.getMinutes())}.csv`;
  if (window.AndroidBridge) {
    window.AndroidBridge.shareFile(name, "text/csv", csv);
    return;
  }
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast("CSV 파일을 저장했습니다.");
}

function newAnalysis() {
  showingResult = false;
  current = null;
  // 기록에서 연 결과라면 입력 화면에 준비해 둔 도면은 그대로 둡니다.
  if (resultFrom === "new") {
    files = [];
    renderFiles();
  }
  go("new");
}

// ---------- 기록 ----------
function renderHistory() {
  const items = loadHistory();
  $("history-empty").hidden = items.length > 0;
  $("history-list").innerHTML = items
    .map(
      (h) => `<li data-open="${esc(h.id)}">
        <img src="${esc(h.thumb)}" alt="">
        <div class="h-main"><div class="h-title">${esc(h.title)}</div>
          <div class="h-sub">${new Date(h.createdAt).toLocaleString("ko-KR")} · 자재 ${h.result.materials.length}개</div>
          <div class="h-sub h-file">${esc((h.fileLabels ?? h.fileNames).join(", "))}</div></div>
        <button class="rm" data-del="${esc(h.id)}" aria-label="삭제"><svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg></button>
      </li>`,
    )
    .join("");
}

// ---------- 설정 ----------
function fillSettings() {
  const s = loadSettings();
  ($("set-show") as HTMLInputElement).checked = false;
  ($("set-key") as HTMLInputElement).type = "password";
  ($("set-key") as HTMLInputElement).value = s.apiKey;
  ($("set-base") as HTMLInputElement).value = s.baseURL;
}

// ---------- 이벤트 ----------
function bind() {
  for (const id of ["in-camera", "in-files"]) {
    const input = $(id) as HTMLInputElement;
    input.addEventListener("change", async () => {
      await addFiles(input.files);
      input.value = "";
    });
  }
  $("file-list").addEventListener("click", (e) => {
    const id = (e.target as HTMLElement).closest<HTMLElement>("[data-rm]")?.dataset.rm;
    if (!id) return;
    files = files.filter((f) => f.id !== id);
    renderFiles();
  });
  $("file-list").addEventListener("click", (e) => {
    const id = (e.target as HTMLElement).closest<HTMLElement>("[data-apply]")?.dataset.apply;
    if (id) void choosePages(id);
  });
  $("file-list").addEventListener("input", (e) => {
    const el = e.target as HTMLInputElement;
    const f = files.find((x) => x.id === el.dataset.pages);
    if (f?.pdf) f.pdf.draft = el.value;
  });
  $("file-list").addEventListener("keydown", (e) => {
    const id = (e.target as HTMLElement).dataset.pages;
    if (id && e.key === "Enter" && !e.isComposing) void choosePages(id);
  });
  $("trade-chips").addEventListener("click", (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>("[data-trade]")?.dataset.trade;
    if (!t) return;
    if (selectedTrades.has(t)) selectedTrades.delete(t);
    else selectedTrades.add(t);
    renderChips();
  });
  $("btn-run").addEventListener("click", run);
  $("btn-cancel").addEventListener("click", () => abort?.abort());
  $("btn-export").addEventListener("click", exportCsv);
  $("btn-new").addEventListener("click", newAnalysis);
  $("btn-back").addEventListener("click", () => window.__onBack?.());
  document.querySelectorAll<HTMLButtonElement>(".tab").forEach((b) =>
    b.addEventListener("click", () => {
      const next = b.dataset.tab as Tab;
      if (next === "settings") fillSettings();
      // 기록에서 연 결과를 보다가 다른 탭으로 가면 결과를 닫습니다(분석 탭이 엉뚱한 결과를 보여주지 않게).
      if (showingResult && resultFrom !== "new") showingResult = false;
      go(next);
    }),
  );
  document.querySelectorAll<HTMLButtonElement>(".seg-btn").forEach((b) =>
    b.addEventListener("click", () => selectSeg(b.dataset.seg!)),
  );
  $("res-summary").addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-filter], [data-need]");
    if (b?.dataset.filter) toggleFilter("conf", b.dataset.filter);
    else if (b?.dataset.need) toggleFilter("needed", b.dataset.need);
  });
  $("btn-filter-off").addEventListener("click", () => setFilter(null));
  $("seg-materials").addEventListener("click", (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>("[data-basis]");
    const basis = btn?.closest(".mat")?.querySelector<HTMLElement>(".basis");
    if (basis) basis.hidden = !basis.hidden;
  });
  $("history-list").addEventListener("click", (e) => {
    const target = e.target as HTMLElement;
    const del = target.closest<HTMLElement>("[data-del]")?.dataset.del;
    if (del) {
      if (confirm("이 기록을 삭제할까요?")) {
        if (!deleteHistory(del)) toast("기록을 지우지 못했습니다. 브라우저의 저장 기능이 꺼져 있습니다.", true);
        renderHistory();
      }
      return;
    }
    const open = target.closest<HTMLElement>("[data-open]")?.dataset.open;
    const item = open && loadHistory().find((h) => h.id === open);
    if (item) showResult(item, "history");
  });
  $("set-show").addEventListener("change", (e) => {
    ($("set-key") as HTMLInputElement).type = (e.target as HTMLInputElement).checked ? "text" : "password";
  });
  $("btn-save-settings").addEventListener("click", () => {
    // 복사·붙여넣기로 섞여 든 줄바꿈·공백은 키의 일부가 아니므로 지웁니다.
    const apiKey = ($("set-key") as HTMLInputElement).value.replace(/\s+/g, "");
    const baseURL = ($("set-base") as HTMLInputElement).value.trim().replace(/\/+$/, "");
    // 요청 헤더에는 영문·숫자·기호만 들어갈 수 있습니다(한글이 섞이면 모든 요청이 실패).
    if (apiKey && !/^[\x21-\x7e]+$/.test(apiKey)) {
      toast("API 키에 한글 등 쓸 수 없는 글자가 섞여 있습니다. 키를 다시 복사해 주세요.", true);
      return;
    }
    // 앱 화면은 https 로 열리므로 http 서버는 브라우저가 막습니다(혼합 콘텐츠). 저장 전에 알려 줍니다.
    if (baseURL && !isHttpsUrl(baseURL)) {
      toast("중계 서버 주소는 https:// 로 시작하는 올바른 주소여야 합니다.", true);
      return;
    }
    if (apiKey && !apiKey.startsWith("sk-ant-")) toast("Anthropic API 키는 보통 sk-ant- 로 시작합니다. 다시 확인해 주세요.", true);
    if (!saveSettings({ apiKey, baseURL })) {
      toast("설정을 저장하지 못했습니다. 저장 공간이 없거나 브라우저의 저장 기능이 꺼져 있습니다.", true);
      return;
    }
    $("settings-saved").hidden = false;
    setTimeout(() => ($("settings-saved").hidden = true), 2000);
  });

  // Android 뒤로가기: 처리하면 true, 아니면 앱 종료
  window.__onBack = () => {
    if (!$("overlay").hidden) {
      abort?.abort();
      return true;
    }
    if (tab === "new" && showingResult) {
      showingResult = false;
      go(resultFrom);
      return true;
    }
    if (tab !== "new") {
      go("new");
      return true;
    }
    return false;
  };
}

renderChips();
renderFiles();
bind();
render();
if (!loadSettings().apiKey && !loadSettings().baseURL) {
  toast("처음 사용하시면 설정에서 Claude API 키를 입력해 주세요.");
}
