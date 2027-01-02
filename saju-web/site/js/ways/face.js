// 관상: 사진을 받지 않고 그림에서 고른다. 생김새로 사람을 낮추는 말은 쓰지 않는다.
import { L, chooseForm, part, t } from "./common.js";
const svg = (mark, skin = "") => `<svg viewBox="0 0 80 60" aria-hidden="true">${skin ? `<path class="skin" d="${skin}"/>` : ""}${mark ? `<path class="mark" d="${mark}"/>` : ""}</svg>`;
export const GROUPS = [
  { name: ["얼굴형", "Face shape"], items: [
    { name: ["둥근 얼굴", "Round"], svg: svg("", "M40 6a24 24 0 1 1 0 48a24 24 0 1 1 0-48Z"), text: ["물의 얼굴로 봅니다. 사람과 잘 어울리고 상황에 맞추는 힘이 있습니다.", "Read as a water face. You mix well with people and adapt."] },
    { name: ["갸름하고 긴 얼굴", "Long"], svg: svg("", "M40 3c14 0 18 12 18 25S50 57 40 57 22 41 22 28 26 3 40 3Z"), text: ["나무의 얼굴로 봅니다. 배우고 자라는 일을 좋아하고 뜻이 곧습니다.", "Read as a wood face. You like to learn and grow, and you keep to your aims."] },
    { name: ["각진 얼굴", "Square"], svg: svg("", "M26 5h28q7 0 7 8v28q0 5-4 8l-4 3q-3 2-7 2H34q-4 0-7-2l-4-3q-4-3-4-8V13q0-8 7-8Z"), text: ["쇠의 얼굴로 봅니다. 맺고 끊음이 분명해 믿고 맡기는 사람이 많습니다.", "Read as a metal face. You are clear and firm, and people trust you with things."] },
    { name: ["턱이 뾰족한 얼굴", "Heart-shaped"], svg: svg("", "M40 4c16 0 23 9 22 20-1 12-10 24-17 31q-5 4-10 0C28 48 19 36 18 24 17 13 24 4 40 4Z"), text: ["불의 얼굴로 봅니다. 느낌이 빠르고 생각을 재미있게 나타냅니다.", "Read as a fire face. You sense things fast and express ideas with spark."] },
    { name: ["아래가 넓은 얼굴", "Wide at the jaw"], svg: svg("", "M32 6h16q6 0 8 12l8 20q2 16-12 16H28q-14 0-12-16l8-20q2-12 8-12Z"), text: ["흙의 얼굴로 봅니다. 듬직하고 오래 지키는 힘이 있습니다.", "Read as an earth face. You are steady and keep things going for a long time."] }] },
  { name: ["이마", "Forehead"], hint: ["관상에서는 이른 시절과 생각하는 힘을 봅니다.", "Said to show early years and how you think."], items: [
    { name: ["넓은 이마", "Wide"], svg: svg("M22 40q18-5 36 0", "M14 56V26Q16 5 40 5t26 21v30"), text: ["멀리 보고 계획하는 쪽으로 봅니다. 떠오른 그림을 사람들에게 그려 보여 주세요.", "Read as someone who plans far ahead. Draw the picture for others to see."] },
    { name: ["좁은 이마", "Narrow"], svg: svg("M22 27q18-5 36 0", "M14 56V26Q16 12 40 12t26 14v30"), text: ["머리보다 몸이 먼저 배우는 쪽으로 봅니다. 해 보면서 아는 힘이 큽니다.", "Read as someone whose body learns first. Trying things out is your strength."] },
    { name: ["둥근 이마", "Rounded"], svg: svg("M20 36Q40 14 60 36", "M14 56V30Q14 5 40 5t26 25v26"), text: ["부드럽게 받아들이는 쪽으로 봅니다. 처음 만난 사람도 금세 편해집니다.", "Read as someone open and gentle. New people soon feel at ease with you."] }] },
  { name: ["눈", "Eyes"], hint: ["관상에서는 마음이 드러나는 곳으로 봅니다.", "Said to be where the heart shows."], items: [
    { name: ["크고 둥근 눈", "Large and round"], svg: svg("M12 30Q40 2 68 30 40 58 12 30ZM40 20a10 10 0 1 1 0 20a10 10 0 1 1 0-20Z"), text: ["느낀 것이 바로 드러나 솔직합니다. 마음이 흔들릴 때는 한숨 돌리고 말하세요.", "Your feelings show at once and you are honest. Take a breath before you speak when moved."] },
    { name: ["가늘고 긴 눈", "Narrow and long"], svg: svg("M8 32Q40 14 72 28 40 44 8 32ZM40 23a7 7 0 1 1 0 14a7 7 0 1 1 0-14Z"), text: ["조용히 살피고 나중에 움직입니다. 본 것을 말로 나누면 도움이 됩니다.", "You watch quietly and act later. Share what you noticed and it will help people."] },
    { name: ["눈꼬리가 올라감", "Turned up at the ends"], svg: svg("M10 40Q34 12 70 18 50 46 10 40ZM40 23a8 8 0 1 1 0 16a8 8 0 1 1 0-16Z"), text: ["목표가 생기면 힘이 붙습니다. 이기고 싶을 때일수록 함께 가는 사람을 챙기세요.", "A goal gives you drive. When you want to win most, look after the people with you."] },
    { name: ["눈꼬리가 내려감", "Turned down at the ends"], svg: svg("M10 22Q46 8 70 40 34 46 10 22ZM40 20a8 8 0 1 1 0 16a8 8 0 1 1 0-16Z"), text: ["다정해 보여 사람이 먼저 다가옵니다. 거절할 일은 처음에 부드럽게 말하세요.", "You look kind and people come to you. Say no early and gently when you need to."] }] },
  { name: ["코", "Nose"], hint: ["관상에서는 재물과 내 자리를 봅니다.", "Said to show wealth and your sense of place."], items: [
    { name: ["곧고 높은 코", "High and straight"], svg: svg("M44 5 54 42Q50 52 40 48M54 42Q60 50 50 52"), text: ["내 기준이 뚜렷한 쪽으로 봅니다. 돈도 뜻이 있는 곳에 쓰면 아깝지 않습니다.", "Read as having clear standards. Money spent where it means something won’t feel wasted."] },
    { name: ["둥글고 도톰한 코", "Round and full"], svg: svg("M40 6V28M26 42a8 8 0 0 1 6-9q8-8 16 0a8 8 0 0 1 6 9q-3 8-14 8t-14-8Z"), text: ["재물이 모이는 코로 봅니다. 들어오는 것을 적어 두면 모이는 것이 보입니다.", "Said to gather wealth. Write down what comes in and you’ll see it add up."] },
    { name: ["작고 낮은 코", "Small and low"], svg: svg("M40 18V30M29 42q2-8 11-8t11 8q-4 6-11 6t-11-6Z"), text: ["욕심을 부리지 않고 사람과 잘 나누는 쪽으로 봅니다. 내 몫을 말하는 연습도 하세요.", "Read as someone who shares easily and isn’t greedy. Practise asking for your share too."] }] },
  { name: ["입", "Mouth"], hint: ["관상에서는 말과 먹을 복, 늦은 시절을 봅니다.", "Said to show speech, food luck and later years."], items: [
    { name: ["크고 시원한 입", "Wide"], svg: svg("M6 28Q24 16 40 22 56 16 74 28 40 56 6 28ZM6 28Q40 36 74 28"), text: ["말과 웃음이 시원해 사람이 모입니다. 약속은 할 수 있는 만큼만 하세요.", "Your talk and laughter draw people. Promise only what you can do."] },
    { name: ["작고 단정한 입", "Small"], svg: svg("M24 29Q34 20 40 24 46 20 56 29 40 44 24 29ZM24 29Q40 33 56 29"), text: ["말을 골라서 해 믿음을 줍니다. 좋은 마음은 아끼지 말고 말해 주세요.", "You choose words with care, which builds trust. Don’t save up the kind ones."] },
    { name: ["입꼬리가 올라감", "Corners turn up"], svg: svg("M12 20Q40 50 68 20M12 20Q28 26 40 24 52 26 68 20"), text: ["늦게까지 웃을 일이 많은 입으로 봅니다. 먼저 건넨 인사가 좋은 일로 돌아옵니다.", "Said to bring laughter well into later life. A greeting you offer first comes back as something good."] }] },
];
const S = L({
  ko: { title: "내 얼굴과 닮은 그림을 고르세요", lead: "거울을 보고 가장 비슷한 그림을 하나씩 고르세요. 사진은 필요 없습니다.", go: "관상 보기", error: x => `${x} 모양을 골라 주세요.`, head: "얼굴에서 읽은 이야기", note: "생김새로 성격이나 능력, 미래를 알 수는 없습니다. 옛 관상 책에서 전해 오는 이야기를 요즘 말로 가볍게 옮겼습니다. 다른 사람을 판단하는 데 쓰지 마세요." },
  en: { title: "Choose the pictures most like your face", lead: "Look in a mirror and choose the closest picture in each row. No photo needed.", go: "Read my face", error: x => `Choose your ${x.toLowerCase()}.`, head: "What your face says", note: "Looks can’t tell you about anyone’s character, ability or future. These are old face-reading stories retold lightly in plain words. Please don’t use them to judge other people." },
});
export const mount = ({ fill, show }) => chooseForm(fill, { ...S, groups: GROUPS, key: "saju-face" }, (p, pressed) => show(part(S.head, `<dl class="picked">${GROUPS.map((g, i) => { const x = g.items[p[i]]; return `<div>${x.svg}<dt>${t(g.name)}<span>${t(x.name)}</span></dt><dd>${t(x.text)}</dd></div>`; }).join("")}</dl><p class="small">${S.note}</p>`), pressed));
