import type { EstimateOptions, EstimateResult } from "./estimate";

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

export function loadHistory(): HistoryItem[] {
  const list = read<unknown>(K_HISTORY, []);
  if (!Array.isArray(list)) return [];
  // Skip records that were cut off while saving or use an old format (so the UI never breaks).
  return list.filter(
    (h): h is HistoryItem =>
      !!h &&
      typeof h === "object" &&
      typeof (h as HistoryItem).id === "string" &&
      Array.isArray((h as HistoryItem).result?.materials) &&
      Array.isArray((h as HistoryItem).fileNames),
  );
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
