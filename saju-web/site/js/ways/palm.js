// 손금: 사진을 받지 않고, 내 손과 닮은 모양을 고르게 한다. 글은 직접 썼다.
import { L, chooseForm, part, t } from "./common.js";
const hand = (path, wide = 0) => `<svg viewBox="0 0 80 90" aria-hidden="true"><path class="skin" d="M${18 - wide} 42V20q0-5 5-5t5 5V12q0-5 5-5t5 5V10q0-5 5-5t5 5v5q0-5 5-5t5 5v32q0 18-6 28H28Q${14 - wide} 70 ${6 - wide} 50q-2-6 3-7t8 7Z"/>${path ? `<path class="mark" d="${path}"/>` : ""}</svg>`;
const box = (w, h, f) => `<svg viewBox="0 0 80 90" aria-hidden="true"><rect class="skin" x="${40 - w / 2}" y="${86 - h}" width="${w}" height="${h}" rx="6"/>${[0, 1, 2, 3].map(i => `<rect class="skin" x="${40 - w / 2 + i * (w / 4) + 1}" y="${86 - h - f - [0, 4, 3, -3][i]}" width="${w / 4 - 2}" height="${f + 8 + [0, 4, 3, -3][i]}" rx="4"/>`).join("")}</svg>`;
// 묶음마다 [이름, 풀이] 짝을 고른다
export const GROUPS = [
  { name: ["손 모양", "Hand shape"], hint: ["손바닥이 네모난지 긴지, 가운뎃손가락이 손바닥보다 짧은지 봅니다.", "Is your palm square or long? Is your middle finger shorter than your palm?"], items: [
    { name: ["네모난 손바닥, 짧은 손가락", "Square palm, short fingers"], svg: box(46, 42, 24), text: ["땅의 손입니다. 몸으로 익히고 꾸준히 해내는 사람으로 봅니다.", "An earth hand. You learn by doing and keep going."] },
    { name: ["네모난 손바닥, 긴 손가락", "Square palm, long fingers"], svg: box(46, 38, 38), text: ["바람의 손입니다. 생각이 빠르고 말로 풀어내는 사람으로 봅니다.", "An air hand. You think fast and work things out by talking."] },
    { name: ["긴 손바닥, 짧은 손가락", "Long palm, short fingers"], svg: box(38, 52, 22), text: ["불의 손입니다. 마음먹으면 바로 움직이는 사람으로 봅니다.", "A fire hand. Once you decide, you move."] },
    { name: ["긴 손바닥, 긴 손가락", "Long palm, long fingers"], svg: box(36, 46, 36), text: ["물의 손입니다. 느낌이 섬세하고 남의 기분을 잘 아는 사람으로 봅니다.", "A water hand. You feel finely and sense other people’s moods."] }] },
  { name: ["감정선", "Heart line"], hint: ["손가락 바로 아래를 가로지르는 선입니다.", "The line that crosses just below your fingers."], items: [
    { name: ["검지 쪽까지 길게", "Long, up to the index finger"], svg: hand("M58 38Q40 42 24 26"), text: ["사랑할 때 마음을 넉넉히 씁니다. 기대도 커지니 바라는 것을 말로 해 주세요.", "You love generously. Your hopes grow with it, so say what you need."] },
    { name: ["가운뎃손가락 아래에서 끝남", "Ends below the middle finger"], svg: hand("M58 38Q46 42 36 30"), text: ["좋고 싫음이 분명하고 솔직합니다. 상대의 속도도 한 번 살펴보세요.", "You are honest about what you like. Check the other person’s pace too."] },
    { name: ["곧고 평평하게", "Straight and level"], svg: hand("M58 38Q42 37 24 37"), text: ["마음을 차분하게 나타냅니다. 표현이 적어 오해받기 쉬우니 자주 말해 주세요.", "You show feelings calmly. People may misread that, so say them more often."] }] },
  { name: ["두뇌선", "Head line"], hint: ["손바닥 가운데를 가로지르는 선입니다.", "The line that crosses the middle of your palm."], items: [
    { name: ["곧게 뻗음", "Straight across"], svg: hand("M20 46Q38 47 57 50"), text: ["사실과 순서를 따져 정합니다. 답이 없는 일에는 느낌도 재료로 쓰세요.", "You decide by facts and order. Where there is no clear answer, use your feelings too."] },
    { name: ["아래로 휘어짐", "Curves downward"], svg: hand("M20 46Q40 48 55 66"), text: ["상상력이 좋고 이야기에 끌립니다. 떠오른 생각은 바로 적어 두세요.", "You are imaginative and drawn to stories. Write ideas down at once."] },
    { name: ["짧고 또렷함", "Short and clear"], svg: hand("M20 46Q28 46 38 50"), text: ["빨리 정하고 한 가지에 모입니다. 큰일은 하룻밤 두었다가 정하세요.", "You decide fast and focus on one thing. Sleep on the big decisions."] }] },
  { name: ["생명선", "Life line"], hint: ["엄지 둘레를 감싸는 선입니다. 길이는 수명을 뜻하지 않습니다.", "The line around your thumb. Its length does not show how long you will live."], items: [
    { name: ["크게 둥글게", "A wide curve"], svg: hand("M20 44Q44 52 36 80"), text: ["밖으로 나가 움직일 때 기운이 납니다. 기운이 많은 만큼 쉬는 날도 정해 두세요.", "You gain energy by going out and moving. Plan rest days to match."] },
    { name: ["엄지 가까이 좁게", "Close to the thumb"], svg: hand("M20 44Q30 54 27 80"), text: ["기운을 아껴 쓰는 편입니다. 잠과 밥을 규칙적으로 챙기면 오래갑니다.", "You spend energy carefully. Regular sleep and meals keep you going."] },
    { name: ["중간에 끊기거나 이어짐", "Broken or overlapping"], svg: hand("M20 44Q36 48 38 60M34 58Q38 68 33 80"), text: ["생활이 크게 바뀌는 때가 있는 모양으로 봅니다. 바뀜은 나쁜 것이 아니라 새로 짜는 일입니다.", "Read as a time when your life changes shape. That isn’t bad. It is a rearranging."] }] },
  { name: ["운명선", "Fate line"], hint: ["손목에서 가운뎃손가락으로 올라가는 선입니다.", "The line that climbs from your wrist to your middle finger."], items: [
    { name: ["또렷함", "Clear"], svg: hand("M40 82Q42 56 40 30"), text: ["한 길을 오래 가며 이루는 모양입니다. 가끔은 그 길이 아직 좋은지 물어보세요.", "You achieve by staying on one road. Ask now and then if you still like it."] },
    { name: ["흐리거나 끊김", "Faint or broken"], svg: hand("M40 82V68M41 60V50M40 42V34"), text: ["여러 길을 거치며 내 것을 만드는 모양입니다. 지나온 일이 뜻밖의 곳에서 쓰입니다.", "You make your own way through several roads. Past work turns out useful in unexpected places."] },
    { name: ["보이지 않음", "I don’t see one"], svg: hand(""), text: ["정해진 틀보다 그때그때 고르는 편입니다. 없는 손도 흔하니 걱정하지 마세요.", "You choose as you go rather than follow a set plan. Many hands have no fate line, so don’t worry."] }] },
];
const S = L({
  ko: { title: "내 손과 닮은 모양을 고르세요", lead: "주로 쓰는 손을 펴고 가장 비슷한 그림을 하나씩 고르세요. 사진은 필요 없습니다.", go: "손금 보기", error: x => `${x}을 골라 주세요.`, head: "손에서 읽은 이야기", note: "손금과 성격, 미래의 관계는 과학으로 확인된 것이 아닙니다. 선은 손을 쓰는 버릇과 접히는 모양으로 생깁니다. 나를 돌아보는 이야기로 읽어 주세요." },
  en: { title: "Choose the shapes most like your hand", lead: "Open the hand you use most and choose the closest picture in each row. No photo needed.", go: "Read my palm", error: x => `Choose your ${x.toLowerCase()}.`, head: "What your hand says", note: "There is no scientific evidence that palm lines show character or the future. They come from how your hand folds and moves. Read this as something to reflect on." },
});
export const mount = ({ fill, show }) => chooseForm(fill, { ...S, groups: GROUPS, key: "saju-palm" }, (p, pressed) => show(part(S.head, `<dl class="picked">${GROUPS.map((g, i) => { const x = g.items[p[i]]; return `<div>${x.svg}<dt>${t(g.name)}<span>${t(x.name)}</span></dt><dd>${t(x.text)}</dd></div>`; }).join("")}</dl><p class="small">${S.note}</p>`), pressed));
