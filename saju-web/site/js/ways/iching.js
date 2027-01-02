// 주역과 육효. 동전 세 닢을 여섯 번 던져 괘를 얻는다. 괘 풀이는 쉬운 사주 노트가 직접 썼다.
import { hexagram, najia, support } from "./calc.js";
import { fourPillars, BRANCHES } from "../saju.js";
import { L, t, now, part, list } from "./common.js";
// [한국어 이름, 한자, 한 줄, 풀이, 영어 이름, 한 줄, 풀이]
export const HEX = `중천건|乾|하늘이 쉬지 않고 도는 모습|힘이 가득 찬 때입니다. 꾸준히 밀고 나가되 마지막에 지나치지 않도록 살피세요.|The Creative|Heaven turning without rest|Your strength is full. Keep a steady pace and take care not to overdo it near the end.
중지곤|坤|땅이 모든 것을 받아 주는 모습|앞장서기보다 따르고 받쳐 줄 때 일이 풀립니다. 천천히 쌓은 것이 오래갑니다.|The Receptive|Earth holding everything|Things go better when you support rather than lead. What you build slowly will last.
수뢰둔|屯|싹이 언 땅을 뚫는 모습|시작이라 어렵습니다. 혼자 서두르지 말고 도와줄 사람을 먼저 찾으세요.|Difficulty at the Start|A sprout pushing through hard ground|Beginnings are hard. Don’t rush alone. Find someone who can help first.
산수몽|蒙|산 아래에서 샘이 솟는 모습|아직 모르는 것이 많은 때입니다. 아는 척하지 말고 한 번에 하나씩 물어보세요.|Youthful Folly|A spring at the foot of a mountain|There is a lot you don’t know yet. Ask honestly, one question at a time.
수천수|需|비구름을 기다리는 모습|때가 덜 되었습니다. 걱정으로 기다리지 말고 먹고 쉬면서 준비하세요.|Waiting|Clouds gathering before rain|The time isn’t ripe. Eat, rest and get ready instead of worrying.
천수송|訟|하늘과 물이 어긋나 흐르는 모습|다툼은 이겨도 남는 것이 적습니다. 중간에서 멈추고 공정한 사람에게 맡기세요.|Conflict|Sky and water moving apart|Even a won quarrel leaves little. Stop halfway and ask someone fair to help.
지수사|師|땅속에 물이 모인 모습|여럿을 움직여야 하는 일입니다. 규칙을 분명히 하고 믿을 사람에게 맡기세요.|The Army|Water gathered under the earth|This takes many hands. Make the rules clear and trust an experienced person.
수지비|比|땅 위에 물이 스며드는 모습|가까이할 사람을 고르는 때입니다. 먼저 진심을 보이면 사람이 모입니다.|Holding Together|Water soaking into the ground|It’s time to choose your people. Show sincerity first and they will gather.
풍천소축|小畜|바람이 구름을 모으는 모습|큰비가 오기 전입니다. 작은 것을 모으고 다듬으며 조금 더 기다리세요.|Small Restraint|Wind gathering clouds|The rain hasn’t come yet. Collect and polish small things a little longer.
천택리|履|호랑이 꼬리를 밟는 모습|조심스러운 자리이지만 예의를 지키면 다치지 않습니다. 말과 걸음을 가볍게 하지 마세요.|Treading|Walking behind a tiger|The place is delicate, but good manners keep you safe. Watch your words and steps.
지천태|泰|하늘과 땅이 만나는 모습|막힌 것이 통하는 좋은 때입니다. 잘될 때 나누고 다음 겨울을 준비하세요.|Peace|Heaven and earth meeting|What was blocked now flows. Share while things go well and prepare for winter.
천지비|否|하늘과 땅이 등을 돌린 모습|말이 통하지 않는 때입니다. 억지로 풀지 말고 내 할 일을 지키며 지나가게 두세요.|Standstill|Heaven and earth turned away|People aren’t hearing each other. Don’t force it. Keep to your work and let it pass.
천화동인|同人|들판에서 사람을 만나는 모습|뜻이 같은 사람과 함께하면 큰일도 됩니다. 끼리끼리만 모이지 마세요.|Fellowship|Meeting people in an open field|With people who share your aim, big things are possible. Don’t keep to one small group.
화천대유|大有|해가 하늘 높이 뜬 모습|가진 것이 넉넉합니다. 자랑보다 쓰임을 생각하면 복이 오래갑니다.|Great Possession|The sun high in the sky|You have plenty. Think about how to use it rather than show it, and it will stay.
지산겸|謙|산이 땅 아래 몸을 낮춘 모습|낮추면 오히려 높아집니다. 넘치는 것을 덜어 모자란 곳에 보태세요.|Modesty|A mountain hidden in the earth|Lower yourself and you rise. Take from what overflows and give where it’s short.
뇌지예|豫|땅 위로 우레가 울리는 모습|기분이 살아나는 때입니다. 즐기되 준비를 잊지 않으면 일이 가볍게 풀립니다.|Enthusiasm|Thunder rolling over the land|Spirits lift. Enjoy it, stay prepared, and things will move easily.
택뢰수|隨|못 속에 우레가 쉬는 모습|흐름을 따르는 편이 낫습니다. 해가 지면 쉬듯 때에 맞추어 움직이세요.|Following|Thunder resting in the lake|Go with the flow. Move when it’s time and rest when the day ends.
산풍고|蠱|그릇에 벌레가 생긴 모습|오래 묵은 문제를 고칠 때입니다. 원인을 찾고 고친 뒤까지 살피세요.|Repair|A bowl left too long|It’s time to fix something old. Find the cause and keep an eye on it afterwards.
지택림|臨|땅이 물가를 내려다보는 모습|좋은 기운이 다가옵니다. 먼저 다가가 돌보되, 기세가 꺾일 때도 생각해 두세요.|Approach|Land looking over the lake|Good energy is coming closer. Reach out with care, and plan for when it slows.
풍지관|觀|바람이 땅 위를 두루 지나는 모습|나서기보다 살필 때입니다. 한 걸음 물러나 전체를 보고, 내 모습도 돌아보세요.|Contemplation|Wind crossing the land|Look before you act. Step back to see the whole, yourself included.
화뢰서합|噬嗑|입안의 것을 씹어 끊는 모습|가운데 걸린 것이 있습니다. 미루지 말고 분명하게 처리하면 통합니다.|Biting Through|Chewing through something tough|Something is stuck in the middle. Deal with it clearly and the way opens.
산화비|賁|산 아래 불빛이 비치는 모습|꾸미는 일에 좋은 때입니다. 다만 중요한 결정은 겉모습이 아닌 속을 보고 하세요.|Grace|Firelight at the foot of a mountain|A good time to make things beautiful. For big decisions, look beneath the surface.
산지박|剝|산이 깎여 내리는 모습|무너지는 쪽에 힘을 쓰지 마세요. 가만히 지키면 씨앗 하나는 남습니다.|Falling Away|A mountain wearing down|Don’t spend strength on what is crumbling. Stay still and a seed will remain.
지뢰복|復|땅속에서 봄이 돌아오는 모습|되돌아오는 때입니다. 잘못 들어선 길이면 지금 돌아서면 늦지 않습니다.|Return|Spring stirring under the earth|Things are turning back. If you took a wrong road, it isn’t too late to turn around.
천뢰무망|无妄|하늘 아래 우레가 치는 모습|꾸밈없이 하면 통하고, 욕심을 섞으면 엇나갑니다. 기대보다 할 일을 보세요.|Innocence|Thunder under heaven|Act plainly and it works. Add greed and it slips. Look at the task, not the reward.
산천대축|大畜|산이 하늘을 품은 모습|크게 쌓아 두는 때입니다. 배우고 모은 것을 밖에서 쓸 날이 옵니다.|Great Restraint|A mountain holding the sky|A time to store up. The day will come to use what you learn and save.
산뢰이|頤|턱을 움직여 먹는 모습|무엇을 먹고 무슨 말을 하는지 살피세요. 나를 기르는 것이 먼저입니다.|Nourishment|A mouth taking in food|Watch what you take in and what you say. Feed yourself well first.
택풍대과|大過|들보가 휘어진 모습|짐이 무겁습니다. 버티기만 하지 말고 나누거나 길을 바꾸어 무게를 줄이세요.|Great Excess|A roof beam that bends|The load is heavy. Don’t just endure it. Share it or change course.
중수감|坎|물이 거듭 흐르는 모습|어려움이 겹칩니다. 물처럼 멈추지 말고 한 구멍씩 채우며 지나가세요.|The Deep|Water flowing through gorge after gorge|Hard things come together. Be like water: fill one hollow at a time and move on.
중화리|離|불이 이어 타는 모습|밝게 드러나는 때입니다. 불은 기댈 것이 있어야 타니 나를 받쳐 주는 것을 아끼세요.|The Clinging|Fire passed on to fire|Things come to light. A flame needs something to burn on, so care for what holds you up.
택산함|咸|산과 못이 서로 느끼는 모습|마음이 통하는 때입니다. 계산을 내려놓고 상대의 말을 들으면 가까워집니다.|Attraction|Mountain and lake touching|Hearts are open. Put calculation down, listen, and you’ll grow closer.
뇌풍항|恆|우레와 바람이 늘 함께하는 모습|새것을 찾기보다 하던 것을 이어 가세요. 오래 하는 힘이 답입니다.|Duration|Thunder and wind together|Keep doing what you do rather than chase something new. Staying power is the answer.
천산둔|遯|산이 높아도 하늘이 물러나는 모습|물러나는 것이 지는 것은 아닙니다. 웃으며 거리를 두면 지킬 것을 지킵니다.|Retreat|The sky keeping its distance|Stepping back isn’t losing. Keep a friendly distance and you protect what matters.
뇌천대장|大壯|하늘 위에서 우레가 치는 모습|힘이 셉니다. 셀수록 옳은 길인지 먼저 보고, 울타리를 들이받지 마세요.|Great Power|Thunder above heaven|You are strong. The stronger you are, the more you should check the direction first.
화지진|晉|해가 땅 위로 떠오르는 모습|알아주는 사람이 생깁니다. 밝은 곳에서 한 일을 보여 주세요.|Progress|The sun rising over the land|People start to notice you. Show your work in the open.
지화명이|明夷|해가 땅속으로 들어간 모습|재주를 드러내면 다치기 쉬운 때입니다. 속은 밝게 지키고 겉은 조용히 지내세요.|Hidden Light|The sun gone below the earth|Showing your talent may hurt you now. Keep your light inside and stay quiet.
풍화가인|家人|집 안의 불에서 바람이 이는 모습|답은 가까운 곳에 있습니다. 가족이나 한집 사람과의 일을 먼저 바로잡으세요.|The Family|Wind rising from the hearth|The answer is close to home. Put things right with the people you live with first.
화택규|睽|불은 위로, 물은 아래로 가는 모습|생각이 서로 다릅니다. 큰일을 벌이지 말고 작은 것부터 맞추어 보세요.|Opposition|Fire rising, water sinking|You see things differently. Skip big plans and agree on small things first.
수산건|蹇|산 앞에 물이 가로막힌 모습|앞이 막혔습니다. 무리해서 건너지 말고 돌아와 도움을 구하세요.|Obstruction|Water blocking a mountain path|The way ahead is blocked. Don’t force a crossing. Come back and ask for help.
뇌수해|解|봄비에 얼음이 풀리는 모습|묶였던 일이 풀립니다. 풀린 뒤에는 오래 붙들지 말고 얼른 마무리하세요.|Release|Ice melting in spring rain|A knot comes loose. Once it does, finish quickly and don’t hold on.
산택손|損|못이 낮아져 산이 높아지는 모습|덜어 내는 것이 이로운 때입니다. 쓰는 것과 욕심을 줄이면 중요한 것이 남습니다.|Decrease|The lake lowering to raise the mountain|Less is better now. Cut spending and wants, and what matters will remain.
풍뢰익|益|바람과 우레가 서로 키우는 모습|보태지는 때입니다. 좋은 것을 보면 바로 따르고 허물은 바로 고치세요.|Increase|Wind and thunder helping each other|Things are being added. When you see something good, follow it at once.
택천쾌|夬|못물이 하늘까지 차오른 모습|결단할 때입니다. 힘으로 누르지 말고 사실을 밝혀 말하세요.|Breakthrough|A lake risen to the sky|It’s time to decide. Don’t use force. State the facts openly.
천풍구|姤|바람이 하늘 아래에서 뜻밖에 만나는 모습|뜻밖의 만남이 있습니다. 반갑더라도 처음에 선을 분명히 두세요.|Encounter|Wind meeting all things under heaven|Someone or something turns up unexpectedly. Be glad, but set limits early.
택지췌|萃|못에 물이 모이는 모습|사람과 물건이 모입니다. 모일수록 다툼에 대비하고 마음의 중심을 잡으세요.|Gathering|Water collecting in a lake|People and things come together. Prepare for friction and stay centred.
지풍승|升|땅속에서 나무가 자라는 모습|한 걸음씩 올라갑니다. 작은 것을 쌓고, 이끌어 줄 사람을 만나 보세요.|Rising|A tree growing up through the earth|You climb step by step. Add small things up and meet someone who can guide you.
택수곤|困|못에 물이 마른 모습|말을 해도 믿어 주지 않는 때입니다. 말을 아끼고 몸을 쉬면 길이 다시 열립니다.|Exhaustion|A lake with no water|Words don’t carry much now. Speak less, rest your body, and a way will open.
수풍정|井|나무 두레박으로 물을 긷는 모습|우물은 옮기지 않아도 사람이 옵니다. 내 안의 것을 깨끗이 하고 나누세요.|The Well|Drawing water with a wooden bucket|A well stays put and people come. Keep what is in you clear and share it.
택화혁|革|물과 불이 서로 바꾸는 모습|바꿀 때가 되었습니다. 서두르지 말고 모두가 알아들을 때 바꾸세요.|Change|Water and fire changing each other|It’s time for change. Don’t hurry. Make it when people understand why.
화풍정|鼎|솥에 음식을 익히는 모습|새것을 담을 그릇이 마련됩니다. 세 발처럼 균형을 잡으면 귀하게 쓰입니다.|The Cauldron|Food cooking in a three-legged pot|A vessel for something new is ready. Keep your balance and you’ll be valued.
중뢰진|震|우레가 거듭 울리는 모습|놀랄 일이 있어도 곧 웃게 됩니다. 놀란 김에 고칠 것을 고치세요.|The Arousing|Thunder after thunder|A shock may come, and laughter follows. Use the jolt to fix what needs fixing.
중산간|艮|산이 겹겹이 멈춘 모습|멈출 때입니다. 생각을 지금 이 자리 밖으로 보내지 말고 가만히 쉬세요.|Keeping Still|Mountain behind mountain|It’s time to stop. Don’t let your thoughts run past the place you are in.
풍산점|漸|산 위에 나무가 천천히 자라는 모습|차례를 밟아야 합니다. 느려 보여도 순서대로 가는 길이 가장 빠릅니다.|Gradual Progress|A tree growing slowly on a mountain|Take the steps in order. It looks slow, but it is the quickest way.
뇌택귀매|歸妹|못 위에서 우레가 치는 모습|마음이 앞서 순서를 건너뛰기 쉽습니다. 끝까지 갈 수 있는 일인지 먼저 생각하세요.|The Hasty Match|Thunder over the lake|Feelings run ahead of the order of things. Ask first if this can last.
뇌화풍|豐|우레와 번개가 함께 오는 모습|한낮처럼 꽉 찬 때입니다. 해는 기울기 마련이니 지금 할 일을 지금 하세요.|Abundance|Thunder and lightning together|It’s full noon. The sun will lower, so do today’s work today.
화산려|旅|산 위의 불이 옮겨 가는 모습|나그네의 때입니다. 가볍게 지니고 어디서든 예의를 지키면 탈이 없습니다.|The Traveller|Fire moving across a mountain|You are a guest for now. Travel light, be polite, and you’ll be fine.
중풍손|巽|바람이 거듭 스며드는 모습|부드럽게 여러 번 말하면 통합니다. 한 번에 꺾으려 하지 마세요.|The Gentle|Wind following wind|Say it softly and more than once. Don’t try to win in one push.
중태택|兌|못과 못이 이어진 모습|즐거운 이야기가 오갑니다. 벗과 함께 배우고, 듣기 좋은 말만 믿지는 마세요.|The Joyous|Two lakes joined together|Good talk flows. Learn with friends, and don’t trust only the pleasant words.
풍수환|渙|바람이 물 위를 지나며 흩는 모습|뭉친 마음이 풀립니다. 서운함을 흩어 보내고 다시 모일 까닭을 만드세요.|Dispersion|Wind scattering over water|A tight knot loosens. Let resentment go and give people a reason to gather again.
수택절|節|못에 물이 알맞게 찬 모습|마디를 짓는 때입니다. 한도를 정하되 너무 빡빡하면 오래가지 못합니다.|Limitation|A lake filled to its level|It’s time to set limits. Too strict a limit won’t last, so leave some room.
풍택중부|中孚|못 위로 바람이 부는 모습|진심이 통합니다. 작은 약속부터 지키면 어려운 상대도 마음을 엽니다.|Inner Truth|Wind over the lake|Sincerity gets through. Keep small promises and even a hard person will open up.
뇌산소과|小過|새가 낮게 날아가는 모습|작은 일은 좋고 큰일은 이릅니다. 높이 날기보다 낮게, 조금 더 조심하세요.|Small Excess|A bird flying low|Good for small things, early for big ones. Fly low and be a little extra careful.
수화기제|旣濟|물과 불이 제자리를 찾은 모습|일이 이루어졌습니다. 다 되었다고 느낄 때 흐트러지니 끝을 챙기세요.|After Completion|Water and fire in their places|It is done. Things slip when you feel finished, so look after the ending.
화수미제|未濟|여우가 강을 거의 건넌 모습|아직 끝나지 않았습니다. 마지막 걸음에서 꼬리를 적시지 않도록 살피세요.|Before Completion|A fox almost across the river|It isn’t finished yet. Take care with the last step so you don’t wet your tail.`.split("\n").map(x => x.split("|"));
const POS = [["첫째 효: 이제 시작입니다. 서두르지 말고 바탕을 다지세요.", "Line 1: you are at the very start. Don’t rush. Lay the ground."], ["둘째 효: 안에서 자리를 잡는 때입니다. 가까운 사람의 도움이 있습니다.", "Line 2: you are finding your place. Help is near you."], ["셋째 효: 안에서 밖으로 넘어가는 문턱입니다. 가장 조심할 자리입니다.", "Line 3: you are on the threshold between inside and outside. Take the most care here."], ["넷째 효: 밖으로 나왔습니다. 윗사람이나 상황을 살피며 움직이세요.", "Line 4: you have stepped outside. Watch the people above you and the situation."], ["다섯째 효: 일의 중심에 섰습니다. 바르게 이끌면 힘이 실립니다.", "Line 5: you are at the centre. Lead fairly and you’ll have support."], ["여섯째 효: 끝자락입니다. 더 나아가기보다 마무리하세요.", "Line 6: this is the far edge. Wrap up rather than push further."]];
const KIN = [["형제", "Peers"], ["자손", "Ease"], ["처재", "Wealth"], ["관귀", "Duty"], ["부모", "Papers"]];
// 무엇을 묻는지에 따라 보는 효(용신). 세는 나, 응은 상대
const ASK = [["나와 지금 상황", "Me and my situation", "self"], ["일과 자리", "Work and position", 3], ["돈", "Money", 2], ["시험, 문서, 집", "Exams, papers, home", 4], ["그 사람과의 사이", "Another person and me", "other"], ["건강과 쉼", "Health and rest", 1]];
const S = L({
  ko: { h: "무엇이 궁금한가요?", lead: "질문 하나를 마음속으로 또렷하게 떠올리세요. 질문은 적지 않아도 됩니다.", ask: "묻는 일", throw: n => `동전 던지기 (${n}/6)`, again: "새로 뽑기", hint: "동전 세 닢을 여섯 번 던져 아래에서 위로 괘를 쌓습니다.", yang: "양", yin: "음", moving: "바뀌는 효", front: "앞", back: "뒤", none: "바뀌는 효가 없습니다. 지금 모습이 한동안 이어진다고 읽습니다.", change: "이렇게 바뀌어 갑니다", now: "지금의 괘", lines: "바뀌는 효의 뜻", yao: "육효로 본 답", self: "세(나)", other: "응(상대)", useSelf: "나를 뜻하는 세효", useOther: "상대를 뜻하는 응효", use: k => `${k}효`, hidden: k => `이 괘에는 ${k}효가 드러나 있지 않습니다. 아직 겉으로 나타나지 않은 일로 읽습니다. 조금 기다렸다가 다시 살펴보세요.`, strong: "힘을 받고 있습니다. 준비한 만큼 움직여도 좋은 때로 읽습니다.", mid: "힘이 반반입니다. 서두르지 말고 조건을 하나 더 갖춘 뒤 움직이세요.", weak: "힘이 약합니다. 지금은 밀어붙이기보다 때를 기다리는 쪽으로 읽습니다.", mov: "게다가 그 효가 움직이니 변화가 빠릅니다.", day: (m, d) => `오늘은 ${m}월, ${d}일입니다. 달과 날의 기운이 이 효를 돕는지 봅니다.`, table: ["효", "육친", "지지", "자리"], note: "육효는 유파마다 따지는 것이 더 많습니다. 여기서는 용신, 세와 응, 달과 날의 도움만 봅니다.", nth: i => `${i}효` },
  en: { h: "What would you like to ask?", lead: "Hold one clear question in your mind. You don’t need to write it down.", ask: "It is about", throw: n => `Throw the coins (${n}/6)`, again: "Start again", hint: "You throw three coins six times and build the sign from the bottom up.", yang: "solid", yin: "broken", moving: "changing", front: "heads", back: "tails", none: "No line is changing. Read it as a situation that stays as it is for a while.", change: "What it is changing into", now: "Your sign now", lines: "Your changing lines", yao: "The Yukhyo answer", self: "You", other: "The other", useSelf: "the line that stands for you", useOther: "the line that stands for the other person", use: k => `the ${k} line`, hidden: k => `The ${k} line doesn’t appear in this sign. Read it as something that hasn’t shown itself yet. Wait a little and look again.`, strong: "It is well supported. Read this as a time when you can act on what you have prepared.", mid: "Its support is mixed. Don’t hurry. Get one more thing in place first.", weak: "It has little support. Read this as a time to wait rather than push.", mov: "The line is also changing, so things may move fast.", day: (m, d) => `Today is in the month of ${m} and on a day of ${d}. We check whether they support this line.`, table: ["Line", "Role", "Branch", "Seat"], note: "Yukhyo schools look at much more than this. Here we only use the key line, the two seats, and the support of the month and day.", nth: i => `Line ${i}` },
});
const BR_EN = ["Ja", "Chuk", "In", "Myo", "Jin", "Sa", "O", "Mi", "Sin", "Yu", "Sul", "Hae"];
const branch = b => L({ ko: BRANCHES[b], en: BR_EN[b] });
const name = h => L({ ko: `${h[0]}`, en: h[4] });
const draw = (l, moving = []) => `<ol class="hexa" aria-label="${l.map((x, i) => `${S.nth(i + 1)} ${x ? S.yang : S.yin}${moving[i] ? `, ${S.moving}` : ""}`).join(". ")}">${l.map((x, i) => `<li class="${x ? "yang" : "yin"}${moving[i] ? " moving" : ""}" aria-hidden="true"></li>`).reverse().join("")}</ol>`;
const sign = (n, l, moving, title) => { const h = HEX[n - 1]; return `<div class="sign">${draw(l, moving)}<div><h2>${title}</h2><h3>${n}. ${name(h)} <span class="hanja" lang="zh-Hant">${h[1]}</span></h3><p class="hook">${L({ ko: h[2], en: h[5] })}</p><p>${L({ ko: h[3], en: h[6] })}</p></div></div>`; };
export function mount({ fill, show, hide }) {
  let throws = [];
  const paint = last => {
    fill.querySelector("#built").innerHTML = throws.length ? draw(throws.map(x => x % 2), throws.map(x => x === 6 || x === 9)) : "";
    fill.querySelector("#coins").innerHTML = last ? last.map(x => `<span class="coin${x === 3 ? " front" : ""}">${x === 3 ? S.front : S.back}</span>`).join("") : "";
    const b = fill.querySelector("#throw"); b.textContent = throws.length === 6 ? S.again : S.throw(throws.length + 1);
  };
  fill.innerHTML = `<h2>${S.h}</h2><p>${S.lead}</p><label class="ask-what"><b>${S.ask}</b><select id="ask">${ASK.map((a, i) => `<option value="${i}">${t(a)}</option>`).join("")}</select></label>
  <div class="cast"><div id="built"></div><div id="coins" aria-live="polite"></div></div><p class="small">${S.hint}</p><button type="button" class="main-button" id="throw"></button>`;
  paint();
  fill.querySelector("#throw").addEventListener("click", () => {
    if (throws.length === 6) { throws = []; hide(); return paint(); }
    const coins = Array.from({ length: 3 }, () => (Math.random() < 0.5 ? 2 : 3));
    throws.push(coins.reduce((a, b) => a + b)); paint(coins);
    if (throws.length === 6) show(read(throws, ASK[+fill.querySelector("#ask").value]));
  });
  fill.querySelector("#ask").addEventListener("change", () => { if (throws.length === 6) show(read(throws, ASK[+fill.querySelector("#ask").value]), false); });
}
export function read(throws, ask, today = now()) {
  const l = throws.map(x => x % 2), moving = throws.map(x => x === 6 || x === 9), to = l.map((x, i) => (moving[i] ? 1 - x : x)), moves = moving.flatMap((m, i) => (m ? [i] : []));
  const n = najia(l), c = fourPillars(today);
  const pick = ask[2] === "self" ? n.self - 1 : ask[2] === "other" ? n.other - 1 : n.lines.map((x, i) => i).filter(i => n.lines[i].kin === ask[2]).sort((a, b) => moving[b] - moving[a] || (b === n.self - 1) - (a === n.self - 1))[0];
  const label = ask[2] === "self" ? S.useSelf : ask[2] === "other" ? S.useOther : S.use(t(KIN[ask[2]]));
  let answer = S.hidden(t(KIN[ask[2]] ?? KIN[0]));
  if (pick !== undefined) { const b = n.lines[pick].branch, s = support(b, c.month.branch) + support(b, c.day.branch); answer = `${L({ ko: `‘${t(ask)}’에서는 ${label}를 봅니다. 이번 괘에서는 ${pick + 1}효입니다.`, en: `For “${ask[1]}” we look at ${label}. Here it is line ${pick + 1}.` })} ${s > 0 ? S.strong : s < 0 ? S.weak : S.mid}${moving[pick] ? ` ${S.mov}` : ""}`; }
  return sign(hexagram(l), l, moving, S.now) + (moves.length ? part(S.lines, list(moves.map(i => t(POS[i])))) + `<div class="part">${sign(hexagram(to), to, [], S.change)}</div>` : `<p class="part">${S.none}</p>`)
    + part(S.yao, `<p>${answer}</p><p class="small">${S.day(branch(c.month.branch), branch(c.day.branch))}</p><div class="table"><table><thead><tr>${S.table.map(x => `<th scope="col">${x}</th>`).join("")}</tr></thead><tbody>${n.lines.map((x, i) => `<tr${i === pick ? ' class="key"' : ""}><td>${S.nth(i + 1)}</td><td>${t(KIN[x.kin])}</td><td>${branch(x.branch)}</td><td>${[i + 1 === n.self ? S.self : "", i + 1 === n.other ? S.other : "", moving[i] ? S.moving : ""].filter(Boolean).join(", ")}</td></tr>`).reverse().join("")}</tbody></table></div><p class="small">${S.note}</p>`);
}
