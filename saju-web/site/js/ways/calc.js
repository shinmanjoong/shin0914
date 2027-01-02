// 여러 점술의 계산. 하늘의 자리는 해 0.02도, 달 0.05도 안쪽으로 맞고(astronomy-engine과 대조), 자미두수 배치는 iztro와 대조했다(test/ways.test.mjs).
import { solarToLunar } from "../saju.js";
const RAD = Math.PI / 180, mod = (a, n) => ((a % n) + n) % n;
const sin = d => Math.sin(d * RAD), cos = d => Math.cos(d * RAD);
/** UTC 분 → J2000부터의 율리우스 세기(역학시로 약 1분 당긴다) */
const century = utc => (utc / 1440 - 10957.5 + 60 / 86400) / 36525;

/** 해의 황경(도). Meeus 25장의 낮은 정밀도 식 */
export function sunLongitude(utc) {
  const t = century(utc), M = 357.52911 + 35999.05029 * t;
  const C = (1.914602 - 0.004817 * t) * sin(M) + 0.019993 * sin(2 * M) + 0.000289 * sin(3 * M);
  return mod(280.46646 + 36000.76983 * t + 0.0003032 * t * t + C - 0.00569 - 0.00478 * sin(125.04 - 1934.136 * t), 360);
}
// Meeus 47장의 큰 항. [D, M, M', F, 백만분의 1도]
const MOON = [[0, 0, 1, 0, 6288774], [2, 0, -1, 0, 1274027], [2, 0, 0, 0, 658314], [0, 0, 2, 0, 213618], [0, 1, 0, 0, -185116], [0, 0, 0, 2, -114332], [2, 0, -2, 0, 58793], [2, -1, -1, 0, 57066], [2, 0, 1, 0, 53322], [2, -1, 0, 0, 45758], [0, 1, -1, 0, -40923], [1, 0, 0, 0, -34720], [0, 1, 1, 0, -30383], [2, 0, 0, -2, 15327], [0, 0, 1, 2, -12528], [0, 0, 1, -2, 10980], [4, 0, -1, 0, 10675], [0, 0, 3, 0, 10034], [4, 0, -2, 0, 8548], [2, 1, -1, 0, -7888], [2, 1, 0, 0, -6766], [1, 0, -1, 0, -5163], [1, 1, 0, 0, 4987], [2, -1, 1, 0, 4036], [2, 0, 2, 0, 3994], [4, 0, 0, 0, 3861], [2, 0, -3, 0, 3665]];
/** 달의 황경(도) */
export function moonLongitude(utc) {
  const t = century(utc), D = 297.8501921 + 445267.1114034 * t, M = 357.5291092 + 35999.0502909 * t, P = 134.9633964 + 477198.8675055 * t, F = 93.272095 + 483202.0175233 * t;
  let x = 0;
  for (const [d, m, p, f, a] of MOON) x += a * sin(d * D + m * M + p * P + f * F);
  return mod(218.3164477 + 481267.88123421 * t + x / 1e6 - 0.00478 * sin(125.04 - 1934.136 * t), 360);
}
/** 동쪽 지평선에 떠오르는 황경(상승점) */
export function ascendant(utc, lat, lon) {
  const d = utc / 1440 - 10957.5, e = 23.4393 - 0.0130042 * d / 36525;
  const lst = 280.46061837 + 360.98564736629 * d + lon;
  return mod(Math.atan2(cos(lst), -(sin(lst) * cos(e) + Math.tan(lat * RAD) * sin(e))) / RAD, 360);
}
/** 인도 점성술의 라히리 아야남샤(도) */
export const ayanamsa = utc => { const t = century(utc); return 23.85709 + 1.396971 * t + 0.000308 * t * t; };
export const signOf = lon => Math.floor(lon / 30);

// ---- 조티쉬: 낙샤트라와 비쇼타리 다샤 ----
export const DASHA_YEARS = [7, 20, 6, 10, 7, 18, 16, 19, 17]; // 케투 금성 해 달 화성 라후 목성 토성 수성
export function dasha(moonSidereal, utc, now) {
  const part = moonSidereal / (360 / 27), first = Math.floor(part) % 9;
  let lord = first, end = utc + (1 - (part % 1)) * DASHA_YEARS[lord] * 525960, start = end - DASHA_YEARS[lord] * 525960;
  while (end <= now) { lord = (lord + 1) % 9; start = end; end += DASHA_YEARS[lord] * 525960; }
  return { lord, start, end };
}

// ---- 자미두수 ----
const SERIES = [[0, 0], [1, -1], [2, -3], [3, -4], [4, -5], [5, -8]], SOUTH = [[6, 0], [7, 1], [8, 2], [9, 3], [10, 4], [11, 5], [12, 6], [13, 10]];
// 별 번호: 자미 천기 태양 무곡 천동 염정 천부 태음 탐랑 거문 천상 천량 칠살 파군 / 문창 문곡 좌보 우필
const CHANGE = [[5, 13, 3, 2], [1, 11, 0, 7], [4, 1, 14, 5], [7, 4, 1, 9], [8, 7, 17, 1], [3, 8, 11, 15], [2, 3, 7, 4], [9, 2, 15, 14], [11, 0, 16, 3], [13, 9, 7, 8]];
/** c는 fourPillars의 결과(시각을 알 때). 음력 달은 윤달 15일까지 그달, 16일부터 다음 달로 본다 */
export function ziwei(c, place) {
  const day = Math.floor((c.utc + Math.round(place.lon * 4)) / 1440) + (c.lateNightBorn ? 1 : 0), g = new Date(day * 864e5);
  const lunar = solarToLunar(g.getUTCFullYear(), g.getUTCMonth() + 1, g.getUTCDate());
  const m = lunar.m + (lunar.leap && lunar.d > 15 ? 1 : 0), h = c.hour.branch, year = mod(lunar.y - 4, 10);
  const life = mod(2 + m - 1 - h, 12), body = mod(2 + m - 1 + h, 12), stemAt = b => mod((year % 5) * 2 + 2 + mod(b - 2, 12), 10);
  // 명궁의 납음오행으로 국을 정한다
  const sound = ((stemAt(life) >> 1) + 1 + [1, 1, 2, 2, 3, 3][life % 6] - 1) % 5, bureau = [3, 4, 2, 6, 5][sound];
  const q = Math.ceil(lunar.d / bureau), r = q * bureau - lunar.d, z = mod(1 + (r % 2 ? q - r : q + r), 12), f = mod(4 - z, 12);
  const stars = Array(18);
  for (const [s, o] of SERIES) stars[s] = mod(z + o, 12);
  for (const [s, o] of SOUTH) stars[s] = mod(f + o, 12);
  [stars[14], stars[15], stars[16], stars[17]] = [mod(10 - h, 12), mod(4 + h, 12), mod(4 + m - 1, 12), mod(10 - m + 1, 12)];
  const change = CHANGE[year];
  // 궁은 명궁에서 거꾸로: 명 형제 부부 자녀 재백 질액 천이 노복 관록 전택 복덕 부모
  const palaces = Array.from({ length: 12 }, (_, i) => { const b = mod(life - i, 12); return { i, branch: b, stem: stemAt(b), body: b === body, stars: stars.flatMap((at, s) => (at === b ? [{ s, change: change.indexOf(s) }] : [])) }; });
  return { lunar, bureau, palaces };
}

// ---- 주역과 육효 ----
// 팔괘는 아래 효부터 2진수: 건7 태3 리5 진1 손6 감2 간4 곤0
const KING = { 7: [1, 34, 5, 26, 11, 9, 14, 43], 1: [25, 51, 3, 27, 24, 42, 21, 17], 2: [6, 40, 29, 4, 7, 59, 64, 47], 4: [33, 62, 39, 52, 15, 53, 56, 31], 0: [12, 16, 8, 23, 2, 20, 35, 45], 6: [44, 32, 48, 18, 46, 57, 50, 28], 5: [13, 55, 63, 22, 36, 37, 30, 49], 3: [10, 54, 60, 41, 19, 61, 38, 58] };
const UPPER = [7, 1, 2, 4, 0, 6, 5, 3];
/** 아래에서 위로 여섯 효(1 양, 0 음) → 문왕 괘 번호 */
export const hexagram = l => KING[l[0] + l[1] * 2 + l[2] * 4][UPPER.indexOf(l[3] + l[4] * 2 + l[5] * 4)];
const INNER = { 7: [0, 2, 4], 0: [7, 5, 3], 1: [0, 2, 4], 6: [1, 11, 9], 2: [2, 4, 6], 5: [3, 1, 11], 4: [4, 6, 8], 3: [5, 3, 1] };
const OUTER = { 7: [6, 8, 10], 0: [1, 11, 9], 1: [6, 8, 10], 6: [7, 5, 3], 2: [8, 10, 0], 5: [9, 7, 5], 4: [10, 0, 2], 3: [11, 9, 7] };
const PALACE_ELEMENT = { 7: 3, 3: 3, 5: 1, 1: 0, 6: 0, 2: 4, 4: 2, 0: 2 };
export const BRANCH_ELEMENT = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
/** 납갑: 효마다 지지와 육친(0 형제 1 자손 2 처재 3 관귀 4 부모), 세효와 응효 */
export function najia(l) {
  const lower = l[0] + l[1] * 2 + l[2] * 4, upper = l[3] + l[4] * 2 + l[5] * 4, diff = lower ^ upper;
  // 위아래 괘의 차이로 세효 자리와 본궁을 찾는다
  const [self, palace] = { 0: [6, upper], 1: [1, upper], 3: [2, upper], 7: [3, upper], 6: [4, lower ^ 7], 4: [5, lower ^ 7], 5: [4, lower ^ 7], 2: [3, lower] }[diff];
  const e = PALACE_ELEMENT[palace], branches = [...INNER[lower], ...OUTER[upper]];
  return { palace, self, other: self > 3 ? self - 3 : self + 3, lines: branches.map(b => ({ branch: b, kin: mod(BRANCH_ELEMENT[b] - e, 5) })) };
}
/** 달이나 날의 지지(by)가 효의 지지(line)를 돕는 정도: 같은 오행이거나 효를 낳으면 +1, 누르면 -1, 그 밖에는 0 */
export const support = (line, by) => { const k = mod(BRANCH_ELEMENT[by] - BRANCH_ELEMENT[line], 5); return k === 0 || k === 4 ? 1 : k === 3 ? -1 : 0; };

// ---- 수비학 ----
const digits = n => [...String(n)].reduce((a, x) => a + +x, 0);
export const reduce = (n, masters = true) => { while (n > 9 && !(masters && [11, 22, 33].includes(n))) n = digits(n); return n; };
export const lifePath = ({ y, m, d }) => reduce(reduce(y) + reduce(m) + reduce(d));
export const personalYear = ({ m, d }, year) => reduce(reduce(year, false) + reduce(m, false) + reduce(d, false), false);
