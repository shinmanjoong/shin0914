// 풀이 쪽. 누구나 생년월일을 넣고 바로 본다(free-*.js). 구매 열쇠가 맞으면 서버가 전체 풀이 프로그램을 내려준다.
// 두 프로그램 모두 비공개 저장소 saju-app에서 만들며 이 기기에서만 계산한다. 생일은 서버로 가지 않는다.
import * as S from "./saju.js";
import { CITIES } from "./cities.js";
const lang = document.documentElement.lang === "en" ? "en" : "ko";
const $ = id => document.getElementById(id);
const SAY = {
  ko: { format: "열쇠를 확인해 주세요. 여덟 자리씩 네 묶음입니다.", invalid: "맞는 열쇠가 아닙니다. 구매 메일의 열쇠를 그대로 붙여 넣어 주세요.", refunded: "환불된 구매라 열 수 없습니다.", closed: "지금은 열쇠를 확인할 수 없습니다. 잠시 뒤 다시 눌러 주세요.", offline: "서버에 연결하지 못했습니다. 잠시 뒤 다시 눌러 주세요.", load: "풀이 화면을 불러오지 못했습니다. 이 쪽을 새로고침해 주세요." },
  en: { format: "Check your key. It has four groups of eight characters.", invalid: "That key doesn’t match a purchase. Paste it exactly as it appears in your receipt.", refunded: "This purchase was refunded, so the key no longer works.", closed: "We can’t check keys right now. Try again in a moment.", offline: "We couldn’t reach the server. Try again in a moment.", load: "The reading didn’t load. Refresh this page." },
}[lang];
const box = (area, name) => ({ get() { try { return area().getItem(name); } catch { return null; } }, set(v) { try { v ? area().setItem(name, v) : area().removeItem(name); } catch { /* 저장이 막힌 브라우저에서도 풀이는 나온다 */ } } });
const store = box(() => localStorage, "saju-key"), session = box(() => sessionStorage, "saju-topic");
const about = JSON.parse($("topics").textContent);
// 첫 화면 메뉴(#health 등)로 들어오면 그 풀이를 연다. 언어를 바꿔도 이 탭에서는 이어진다
const asked = location.hash.slice(1);
if (Object.hasOwn(about, asked)) session.set(asked);
const options = async () => {
  const { DAY_MASTERS } = await import(lang === "en" ? "./texts-en.js" : "./texts.js"), topic = session.get();
  return { S, CITIES, DAY_MASTERS, about, img: t => new URL(`../img/${t}.webp`, import.meta.url).href, unlock, topic: Object.hasOwn(about, topic) ? topic : undefined };
};
/** 열쇠가 맞으면 전체 풀이로 바꾸고, 아니면 까닭을 돌려준다 */
async function unlock(text) {
  const key = String(text).trim().toUpperCase();
  if (!/^[A-Z0-9]{8}(-[A-Z0-9]{8}){3}$/.test(key)) return SAY.format;
  try {
    const res = await fetch("/api/saju-unlock", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key, lang }) });
    const data = await res.json();
    if (!res.ok) { if (["invalid", "refunded"].includes(data.error)) store.set(null); return SAY[data.error] ?? SAY.offline; }
    const url = URL.createObjectURL(new Blob([data.code], { type: "text/javascript" }));
    const { mount } = await import(url);
    URL.revokeObjectURL(url);
    store.set(key); $("forget").hidden = false;
    mount($("reader"), await options());
    return "";
  } catch (e) { console.warn(e); return SAY.offline; }
}
$("forget").addEventListener("click", () => { store.set(null); location.reload(); });
// 메일의 링크(#key=...)로 들어오면 그 열쇠로 연다
const given = new URLSearchParams(asked).get("key");
if (given) history.replaceState(null, "", location.pathname);
const key = given || store.get(), problem = key ? await unlock(key) : "none";
if (problem) {
  try {
    const { mount } = await import(`./free-${lang}.js`);
    mount($("reader"), await options());
    if (key) { const note = Object.assign(document.createElement("p"), { className: "error", textContent: problem }); note.setAttribute("role", "alert"); $("reader").prepend(note); }
  } catch (e) { console.warn(e); $("reader").firstElementChild.textContent = SAY.load; }
}
document.documentElement.dataset.ready = "1";
