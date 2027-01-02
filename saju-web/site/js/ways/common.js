// 여러 점술이 함께 쓰는 것: 두 언어 고르기, 생일 입력 칸, 하루 한 번 뽑기 기억
import { validDate, lunarToSolar, fourPillars, deviceNow, MIN_YEAR } from "../saju.js";
import { CITIES } from "../cities.js";
import { LAT } from "./lat.js";
export const lang = globalThis.document?.documentElement.lang === "en" ? "en" : "ko";
/** 지금 언어의 글 */
export const L = pair => pair[lang];
/** [한국어, 영어, ...] 가운데 지금 언어의 것 */
export const t = pair => pair[lang === "en" ? 1 : 0];
export const part = (title, body) => `<div class="part"><h2>${title}</h2>${body}</div>`;
export const list = items => `<ul class="notes">${items.map(x => `<li>${x}</li>`).join("")}</ul>`;
export const now = deviceNow;
const range = (a, b) => Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => a + (b > a ? i : -i));

/** 그날 하루 이 기기에만 남는 뽑기 결과 */
export function daily(name) {
  const key = `saju-${name}`, stamp = () => { const d = deviceNow(); return `${d.y}-${d.m}-${d.d}`; }, opened = stamp();
  if (globalThis.document) document.addEventListener("visibilitychange", () => { if (!document.hidden && stamp() !== opened) location.reload(); });
  return {
    get() { try { const v = JSON.parse(localStorage.getItem(key)); return v?.date === stamp() ? v.pick : null; } catch { return null; } },
    set(pick) { try { localStorage.setItem(key, JSON.stringify({ date: stamp(), pick })); } catch { /* 저장이 막히면 오늘 다시 뽑을 수 있다 */ } },
  };
}

const F = L({
  ko: { h: "내 정보 입력", date: "생년월일", time: "태어난 시각", place: "태어난 곳", calendar: "달력", solar: "양력", lunar: "음력", leap: "음력 윤달", year: "년", month: "월", day: "일", hour: "시", minute: "분", unknown: "시각 모름", choose: "선택", go: "결과 보기", order: ["year", "month", "day"], monthName: m => `${m}월`, hourName: h => `${h < 12 ? "오전" : "오후"} ${h % 12 || 12}시`, minuteName: m => `${m}분`, yearName: y => `${y}년`, dayName: d => `${d}일`, hint: "목록에 없으면 시간대가 같은 가까운 도시를 고르세요.",
    privacy: "생년월일은 서버로 보내거나 저장하지 않습니다. 이 기기에서만 계산하고, 이 탭을 닫으면 입력한 내용이 사라집니다.",
    e: { empty: "생년월일을 모두 고르세요.", date: "달력에 없는 날짜입니다.", lunar: "그해 음력에 없는 날짜입니다.", leap: "그해에는 이 윤달이 없습니다. ‘음력’을 골라 보세요.", future: "오늘보다 뒤의 날짜입니다.", time: "태어난 시각을 고르거나 ‘시각 모름’을 고르세요.", need: "이 점술은 태어난 시각이 있어야 볼 수 있습니다. 시각을 모르면 아래의 다른 점술을 골라 보세요.", place: "태어난 곳을 고르세요." } },
  en: { h: "Your details", date: "Date of birth", time: "Time of birth", place: "Place of birth", calendar: "Calendar", solar: "Solar (standard)", lunar: "Korean lunar", leap: "Korean lunar leap month", year: "Year", month: "Month", day: "Day", hour: "Hour", minute: "Minute", unknown: "I don’t know", choose: "Choose", go: "See my reading", order: ["month", "day", "year"], monthName: m => ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][m - 1], hourName: h => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`, minuteName: m => `:${String(m).padStart(2, "0")}`, yearName: y => y, dayName: d => d, hint: "Not listed? Choose a nearby city in the same time zone.",
    privacy: "Your birth date is never sent to or stored on a server. Everything is worked out on this device, and your entries stay in the browser only until you close this tab.",
    e: { empty: "Choose the month, day and year.", date: "That date doesn’t exist.", lunar: "That date isn’t in the Korean lunar calendar for that year.", leap: "That year has no such leap month. Try “Korean lunar”.", future: "That date is after today.", time: "Choose your birth time, or “I don’t know”.", need: "This reading needs a birth time. If you don’t know yours, choose another reading below.", place: "Choose your place of birth." } },
});
const PLACES = CITIES.flatMap(c => c[2]), KEY = "saju-form";
const FIELDS = ["calendar", "year", "month", "day", "hour", "minute", "place"];
const option = (v, x) => `<option value="${v}">${x}</option>`;
const select = (id, label, items, error, blank) => `<select id="${id}" name="${id}" aria-label="${label}" aria-describedby="${error}-error">${blank ? option("", blank) : ""}${items.map(x => option(...x)).join("")}</select>`;
const line = (title, cells, id, hint = "") => `<div class="line" role="group" aria-label="${title}"><b>${title}</b><div class="cells">${cells}<p class="error" id="${id}-error" role="alert"></p>${hint && `<p class="small">${hint}</p>`}</div></div>`;
/**
 * 생일 입력 칸을 만들고, 맞게 넣으면 done({ y, m, d, minutes, place, lat, chart }, 사용자가 눌렀는지)를 부른다.
 * time: "need"(꼭 있어야 함) | "ask"(모름을 고를 수 있음) | ""(묻지 않음)
 */
export function birthForm(fill, { time = "ask" }, done, hide) {
  let n = 0;
  fill.innerHTML = `<h2>${F.h}</h2><form id="form" novalidate autocomplete="off"><div class="rows">
  ${line(F.date, select("calendar", F.calendar, [["solar", F.solar], ["lunar", F.lunar], ["leap", F.leap]], "date") + F.order.map(k => select(k, F[k], (k === "year" ? range(deviceNow().y, MIN_YEAR) : range(1, k === "month" ? 12 : 31)).map(v => [v, F[`${k}Name`](v)]), "date", F[k])).join(""), "date")}
  ${time && line(F.time, select("hour", F.hour, [["x", F.unknown], ...range(0, 23).map(h => [h, F.hourName(h)])], "time", F.hour) + select("minute", F.minute, range(0, 59).map(m => [m, F.minuteName(m)]), "time", F.minute), "time")}
  ${time && line(F.place, `<select id="place" name="place" class="full" aria-label="${F.place}" aria-describedby="place-error">${lang === "en" ? option("", F.choose) : ""}${CITIES.map(c => `<optgroup label="${c[lang === "en" ? 0 : 1]}">${c[2].map(x => option(n++, x[lang === "en" ? 0 : 1])).join("")}</optgroup>`).join("")}</select>`, "place", F.hint)}
  </div><p class="small privacy">${F.privacy}</p><button class="main-button">${F.go}</button></form>`;
  const $ = id => fill.querySelector(`#${id}`), has = FIELDS.filter(id => $(id));
  const read = () => {
    const blank = F.order.find(k => !$(k).value), cal = $("calendar").value, today = deviceNow();
    if (blank) return { error: F.e.empty, at: blank, box: "date" };
    const [y, m, d] = ["year", "month", "day"].map(k => +$(k).value), s = cal === "solar" ? validDate(y, m, d) && { y, m, d } : lunarToSolar(y, m, d, cal === "leap");
    if (!s) return { error: F.e[cal === "solar" ? "date" : cal], at: "day", box: "date" };
    if (Date.UTC(s.y, s.m - 1, s.d) > Date.UTC(today.y, today.m - 1, today.d)) return { error: F.e.future, at: "year", box: "date" };
    if (!time) return { ...s, minutes: null };
    const h = $("hour").value;
    if (h === "" || (h !== "x" && $("minute").value === "")) return { error: F.e.time, at: h === "" ? "hour" : "minute", box: "time" };
    if (h === "x" && time === "need") return { error: F.e.need, at: "hour", box: "time" };
    const p = $("place").value === "" ? null : PLACES[$("place").value];
    if (!p) return { error: F.e.place, at: "place", box: "place" };
    const minutes = h === "x" ? null : +h * 60 + +$("minute").value, place = { zone: p[2], lon: p[3] }, chart = fourPillars({ ...s, minutes, place });
    if (minutes !== null && chart.utc > Date.now() / 6e4) return { error: F.e.future, at: "year", box: "date" };
    return { ...s, minutes, place, lat: LAT[p[0]], chart };
  };
  const load = () => { try { return JSON.parse(sessionStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
  const keep = extra => { try { sessionStorage.setItem(KEY, JSON.stringify({ ...load(), ...Object.fromEntries(has.map(id => [id, $(id).value])), ...extra })); } catch { /* 막혀 있으면 잇지 않는다 */ } };
  const sync = () => { if ($("hour")) { $("minute").disabled = $("hour").value === "x"; if ($("minute").disabled) $("minute").value = ""; } };
  const run = pressed => {
    for (const id of has) $(id).removeAttribute("aria-invalid");
    fill.querySelectorAll(".error").forEach(x => { x.textContent = ""; });
    const r = read();
    if (r.error) { hide(); if (pressed) { $(`${r.box}-error`).textContent = r.error; $(r.at).setAttribute("aria-invalid", "true"); $(r.at).focus(); } return; }
    if (pressed) keep({ ways: true });
    done(r, pressed);
  };
  $("form").addEventListener("change", () => { sync(); keep(); });
  $("form").addEventListener("submit", e => { e.preventDefault(); run(true); });
  // 다른 점술이나 다른 언어에서 넣은 값을 잇는다
  const saved = load();
  for (const id of has) if (saved[id] !== undefined && saved[id] !== "") $(id).value = saved[id];
  sync();
  if (saved.ways || saved.shown) run(false);
}

/** 그림 칸을 하나씩 고르는 입력(손금, 관상) */
export function chooseForm(fill, { title, lead, go, groups, error, key }, done) {
  let saved = {}; try { saved = JSON.parse(sessionStorage.getItem(key)) ?? {}; } catch { /* 없음 */ }
  fill.innerHTML = `<h2>${title}</h2><p>${lead}</p><form id="form" novalidate>${groups.map((g, i) => `<fieldset class="tiles" id="g${i}"><legend>${t(g.name)}</legend>${g.hint ? `<p class="small">${t(g.hint)}</p>` : ""}<div>${g.items.map((x, k) => `<label><input type="radio" name="g${i}" value="${k}"${saved[i] === k ? " checked" : ""}>${x.svg}<span>${t(x.name)}</span></label>`).join("")}</div></fieldset>`).join("")}<p class="error" id="pick-error" role="alert"></p><button class="main-button">${go}</button></form>`;
  const form = fill.querySelector("form"), picks = () => groups.map((_, i) => { const x = form.querySelector(`[name=g${i}]:checked`); return x ? +x.value : null; });
  form.addEventListener("change", () => { try { sessionStorage.setItem(key, JSON.stringify(picks())); } catch { /* 없음 */ } });
  form.addEventListener("submit", e => {
    e.preventDefault(); const p = picks(), miss = p.indexOf(null);
    fill.querySelector("#pick-error").textContent = miss < 0 ? "" : error(t(groups[miss].name));
    if (miss >= 0) return form.querySelector(`[name=g${miss}]`).focus();
    done(p, true);
  });
  if (!picks().includes(null)) done(picks(), false);
}
