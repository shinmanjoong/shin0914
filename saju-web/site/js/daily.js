// 첫 화면: 띠를 고르면 오늘의 운세. 같은 날 같은 띠는 늘 같은 글이 나온다.
import * as S from "./saju.js";
const { ANIMALS, BRANCHES, DAYS, LINES, UI } = await import(document.documentElement.lang === "en" ? "./daily-en.js" : "./daily-ko.js");
const $ = id => document.getElementById(id);
const mod = (a, n) => ((a % n) + n) % n;
const TEN = (me, other) => mod(S.stemElement(other) - S.stemElement(me), 5) * 2 + (me % 2 === other % 2 ? 0 : 1);
const MAIN = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8]; // 지지의 본기 천간

/** 오늘의 지지 t와 띠 b의 사이 */
export function bond(t, b) {
  if (t === b) return "same";
  if ((t + b) % 12 === 1) return "pair";
  if (t % 4 === b % 4) return "trio";
  if (Math.abs(t - b) === 6) return "clash";
  if ([[2, 5, 8], [1, 10, 7], [0, 3]].some(g => g.includes(t) && g.includes(b))) return "rub";
  if ((t + b) % 12 === 7) return "harm";
  return mod(S.branchElement(t) - S.branchElement(b), 5);
}

let now, day, picked = null;
function today() {
  now = S.deviceNow();
  day = S.fourPillars({ y: now.y, m: now.m, d: now.d }).day;
  $("date").textContent = UI.date(now, new Date(now.y, now.m - 1, now.d).getDay());
  $("day").textContent = UI.today(UI.stem(day), ANIMALS[day.branch]);
}
function show(i) {
  picked = i;
  const [head, text] = DAYS[bond(day.branch, i)], lines = LINES[TEN(MAIN[i], day.stem)];
  $("f-title").textContent = UI.title(UI.label(i), head);
  $("f-text").textContent = text;
  ["f-people", "f-work", "f-money"].forEach((id, k) => { $(id).textContent = lines[k]; });
  const years = [];
  for (let y = mod(i - mod(now.y - 4, 12), 12) + now.y - 12; y > now.y - 90; y -= 12) years.unshift(y);
  $("f-years").textContent = UI.years(years);
  document.querySelectorAll("#animals button").forEach((b, k) => b.setAttribute("aria-pressed", k === i));
  $("fortune").hidden = false;
  $("hint").hidden = true;
}
$("animals").replaceChildren(...ANIMALS.map((name, i) => {
  const li = document.createElement("li"), b = document.createElement("button");
  b.type = "button"; b.className = `patch e${S.branchElement(i)}`; b.setAttribute("aria-pressed", "false");
  const ko = document.createElement("b"), small = document.createElement("span");
  ko.textContent = UI.label(i); small.textContent = `${S.BRANCHES_HANJA[i]} ${BRANCHES[i]}`; small.className = "hanja";
  b.append(ko, small);
  b.addEventListener("click", () => {
    today(); show(i);
    history.replaceState(null, "", `#${i + 1}`);
    if (innerWidth < 860) $("fortune").scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });
  li.append(b);
  return li;
}));
today();
const from = +location.hash.slice(1);
if (from >= 1 && from <= 12) show(from - 1);
// 다른 언어로 갈 때 고른 띠를 이어 준다
document.querySelector(".langs a")?.addEventListener("click", e => { if (picked !== null) e.currentTarget.hash = picked + 1; });
// 열어 둔 채 날이 바뀌면 새로 그린다
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.deviceNow().d !== now.d) { today(); if (picked !== null) show(picked); } });
document.documentElement.dataset.ready = "1";
