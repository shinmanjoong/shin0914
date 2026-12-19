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

export function saveSettings(s: Settings): void {
  localStorage.setItem(K_SETTINGS, JSON.stringify(s));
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

export function addHistory(item: HistoryItem): void {
  let list = [item, ...loadHistory().filter((h) => h.id !== item.id)].slice(0, MAX_HISTORY);
  // If storage is full, drop the oldest records first.
  while (list.length) {
    try {
      localStorage.setItem(K_HISTORY, JSON.stringify(list));
      return;
    } catch {
      list = list.slice(0, -1);
    }
  }
}

export function deleteHistory(id: string): void {
  localStorage.setItem(K_HISTORY, JSON.stringify(loadHistory().filter((h) => h.id !== id)));
}
