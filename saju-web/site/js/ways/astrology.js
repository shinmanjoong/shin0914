// 서양 점성술: 해, 달, 상승궁. 글은 직접 썼다.
import { sunLongitude, moonLongitude, ascendant, signOf } from "./calc.js";
import { fourPillars } from "../saju.js";
import { L, t, part, list, birthForm } from "./common.js";
export const SIGNS = [["양자리", "Aries"], ["황소자리", "Taurus"], ["쌍둥이자리", "Gemini"], ["게자리", "Cancer"], ["사자자리", "Leo"], ["처녀자리", "Virgo"], ["천칭자리", "Libra"], ["전갈자리", "Scorpio"], ["사수자리", "Sagittarius"], ["염소자리", "Capricorn"], ["물병자리", "Aquarius"], ["물고기자리", "Pisces"]];
// 별자리마다 [해, 달, 상승궁]
export const TEXT = [
  [["먼저 움직이고 나서 길을 찾습니다. 시작하는 힘이 큰 만큼, 끝까지 갈 일 하나를 골라 두세요.", "기분이 빠르게 오르고 빠르게 가라앉습니다. 몸을 움직이면 마음이 풀립니다.", "씩씩하고 솔직한 첫인상을 줍니다."], ["You move first and find the way as you go. Starting is your strength, so choose one thing to see through.", "Your moods rise and settle quickly. Moving your body clears your mind.", "You come across as bold and direct."]],
  [["천천히 쌓아 오래 지킵니다. 편안한 것을 알아보는 눈이 있으니, 가끔은 익숙하지 않은 쪽도 맛보세요.", "맛있는 것과 편한 자리에서 마음이 놓입니다. 변화 앞에서는 시간을 달라고 말하세요.", "차분하고 믿음직한 첫인상을 줍니다."], ["You build slowly and keep things for long. You know what is comfortable, so taste something unfamiliar now and then.", "Good food and a soft seat settle you. Ask for time when things change.", "You come across as calm and reliable."]],
  [["궁금한 것이 많고 말로 사람을 잇습니다. 여러 이야기 가운데 하나를 깊게 파면 재주가 커집니다.", "말하면서 마음을 정리합니다. 생각이 많은 밤에는 적어 두고 주무세요.", "말이 통하고 재치 있는 첫인상을 줍니다."], ["You are curious and connect people through talk. Go deep into one of your many topics and your talent grows.", "You sort out feelings by talking. On busy nights, write it down and sleep.", "You come across as quick and easy to talk to."]],
  [["내 사람을 지키는 마음이 깊습니다. 돌보는 만큼 돌봄받는 것도 편하게 받아들이세요.", "집과 추억이 힘이 됩니다. 서운한 일은 쌓아 두지 말고 그날 말하세요.", "다정하고 조심스러운 첫인상을 줍니다."], ["You protect your people deeply. Let yourself be cared for as much as you care.", "Home and memories give you strength. If something hurts, say so that day.", "You come across as warm and a little careful."]],
  [["밝게 나서서 주변을 덥힙니다. 박수가 없을 때도 스스로를 알아주면 더 오래 빛납니다.", "인정받을 때 마음이 환해집니다. 고맙다는 말을 먼저 건네면 그만큼 돌아옵니다.", "당당하고 환한 첫인상을 줍니다."], ["You step forward and warm the people around you. Value yourself without applause and you shine longer.", "Being appreciated lights you up. Say thank you first and it comes back.", "You come across as confident and bright."]],
  [["작은 것을 알아보고 더 낫게 고칩니다. 완벽하지 않아도 내놓을 만하면 내놓으세요.", "정돈되면 마음이 편합니다. 걱정은 할 일 목록으로 바꾸어 보세요.", "단정하고 꼼꼼한 첫인상을 줍니다."], ["You notice small things and make them better. Good enough is ready to show.", "Order calms you. Turn worries into a to-do list.", "You come across as neat and thoughtful."]],
  [["양쪽을 듣고 균형을 맞춥니다. 모두가 좋아할 답을 찾기보다 내 답을 먼저 정해 보세요.", "다툼이 있으면 쉬지 못합니다. 불편한 이야기일수록 짧고 부드럽게 꺼내세요.", "상냥하고 세련된 첫인상을 줍니다."], ["You hear both sides and find balance. Settle your own answer before looking for one that pleases all.", "You can’t rest when there is conflict. Bring up hard topics briefly and gently.", "You come across as gracious and polished."]],
  [["깊이 파고들어 끝을 봅니다. 믿을 사람에게는 속을 조금 일찍 보여 주어도 괜찮습니다.", "겉은 잔잔해도 속이 뜨겁습니다. 혼자 있는 시간이 마음을 씻어 줍니다.", "조용하지만 눈빛이 강한 첫인상을 줍니다."], ["You dig deep and see things through. It’s fine to show people you trust a little more, a little sooner.", "You look calm and burn inside. Time alone washes your heart clean.", "You come across as quiet and intense."]],
  [["멀리 보고 배우며 자랍니다. 큰 그림을 그렸다면 오늘 할 작은 일도 하나 정하세요.", "답답하면 떠나고 싶어집니다. 짧은 산책도 여행이 됩니다.", "유쾌하고 거침없는 첫인상을 줍니다."], ["You look far and grow by learning. Once you have the big picture, choose one small thing for today.", "You want to leave when you feel boxed in. Even a short walk counts as a trip.", "You come across as cheerful and free."]],
  [["오르막을 묵묵히 오릅니다. 정상만 보지 말고 지금까지 온 길도 돌아보세요.", "감정을 나중으로 미루기 쉽습니다. 쉬는 시간도 일정에 적어 두세요.", "어른스럽고 침착한 첫인상을 줍니다."], ["You climb without complaint. Look back at how far you’ve come, not only at the top.", "You tend to put feelings off. Write rest into your schedule.", "You come across as mature and composed."]],
  [["남과 다른 눈으로 봅니다. 새로운 생각일수록 쉬운 말로 풀면 함께할 사람이 생깁니다.", "마음을 한 걸음 떨어져서 봅니다. 가까운 사람에게는 지금 기분을 그대로 말해 보세요.", "독특하고 친근한 첫인상을 줍니다."], ["You see things your own way. Put new ideas in simple words and people will join you.", "You look at feelings from a step away. Tell someone close exactly how you feel.", "You come across as unusual and friendly."]],
  [["느낌과 상상으로 세상을 읽습니다. 마음이 번지기 쉬우니 내 것과 남의 것을 나누어 보세요.", "주변의 기분이 그대로 스며듭니다. 음악과 물가가 마음을 쉬게 합니다.", "부드럽고 꿈꾸는 듯한 첫인상을 줍니다."], ["You read the world through feeling and imagination. Separate what is yours from what belongs to others.", "You soak up the moods around you. Music and water give you rest.", "You come across as soft and dreamy."]],
];
const S = L({
  ko: { sun: "태양 별자리", moon: "달 별자리", up: "상승궁", role: ["내가 살아가는 방식", "혼자 있을 때의 마음", "처음 만난 사람이 보는 나"], noUp: "상승궁은 두 시간쯤마다 바뀌어 태어난 시각이 있어야 구할 수 있습니다.", both: (a, b) => `이날 ${a}에서 ${b}로 옮겨 갔습니다. 태어난 시각을 알면 하나로 정해집니다.`, how: "이렇게 계산했습니다", steps: ["태어난 순간 해와 달이 있던 황도의 자리를 계산했습니다.", "지금 서양에서 흔히 쓰는 방식(회귀 황도대)이며, 상승궁은 태어난 도시의 위도와 경도로 구했습니다."], two: "두 별자리" },
  en: { sun: "Sun sign", moon: "Moon sign", up: "Rising sign", role: ["How you live", "How you feel when alone", "How you seem at first"], noUp: "The rising sign changes about every two hours, so it needs a birth time.", both: (a, b) => `It moved from ${a} to ${b} on that day. A birth time would settle it.`, how: "How we worked it out", steps: ["We calculated where the Sun and Moon stood on the zodiac at the moment you were born.", "This is the tropical zodiac commonly used in Western astrology. The rising sign uses the latitude and longitude of your city."], two: "Two signs" },
});
const degree = x => `${Math.floor(x % 30)}°`;
export function read(r) {
  const u = r.chart.utc, known = r.minutes !== null, ends = known ? [u, u] : [0, 1439].map(minutes => fourPillars({ ...r, minutes }).utc);
  const body = (f, title, role, k) => {
    const [a, b] = ends.map(f), i = signOf(a), j = signOf(b), names = i === j ? t(SIGNS[i]) : `${t(SIGNS[i])}, ${t(SIGNS[j])}`;
    return `<section><p class="role">${title}</p><h2>${names}${known ? ` <small>${degree(a)}</small>` : ""}</h2><h3>${role}</h3><p>${t(TEXT[i])[k]}</p>${i === j ? "" : `<p>${t(TEXT[j])[k]}</p><p class="small">${S.both(t(SIGNS[i]), t(SIGNS[j]))}</p>`}</section>`;
  };
  const up = known ? signOf(ascendant(u, r.lat, r.place.lon)) : null;
  return `<div class="three">${body(sunLongitude, S.sun, S.role[0], 0)}${body(moonLongitude, S.moon, S.role[1], 1)}<section><p class="role">${S.up}</p>${up === null ? `<p>${S.noUp}</p>` : `<h2>${t(SIGNS[up])}</h2><h3>${S.role[2]}</h3><p>${t(TEXT[up])[2]}</p>`}</section></div>` + part(S.how, list(S.steps));
}
export const mount = ({ fill, show, hide }) => birthForm(fill, { time: "ask" }, (r, pressed) => show(read(r), pressed), hide);
