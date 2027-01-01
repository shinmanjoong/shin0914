import type { EstimateOptions, EstimateResult, Usage } from "./estimate";

export interface HistoryItem {
  id: string;
  title: string;
  createdAt: number;
  thumb: string;
  fileNames: string[];
  /** 화면·CSV에 보여 줄 파일 이름과 분석한 쪽수. 예전 기록에는 없습니다. */
  fileLabels?: string[];
  /** 분석한 쪽수 합계(그림은 1쪽). 쪽수를 모르는 PDF가 섞이면 없습니다. */
  pageTotal?: number;
  options: EstimateOptions;
  result: EstimateResult;
  usage?: Usage;
}

export interface Settings {
  apiKey: string;
  baseURL: string;
}

// 영문판(/estimator/)과 같은 사이트에 올라가므로 설정을 함께 씁니다. 한쪽에서 넣은 API 키를 다시 넣지 않아도 됩니다.
const K_SETTINGS = "me-en.settings.v1";
// 분석 기록은 언어가 달라 따로 둡니다.
const K_HISTORY = "me-kr.history.v1";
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

/** 저장하고, 브라우저가 거부하면(공간 부족, 비공개 창 등) false */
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

/** 이 기록 하나도 저장하지 못했으면 false */
export function addHistory(item: HistoryItem): boolean {
  let list = [item, ...loadHistory().filter((h) => h.id !== item.id)].slice(0, MAX_HISTORY);
  // 저장 공간이 모자라면 오래된 기록부터 지웁니다.
  while (list.length) {
    if (write(K_HISTORY, list)) return true;
    list = list.slice(0, -1);
  }
  return false;
}

export function deleteHistory(id: string): boolean {
  return write(K_HISTORY, loadHistory().filter((h) => h.id !== id));
}
