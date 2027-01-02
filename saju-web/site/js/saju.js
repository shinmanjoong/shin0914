// 사주 여덟 글자 계산. 화면과 무관한 함수만 둔다.
import { TERM_START, TERMS, LUNAR_START, LUNAR, ZONES } from "./tables.js";

export const STEMS = [..."갑을병정무기경신임계"];
export const STEMS_HANJA = [..."甲乙丙丁戊己庚辛壬癸"];
export const BRANCHES = [..."자축인묘진사오미신유술해"];
export const BRANCHES_HANJA = [..."子丑寅卯辰巳午未申酉戌亥"];
export const ANIMALS = ["쥐", "소", "호랑이", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지"];
export const ELEMENTS = ["목", "화", "토", "금", "수"];
const BRANCH_ELEMENT = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
const BRANCH_MAIN = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8]; // 지지의 본기(정기)에 해당하는 천간
const TEN_GODS = ["비견", "겁재", "식신", "상관", "편재", "정재", "편관", "정관", "편인", "정인"];

export const MIN_YEAR = 1920;
export const MAX_YEAR = 2049;
export const KOREA = { zone: "Asia/Seoul", lon: 127 }; // 평균태양시 = UTC + 경도 1도마다 4분 (동경 127도는 8시간 28분)
const DAY = 1440;
const mod = (a, n) => ((a % n) + n) % n;
const dayNo = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5;
const fromDayNo = n => { const t = new Date(n * 864e5); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; };

export const stemElement = s => s >> 1;
export const branchElement = b => BRANCH_ELEMENT[b];

export function validDate(y, m, d) {
  const t = fromDayNo(dayNo(y, m, d));
  return t.y === y && t.m === m && t.d === d;
}

/** i번째 절기(0 = 1919년 소한)가 드는 UTC 분 */
const termAt = i => TERM_START + Math.round(i * 43829.07) + parseInt(TERMS.substr(i * 3, 3), 36) - 5000;

/** 음력 날짜를 양력으로. 없는 날짜면 null */
export function lunarToSolar(y, m, d, leap = false) {
  let day = LUNAR_START;
  for (let yy = 1919; yy <= MAX_YEAR; yy++) {
    const v = parseInt(LUNAR.substr((yy - 1919) * 4, 4), 36);
    const leapMonth = v % 16, big = v >> 4;
    const count = leapMonth ? 13 : 12;
    for (let i = 0; i < count; i++) {
      const isLeap = leapMonth > 0 && i === leapMonth;
      const month = leapMonth > 0 && i >= leapMonth ? i : i + 1;
      const length = big & (1 << i) ? 30 : 29;
      if (yy === y && month === m && isLeap === leap) return d >= 1 && d <= length ? fromDayNo(day + d - 1) : null;
      day += length;
    }
    if (yy >= y) return null;
  }
  return null;
}

/** 음력 달의 날수(평달) */
export const lunarMonthDays = (y, m, leap = false) => (lunarToSolar(y, m, 30, leap) ? 30 : 29);
/** 양력 날짜를 음력으로 */
export function solarToLunar(y, m, d) {
  const n = dayNo(y, m, d);
  for (const ly of [y, y - 1]) for (let lm = 12; lm > 0; lm--) for (const leap of [true, false]) {
    const t = lunarToSolar(ly, lm, 1, leap), k = t && n - dayNo(t.y, t.m, t.d);
    if (t && k >= 0 && k < lunarMonthDays(ly, lm, leap)) return { y: ly, m: lm, d: k + 1, leap };
  }
  return null;
}

/** 한국의 시계 시각을 UTC 분으로. 옛 표준시와 서머타임을 반영한다 */
function koreaToUtc(y, m, d, minutes) {
  const local = dayNo(y, m, d) * DAY + minutes;
  for (let i = ZONES.length - 1; i >= 0; i--) {
    const utc = local - ZONES[i][1];
    if (utc >= ZONES[i][0]) return { utc, offset: ZONES[i][1] };
  }
  return { utc: local - 540, offset: 540 };
}

const formats = {};
/** 그 시간대가 UTC보다 몇 분 빠른지 */
export function zoneOffset(zone, utc) {
  formats[zone] ??= new Intl.DateTimeFormat("en-US", { timeZone: zone, calendar: "gregory", numberingSystem: "latn", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
  const p = {};
  for (const { type, value } of formats[zone].formatToParts(utc * 6e4)) p[type] = +value;
  return Math.round(Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) / 6e4 - utc);
}

/** 태어난 곳의 시계 시각을 UTC 분으로. 시계가 겹치는 때는 앞선 쪽으로 본다 */
function localToUtc(zone, y, m, d, minutes) {
  if (zone === KOREA.zone) return koreaToUtc(y, m, d, minutes);
  const local = dayNo(y, m, d) * DAY + minutes;
  const before = zoneOffset(zone, local - 1560), after = zoneOffset(zone, local + 1560);
  const offset = [before, after].find(o => zoneOffset(zone, local - o) === o) ?? before;
  return { utc: local - offset, offset };
}

const pillar = n => ({ n, stem: n % 10, branch: n % 12 });
const pillarOf = (stem, branch) => pillar(mod(6 * stem - 5 * branch, 60));

/**
 * 태어난 때의 사주.
 * minutes: 0~1439 또는 null(시각 모름)
 * place: { zone: IANA 시간대, lon: 경도 }
 * lateNight: "next"(밤 11시부터 다음 날 일주) 또는 "same"(자정까지 그날 일주)
 */
export function fourPillars({ y, m, d, minutes = null, lateNight = "next", place = KOREA }) {
  const known = minutes !== null;
  const solarOffset = Math.round(place.lon * 4);
  const { utc, offset } = localToUtc(place.zone, y, m, d, known ? minutes : 720);

  // 연주와 월주: 절기가 드는 시각이 경계
  let i = Math.floor((utc - TERM_START) / 43829.07) + 1;
  i = Math.min(i, TERMS.length / 3 - 2);
  while (termAt(i) > utc) i--;
  const sajuYear = 1919 + Math.floor((i - 1) / 12);
  const monthIndex = mod(i - 1, 12); // 0 = 인월
  const year = pillar(mod(sajuYear - 4, 60));
  const month = pillarOf(mod((year.stem % 5) * 2 + 2 + monthIndex, 10), mod(monthIndex + 2, 12));

  // 그날 안에 절기가 드는지(시각을 모를 때 알려 줄 것)
  const start = localToUtc(place.zone, y, m, d, 0).utc;
  const termToday = [i, i + 1].some(k => k < TERMS.length / 3 && termAt(k) > start && termAt(k) < start + DAY);

  // 일주와 시주: 태양시 기준
  const dayBase = n => mod(n + 17, 60); // 1970-01-01 = 신사(17)
  let day, hour = null, solar = null, lateNightBorn = false;
  if (known) {
    const local = utc + solarOffset;
    const solarDay = Math.floor(local / DAY);
    solar = mod(local, DAY);
    lateNightBorn = solar >= 1380;
    const nextDay = solarDay + (lateNightBorn ? 1 : 0);
    day = pillar(dayBase(lateNight === "same" ? solarDay : nextDay));
    const hourBranch = Math.floor(mod(solar + 60, DAY) / 120);
    hour = pillarOf(mod((dayBase(nextDay) % 5) * 2 + hourBranch, 10), hourBranch);
  } else {
    day = pillar(dayBase(dayNo(y, m, d)));
  }
  return { year, month, day, hour, solar, lateNightBorn, termToday, sinceTerm: (utc - termAt(i)) / DAY, untilTerm: (termAt(i + 1) - utc) / DAY, utc, shift: known ? solarOffset - offset : 0 };
}

/** 일간에서 본 다른 천간의 십성 */
export function tenGod(dayStem, stem) {
  return TEN_GODS[mod(stemElement(stem) - stemElement(dayStem), 5) * 2 + (dayStem % 2 === stem % 2 ? 0 : 1)];
}
export const branchGod = (dayStem, branch) => tenGod(dayStem, BRANCH_MAIN[branch]);

/** 일간의 오행에서 본 오행의 관계: 0 같음, 1 내가 낳음, 2 내가 다스림, 3 나를 다스림, 4 나를 낳음 */
export const relation = (dayStem, element) => mod(element - stemElement(dayStem), 5);

/** 글자 수로 센 오행 [목, 화, 토, 금, 수] */
export function countElements(chart) {
  const counts = [0, 0, 0, 0, 0];
  for (const p of [chart.year, chart.month, chart.day, chart.hour]) {
    if (!p) continue;
    counts[stemElement(p.stem)]++;
    counts[branchElement(p.branch)]++;
  }
  return counts;
}

export const name = p => STEMS[p.stem] + BRANCHES[p.branch];
export const hanja = p => STEMS_HANJA[p.stem] + BRANCHES_HANJA[p.branch];

/** 지금 이 기기의 날짜와 시각 */
export function deviceNow(t = new Date()) {
  return { y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate(), minutes: t.getHours() * 60 + t.getMinutes() };
}
