import { normalizeResult, type EstimateOptions, type EstimateResult } from "./estimate";

export interface HistoryItem {
  id: string;
  title: string;
  createdAt: number;
  thumb: string;
  fileNames: string[];
  options: EstimateOptions;
  result: EstimateResult;
}

export interface Settings {
  apiKey: string;
  baseURL: string;
}

const K_SETTINGS = "me-en.settings.v1";
const K_HISTORY = "me-en.history.v1";
const MAX_HISTORY = 30;

function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function loadSettings(): Settings {
  const s = read<Partial<Settings> | null>(K_SETTINGS, {}) ?? {};
  return {
    apiKey: typeof s.apiKey === "string" ? s.apiKey : "",
    baseURL: typeof s.baseURL === "string" ? s.baseURL : "",
  };
}

/** Writes to localStorage; false when the browser refuses (quota full, private mode, storage disabled). */
function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function saveSettings(s: Settings): boolean {
  return write(K_SETTINGS, s);
}

/** Records that were cut off while saving, use an old format or come from a bad backup file are skipped (so the UI never breaks). */
function isHistoryItem(h: unknown): h is HistoryItem {
  return (
    !!h &&
    typeof h === "object" &&
    typeof (h as HistoryItem).id === "string" &&
    Array.isArray((h as HistoryItem).result?.materials) &&
    Array.isArray((h as HistoryItem).fileNames)
  );
}

export function loadHistory(): HistoryItem[] {
  const list = read<unknown>(K_HISTORY, []);
  if (!Array.isArray(list)) return [];
  return list.filter(isHistoryItem);
}

/** False if not even this one record fits in storage. */
export function addHistory(item: HistoryItem): boolean {
  let list = [item, ...loadHistory().filter((h) => h.id !== item.id)].slice(0, MAX_HISTORY);
  // If storage is full, drop the oldest records first.
  while (list.length) {
    if (write(K_HISTORY, list)) return true;
    list = list.slice(0, -1);
  }
  return false;
}

export function deleteHistory(id: string): boolean {
  return write(K_HISTORY, loadHistory().filter((h) => h.id !== id));
}

// ---------- backup: move history between the phone app and the website ----------

const BACKUP_APP = "plan-material-estimator";

export interface Backup {
  app: typeof BACKUP_APP;
  version: 1;
  exportedAt: number;
  history: HistoryItem[];
}

/** History only. The API key is never written to the file (it is a secret and stays on each device). */
export function makeBackup(now = Date.now()): Backup {
  return { app: BACKUP_APP, version: 1, exportedAt: now, history: loadHistory() };
}

export type ImportResult =
  | { ok: true; added: number; updated: number; total: number; dropped: number }
  | { ok: false; error: string };

/** Merges a backup file into this device's history. Same record id: the newer copy wins. Newest first, up to 30. */
export function importBackup(text: string): ImportResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "This file is not a backup from Plan Material Estimator." };
  }
  const b = data as Partial<Backup> | null;
  if (!b || typeof b !== "object" || b.app !== BACKUP_APP || !Array.isArray(b.history)) {
    return { ok: false, error: "This file is not a backup from Plan Material Estimator." };
  }
  if (typeof b.version !== "number" || b.version > 1) {
    return { ok: false, error: "This backup was made by a newer version of the app. Update the app and try again." };
  }
  const incoming = b.history.filter(isHistoryItem).map((h) => ({
    ...h,
    createdAt: Number.isFinite(h.createdAt) ? h.createdAt : 0,
    title: typeof h.title === "string" ? h.title : "Untitled",
    fileNames: h.fileNames.filter((f): f is string => typeof f === "string"),
    result: normalizeResult(h.result),
    // Only inline images are allowed as thumbnails.
    thumb: typeof h.thumb === "string" && h.thumb.startsWith("data:image/") ? h.thumb : "",
  }));
  if (!incoming.length) return { ok: false, error: "The backup file has no records." };

  const before = new Map(loadHistory().map((h) => [h.id, h]));
  const byId = new Map(before);
  const changed = new Set<string>();
  for (const h of incoming) {
    const have = byId.get(h.id);
    if (have && h.createdAt <= have.createdAt) continue;
    byId.set(h.id, h);
    changed.add(h.id);
  }
  let list = [...byId.values()].sort((a, b2) => b2.createdAt - a.createdAt).slice(0, MAX_HISTORY);
  // If storage is full, drop the oldest records first.
  while (list.length && !write(K_HISTORY, list)) list = list.slice(0, -1);
  if (!list.length) return { ok: false, error: "Could not import: device storage is full or turned off." };
  const kept = list.filter((h) => changed.has(h.id));
  const added = kept.filter((h) => !before.has(h.id)).length;
  const updated = kept.length - added;
  const dropped = changed.size - kept.length;
  return { ok: true, added, updated, total: list.length, dropped };
}
