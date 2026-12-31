import {
  TRADES,
  describeError,
  makeClient,
  orderQuantity,
  runEstimate,
  type EstimateOptions,
  type EstimateResult,
} from "./estimate";
import { MAX_FILES, MAX_TOTAL_BASE64, prepareFile, type PreparedFile } from "./files";
import { CONFIDENCE_LABEL, formatNumber, groupByTrade, toCsv } from "./report";
import { SAMPLE_DATE, SAMPLE_IMAGE, SAMPLE_ITEM } from "./sample";
import {
  addHistory,
  deleteHistory,
  importBackup,
  loadHistory,
  makeBackup,
  loadSettings,
  saveSettings,
  type HistoryItem,
} from "./storage";

declare global {
  interface Window {
    /** Bridge injected by the Android app (absent in a browser) */
    AndroidBridge?: {
      shareFile(name: string, mime: string, content: string): void;
      keepScreenOn?(on: boolean): void;
    };
    /** Called on the Android back button. Returns true if handled */
    __onBack?: () => boolean;
  }
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// ---------- state ----------
type Tab = "new" | "history" | "settings";
let tab: Tab = "new";
let showingResult = false;
let resultFrom: Tab = "new"; // screen the result was opened from (where Back returns to)
let files: PreparedFile[] = [];
let pending = 0;
const selectedTrades = new Set<string>();
let current: HistoryItem | null = null;
let abort: AbortController | null = null;

// ---------- common ----------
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
    tab === "history" ? "History" : tab === "settings" ? "Settings" : onResult ? (current === SAMPLE_ITEM ? "Example Take-off" : "Take-off Result") : "Plan Material Estimator";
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

// ---------- files ----------
function renderFiles() {
  const list = $("file-list");
  list.innerHTML = files
    .map(
      (f) => `<li class="file-item">
        <img src="${f.thumb}" alt="">
        <div class="fi-name">${esc(f.name)}<span class="fi-size">${esc(f.sizeLabel)}</span></div>
        <button class="rm" data-rm="${f.id}" aria-label="Remove"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      </li>`,
    )
    .join("");
  if (pending) list.insertAdjacentHTML("beforeend", `<li class="file-item loading"><div class="fi-name">Preparing files… (${pending})</div></li>`);
  $("file-count").textContent = files.length ? `${files.length} file${files.length === 1 ? "" : "s"}` : "";
  $("file-hint").hidden = files.length > 0;
  ($("btn-run") as HTMLButtonElement).disabled = files.length === 0 || pending > 0;
}

// Process picks one at a time so the remaining-capacity math stays correct.
let addQueue: Promise<void> = Promise.resolve();
function addFiles(list: FileList | null): Promise<void> {
  const picked = list ? [...list] : [];
  addQueue = addQueue.then(() => addFilesNow(picked));
  return addQueue;
}

async function addFilesNow(list: File[]) {
  if (!list.length) return;
  // Count files still being prepared (pending) so rapid adds cannot exceed the limit.
  const incoming = [...list].slice(0, Math.max(0, MAX_FILES - files.length - pending));
  if (incoming.length < list.length) toast(`You can upload up to ${MAX_FILES} drawings.`, true);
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

function isHttpsUrl(v: string): boolean {
  if (/\s/.test(v)) return false;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && !!u.hostname;
  } catch {
    return false;
  }
}

// ---------- options ----------
function renderChips() {
  $("trade-chips").innerHTML = TRADES.map(
    (t) => `<button type="button" class="chip${selectedTrades.has(t) ? " on" : ""}" aria-pressed="${selectedTrades.has(t)}" data-trade="${esc(t)}">${esc(t)}</button>`,
  ).join("");
}

/** Only send numbers above 0; anything else (blank, negative, 0) means "unknown". */
function positive(v: string): string {
  const n = Number(v.trim());
  return v.trim() && Number.isFinite(n) && n > 0 ? v.trim() : "";
}

function readOptions(): EstimateOptions {
  return {
    units: ($("opt-units") as HTMLSelectElement).value === "metric" ? "metric" : "imperial",
    trades: TRADES.filter((t) => selectedTrades.has(t)),
    structure: ($("opt-structure") as HTMLSelectElement).value,
    floorHeight: positive(($("opt-height") as HTMLInputElement).value),
    floors: positive(($("opt-floors") as HTMLInputElement).value),
    includeWaste: ($("opt-waste") as HTMLInputElement).checked,
    note: ($("opt-note") as HTMLTextAreaElement).value,
  };
}

function updateUnitLabels() {
  const metric = ($("opt-units") as HTMLSelectElement).value === "metric";
  $("lbl-height-unit").textContent = metric ? "m" : "ft";
  ($("opt-height") as HTMLInputElement).placeholder = metric ? "e.g. 2.7" : "e.g. 9";
}

// ---------- run analysis ----------
const STEPS = ["Reading dimensions and legend", "Calculating base quantities", "Building the material list"];

async function run() {
  const settings = loadSettings();
  if (!settings.apiKey && !settings.baseURL) {
    toast("Please enter your Claude API key in Settings first.", true);
    fillSettings();
    go("settings");
    return;
  }
  const options = readOptions();
  const started = Date.now();
  $("overlay").hidden = false;
  // Move focus into the progress dialog (Cancel) for screen reader and keyboard users.
  $("btn-cancel").focus();
  $("ov-step").textContent = STEPS[0];
  $("ov-time").textContent = "0s";
  // Analysis takes 1–3 minutes. Keep the screen on so the connection is not dropped.
  window.AndroidBridge?.keepScreenOn?.(true);
  const timer = window.setInterval(() => {
    const s = Math.round((Date.now() - started) / 1000);
    $("ov-time").textContent = s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
  }, 500);
  abort = new AbortController();
  try {
    const client = makeClient(settings.apiKey || "proxy", settings.baseURL);
    const result = await runEstimate(
      client,
      files,
      options,
      ({ materials }) => {
        $("ov-step").textContent = materials > 0 ? `Estimating material ${materials}` : STEPS[1];
      },
      abort.signal,
    );
    const item: HistoryItem = {
      id: String(started),
      title: makeTitle(result, files),
      createdAt: started,
      thumb: files.find((f) => f.mediaType !== "application/pdf")?.thumb ?? files[0].thumb,
      fileNames: files.map((f) => f.name),
      options,
      result,
    };
    const stored = addHistory(item);
    showResult(item, "new");
    if (!stored) toast("The take-off is shown but could not be saved to History: device storage is full or turned off.", true);
  } catch (e) {
    toast(describeError(e), true);
  } finally {
    clearInterval(timer);
    window.AndroidBridge?.keepScreenOn?.(false);
    $("overlay").hidden = true;
    abort = null;
    // Return focus to the title on success, or to the Run button if we stayed on the input screen.
    if (document.activeElement === $("btn-cancel") || document.activeElement === document.body)
      (showingResult ? $("title") : $("btn-run")).focus();
  }
}

function makeTitle(r: EstimateResult, fs: { name: string }[]): string {
  // The model sometimes writes whole sentences here; the title keeps only the words before the first detail.
  const short = (s: string) => s.split(/[(,;:]|\.\s| with /)[0].trim().slice(0, 40).trim();
  const parts = [r.drawing.building_use, r.drawing.drawing_type].map(short).filter((s) => s && !/^(unknown|n\/a)$/i.test(s));
  return parts.join(" ") || fs[0]?.name || "Drawing analysis";
}

// ---------- result ----------
const AI_DISCLAIMER = $("res-disclaimer").textContent!;
const SAMPLE_DISCLAIMER = "These quantities were calculated by AI for a fictional building. Do not order or build from them.";

function zoomPlan(on: boolean) {
  $("plan").classList.toggle("zoom", on);
  $("btn-plan").setAttribute("aria-pressed", String(on));
}

function showResult(item: HistoryItem, from: Tab) {
  current = item;
  showingResult = true;
  resultFrom = from;
  tab = "new";
  const r = item.result;
  const sample = item === SAMPLE_ITEM;
  const drawings = `${item.fileNames.length} drawing${item.fileNames.length === 1 ? "" : "s"}`;
  $("sample-note").hidden = !sample;
  // Loaded only when the example is opened, so normal use never downloads it.
  if (sample) ($("plan-img") as HTMLImageElement).src = SAMPLE_IMAGE;
  zoomPlan(false);
  $("res-disclaimer").textContent = sample ? SAMPLE_DISCLAIMER : AI_DISCLAIMER;
  $("btn-new").textContent = sample ? "Use my drawing" : "New analysis";
  const lowCount = r.materials.filter((m) => m.confidence === "low").length;

  $("res-summary").innerHTML = `
    <div class="sum-head"><div>
      <h2>${esc(item.title)}</h2>
      <div class="sum-sub">${sample ? SAMPLE_DATE : new Date(item.createdAt).toLocaleString("en-US")} · ${drawings}</div>
    </div></div>
    ${r.drawing.summary ? `<p class="sum-text">${esc(r.drawing.summary)}</p>` : ""}
    <dl class="kv">
      <dt>Drawing</dt><dd>${esc(r.drawing.drawing_type)}</dd>
      <dt>Structure</dt><dd>${esc(r.drawing.structure_type)}</dd>
      ${r.drawing.scale ? `<dt>Scale</dt><dd>${esc(r.drawing.scale)}</dd>` : ""}
      <dt>Dimensions</dt><dd>${esc(r.drawing.overall_dimensions)}</dd>
    </dl>
    <div class="stats">
      <div class="stat"><b>${r.materials.length}</b><span>Materials</span></div>
      <div class="stat"><b>${groupByTrade(r.materials).length}</b><span>Trades</span></div>
      <div class="stat"><b>${lowCount}</b><span>Low confidence</span></div>
    </div>`;

  $("seg-materials").innerHTML = r.materials.length
    ? groupByTrade(r.materials)
        .map(
          ([trade, ms]) => `<div class="trade-group">
        <div class="trade-head">${esc(trade)} <span>${ms.length}</span></div>
        ${ms
          .map(
            (m) => `<div class="mat">
            <div class="mat-top">
              <div><div class="mat-name">${esc(m.name)}</div><div class="mat-spec">${esc(m.spec)}</div></div>
              <div class="mat-qty"><b>${formatNumber(orderQuantity(m))}</b> ${esc(m.unit)}
                <small>${m.waste_rate > 0 ? `net ${formatNumber(m.quantity)} + waste ${formatNumber(m.waste_rate)}%` : "no waste"}</small></div>
            </div>
            <div class="mat-foot">
              <span class="badge ${esc(m.confidence)}">Confidence: ${esc(CONFIDENCE_LABEL[m.confidence] ?? m.confidence)}</span>
              <button class="basis-btn" data-basis>Calculation</button>
            </div>
            <div class="basis" hidden>${esc(m.basis)}</div>
          </div>`,
          )
          .join("")}
      </div>`,
        )
        .join("")
    : `<p class="empty">No materials were estimated. Check the Notes tab.</p>`;

  $("seg-base").innerHTML = r.base_quantities.length
    ? `<div class="card"><table class="tbl">${r.base_quantities
        .map(
          (q) => `<tr><td>${esc(q.item)}<span class="b">${esc(q.basis)}</span></td>
          <td class="v">${formatNumber(q.value)} ${esc(q.unit)}</td></tr>`,
        )
        .join("")}</table></div>`
    : `<p class="empty">No base quantities.</p>`;

  const list = (title: string, items: string[], cls = "") =>
    items.length
      ? `<div class="card ${cls}"><div class="card-title">${title}</div><ul class="note-list">${items
          .map((t) => `<li>${esc(t)}</li>`)
          .join("")}</ul></div>`
      : "";
  $("seg-notes").innerHTML =
    list("Warnings", r.warnings, "warn") +
    list("Assumptions", r.assumptions) +
    list("To improve accuracy", r.missing_info, "need") +
    (r.accuracy_note ? `<div class="card"><div class="card-title">Expected accuracy</div><p class="flush">${esc(r.accuracy_note)}</p></div>` : "");

  selectSeg("materials");
  render();
  window.scrollTo(0, 0);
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
  if (current === SAMPLE_ITEM) {
    saveTextFile("material_estimate_example.csv", "text/csv", toCsv(current.result, `Sample cabin (example, analyzed by AI on ${SAMPLE_DATE})`, SAMPLE_DISCLAIMER), "CSV file saved.");
    return;
  }
  // File name kept ASCII for compatibility.
  saveTextFile(`material_estimate_${stamp(current.createdAt)}.csv`, "text/csv", toCsv(current.result, current.title), "CSV file saved.");
}

/** Saves a text file: the share sheet in the Android app, a download in the browser. */
function saveTextFile(name: string, mime: string, text: string, doneMsg: string) {
  if (window.AndroidBridge) {
    window.AndroidBridge.shareFile(name, mime, text);
    return;
  }
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast(doneMsg);
}

const stamp = (t: number) => {
  const d = new Date(t);
  const p2 = (v: number) => String(v).padStart(2, "0");
  return `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}_${p2(d.getHours())}${p2(d.getMinutes())}`;
};

// ---------- backup (phone app <-> website) ----------
function exportBackup() {
  const b = makeBackup();
  if (!b.history.length) {
    toast("No history to export yet.", true);
    return;
  }
  saveTextFile(
    `material_estimator_backup_${stamp(b.exportedAt)}.json`,
    "application/json",
    JSON.stringify(b),
    `Backup saved (${b.history.length} record${b.history.length === 1 ? "" : "s"}).`,
  );
}

async function importBackupFile(file: File | undefined) {
  if (!file) return;
  if (file.size > 20 * 1024 * 1024) {
    toast("This file is too large to be a backup.", true);
    return;
  }
  let text: string;
  try {
    text = await file.text();
  } catch {
    toast("Could not read the file.", true);
    return;
  }
  const r = importBackup(text);
  if (!r.ok) {
    toast(r.error, true);
    return;
  }
  const parts = [];
  if (r.added) parts.push(`${r.added} added`);
  if (r.updated) parts.push(`${r.updated} updated`);
  let msg = parts.length ? `Imported: ${parts.join(", ")}.` : "Everything in this backup is already here.";
  if (r.dropped) msg += ` ${r.dropped} older record${r.dropped === 1 ? " was" : "s were"} left out (limit 30).`;
  toast(msg, r.dropped > 0);
  renderHistory();
}

function newAnalysis() {
  const sample = current === SAMPLE_ITEM;
  showingResult = false;
  current = null;
  // If the result was opened from History or is the example, keep the drawings prepared on the input screen.
  if (resultFrom === "new" && !sample) {
    files = [];
    renderFiles();
  }
  go("new");
}

// ---------- history ----------
function renderHistory() {
  const items = loadHistory();
  $("history-empty").hidden = items.length > 0;
  $("history-list").innerHTML = items
    .map(
      (h) => `<li data-open="${esc(h.id)}">
        <img src="${esc(h.thumb)}" alt="">
        <div class="h-main"><div class="h-title">${esc(h.title)}</div>
          <div class="h-sub">${new Date(h.createdAt).toLocaleString("en-US")} · ${h.result.materials.length} materials</div></div>
        <button class="rm" data-del="${esc(h.id)}" aria-label="Delete"><svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg></button>
      </li>`,
    )
    .join("");
}

// ---------- settings ----------
function fillSettings() {
  const s = loadSettings();
  ($("set-show") as HTMLInputElement).checked = false;
  ($("set-key") as HTMLInputElement).type = "password";
  ($("set-key") as HTMLInputElement).value = s.apiKey;
  ($("set-base") as HTMLInputElement).value = s.baseURL;
}

// ---------- events ----------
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
  $("trade-chips").addEventListener("click", (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>("[data-trade]")?.dataset.trade;
    if (!t) return;
    if (selectedTrades.has(t)) selectedTrades.delete(t);
    else selectedTrades.add(t);
    renderChips();
  });
  $("opt-units").addEventListener("change", updateUnitLabels);
  $("btn-run").addEventListener("click", run);
  // The example needs no key, sends nothing and is not saved to History.
  $("btn-sample").addEventListener("click", () => {
    $("toast").hidden = true;
    showResult(SAMPLE_ITEM, "new");
    $("title").focus();
  });
  $("btn-plan").addEventListener("click", () => zoomPlan(!$("plan").classList.contains("zoom")));
  $("btn-cancel").addEventListener("click", () => abort?.abort());
  $("btn-export").addEventListener("click", exportCsv);
  $("btn-backup-export").addEventListener("click", exportBackup);
  const backupInput = $("in-backup") as HTMLInputElement;
  backupInput.addEventListener("change", async () => {
    await importBackupFile(backupInput.files?.[0]);
    backupInput.value = "";
  });
  $("btn-new").addEventListener("click", newAnalysis);
  $("btn-back").addEventListener("click", () => window.__onBack?.());
  document.querySelectorAll<HTMLButtonElement>(".tab").forEach((b) =>
    b.addEventListener("click", () => {
      const next = b.dataset.tab as Tab;
      if (next === "settings") fillSettings();
      // Leaving a History result for another tab closes it (so the New tab never shows a stale result).
      if (showingResult && resultFrom !== "new") showingResult = false;
      go(next);
    }),
  );
  document.querySelectorAll<HTMLButtonElement>(".seg-btn").forEach((b) =>
    b.addEventListener("click", () => selectSeg(b.dataset.seg!)),
  );
  $("seg-materials").addEventListener("click", (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>("[data-basis]");
    const basis = btn?.closest(".mat")?.querySelector<HTMLElement>(".basis");
    if (basis) basis.hidden = !basis.hidden;
  });
  $("history-list").addEventListener("click", (e) => {
    const target = e.target as HTMLElement;
    const del = target.closest<HTMLElement>("[data-del]")?.dataset.del;
    if (del) {
      if (confirm("Delete this record?")) {
        if (!deleteHistory(del)) toast("Could not delete the record: device storage is turned off.", true);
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
    // Strip line breaks/spaces picked up while copy-pasting; they are never part of a key.
    const apiKey = ($("set-key") as HTMLInputElement).value.replace(/\s+/g, "");
    const baseURL = ($("set-base") as HTMLInputElement).value.trim().replace(/\/+$/, "");
    // Request headers accept printable ASCII only (anything else makes every request fail).
    if (apiKey && !/^[\x21-\x7e]+$/.test(apiKey)) {
      toast("The API key contains invalid characters. Please copy it again.", true);
      return;
    }
    // The app page is served over https, so http servers are blocked (mixed content). Warn before saving.
    if (baseURL && !isHttpsUrl(baseURL)) {
      toast("The proxy server URL must be a valid address starting with https://.", true);
      return;
    }
    if (apiKey && !apiKey.startsWith("sk-ant-")) toast("Anthropic API keys usually start with sk-ant-. Please double-check it.", true);
    if (!saveSettings({ apiKey, baseURL })) {
      toast("Could not save settings: device storage is full or turned off.", true);
      return;
    }
    $("settings-saved").hidden = false;
    setTimeout(() => ($("settings-saved").hidden = true), 2000);
  });

  // Android back: true if handled, otherwise the app closes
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

// Offline cache only on a real website (not inside the Android/iOS/desktop app shells).
function registerServiceWorker() {
  const inShell = location.hostname === "appassets.androidplatform.net" || location.protocol === "app:";
  if (!inShell && location.protocol === "https:" && "serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

renderChips();
renderFiles();
bind();
registerServiceWorker();
updateUnitLabels();
render();
if (!loadSettings().apiKey && !loadSettings().baseURL) {
  toast("First time? See the example, or enter your Claude API key in Settings.");
}
