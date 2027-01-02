// 한국어(site/)와 영어(site/en/) 쪽들과 sitemap.xml을 만든다. 실행: node tools/build-pages.mjs
// 글을 고치면 이 파일이나 site/js/의 글 파일을 고친 뒤 다시 돌리고, 글꼴도 다시 만든다(tools/subset-fonts.sh).
import fs from "node:fs";
import * as KO from "../site/js/texts.js";
import * as EN from "../site/js/texts-en.js";
import { WAYS, WAY_PAGES } from "./ways.mjs";
const SITE = new URL("../site/", import.meta.url);
const BASE = "https://easy-saju-notes.netlify.app/";
const W = {
  ko: { name: "쉬운 사주 노트", nav: ["홈", "점술", "정통운세", "생활운세", "애정/궁합", "보는 법"], menu: "주 메뉴", lang: "언어", locale: "ko_KR",
    foot: "쉬운 사주 노트는 Moon &amp; Calm이 만들었습니다. 재미와 자기 이해를 위한 글이며, 건강·돈·법과 관련된 결정은 전문가와 상의하세요.", noscript: "이 화면을 쓰려면 브라우저에서 자바스크립트를 켜 주세요." },
  en: { name: "Easy Saju Notes", nav: ["Home", "12 Ways", "Classic", "Everyday", "Love", "Guide"], menu: "Main menu", lang: "Language", locale: "en_US",
    foot: "Easy Saju Notes is made by Moon &amp; Calm. It is for fun and self-reflection. For decisions about health, money or law, talk to a professional.", noscript: "Turn on JavaScript in your browser to use this page." },
};
const PATHS = ["", "read", "tarot", ...WAY_PAGES, "ilgan", "guide"];
// 위쪽 메뉴. 가운데 넷은 첫 화면의 묶음으로 간다
const NAV = ["", "./#ways", "./#classic", "./#everyday", "./#love", "guide"];
const file = p => (p ? `${p}.html` : "./");

const page = ({ lang, path, title, description, body, script = "", schema = "" }) => {
  const w = W[lang], en = lang === "en", up = en ? "../" : "", url = l => `${BASE}${l === "en" ? "en/" : ""}${path}`;
  const other = en ? `../${path ? `${path}.html` : ""}` : `en/${path ? `${path}.html` : ""}`;
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} | ${w.name}</title>
  <meta name="description" content="${description}">
  <link rel="canonical" href="${url(lang)}">
  <link rel="alternate" hreflang="ko" href="${url("ko")}">
  <link rel="alternate" hreflang="en" href="${url("en")}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="${w.locale}">
  <meta property="og:site_name" content="${w.name}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${url(lang)}">
  <meta property="og:image" content="${BASE}share${en ? "-en" : ""}.png">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="theme-color" content="#e3eae8">
  <link rel="icon" href="${up}icon.svg" type="image/svg+xml">
  <link rel="preload" href="${up}fonts/hahmlet.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${up}css/style.css">${schema}${script && `\n  <script type="module" src="${up}js/${script}"></script>`}
</head>
<body>
<header class="top">
  <a class="name" href="./">${w.name}</a>
  <div class="langs" role="group" aria-label="${w.lang}">${en ? `<a href="${other}" hreflang="ko" lang="ko">한국어</a><span aria-current="true">English</span>` : `<span aria-current="true">한국어</span><a href="${other}" hreflang="en" lang="en">English</a>`}</div>
  <nav aria-label="${w.menu}">${NAV.map((p, i) => `<a href="${p.startsWith(".") ? p : file(p)}"${p === path ? ' aria-current="page"' : ""}>${w.nav[i]}</a>`).join("")}</nav>
</header>
<main>
${script ? `<noscript><p>${w.noscript}</p></noscript>\n` : ""}${body}
</main>
<footer class="bottom">
  <p>${w.foot}</p>
</footer>
</body>
</html>
`;
};

// 메뉴 세 묶음. 첫 화면과 풀이 쪽에 함께 쓴다. [이름, 첫 문장, 소개, 알려 주는 것]은 입력 화면 위에 나온다
const TOPICS = {
  health: [["2027 건강운", "올해는 몸 어디부터 챙기면 좋을까요?", "타고난 기운으로 쉽게 지치는 곳을 찾고, 생활에서 돌보는 방법을 알려 드립니다.", ["약해지기 쉬운 곳", "기운의 치우침", "생활 습관"]],
    ["2027 Health", "Where should you look after yourself first this year?", "We find what tires you easily from the elements you were born with, and suggest everyday ways to care for it.", ["What to look after", "Your balance", "Daily habits"]]],
  month: [["월간 종합운세", "이번 달, 나아갈 때일까요 쉬어 갈 때일까요?", "내 일간과 이달의 글자를 견주어 한 달의 흐름을 봅니다.", ["이달의 총론", "흐름 별점", "좋은 날과 쉬어 갈 날"]],
    ["Monthly Reading", "Is this a month to push on or to slow down?", "We compare your Day Master with the signs of the month to read how it flows.", ["This month’s overview", "Your star rating", "Good days and slow days"]]],
  life: [["평생운세", "나는 어떤 사람으로 태어났을까요?", "태어난 해, 달, 날, 시각에서 여덟 글자를 찾아 성격과 사랑, 일, 기운의 균형을 풀어 드립니다.", ["타고난 성격", "사랑과 일", "오행 균형"]],
    ["Lifetime Reading", "What kind of person were you born to be?", "We find the eight characters in your year, month, day and hour of birth, and read your nature, love, work and balance from them.", ["Your nature", "Love and work", "Five Elements"]]],
  tojeong: [["2027 토정비결", "144괘 가운데 올해 내 괘는 무엇일까요?", "음력 생일로 괘를 뽑아 한 해의 바탕을 봅니다. 괘는 전해 오는 방법으로 뽑고, 글은 요즘 말로 새로 썼습니다.", ["올해의 괘", "한 해의 바탕", "괘를 뽑은 방법"]],
    ["2027 Tojeong", "Which of the 144 signs is yours this year?", "Koreans have long drawn a Tojeong sign at New Year. We draw yours from your lunar birthday the traditional way and explain it in plain words.", ["Your sign for 2027", "The mood of your year", "How we drew it"]]],
  money: [["2027 부자되기", "내 돈은 어디에서 들어올까요?", "사주에서 재물을 뜻하는 글자를 세어, 나에게 맞는 돈 버는 길을 찾아 드립니다.", ["타고난 재물 그릇", "돈이 들어오는 길"]],
    ["2027 Money", "Where is your money likely to come from?", "We count the characters that stand for wealth in your chart and find the way of earning that suits you.", ["Your money nature", "How money comes in"]]],
  week: [["주간 종합운세", "이번 주 중요한 약속, 언제가 좋을까요?", "월요일부터 일요일까지 내 사주와 맞는 날을 찾아 드립니다.", ["가장 좋은 날", "쉬어 갈 날", "요일별 흐름"]],
    ["Weekly Reading", "Which day this week suits your important plans?", "We look at Monday to Sunday and find the days that go well with your chart.", ["Your best day", "Your slow day", "Each day’s flow"]]],
  lotto: [["프리미엄 로또운세", "내 사주에 맞는 숫자는 무엇일까요?", "나를 돕는 기운의 숫자를 섞어 이번 주 번호를 뽑습니다. 재미로 보는 번호이며 당첨 확률을 높이지 않습니다.", ["나를 돕는 기운", "이번 주 번호"]],
    ["Premium Lucky Numbers", "Which numbers go with your chart?", "We mix in the numbers of the element that helps you and draw a set for this week. They are for fun and don’t improve your odds.", ["Your helping element", "This week’s numbers"]]],
  half: [["내 사랑 반쪽찾기", "나를 채워 줄 사람은 어떤 사람일까요?", "내 사주에 모자란 기운을 찾아, 함께 있을 때 편한 사람을 그려 봅니다.", ["내 반쪽의 모습", "마음이 끌리는 짝"]],
    ["Find Your Other Half", "What kind of person completes you?", "We find the element your chart has least of and describe someone who feels easy to be with.", ["What they are like", "Who attracts you"]]],
  spouse: [["내 운명의 배우자", "나와 평생을 함께할 사람은 누구일까요?", "사주에는 배우자를 뜻하는 자리가 있습니다. 그 자리의 글자로 짝의 성격과 함께 사는 모습을 봅니다.", ["배우자의 성격", "함께 사는 모습"]],
    ["Your Future Spouse", "Who might you share your life with?", "One seat in a Saju chart stands for your spouse. Its character describes their nature and your life together.", ["Their nature", "Life together"]]],
  match: [["프리미엄 궁합", "우리 두 사람, 얼마나 잘 맞을까요?", "두 사람의 생년월일을 나란히 놓고 두 마음이 어떻게 만나는지 봅니다.", ["궁합 별점", "두 사람의 마음"]],
    ["Premium Compatibility", "How well do the two of you fit?", "We put both birth dates side by side and read how your two hearts meet.", ["Your star rating", "Two hearts"]]],
};
const at = lang => (lang === "en" ? 1 : 0);
const HEIGHT = 540; // site/img/ 그림의 높이
const GROUPS = [
  { id: "ways", name: ["열두 가지 점술", "Twelve ways to read"], lead: ["마음이 가는 것을 골라 보세요. 생일로 보는 것, 뽑아서 보는 것, 그림에서 고르는 것이 있습니다.", "Pick the one that speaks to you. Some use your birthday, some are drawn by chance, and some ask you to choose pictures."], items: Object.keys(WAYS) },
  { id: "classic", name: ["정통운세", "Classic readings"], lead: ["타고난 사주와 2027년 한 해의 흐름을 봅니다.", "Your birth chart and the year ahead."], items: ["health", "month", "life", "tojeong", "money"] },
  { id: "everyday", name: ["생활운세", "Everyday fortunes"], lead: ["오늘과 이번 주에 가볍게 봅니다.", "Quick readings for today and this week."], items: ["today", "tarot", "week", "lotto"] },
  { id: "love", name: ["애정/궁합", "Love and compatibility"], lead: ["내 짝과 두 사람의 사이를 봅니다.", "Your partner, and the two of you together."], items: ["half", "spouse", "match"] },
];
const FREE = {
  today: ["#today", ["오늘의 운세", "내 띠로 보는 오늘, 어떤 하루일까요?"], ["Today’s Fortune", "What does today hold for your animal sign?"]],
  tarot: ["tarot.html", ["오늘의 타로", "지금 어떤 카드에 마음이 가나요?"], ["Today’s Tarot", "Which card draws you right now?"]],
};

const H = {
  ko: { title: "사주, 타로, 자미두수, 주역까지 열두 가지 무료 점술", h1: "운세/사주", daily: "오늘의 운세", desc: "사주팔자, 자미두수, 주역과 육효, 오방기, 점성술, 타로, 수비학, 룬, 손금, 관상, 조티쉬, 토정비결 가운데 마음 가는 것을 골라 무료로 보세요.", free: "무료", hint: "띠를 고르면 오늘의 운세가 나옵니다.", people: "사람", work: "일", money: "돈",
    early: "1월 1일부터 2월 4일 무렵(입춘) 사이에 태어났다면 사주에서는 앞 해의 띠로 봅니다.",
    lead: "열두 가지 점술 가운데 마음 가는 것을 골라 보세요.", note: "모든 메뉴를 가입 없이 무료로 볼 수 있습니다. 사주 풀이는 더 자세한 글을 결과 아래에서 고를 수 있습니다(4.99달러)." },
  en: { title: "Twelve free readings: Saju, tarot, I Ching, runes and more", h1: "Fortunes and Saju", daily: "Today’s fortune", desc: "Choose your own free reading: Korean Saju, Zi Wei Dou Shu, I Ching, shaman flags, astrology, tarot, numerology, runes, palm, face, Jyotish or Tojeong.", free: "Free", hint: "Choose your animal to read today’s fortune.", people: "People", work: "Work", money: "Money",
    early: "Born between January 1 and about February 4? In Saju you belong to the animal of the year before.",
    lead: "Choose from twelve ways to read your fortune.", note: "Every menu has a free reading, with no sign-up. Saju readings also have a fuller version you can open below your result ($4.99)." },
};
const card = (lang, ways, skip) => k => {
    const t = H[lang], i = at(lang), [name, hook] = ways ? WAYS[k].text[i] : FREE[k]?.[i + 1] ?? TOPICS[k][i];
    return k === skip ? "" : `<li><a href="${ways ? WAYS[k].href ?? `${k}.html` : FREE[k]?.[0] ?? `read.html#${k}`}"><span class="pic"><img src="${lang === "en" ? "../" : ""}img/${k}.webp" alt="" width="960" height="${HEIGHT}"${ways && !skip && GROUPS[0].items.indexOf(k) < 4 ? "" : ' loading="lazy"'}><small>${t.free}</small></span><b>${name}</b><span>${hook}</span></a></li>`;
};
const home = lang => {
  const t = H[lang], i = at(lang);
  return page({ lang, path: "", title: t.title, description: t.desc, script: "daily.js",
    schema: `\n  <script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "WebSite", name: W[lang].name, url: `${BASE}${lang === "en" ? "en/" : ""}`, inLanguage: lang, publisher: { "@type": "Organization", name: "Moon & Calm" } })}</script>`,
    body: `<div class="band"><h1>${t.h1}</h1><p>${t.lead}</p></div>
${GROUPS.map(g => `<section class="group" id="${g.id}">
  <h2>${g.name[i]}</h2>
  <p>${g.lead[i]}</p>
  <ul class="cards n${g.items.length}">${g.items.map(card(lang, g.id === "ways")).join("")}</ul>
</section>`).join("\n")}
<p class="group-note">${t.note}</p>
<section class="hero daily" id="today">
  <div class="ask">
    <h2>${t.daily}</h2>
    <p><span id="date"></span><br><span id="day"></span></p>
    <p id="hint">${t.hint}</p>
    <div id="fortune" aria-live="polite" hidden>
      <h3 id="f-title"></h3>
      <p id="f-text"></p>
      <dl class="lines"><div><dt>${t.people}</dt><dd id="f-people"></dd></div><div><dt>${t.work}</dt><dd id="f-work"></dd></div><div><dt>${t.money}</dt><dd id="f-money"></dd></div></dl>
      <p class="small" id="f-years"></p>
      <p class="small">${t.early}</p>
    </div>
  </div>
  <ul class="animals" id="animals"></ul>
</section>` });
};

const TAROT = {
  ko: { title: "오늘의 타로", desc: "엎어 놓은 카드 다섯 장 가운데 한 장을 골라 오늘의 타로를 무료로 봅니다.", lead: "마음이 가는 카드를 한 장 고르세요. 하루에 한 장이며, 같은 날에는 같은 카드가 나옵니다." },
  en: { title: "Today’s tarot", desc: "Choose one of five face-down cards for a free tarot reading today.", lead: "Choose the card that draws you. You get one card a day, and it stays the same until tomorrow." },
};
const tarot = lang => page({ lang, path: "tarot", title: TAROT[lang].title, description: TAROT[lang].desc, script: "tarot.js",
  body: `<section class="tarot">
  <h1>${TAROT[lang].title}</h1>
  <p id="t-lead">${TAROT[lang].lead}</p>
  <ul class="deck" id="deck"></ul>
  <div class="drawn" id="drawn" tabindex="-1" aria-live="polite" hidden></div>
</section>` });

const wayPage = key => lang => {
  const i = at(lang), [name, hook, about, points, how] = WAYS[key].text[i], up = lang === "en" ? "../" : "";
  return page({ lang, path: key, title: lang === "en" ? `${name}, free` : `무료 ${name}`, description: about, script: "ways/way.js",
    body: `<div data-way="${key}"><section class="entry"><div class="intro"><img src="${up}img/${key}.webp" alt="" width="960" height="${HEIGHT}"><h1>${name}</h1><p class="hook">${hook}</p><p>${about}</p><ul class="points">${points.map(x => `<li>${x}</li>`).join("")}</ul></div>
<div class="fill" id="fill"></div></section>
<section class="reading way-reading" id="reading" tabindex="-1" aria-label="${lang === "en" ? "Your reading" : "결과"}" hidden></section></div>
<section class="group about-way"><h2>${lang === "en" ? `About ${name}` : `${name} 이야기`}</h2><p>${how}</p><p class="small">${lang === "en" ? "This is for fun and self-reflection. It does not predict the future." : "재미와 자기 이해를 위한 글이며 앞날을 맞히는 도구가 아닙니다."}</p></section>
<section class="group"><h2>${lang === "en" ? "Try another way" : "다른 점술도 보기"}</h2><ul class="cards more-ways">${Object.keys(WAYS).map(card(lang, true, key)).join("")}</ul></section>` });
};

const R = {
  ko: { title: "무료 사주 풀이", desc: "생년월일과 태어난 시각을 넣으면 사주 여덟 글자와 풀이가 바로 나옵니다. 평생운세, 2027년 토정비결·건강·재물, 월간·주간 운세, 궁합을 봅니다.", load: "화면을 불러오고 있습니다.", forget: "열쇠 지우기" },
  en: { title: "Free Saju reading", desc: "Enter your date, time and place of birth to see your eight characters and reading right away: lifetime, 2027 Tojeong, health, money, monthly and weekly fortunes, and compatibility.", load: "Loading the page.", forget: "Remove key" },
};
const read = lang => {
  const t = R[lang];
  return page({ lang, path: "read", title: t.title, description: t.desc, script: "read.js",
    body: `<div id="reader"><p role="status">${t.load}</p></div>
<script type="application/json" id="topics">${JSON.stringify(Object.fromEntries(Object.entries(TOPICS).map(([k, v]) => [k, v[at(lang)]])))}</script>
<p class="small forget"><button type="button" class="plain" id="forget" hidden>${t.forget}</button></p>` });
};

const I = {
  ko: { title: "일간 열 가지 성향, 갑목부터 계수까지", h1: "일간 열 가지", desc: "사주에서 나를 나타내는 글자 일간 열 가지(갑목, 을목, 병화, 정화, 무토, 기토, 경금, 신금, 임수, 계수)의 성향과 2027년 풀이를 모았습니다.",
    lead: `일간은 태어난 날의 윗글자입니다. 사주에서는 이 글자를 ‘나’로 보고 나머지 일곱 글자와의 관계를 읽습니다. 내 일간은 <a href="read.html">사주 풀이</a>에서 찾아 드립니다.`, data: KO.DAY_MASTERS },
  en: { title: "The ten Day Masters", h1: "The ten Day Masters", desc: "The ten Day Masters of Korean Saju, from Gap Wood to Gye Water: what each is like, what helps, what to watch and the theme of 2027.",
    lead: `Your Day Master is the upper character of the day you were born. Saju treats it as you and reads the other seven characters around it. The <a href="read.html">full reading</a> finds yours.`, data: EN.DAY_MASTERS },
};
const ilgan = lang => {
  const t = I[lang];
  return page({ lang, path: "ilgan", title: t.title, description: t.desc, body: `<article class="article">
  <h1>${t.h1}</h1>
  <p>${t.lead}</p>
  <div class="masters">
${t.data.map((d, i) => `    <section class="master" id="m${i}">
      <div class="patch e${i >> 1}"><b lang="ko">${KO.DAY_MASTERS[i].key[0]}</b><span class="hanja" lang="zh-Hant">${d.hanja}</span></div>
      <div>
        <h2>${d.key}, ${d.image}</h2>
        <p>${d.lead} ${d.body}</p>
        <p>${d.good} ${d.care}</p>
        <p>${d.year}</p>
      </div>
    </section>`).join("\n")}
  </div>
</article>` });
};

const GUIDE = {
  ko: `  <h1>사주 여덟 글자 보는 법</h1>
  <p>사주(四柱)는 ‘네 기둥’이라는 뜻입니다. 태어난 해, 달, 날, 시각을 각각 두 글자로 적으면 모두 여덟 글자가 되고, 이를 팔자라고 부릅니다.</p>
  <h2>네 기둥</h2>
  <p>윗글자는 천간, 아랫글자는 지지입니다. 전통 방식대로 오른쪽부터 연주, 월주, 일주, 시주로 읽습니다. 일주의 윗글자가 나를 나타내는 <a href="ilgan.html">일간</a>입니다.</p>
  <h2>다섯 가지 기운</h2>
  <p>글자마다 목, 화, 토, 금, 수 가운데 하나에 속합니다. 이 사이트에서는 전통 오방색을 따라 푸른 천은 목, 붉은 천은 화, 누런 천은 토, 흰 천은 금, 검푸른 천은 수로 나타냅니다.</p>
  <h2>열 가지 관계</h2>
  <p>다른 글자 옆에 적힌 비견, 식신 같은 말은 십성입니다. 일간과 어떤 사이인지를 나타냅니다.</p>
  <div class="table"><table>
    <thead><tr><th scope="col">십성</th><th scope="col">나와의 관계</th><th scope="col">주로 읽는 것</th></tr></thead>
    <tbody>
      <tr><td>비견, 겁재</td><td>나와 같은 기운</td><td>동료, 경쟁, 자립</td></tr>
      <tr><td>식신, 상관</td><td>내가 낳는 기운</td><td>표현, 재주, 만들기</td></tr>
      <tr><td>편재, 정재</td><td>내가 다스리는 기운</td><td>재물, 현실 감각</td></tr>
      <tr><td>편관, 정관</td><td>나를 다스리는 기운</td><td>책임, 규칙, 자리</td></tr>
      <tr><td>편인, 정인</td><td>나를 낳는 기운</td><td>배움, 도움, 보호</td></tr>
    </tbody>
  </table></div>
  <h2>한 해는 입춘에 바뀝니다</h2>
  <p>사주의 새해는 1월 1일이나 설날이 아니라 입춘(2월 4일 무렵)에 시작합니다. 달도 매달 드는 절기에 바뀝니다. 그래서 1월이나 2월 초에 태어난 분은 알고 있던 띠와 연주가 다를 수 있습니다. 2027년 입춘은 2월 4일 오전 10시 46분입니다.</p>
  <h2>태어난 시각을 바로잡는 까닭</h2>
  <p>한국 시계는 동경 135도에 맞춰져 있지만 서울은 동경 127도 근처입니다. 해가 가장 높이 뜨는 때가 시계의 12시보다 평균 32분쯤 늦습니다. 이 사이트는 시계 시각에서 그 차이를 빼고 시주를 정합니다. 다른 나라에서 태어났다면 그 도시의 시간대와 경도로 계산합니다. 1954년부터 1961년까지 쓰던 옛 표준시와 1948~1951년, 1955~1960년, 1987~1988년의 서머타임도 반영합니다.</p>
  <h2>밤 11시가 넘어 태어났다면</h2>
  <p>자시는 밤 11시부터 새벽 1시까지입니다. 자시가 시작되면 다음 날로 보는 방법과 자정까지는 그날로 보는 방법이 모두 쓰입니다. 이 사이트는 다음 날로 풀고, 결과에서 다른 방법으로 바꿔 볼 수 있습니다.</p>
  <h2>음력과 윤달</h2>
  <p>음력을 고르면 한국천문연구원 기준의 음력표로 양력 날짜를 찾은 뒤 계산합니다. 같은 달이 두 번 든 해의 두 번째 달에 태어났다면 ‘음력 윤달’을 고르세요.</p>
  <h2>이 풀이의 한계</h2>
  <p>같은 여덟 글자도 보는 사람과 유파에 따라 풀이가 다릅니다. 여기서는 일간과 오행의 개수, 그해와 그날의 글자만 봅니다. 앞날을 맞히는 도구가 아니라 나를 돌아보는 글로 읽어 주세요. 사주와 미래의 관계는 과학으로 확인된 것이 아닙니다.</p>
`,
  en: `  <h1>How to read a Saju chart</h1>
  <p>Saju (四柱) means “four pillars”. The year, month, day and hour you were born are each written with two characters, eight in all.</p>
  <h2>The four pillars</h2>
  <p>The upper character is a stem and the lower one is a branch. By tradition they are read from right to left: year, month, day, hour. The upper character of the day is your <a href="ilgan.html">Day Master</a>, the one that stands for you.</p>
  <h2>The five elements</h2>
  <p>Every character belongs to Wood, Fire, Earth, Metal or Water. Here they follow the traditional Korean colors: blue-green cloth for Wood, red for Fire, yellow for Earth, white for Metal and dark blue for Water.</p>
  <h2>How the other characters relate to you</h2>
  <div class="table"><table>
    <thead><tr><th scope="col">Name</th><th scope="col">Relation to you</th><th scope="col">Usually read as</th></tr></thead>
    <tbody>
      <tr><td>Peer, Rival</td><td>Same element as you</td><td>Colleagues, competition, independence</td></tr>
      <tr><td>Maker, Performer</td><td>The element you produce</td><td>Expression, talent, making things</td></tr>
      <tr><td>Open Wealth, Steady Wealth</td><td>The element you manage</td><td>Money, practical sense</td></tr>
      <tr><td>Challenge, Duty</td><td>The element that disciplines you</td><td>Responsibility, rules, position</td></tr>
      <tr><td>Insight, Support</td><td>The element that feeds you</td><td>Learning, help, protection</td></tr>
    </tbody>
  </table></div>
  <h2>The year starts in early February</h2>
  <p>A Saju year begins at Ipchun, the first solar term of spring, around February 4. It does not begin on January 1 or at Lunar New Year. The months also change on solar terms. If you were born in January or early February, your animal may differ from the one you know. In 2027, Ipchun falls on February 4 at 10:46 AM in Korea.</p>
  <h2>Why we adjust your birth time</h2>
  <p>A clock shows the time of a whole zone, while Saju follows the sun where you were born. We take your city’s time zone and daylight saving time on that date, then adjust for longitude. In Seoul, for example, the sun runs about 32 minutes behind the clock.</p>
  <h2>Born after 11 PM?</h2>
  <p>The hour of the Rat runs from 11 PM to 1 AM. Some readers start the next day at 11 PM and others wait until midnight. We start it at 11 PM, and you can switch to the other method in your result.</p>
  <h2>Lunar dates and leap months</h2>
  <p>If you know your birthday by the Korean lunar calendar, choose “Lunar”. Some lunar years have the same month twice. If you were born in the second one, choose “Lunar leap month”.</p>
  <h2>What this can’t tell you</h2>
  <p>Readers and schools explain the same eight characters in different ways. Treat this as something to reflect on, not a prediction. There is no scientific evidence that a birth chart shows the future.</p>
`,
};
const guide = lang => page({ lang, path: "guide", title: lang === "en" ? "How to read a Saju chart" : "사주 여덟 글자 보는 법",
  description: lang === "en" ? "A plain guide to the four pillars and eight characters of Korean Saju: solar terms, sun time, the 11 PM question and lunar leap months." : "사주의 네 기둥과 여덟 글자가 무엇인지, 입춘과 절기, 태어난 시각 보정, 자시, 음력 윤달을 쉽게 설명합니다.",
  body: `<article class="article">\n${GUIDE[lang]}</article>` });

fs.mkdirSync(new URL("en/", SITE), { recursive: true });
for (const lang of ["ko", "en"]) for (const [name, make] of [["index", home], ["tarot", tarot], ["read", read], ["ilgan", ilgan], ["guide", guide], ...WAY_PAGES.map(k => [k, wayPage(k)])]) fs.writeFileSync(new URL(`${lang === "en" ? "en/" : ""}${name}.html`, SITE), make(lang));
const date = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
fs.writeFileSync(new URL("sitemap.xml", SITE), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${["", "en/"].flatMap(l => PATHS.map(p => `  <url><loc>${BASE}${l}${p}</loc><lastmod>${date}</lastmod></url>`)).join("\n")}
</urlset>
`);
