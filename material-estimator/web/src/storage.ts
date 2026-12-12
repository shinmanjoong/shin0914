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

const K_SETTINGS = "me.settings.v1";
const K_HISTORY = "me.history.v1";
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
  // 저장 중 끊기거나 예전 형식인 기록은 건너뜁니다(화면 전체가 멈추지 않게).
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
  // 저장 공간이 모자라면 오래된 기록부터 지웁니다.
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
