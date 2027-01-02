import * as S from "./saju.js";
import { DAY_MASTERS, ELEMENT_NOTES, TODAY } from "./texts.js";

const $ = id => document.getElementById(id);
const PILLARS = [["hour", "시"], ["day", "일"], ["month", "월"], ["year", "연"]];
let current = null; // 화면에 보이는 풀이의 입력
let lateNight = "next";

function el(tag, attrs = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) k === "class" ? (node.className = v) : node.setAttribute(k, v);
  node.append(...kids);
  return node;
}
const hanjaSpan = t => el("span", { class: "hanja", lang: "zh-Hant" }, t);

function patch(i, element, ko, han, note) {
  return el("div", { class: `patch e${element}`, style: `--i:${i}` }, el("b", {}, ko), hanjaSpan(`${han} ${S.ELEMENTS[element]}`), el("small", {}, note));
}
function drawCloth(chart, { sew = false, mine = true } = {}) {
  const cloth = $("cloth"), me = chart.day.stem;
  let i = 0;
  cloth.replaceChildren(...PILLARS.map(([key, label]) => {
    const p = chart[key], li = el("li", {}, el("div", { class: "patch label", style: `--i:${i++}` }, `${label}주`));
    if (!p) {
      for (const word of ["시각", "모름"]) li.append(el("div", { class: "patch blank", style: `--i:${i++}` }, el("b", {}, word)));
      return li;
    }
    li.append(
      patch(i++, S.stemElement(p.stem), S.STEMS[p.stem], S.STEMS_HANJA[p.stem], key === "day" ? (mine ? "나" : "일간") : S.tenGod(me, p.stem)),
      patch(i++, S.branchElement(p.branch), S.BRANCHES[p.branch], S.BRANCHES_HANJA[p.branch], S.branchGod(me, p.branch)),
    );
    return li;
  }));
  cloth.classList.remove("sew");
  if (sew) { void cloth.offsetWidth; cloth.classList.add("sew"); }
}

const clock = min => `${Math.floor(min / 60)}시 ${min % 60}분`;
const chartWords = c => PILLARS.slice().reverse().filter(([k]) => c[k]).map(([k, l]) => `${S.name(c[k])}${k === "year" ? "년" : l}`).join(" ");

/** 입력을 읽는다. 잘못됐으면 { error, field } */
function readForm() {
  const text = $("birth").value.replace(/\D/g, "");
  if (text.length !== 8) return { field: "birth", error: "생년월일 여덟 자리를 적어 주세요. 예: 19900515" };
  let y = +text.slice(0, 4), m = +text.slice(4, 6), d = +text.slice(6);
  const now = S.koreaNow();
  if (y < S.MIN_YEAR || y > now.y) return { field: "birth", error: `${S.MIN_YEAR}년부터 ${now.y}년 사이의 생일만 볼 수 있습니다.` };
  const calendar = document.querySelector("[name=calendar]:checked").value;
  if (calendar === "solar") {
    if (!S.validDate(y, m, d)) return { field: "birth", error: "달력에 없는 날짜입니다. 월과 일을 확인해 주세요." };
  } else {
    const solar = S.lunarToSolar(y, m, d, calendar === "leap");
    if (!solar) return { field: "birth", error: calendar === "leap" ? `음력 ${y}년 윤${m}월 ${d}일은 없는 날짜입니다. 윤달이 맞는지 확인해 주세요.` : `음력 ${y}년 ${m}월 ${d}일은 없는 날짜입니다.` };
    ({ y, m, d } = solar);
  }
  let minutes = null;
  if (!$("unknown").checked) {
    const t = $("time").value.replace(/\D/g, "");
    if (t.length !== 4 || +t.slice(0, 2) > 23 || +t.slice(2) > 59) return { field: "time", error: "태어난 시각을 24시간제 네 자리로 적어 주세요. 예: 오후 2시 30분은 1430. 모르면 ‘모름’을 고르세요." };
    minutes = +t.slice(0, 2) * 60 + +t.slice(2);
  }
  const key = (a, b) => a.y * 1e8 + a.m * 1e6 + a.d * 1e4 + b;
  if (key({ y, m, d }, minutes ?? 0) > key(now, now.minutes)) return { field: "birth", error: "아직 오지 않은 날짜입니다. 생년월일을 확인해 주세요." };
  return { y, m, d, minutes, calendar };
}

function elementText(counts) {
  const max = Math.max(...counts);
  const many = counts.map((n, i) => (n === max ? i : -1)).filter(i => i >= 0);
  const none = counts.map((n, i) => (n === 0 ? i : -1)).filter(i => i >= 0);
  const out = many.map(i => `${S.ELEMENTS[i]}(${ELEMENT_NOTES[i].image})${"이가가이가"[i]} ${counts[i]}개로 가장 많습니다. ${ELEMENT_NOTES[i].many}`);
  if (many.length > 1) out.splice(0, out.length, `${many.map(i => `${S.ELEMENTS[i]}(${ELEMENT_NOTES[i].image})`).join(", ")} 기운이 ${max}개씩으로 가장 많습니다.`, ...many.map(i => `${S.ELEMENTS[i]}: ${ELEMENT_NOTES[i].many}`));
  for (const i of none) out.push(`${S.ELEMENTS[i]}(${ELEMENT_NOTES[i].image})에 해당하는 글자는 없습니다. ${ELEMENT_NOTES[i].none}`);
  if (!none.length) out.push("다섯 기운이 모두 들어 있습니다.");
  return out;
}

function show(sew) {
  const { y, m, d, minutes, calendar } = current;
  const chart = S.fourPillars({ y, m, d, minutes, lateNight });
  const master = DAY_MASTERS[chart.day.stem];
  drawCloth(chart, { sew });
  $("cloth-caption").textContent = `${calendar === "solar" ? "" : "음력을 바꾼 "}양력 ${y}년 ${m}월 ${d}일${minutes === null ? "" : ` ${clock(minutes)}`}에 태어난 분의 사주입니다.`;

  $("r-title").textContent = `나는 ${master.key}, ${master.image}`;
  $("r-lead").textContent = `${master.lead} ${master.body}`;
  $("r-good").textContent = master.good;
  $("r-care").textContent = master.care;

  const counts = S.countElements(chart);
  $("r-scraps").replaceChildren(...counts.map((n, i) => n ? el("li", { style: `--n:${n}` }, el("div", { class: `patch e${i}` }, el("b", {}, S.ELEMENTS[i]), el("small", {}, `${n}개`))) : "").filter(Boolean));
  $("r-elements").replaceChildren(...elementText(counts).map(t => el("li", {}, t)));

  $("r-year").textContent = master.year;

  const now = S.koreaNow(), today = S.fourPillars(now);
  const element = S.stemElement(today.day.stem);
  $("r-today-title").textContent = `오늘은 ${S.name(today.day)}일`;
  $("r-today").textContent = `${now.m}월 ${now.d}일의 천간 ${S.STEMS[today.day.stem]}${"무기계".includes(S.STEMS[today.day.stem]) ? "는" : "은"} ${S.ELEMENTS[element]}의 기운입니다. ${TODAY[S.relation(chart.day.stem, element)]}`;

  const notes = [];
  if (minutes === null) {
    notes.push("태어난 시각을 몰라 시주를 뺀 여섯 글자로 풀었습니다.");
    notes.push("밤 11시 무렵부터 자정 사이에 태어났다면 일주가 다음 날 것으로 바뀔 수 있습니다.");
    if (chart.termToday) notes.push("태어난 날은 절기가 바뀐 날입니다. 시각에 따라 월주(입춘이면 연주도)가 달라질 수 있어 낮 12시로 계산했습니다.");
  } else {
    notes.push(`시계와 해의 시각 차이를 바로잡아 ${clock(chart.solar)}으로 시주를 정했습니다. 서울 근처(동경 127도)를 기준으로 ${-chart.shift}분을 뺐습니다${chart.summerTime ? ". 태어난 때는 서머타임 기간이어서 그 시간도 포함했습니다" : ""}.`);
  }
  $("r-notes").replaceChildren(...notes.map(t => el("li", {}, t)));
  $("late").hidden = !chart.lateNightBorn;
  $("late-text").textContent = lateNight === "next" ? "자시(밤 11시부터)에 태어나 다음 날 일주로 풀었습니다. 자정까지는 그날로 보는 방법도 있습니다." : "자정 전이어서 그날 일주로 풀었습니다. 자시부터 다음 날로 보는 방법도 있습니다.";
  $("late-button").textContent = lateNight === "next" ? "그날 일주로 보기" : "다음 날 일주로 보기";

  $("reading").hidden = $("to-reading").hidden = false;
  $("copied").textContent = "";
  current.summary = [`내 사주: ${chartWords(chart)}`, `나는 ${master.key}, ${master.image}`, master.lead + " " + master.body, "https://moonandcalm.netlify.app/saju-kr/"].join("\n");
}

function drawNow() {
  const now = S.koreaNow();
  drawCloth(S.fourPillars(now), { mine: false });
  $("cloth-caption").textContent = `지금 이 순간, ${now.y}년 ${now.m}월 ${now.d}일 ${clock(now.minutes)}의 여덟 글자입니다.`;
}

$("unknown").addEventListener("change", e => { $("time").disabled = e.target.checked; });
$("form").addEventListener("submit", e => {
  e.preventDefault();
  const input = readForm();
  for (const id of ["birth", "time"]) {
    const bad = input.field === id;
    $(id).setAttribute("aria-invalid", bad);
    $(`${id}-error`).textContent = bad ? input.error : "";
  }
  if (input.error) return $(input.field).focus();
  current = input;
  lateNight = "next";
  show(true);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  $("cloth-wrap").focus({ preventScroll: true });
  if (innerWidth < 860) $("cloth-wrap").scrollIntoView({ behavior: calm ? "auto" : "smooth" });
});
$("late-button").addEventListener("click", () => { lateNight = lateNight === "next" ? "same" : "next"; show(true); });
$("copy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(current.summary); $("copied").textContent = "복사했습니다."; }
  catch { $("copied").textContent = "복사하지 못했습니다. 글을 길게 눌러 직접 복사해 주세요."; }
});
drawNow();
