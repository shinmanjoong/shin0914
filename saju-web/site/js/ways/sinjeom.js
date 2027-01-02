// 신점 쪽: 오방기 뽑기 체험. 색의 뜻은 국립민속박물관 설명(korea.kr, 2021-06-04, 확인 2027-01-02)을 바탕으로 부드럽게 풀었다.
import { L, t, daily } from "./common.js";
// [색, 방위와 뜻, 풀이, 오늘 해 볼 일]
export const FLAGS = [
  [["붉은 깃발", "남쪽, 재물", "바라던 일에 힘이 붙는 깃발입니다. 들어온 복은 조금 나누면 더 편안해집니다.", "고마운 사람에게 작은 것을 건네세요."], ["Red flag", "South, wealth", "This flag gives strength to what you have been hoping for. Share a little of your luck and it sits more easily.", "Give something small to someone you’re grateful to."]],
  [["흰 깃발", "서쪽, 하늘의 신", "맑은 자리로 돌아가라는 깃발입니다. 마음을 비우면 도울 사람이 보입니다.", "책상이나 방 한쪽을 깨끗이 치우세요."], ["White flag", "West, the gods of heaven", "This flag asks you to return to a clear place. Empty your mind a little and you’ll see who can help.", "Clean one corner of your room or desk."]],
  [["노란 깃발", "가운데, 조상", "뿌리를 돌아보라는 깃발입니다. 집안 어른이나 먼저 걸은 사람의 말에 답이 있습니다.", "가족에게 안부 전화를 하세요."], ["Yellow flag", "Centre, the ancestors", "This flag points to your roots. An older relative, or someone who walked this road before you, has part of the answer.", "Call someone in your family."]],
  [["푸른 깃발", "동쪽, 걱정거리", "마음에 걸린 일을 살피라는 깃발입니다. 혼자 안고 있지 말고 꺼내 놓으면 가벼워집니다.", "걱정을 한 줄로 적고 오늘 할 수 있는 것 하나만 하세요."], ["Blue flag", "East, worries", "This flag asks you to look at what is weighing on you. It gets lighter once you stop carrying it alone.", "Write your worry in one line and do one thing about it today."]],
  [["초록 깃발", "북쪽, 쉼", "예전의 검은 깃발을 대신하는 깃발입니다. 무리하지 말고 몸과 말을 쉬게 하라는 뜻으로 읽습니다.", "오늘은 한 시간 일찍 자리에 누우세요."], ["Green flag", "North, rest", "This flag took the place of an older black one. We read it as a call to slow down and rest your body and your words.", "Go to bed an hour earlier tonight."]],
];
export const S = L({
  ko: { h: "깃발 하나를 뽑으세요", drawn: "오늘 뽑은 깃발", lead: "색이 보이지 않게 말아 둔 깃발 다섯 개입니다. 궁금한 일을 떠올리고 마음이 가는 대를 고르세요.", flag: i => `${i}번 깃발 뽑기`, tip: "오늘 해 볼 일", keep: "하루에 한 번 뽑습니다. 오늘은 이 깃발이 그대로 남아 있습니다.", truth: "진짜 신점은 무당이 신에게 받은 말을 직접 전하는 것이라 사이트가 대신할 수 없습니다. 여기서는 굿판에서 깃발을 뽑아 보는 풍습만 옮겼고, 깃발은 무작위로 나옵니다. 색의 뜻은 무당과 지역에 따라 다릅니다." },
  en: { h: "Draw one flag", drawn: "Your flag today", lead: "Five flags are rolled up so you can’t see their colours. Think of your question and choose the stick that draws you.", flag: i => `Draw flag ${i}`, tip: "Try this today", keep: "You draw once a day. This flag stays here until tomorrow.", truth: "In a real sinjeom, a shaman passes on words received from the gods. A website can’t do that. This page only recreates the custom of drawing a flag at a ritual, and the flag is random. What the colours mean differs by shaman and region." },
});
const COLOR = [1, 3, 2, 4, 0];
export function mount({ fill, show }) {
  const store = daily("sinjeom");
  const reveal = (i, focus) => {
    const [name, side, text, tip] = t(FLAGS[i]);
    fill.innerHTML = `<h2>${S.drawn}</h2><div class="flagpole"><span class="flag e${COLOR[i]}"></span></div><p class="small">${S.keep}</p>`;
    show(`<div class="reading-head"><h2>${name}</h2><p class="hook">${side}</p><p>${text}</p></div><div class="part"><h3>${S.tip}</h3><p>${tip}</p><p class="small">${S.truth}</p></div>`, focus);
  };
  const had = store.get();
  if (FLAGS[had]) return reveal(had, false);
  const order = [0, 1, 2, 3, 4].map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  fill.innerHTML = `<h2>${S.h}</h2><p>${S.lead}</p><ul class="sticks">${order.map((_, i) => `<li><button type="button" aria-label="${S.flag(i + 1)}"><span></span></button></li>`).join("")}</ul><p class="small">${S.truth}</p>`;
  fill.querySelectorAll(".sticks button").forEach((b, i) => b.addEventListener("click", () => { store.set(order[i]); reveal(order[i], true); }));
}
