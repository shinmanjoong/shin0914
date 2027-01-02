// 오늘의 타로: 다섯 장 가운데 한 장을 고른다. 고른 카드는 그날 하루 이 기기에 남아 같은 카드가 나온다.
import { deviceNow } from "./saju.js";
import { CARDS, SAY } from "./tarot-texts.js";
const lang = document.documentElement.lang === "en" ? 1 : 0, $ = id => document.getElementById(id), KEY = "saju-tarot";
const ROMAN = ["0", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX", "XXI"];
const stamp = () => { const t = deviceNow(); return `${t.y}-${t.m}-${t.d}`; };
const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return v?.date === stamp() && CARDS[v.card] ? v.card : null; } catch { return null; } };
let day = stamp();

function show(i, focus) {
  const [name, head, text, tip] = CARDS[i][lang], box = $("drawn");
  box.innerHTML = `<div class="card patch e${i % 5}"><b>${ROMAN[i]}</b><span>${name}</span></div><div><h2>${name}</h2><h3>${head}</h3><p>${text}</p><h3>${SAY[lang].tip}</h3><p>${tip}</p><p class="small">${SAY[lang].note}</p></div>`;
  $("deck").hidden = true; box.hidden = false; $("t-lead").textContent = SAY[lang].done;
  if (focus) box.focus();
}
function deal() {
  const pool = CARDS.map((_, i) => i), five = Array.from({ length: 5 }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  $("deck").innerHTML = five.map((c, i) => `<li><button type="button" class="card patch e4" aria-label="${SAY[lang].card(i + 1)}"><svg viewBox="0 0 60 60" aria-hidden="true"><path d="M30 6 54 30 30 54 6 30ZM30 17 43 30 30 43 17 30Z"/></svg></button></li>`).join("");
  $("deck").querySelectorAll("button").forEach((b, i) => b.addEventListener("click", () => {
    try { localStorage.setItem(KEY, JSON.stringify({ date: stamp(), card: five[i] })); } catch { /* 저장이 막히면 오늘 다시 고를 수 있다 */ }
    show(five[i], true);
  }));
}
const had = load();
if (had === null) deal(); else show(had);
document.addEventListener("visibilitychange", () => { if (!document.hidden && stamp() !== day) location.reload(); });
document.documentElement.dataset.ready = "1";
