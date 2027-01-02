// 유료 풀이: 구매 때 받은 열쇠를 서버가 확인하면 풀이 프로그램을 받아 이 기기에서 계산한다.
// 풀이 프로그램과 글은 비공개 저장소에 있고, 생일은 서버로 가지 않는다.
import * as S from "./saju.js";
import { CITIES } from "./cities.js";
const lang = document.documentElement.lang === "en" ? "en" : "ko";
const $ = id => document.getElementById(id);
const SAY = {
  ko: { checking: "열쇠를 확인하고 있습니다.", format: "열쇠를 확인해 주세요. 여덟 자리씩 네 묶음입니다.", invalid: "맞는 열쇠가 아닙니다. 구매 메일의 열쇠를 그대로 붙여 넣어 주세요.", refunded: "환불된 구매라 열 수 없습니다.", closed: "아직 판매를 시작하지 않았습니다.", offline: "서버에 연결하지 못했습니다. 잠시 뒤 다시 눌러 주세요." },
  en: { checking: "Checking your key.", format: "Check your key. It has four groups of eight characters.", invalid: "That key doesn’t match a purchase. Paste it exactly as it appears in your receipt.", refunded: "This purchase was refunded, so the key no longer works.", closed: "Readings aren’t on sale yet.", offline: "We couldn’t reach the server. Try again in a moment." },
}[lang];
const store = { get() { try { return localStorage.getItem("saju-key"); } catch { return null; } }, set(v) { try { v ? localStorage.setItem("saju-key", v) : localStorage.removeItem("saju-key"); } catch { /* 저장이 막힌 브라우저에서는 매번 열쇠를 넣는다 */ } } };

async function open(key) {
  const button = $("unlock").querySelector("button");
  $("key-error").textContent = ""; $("key-state").textContent = SAY.checking; button.disabled = true;
  let problem;
  try {
    const res = await fetch("/api/saju-unlock", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key, lang }) });
    const data = await res.json();
    if (res.ok) {
      const url = URL.createObjectURL(new Blob([data.code], { type: "text/javascript" }));
      const { mount } = await import(url);
      URL.revokeObjectURL(url);
      const { DAY_MASTERS } = await import(lang === "en" ? "./texts-en.js" : "./texts.js");
      store.set(key);
      $("gate").hidden = true; $("reader").hidden = false;
      mount($("reader"), { S, CITIES, DAY_MASTERS, topic, about });
      $("reader").focus({ preventScroll: true });
      return;
    }
    problem = SAY[data.error] ? data.error : "offline";
  } catch (e) { console.warn(e); problem = "offline"; }
  finally { $("key-state").textContent = ""; button.disabled = false; }
  if (problem === "invalid" || problem === "refunded") store.set(null);
  $("key-error").textContent = SAY[problem]; $("key").setAttribute("aria-invalid", "true"); $("key").value = key;
}
$("unlock").addEventListener("submit", e => {
  e.preventDefault();
  const key = $("key").value.trim().toUpperCase();
  if (!/^[A-Z0-9]{8}(-[A-Z0-9]{8}){3}$/.test(key)) { $("key-error").textContent = SAY.format; $("key").setAttribute("aria-invalid", "true"); return $("key").focus(); }
  open(key);
});
$("forget").addEventListener("click", () => { store.set(null); location.reload(); });
// 첫 화면 카드(#health 등)로 들어오면 그 풀이부터 연다. 언어를 바꿔도 이 탭에서는 이어진다
const session = { get() { try { return sessionStorage.getItem("saju-topic"); } catch { return null; } }, set(v) { try { sessionStorage.setItem("saju-topic", v); } catch { /* 없어도 된다 */ } } };
let topic = location.hash.slice(1);
const item = t => document.querySelector(`.inside [data-topic="${CSS.escape(t ?? "")}"]`);
if (item(topic)) session.set(topic); else topic = session.get();
if (item(topic)) { $("gate-title").textContent = item(topic).querySelector("b").textContent; item(topic).setAttribute("aria-current", "true"); } else topic = undefined;
const about = Object.fromEntries([...document.querySelectorAll(".inside [data-topic]")].map(x => [x.dataset.topic, [...x.children].map(c => c.textContent)]));
// 구매 완료 쪽이나 메일의 링크(#key=...)로 들어오면 열쇠를 채워 준다
const given = new URLSearchParams(location.hash.slice(1)).get("key");
if (given) { history.replaceState(null, "", location.pathname); $("key").value = given; }
else if (store.get()) open(store.get());
document.documentElement.dataset.ready = "1";
