// 수비학: 생년월일의 숫자를 더해 한 자리로 줄인다(11, 22, 33은 그대로 둔다). 글은 직접 썼다.
import { lifePath, personalYear, reduce } from "./calc.js";
import { L, t, part, list, birthForm, now } from "./common.js";
export const PATH = {
  1: [["앞장서는 사람", "스스로 정하고 시작할 때 힘이 납니다. 혼자 다 하려 하지 말고 함께할 사람을 일찍 찾으세요."], ["The starter", "You come alive when you decide and begin things yourself. Find people to work with early instead of carrying it all."]],
  2: [["잇는 사람", "사람 사이를 부드럽게 만드는 재주가 있습니다. 맞추다가 내 마음을 놓치지 않게 먼저 말해 보세요."], ["The connector", "You make things smoother between people. Say what you want first so you don’t lose it while adjusting to others."]],
  3: [["표현하는 사람", "말과 글, 웃음으로 분위기를 바꿉니다. 벌여 놓은 일 가운데 하나를 골라 끝내면 재주가 더 빛납니다."], ["The expresser", "Your words and laughter change a room. Pick one of the things you started and finish it, and your talent shows more."]],
  4: [["쌓는 사람", "차근차근 만든 것이 오래갑니다. 계획이 바뀌어도 무너진 것은 아니니 쉬는 날을 꼭 넣으세요."], ["The builder", "What you make step by step lasts. A changed plan isn’t a failed one, and days off belong in it."]],
  5: [["움직이는 사람", "새로운 곳과 사람에게서 배웁니다. 자유를 오래 누리려면 지킬 것 한두 가지를 정해 두세요."], ["The explorer", "You learn from new places and people. To stay free for long, choose one or two things you’ll always keep."]],
  6: [["돌보는 사람", "가까운 사람을 챙기며 기쁨을 얻습니다. 부탁받지 않은 걱정은 내려놓고 나도 돌보세요."], ["The caretaker", "You find joy in looking after people. Put down the worries no one asked you to carry, and care for yourself too."]],
  7: [["파고드는 사람", "혼자 생각할 때 깊어집니다. 답을 찾았다면 마음속에만 두지 말고 누군가에게 들려주세요."], ["The seeker", "You go deep when you think alone. Once you find an answer, tell someone instead of keeping it inside."]],
  8: [["이루는 사람", "목표와 돈, 사람을 다루는 감각이 있습니다. 이기는 것만큼 나누는 데도 힘을 쓰면 오래갑니다."], ["The achiever", "You have a feel for goals, money and people. Put as much into sharing as into winning and it lasts."]],
  9: [["품는 사람", "넓게 보고 어려운 사람을 지나치지 못합니다. 끝난 일은 놓아주어야 새것이 들어옵니다."], ["The giver", "You see widely and can’t walk past someone in need. Let finished things go so new ones can come in."]],
  11: [["느끼는 사람", "남이 놓치는 것을 먼저 알아챕니다. 2의 섬세함이 더 커진 수라 쉬는 시간이 꼭 필요합니다."], ["The sensitive", "You notice what others miss. This is the delicacy of 2 made stronger, so quiet time matters for you."]],
  22: [["크게 짓는 사람", "꿈을 눈에 보이는 것으로 만드는 수입니다. 4의 꾸준함으로 한 층씩 올리면 부담이 줄어듭니다."], ["The master builder", "This number turns dreams into real things. Build one floor at a time with the patience of 4 and it weighs less."]],
  33: [["가르치며 돌보는 사람", "따뜻한 말로 사람을 키웁니다. 6의 돌봄이 커진 수라 모두를 책임지려는 마음을 덜어 내세요."], ["The teacher", "Warm words from you help people grow. This is the care of 6 made larger, so don’t try to be responsible for everyone."]],
};
const YEAR = { 1: ["새로 시작하는 해입니다. 작은 씨앗 하나를 정해 심으세요.", "A year to begin. Choose one small seed and plant it."], 2: ["기다리며 사이를 다지는 해입니다. 혼자보다 둘이 낫습니다.", "A year for patience and partnership. Two do better than one."], 3: ["드러내고 즐기는 해입니다. 만들고 말하고 사람을 만나세요.", "A year to express and enjoy. Make things, speak up and meet people."], 4: ["바탕을 다지는 해입니다. 정리와 규칙이 내년을 돕습니다.", "A year to lay foundations. Order and routine will help next year."], 5: ["바뀌고 움직이는 해입니다. 계획에 빈칸을 남겨 두세요.", "A year of change and movement. Leave gaps in your plans."], 6: ["집과 가까운 사람의 해입니다. 약속과 돌봄이 중심이 됩니다.", "A year for home and close people. Promises and care are at the centre."], 7: ["안으로 깊어지는 해입니다. 배우고 쉬는 시간을 넉넉히 두세요.", "A year to go inward. Leave plenty of time to learn and rest."], 8: ["결과를 거두는 해입니다. 일과 돈을 숫자로 챙기세요.", "A year of results. Keep an eye on work and money in numbers."], 9: ["마무리하는 해입니다. 끝낼 것을 끝내고 가볍게 비우세요.", "A year to complete. Finish what is ending and lighten your load."] };
const S = L({
  ko: { life: "인생 경로 수", birth: "생일 수", year: y => `${y}년 나의 해`, gift: n => `태어난 날에서 나온 수입니다. ‘${n}’의 재주를 곁들여 가지고 있습니다.`, how: "이렇게 계산했습니다", steps: (r, a, b, c, n) => [`태어난 해 ${r.y} → ${a}, 달 ${r.m} → ${b}, 날 ${r.d} → ${c}`, `${a} + ${b} + ${c} = ${a + b + c}${a + b + c === n ? "" : ` → ${n}`}`, "11, 22, 33은 줄이지 않는 방법을 썼습니다. 유파에 따라 더하는 순서가 달라 다른 수가 나올 수 있습니다.", "음력을 고르면 양력으로 바꾸어 계산합니다."] },
  en: { life: "Life path number", birth: "Birthday number", year: y => `Your personal year in ${y}`, gift: n => `This comes from the day you were born. You also carry some of the gifts of “${n}”.`, how: "How we worked it out", steps: (r, a, b, c, n) => [`Year ${r.y} → ${a}, month ${r.m} → ${b}, day ${r.d} → ${c}`, `${a} + ${b} + ${c} = ${a + b + c}${a + b + c === n ? "" : ` → ${n}`}`, "We don’t reduce 11, 22 or 33. Some schools add in a different order and may get another number.", "Korean lunar dates are converted to the solar calendar first."] },
});
export function read(r, today = now()) {
  const n = lifePath(r), b = reduce(r.d), y = personalYear(r, today.y), [name, text] = t(PATH[n]);
  return `<div class="numbers"><section><span class="big patch e${n % 5}"><b>${n}</b></span><div><h2>${S.life}</h2><h3>${name}</h3><p>${text}</p></div></section>
  <section><span class="big patch e${b % 5}"><b>${b}</b></span><div><h2>${S.birth}</h2><p>${S.gift(t(PATH[b])[0])}</p></div></section>
  <section><span class="big patch e${y % 5}"><b>${y}</b></span><div><h2>${S.year(today.y)}</h2><p>${t(YEAR[y])}</p></div></section></div>` + part(S.how, list(S.steps(r, reduce(r.y), reduce(r.m), reduce(r.d), n)));
}
export const mount = ({ fill, show, hide }) => birthForm(fill, { time: "" }, (r, pressed) => show(read(r), pressed), hide);
