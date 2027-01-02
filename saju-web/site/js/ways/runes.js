// 룬: 고대 푸타르크 스물네 글자 가운데 세 개를 뽑는다. 모양은 선으로 직접 그렸고 풀이도 직접 썼다.
import { L, t, daily, part } from "./common.js";
// [이름, 한국어 읽기, 뜻, 풀이 ko, 뜻 en, 풀이 en, 모양(40×60 칸의 선)]
export const RUNES = [
  ["Fehu", "페후", "가축, 재산", "가진 것이 움직이며 커집니다. 묶어 두지 말고 잘 돌게 하세요.", "Cattle, wealth", "What you own grows by moving. Let it circulate rather than lock it away.", "M12 4V56M12 26 32 8M12 40 32 22"],
  ["Uruz", "우루즈", "들소, 힘", "몸에 힘이 차오릅니다. 미루던 일을 몸으로 먼저 시작하세요.", "Wild ox, strength", "Strength is rising. Start the thing you put off with your body first.", "M10 56V4L30 20V56"],
  ["Thurisaz", "투리사즈", "가시, 거인", "건드리면 아픈 일이 있습니다. 맞서기 전에 한 번 멈추세요.", "Thorn, giant", "Something pricks when touched. Pause once before you face it.", "M12 4V56M12 16 30 30 12 44"],
  ["Ansuz", "안수즈", "말, 신의 소리", "좋은 소식이나 조언이 옵니다. 말보다 귀를 먼저 여세요.", "Speech, a god’s voice", "News or advice is coming. Open your ears before your mouth.", "M12 56V4L32 18M12 20 32 34"],
  ["Raidho", "라이도", "길, 탈것", "움직이면 풀립니다. 길을 나서되 내 속도를 지키세요.", "Road, riding", "Movement helps. Set out, and keep your own pace.", "M12 56V4L30 16 12 30 32 56"],
  ["Kenaz", "케나즈", "횃불, 솜씨", "어두운 데가 밝아집니다. 손으로 만드는 일에서 답이 나옵니다.", "Torch, craft", "A dark spot lights up. The answer comes through making something.", "M30 8 10 30 30 52"],
  ["Gebo", "게보", "선물, 주고받음", "주고받는 사이가 열쇠입니다. 받기만 하거나 주기만 하지 마세요.", "Gift, exchange", "Give and take is the key. Don’t only give, and don’t only receive.", "M6 8 34 52M34 8 6 52"],
  ["Wunjo", "운요", "기쁨", "마음이 편해집니다. 기쁜 일을 가까운 사람과 나누세요.", "Joy", "Your heart settles. Share a happy thing with someone close.", "M12 56V4L30 16 12 30"],
  ["Hagalaz", "하갈라즈", "우박", "뜻밖의 일이 계획을 흔듭니다. 우박은 곧 녹아 물이 됩니다.", "Hail", "The unexpected shakes your plans. Hail soon melts into water.", "M10 4V56M30 4V56M10 24 30 36"],
  ["Nauthiz", "나우티즈", "필요, 모자람", "모자란 것이 무엇이 중요한지 알려 줍니다. 꼭 필요한 것만 남기세요.", "Need", "What you lack shows you what matters. Keep only what you need.", "M20 4V56M8 22 32 38"],
  ["Isa", "이사", "얼음", "멈춘 때입니다. 억지로 깨지 말고 녹기를 기다리세요.", "Ice", "Things stand still. Don’t break the ice. Wait for the thaw.", "M20 4V56"],
  ["Jera", "예라", "한 해, 거두기", "뿌린 것이 제때 돌아옵니다. 서두른다고 가을이 빨리 오지 않습니다.", "Year, harvest", "What you sowed comes back in season. Hurrying won’t bring autumn sooner.", "M22 6 8 20 22 34M18 26 32 40 18 54"],
  ["Eihwaz", "에이와즈", "주목나무", "오래 버티는 힘이 있습니다. 겉이 흔들려도 뿌리는 그대로입니다.", "Yew tree", "You have staying power. The branches may shake, but the roots hold.", "M30 16 20 4V56L10 44"],
  ["Perthro", "페르트로", "주사위 통, 숨은 일", "아직 드러나지 않은 것이 있습니다. 결과를 미리 정하지 마세요.", "Dice cup, hidden things", "Something hasn’t been revealed yet. Don’t decide the result in advance.", "M32 14 22 22 10 4V56L22 38 32 46"],
  ["Algiz", "알기즈", "큰사슴, 보호", "지켜 주는 것이 있습니다. 느낌이 좋지 않으면 한 걸음 물러나도 됩니다.", "Elk, protection", "Something protects you. If it feels wrong, you may step back.", "M20 4V56M6 8 20 26 34 8"],
  ["Sowilo", "소윌로", "해", "길이 밝습니다. 목표를 또렷하게 말하면 힘이 모입니다.", "Sun", "The way is bright. Say your goal clearly and your strength gathers.", "M28 4 12 22 28 36 12 56"],
  ["Tiwaz", "티와즈", "별, 바른 판단", "공정하게 정하면 이깁니다. 내 몫도 양보할 것도 분명히 하세요.", "Star, justice", "A fair decision wins. Be clear about your share and what you’ll give up.", "M20 56V4M6 20 20 4 34 20"],
  ["Berkano", "베르카노", "자작나무, 새로 돋음", "작은 새싹을 돌보는 때입니다. 드러나지 않아도 자라고 있습니다.", "Birch, new growth", "Look after a small new shoot. It’s growing even if it doesn’t show.", "M12 4V56M12 4 30 17 12 30 30 43 12 56"],
  ["Ehwaz", "에와즈", "말, 함께 가기", "믿는 짝과 함께 움직이세요. 둘의 걸음을 맞추는 것이 먼저입니다.", "Horse, partnership", "Move with a partner you trust. Match your steps first.", "M8 56V4L20 18 32 4V56"],
  ["Mannaz", "만나즈", "사람", "나를 알고 도움을 청할 때입니다. 혼자서 다 하지 않아도 됩니다.", "Person", "Know yourself and ask for help. You don’t have to do it all.", "M8 56V4L32 26M32 56V4L8 26"],
  ["Laguz", "라구즈", "물", "느낌이 길잡이입니다. 흐름에 맡기되 너무 깊은 곳은 피하세요.", "Water", "Let your feeling guide you. Go with the current and avoid the deepest part.", "M12 56V4L30 22"],
  ["Ingwaz", "잉와즈", "씨앗, 마무리", "안에서 다 익었습니다. 하나를 끝내면 다음이 저절로 시작됩니다.", "Seed, completion", "It has ripened inside. Finish one thing and the next begins by itself.", "M20 10 34 30 20 50 6 30Z"],
  ["Dagaz", "다가즈", "낮, 새벽", "밤에서 낮으로 넘어갑니다. 보는 눈이 달라지면 문제가 작아집니다.", "Day, dawn", "Night turns to day. See it differently and the problem gets smaller.", "M6 8V52L34 8V52L6 8"],
  ["Othala", "오탈라", "집, 물려받은 것", "집과 뿌리에 답이 있습니다. 지킬 것과 바꿀 것을 나누세요.", "Home, inheritance", "The answer is in your home and roots. Separate what to keep from what to change.", "M8 56 32 26 20 6 8 26 32 56"],
];
const S = L({
  ko: { h: "돌 세 개를 고르세요", drawn: "오늘 뽑은 룬", lead: "궁금한 일을 떠올리고 엎어 둔 돌 가운데 셋을 차례로 고르세요.", stone: i => `${i}번 돌`, left: n => `${n}개 더 고르세요.`, seats: ["지금 상황", "걸리는 것", "도움이 되는 길"], keep: "하루에 한 번 뽑습니다. 오늘은 이 세 글자가 그대로 남아 있습니다.", note: "룬을 점에 쓰는 지금의 방법은 대부분 20세기에 정리된 것입니다. 글자의 이름과 뜻은 옛 룬 시에서 왔고, 풀이는 요즘 말로 새로 썼습니다. 뒤집힌 글자는 따로 풀지 않습니다." },
  en: { h: "Choose three stones", drawn: "Your runes today", lead: "Think of your question, then choose three of the face-down stones in order.", stone: i => `Stone ${i}`, left: n => `Choose ${n} more.`, seats: ["Where you are", "What is in the way", "What can help"], keep: "You draw once a day. These three runes stay here until tomorrow.", note: "Most of today’s ways of reading runes were set down in the 20th century. The names and meanings come from old rune poems, and we wrote the readings in plain words. We don’t read reversed runes separately." },
});
const shape = r => `<svg viewBox="0 0 40 60" aria-hidden="true"><path d="${r[6]}"/></svg>`;
export function mount({ fill, show }) {
  const store = daily("runes");
  const reveal = (three, focus) => {
    fill.innerHTML = `<h2>${S.drawn}</h2><div class="stones got">${three.map(i => `<span class="stone">${shape(RUNES[i])}</span>`).join("")}</div><p class="small">${S.keep}</p>`;
    show(`<div class="three">${three.map((i, k) => { const r = RUNES[i]; return `<section><h2>${S.seats[k]}</h2><span class="stone">${shape(r)}</span><h3>${L({ ko: `${r[1]} <small>${r[0]}</small>`, en: r[0] })}</h3><p class="hook">${L({ ko: r[2], en: r[4] })}</p><p>${L({ ko: r[3], en: r[5] })}</p></section>`; }).join("")}</div><p class="small part">${S.note}</p>`, focus);
  };
  const had = store.get();
  if (Array.isArray(had) && had.length === 3 && had.every(i => RUNES[i])) return reveal(had, false);
  const pool = RUNES.map((_, i) => [Math.random(), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]).slice(0, 12), got = [];
  fill.innerHTML = `<h2>${S.h}</h2><p>${S.lead}</p><div class="stones">${pool.map((_, i) => `<button type="button" class="stone" aria-label="${S.stone(i + 1)}" aria-pressed="false"></button>`).join("")}</div><p id="left" aria-live="polite">${S.left(3)}</p>`;
  fill.querySelectorAll("button").forEach((b, i) => b.addEventListener("click", () => {
    if (got.includes(pool[i])) return;
    got.push(pool[i]); b.setAttribute("aria-pressed", "true"); b.innerHTML = shape(RUNES[pool[i]]);
    fill.querySelector("#left").textContent = S.left(3 - got.length);
    if (got.length === 3) { store.set(got); reveal(got, true); }
  }));
}
