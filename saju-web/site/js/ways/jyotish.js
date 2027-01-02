// 조티쉬(인도 점성술): 항성 황도대의 달 라시, 낙샤트라, 라그나, 비쇼타리 다샤. 글은 직접 썼다.
import { moonLongitude, ascendant, ayanamsa, signOf, dasha } from "./calc.js";
import { fourPillars } from "../saju.js";
import { L, t, part, list, birthForm } from "./common.js";
import { SIGNS } from "./astrology.js";
const RASHI = ["Mesha", "Vrishabha", "Mithuna", "Karka", "Simha", "Kanya", "Tula", "Vrishchika", "Dhanu", "Makara", "Kumbha", "Meena"];
const RASHI_KO = ["메샤", "브리샤바", "미투나", "카르카", "심하", "칸야", "툴라", "브리쉬치카", "다누", "마카라", "쿰바", "미나"];
const MOOD = [["마음이 앞서 달립니다. 하고 싶은 일이 생기면 바로 몸이 나갑니다.", "Your mind runs ahead. When you want something, your body follows at once."], ["마음이 든든하게 자리 잡습니다. 한번 편해진 곳을 오래 아낍니다.", "Your mind settles firmly. You treasure a place once it feels right."], ["마음이 늘 묻고 이야기합니다. 배우는 동안 기분이 맑습니다.", "Your mind asks and chats. You feel clear while learning."], ["마음이 물처럼 받아 줍니다. 가까운 사람의 기분이 내 기분이 됩니다.", "Your mind takes things in like water. The moods of close people become yours."], ["마음에 자존심이 있습니다. 믿고 맡겨 주면 크게 보답합니다.", "Your heart has pride. Trust you with something and you repay it well."], ["마음이 꼼꼼히 살핍니다. 쓸모 있다고 느낄 때 편안합니다.", "Your mind checks the details. You feel at ease when you are useful."], ["마음이 균형을 찾습니다. 아름다운 것과 다정한 말이 약이 됩니다.", "Your mind looks for balance. Beauty and kind words heal you."], ["마음이 깊고 비밀이 있습니다. 믿음이 생기면 끝까지 갑니다.", "Your mind is deep and keeps secrets. Once you trust, you go all the way."], ["마음이 먼 곳을 봅니다. 뜻을 찾을 때 힘이 납니다.", "Your mind looks far. Finding meaning gives you strength."], ["마음이 현실을 봅니다. 천천히 가도 도착할 것을 압니다.", "Your mind is practical. You know you’ll arrive, even slowly."], ["마음이 여러 사람을 함께 봅니다. 혼자만의 생각 시간도 필요합니다.", "Your mind holds many people at once. You also need time to think alone."], ["마음이 부드럽고 상상이 많습니다. 조용한 기도나 음악이 잘 맞습니다.", "Your mind is soft and full of images. Quiet prayer or music suits you."]];
// 낙샤트라 스물일곱: [이름, 한국어, 상징 ko, en, 풀이 ko, en]
export const NAK = `Ashwini|아슈비니|말 머리|horse’s head|빠르게 돕고 빠르게 떠납니다. 시작을 맡으면 빛납니다.|You help fast and move on fast. You shine at beginnings.
Bharani|바라니|요람|cradle|무거운 것을 품고 견딥니다. 맡은 일을 끝까지 집니다.|You carry heavy things and endure. You see your duties through.
Krittika|크리티카|칼|blade|흐린 것을 잘라 분명하게 합니다. 말끝은 조금 둥글게 하세요.|You cut through what is unclear. Round the edges of your words a little.
Rohini|로히니|수레|cart|가꾸면 자라게 하는 힘이 있습니다. 아름다운 것에 마음이 갑니다.|What you tend grows. You are drawn to beauty.
Mrigashira|므리가시라|사슴 머리|deer’s head|늘 무언가를 찾습니다. 찾는 길에서 배우는 것이 답입니다.|You are always searching. What you learn on the way is the answer.
Ardra|아르드라|눈물방울|teardrop|폭풍이 지난 뒤 맑아집니다. 슬픔을 힘으로 바꿉니다.|You clear after the storm. You turn sorrow into strength.
Punarvasu|푸나르바수|화살통|quiver of arrows|잃어도 다시 돌아옵니다. 회복하는 힘이 큽니다.|You lose and return. You recover well.
Pushya|푸시야|소의 젖|cow’s udder|먹이고 키우는 마음이 있습니다. 곁에 있으면 든든합니다.|You feed and raise others. People feel safe beside you.
Ashlesha|아슐레샤|똬리 튼 뱀|coiled serpent|속을 꿰뚫어 봅니다. 아는 것을 부드럽게 쓰면 약이 됩니다.|You see into things. Used gently, what you know heals.
Magha|마가|왕의 자리|royal throne|뿌리와 이름을 귀하게 여깁니다. 어른의 몫을 합니다.|You honour roots and names. You take the elder’s part.
Purva Phalguni|푸르바 팔구니|침대 앞다리|front legs of a bed|쉬고 즐기는 법을 압니다. 사람을 편하게 합니다.|You know how to rest and enjoy. You put people at ease.
Uttara Phalguni|웃타라 팔구니|침대 뒷다리|back legs of a bed|약속을 지켜 오래가는 사이를 만듭니다.|You keep promises and make bonds that last.
Hasta|하스타|손|hand|손끝이 야무집니다. 생각을 물건으로 만들어 냅니다.|Your hands are skilful. You turn ideas into objects.
Chitra|치트라|빛나는 보석|bright jewel|모양을 보는 눈이 있습니다. 내 솜씨를 드러내세요.|You have an eye for form. Let your craft be seen.
Swati|스와티|바람에 흔들리는 싹|sprout in the wind|휘어도 꺾이지 않습니다. 혼자 서는 힘이 있습니다.|You bend and don’t break. You can stand alone.
Vishakha|비샤카|승리의 문|gate of victory|목표가 서면 놓지 않습니다. 과정도 즐겨 보세요.|Once you have a goal, you hold on. Enjoy the road too.
Anuradha|아누라다|연꽃|lotus|먼 곳에서도 벗을 만듭니다. 우정이 길을 엽니다.|You make friends even far from home. Friendship opens the way.
Jyeshtha|지예슈타|귀걸이|earring|먼저 책임을 집니다. 도움을 청하는 것도 힘입니다.|You take responsibility first. Asking for help is strength too.
Mula|물라|묶은 뿌리|tied roots|겉을 걷어 뿌리를 찾습니다. 새로 시작하는 용기가 있습니다.|You dig down to the root. You have the courage to start over.
Purva Ashadha|푸르바 아샤다|부채|fan|믿는 것을 밀고 나갑니다. 물처럼 부드럽게 이깁니다.|You press on with what you believe. You win softly, like water.
Uttara Ashadha|웃타라 아샤다|코끼리 엄니|elephant’s tusk|천천히 가도 끝에 이깁니다. 바른 길을 고릅니다.|You win in the end, even if slowly. You choose the right road.
Shravana|슈라바나|귀|ear|잘 듣는 데서 지혜가 나옵니다. 들은 것을 이어 줍니다.|Your wisdom comes from listening. You pass on what you hear.
Dhanishta|다니슈타|북|drum|박자를 맞추어 여럿을 움직입니다.|You keep the beat and move a group.
Shatabhisha|샤타비샤|빈 동그라미|empty circle|혼자 깊이 살펴 고칠 길을 찾습니다.|You look deeply alone and find the cure.
Purva Bhadrapada|푸르바 바드라파다|칼 두 자루|two swords|뜨거운 마음으로 바꾸려 합니다. 힘을 쓸 곳을 고르세요.|You want to change things with passion. Choose where to spend it.
Uttara Bhadrapada|웃타라 바드라파다|깊은 물의 뱀|serpent of the deep|깊고 고요합니다. 기다려 줄 줄 압니다.|You are deep and still. You know how to wait for others.
Revati|레바티|물고기|fish|길 잃은 이를 집까지 데려다줍니다. 마무리가 따뜻합니다.|You see lost ones home. Your endings are warm.`.split("\n").map(x => x.split("|"));
const LORD = [["케투", "Ketu", "덜어 내고 안을 보는 때입니다. 손에서 놓은 것이 마음을 가볍게 합니다.", "A time to let go and look inward. What you release makes you lighter."], ["금성", "Venus", "사랑과 아름다움, 편안함이 중심에 옵니다. 함께 누리는 법을 배웁니다.", "Love, beauty and comfort come to the centre. You learn to enjoy things together."], ["해", "the Sun", "내 이름으로 서는 때입니다. 책임과 자신감이 함께 자랍니다.", "A time to stand in your own name. Duty and confidence grow together."], ["달", "the Moon", "집과 마음, 돌봄이 중심에 옵니다. 기분의 물결을 살피세요.", "Home, heart and care come to the centre. Watch the tides of your mood."], ["화성", "Mars", "움직이고 겨루는 때입니다. 힘은 많으니 방향을 먼저 정하세요.", "A time to act and compete. You have the strength, so set the direction first."], ["라후", "Rahu", "새롭고 낯선 것에 끌립니다. 크게 넓어지지만 욕심을 살펴야 합니다.", "You are drawn to the new and strange. Life widens, so watch your wants."], ["목성", "Jupiter", "배우고 넓어지는 때입니다. 좋은 스승과 기회를 만나기 쉽습니다.", "A time to learn and widen. Good teachers and openings come more easily."], ["토성", "Saturn", "천천히 단단해지는 때입니다. 꾸준함이 나중에 큰 힘이 됩니다.", "A time to grow solid slowly. Steady work becomes your strength later."], ["수성", "Mercury", "말과 글, 거래와 배움이 바빠집니다. 가볍게 여러 사람을 만나세요.", "Talk, writing, trade and study get busy. Meet many people lightly."]];
const S = L({
  ko: { rashi: "달의 라시", nak: "낙샤트라", lagna: "라그나(상승궁)", west: s => `서양 이름으로는 ${s}`, star: "달이 머문 별자리 집", sign: x => `상징은 ${x}입니다.`, noUp: "라그나는 태어난 시각이 있어야 구할 수 있습니다.", up: "몸과 인생의 첫인상을 보는 자리입니다.", dasha: "지금 지나는 시기(다샤)", span: (a, b) => `${a}년부터 ${b}년까지`, lord: x => `${x}의 시기`, noDasha: "다샤는 달의 자리를 정확히 알아야 셀 수 있어, 태어난 시각을 모르면 보여 드리지 않습니다.", both: x => `이날 달이 ${x}로 옮겨 갔습니다. 태어난 시각을 알면 하나로 정해집니다.`, how: "이렇게 계산했습니다", steps: ["인도 점성술은 실제 별을 기준으로 삼아 서양 별자리보다 약 24도 뒤로 물러납니다. 그래서 서양 점성술과 별자리가 다를 수 있습니다.", "기준점은 인도에서 널리 쓰는 라히리 방식을, 시기는 120년을 아홉 별이 나누어 맡는 비쇼타리 방식을 썼습니다."] },
  en: { rashi: "Moon sign (rashi)", nak: "Nakshatra", lagna: "Lagna (rising sign)", west: s => `${s} in Western terms`, star: "The lunar mansion of your Moon", sign: x => `Symbol: ${x}.`, noUp: "The lagna needs a birth time.", up: "This seat shows your body and the first impression of your life.", dasha: "The period you are in now (dasha)", span: (a, b) => `${a} to ${b}`, lord: x => `The period of ${x}`, noDasha: "A dasha is counted from the exact place of the Moon, so we don’t show it without a birth time.", both: x => `The Moon moved into ${x} on that day. A birth time would settle it.`, how: "How we worked it out", steps: ["Jyotish measures from the actual stars, which puts signs about 24 degrees behind the Western ones. Your sign may differ from your Western one.", "We used the Lahiri reference point, common in India, and the Vimshottari system, where nine planets share 120 years."] },
});
const rashi = i => L({ ko: `${RASHI_KO[i]} <small>${RASHI[i]}</small>`, en: RASHI[i] }), nakName = n => L({ ko: n[1], en: n[0] });
export function read(r, now = Date.now() / 6e4) {
  const u = r.chart.utc, known = r.minutes !== null, moon = x => (moonLongitude(x) - ayanamsa(x) + 360) % 360;
  const [a, b] = (known ? [u, u] : [0, 1439].map(minutes => fourPillars({ ...r, minutes }).utc)).map(moon), i = signOf(a), j = signOf(b), p = Math.floor(a / (360 / 27)), q = Math.floor(b / (360 / 27));
  const mansion = k => `<p>${S.sign(L({ ko: NAK[k][2], en: NAK[k][3] }))} ${L({ ko: NAK[k][4], en: NAK[k][5] })}</p>`, year = x => new Date(x * 6e4).getUTCFullYear();
  const between = []; for (let k = (p + 1) % 27; p !== q; k = (k + 1) % 27) { between.push(k); if (k === q) break; }
  const up = known ? signOf((ascendant(u, r.lat, r.place.lon) - ayanamsa(u) + 360) % 360) : null, d = known ? dasha(a, u, now) : null;
  return `<div class="three"><section><p class="role">${S.rashi}</p><h2>${rashi(i)}</h2><h3>${S.west(t(SIGNS[i]))}</h3><p>${t(MOOD[i])}</p>${i === j ? "" : `<p class="small">${S.both(L({ ko: RASHI_KO[j], en: RASHI[j] }))}</p>`}</section>
  <section><p class="role">${S.nak}</p><h2>${nakName(NAK[p])}</h2><h3>${S.star}</h3>${mansion(p)}${between.map(k => `<p class="small">${S.both(nakName(NAK[k]))}</p>${mansion(k)}`).join("")}</section>
  <section><p class="role">${S.lagna}</p>${up === null ? `<p>${S.noUp}</p>` : `<h2>${rashi(up)}</h2><h3>${S.west(t(SIGNS[up]))}</h3><p>${S.up}</p>`}</section></div>`
    + part(S.dasha, d ? `<h3>${S.lord(t(LORD[d.lord]))}, ${S.span(year(d.start), year(d.end))}</h3><p>${L({ ko: LORD[d.lord][2], en: LORD[d.lord][3] })}</p>` : `<p>${S.noDasha}</p>`) + part(S.how, list(S.steps));
}
export const mount = ({ fill, show, hide }) => birthForm(fill, { time: "ask" }, (r, pressed) => show(read(r), pressed), hide);
