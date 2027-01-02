// 한국어(site/)와 영어(site/en/) 다섯 쪽씩과 sitemap.xml을 만든다. 실행: node tools/build-pages.mjs
// 글을 고치면 이 파일이나 site/js/의 글 파일을 고친 뒤 다시 돌리고, 글꼴도 다시 만든다(tools/subset-fonts.sh).
import fs from "node:fs";
import * as KO from "../site/js/texts.js";
import * as EN from "../site/js/texts-en.js";
const SITE = new URL("../site/", import.meta.url);
const BASE = "https://moonandcalm.netlify.app/saju/";
// 결제 상품. Gumroad 상품이 공개되고 쪽이 열리는 것을 확인한 뒤에만 넣는다: { ko: { url, price }, en: { url, price } }
// 2027-01-02에 상품 쪽이 열리는 것과 가격 $4.99를 확인함
const BUY = "https://shinspire535.gumroad.com/l/saju-online";
const SHOP = { ko: { url: BUY, price: "4.99달러" }, en: { url: BUY, price: "$4.99" } };

const W = {
  ko: { name: "쉬운 사주 노트", nav: ["운세", "타로", "사주 풀이", "일간", "보는 법"], menu: "주 메뉴", lang: "언어", locale: "ko_KR",
    foot: "쉬운 사주 노트는 Moon &amp; Calm이 만들었습니다. 재미와 자기 이해를 위한 글이며, 건강·돈·법과 관련된 결정은 전문가와 상의하세요.", noscript: "이 화면을 쓰려면 브라우저에서 자바스크립트를 켜 주세요." },
  en: { name: "Easy Saju Notes", nav: ["Home", "Tarot", "Reading", "Day Masters", "Guide"], menu: "Main menu", lang: "Language", locale: "en_US",
    foot: "Easy Saju Notes is made by Moon &amp; Calm. It is for fun and self-reflection. For decisions about health, money or law, talk to a professional.", noscript: "Turn on JavaScript in your browser to use this page." },
};
const PATHS = ["", "tarot", "read", "ilgan", "guide"];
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
  <nav aria-label="${w.menu}">${PATHS.map((p, i) => `<a href="${file(p)}"${p === path ? ' aria-current="page"' : ""}>${w.nav[i]}</a>`).join("")}</nav>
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

// 메뉴 세 묶음. 첫 화면과 풀이 쪽 목록에 함께 쓴다. topics의 [이름, 설명]은 입력 화면의 제목과 안내로도 쓴다
const TOPICS = {
  health: [["2027 건강운", "타고난 몸의 기운과 돌볼 곳, 열두 달의 생활 습관을 봅니다."], ["2027 Health", "See your element, what to look after, and a habit for each month."]],
  month: [["월간 종합운세", "고른 달을 총론, 재물, 애정, 건강, 일, 사람, 좋은 날까지 일곱 가지로 봅니다."], ["Monthly Reading", "See any month in seven parts: overview, money, love, health, work, people and good days."]],
  life: [["평생운세", "여덟 글자로 타고난 성향과 십 년마다 바뀌는 대운을 봅니다."], ["Lifetime Reading", "See your eight characters, your nature and your ten-year seasons."]],
  tojeong: [["2027 토정비결", "음력 생일로 144괘 가운데 내 괘를 뽑아 한 해를 봅니다. 괘는 전해 오는 방법으로 뽑고, 글은 요즘 말로 새로 썼습니다."], ["2027 Tojeong", "A Korean New Year custom that draws your sign out of 144 from your lunar birthday. We use the traditional method and wrote the text in plain words."]],
  money: [["2027 부자되기", "돈이 들어오는 길과 새는 곳, 챙길 달과 아낄 달을 봅니다."], ["2027 Money", "See how money comes in, where it slips away, and which months to save."]],
  week: [["주간 종합운세", "한 주의 가장 좋은 날과 쉬어 갈 날, 날마다 챙길 일을 봅니다."], ["Weekly Reading", "See the best day, the slow day and one thing to do each day of the week."]],
  lotto: [["프리미엄 로또운세", "내 사주의 숫자를 섞어 이번 주 번호를 뽑습니다. 재미로 보는 번호이며 당첨 확률을 높이지 않습니다."], ["Premium Lucky Numbers", "Draw this week’s lottery numbers from the numbers in your chart. They are for fun and don’t improve your odds."]],
  half: [["내 사랑 반쪽찾기", "나를 채워 주는 사람은 어떤 사람인지, 어디에서 만나기 쉬운지 봅니다."], ["Find Your Other Half", "See what kind of person balances you and where you might meet."]],
  spouse: [["내 운명의 배우자", "사주의 배우자 자리와 배우자 별로 어울리는 짝과 인연의 해를 봅니다."], ["Your Future Spouse", "Read the spouse seat and spouse star in your chart, and the years when ties move."]],
  match: [["프리미엄 궁합", "두 사람의 생년월일로 마음, 생활, 집안, 서로 채워 주는 기운을 봅니다."], ["Premium Compatibility", "Use both birth dates to see heart, daily life, family and how your elements fill each other."]],
};
const at = lang => (lang === "en" ? 1 : 0);
// 그림은 모두 직접 그렸다: 달과 산, 복주머니, 포갠 마음
const art = d => `<svg viewBox="0 0 180 110" aria-hidden="true">${d}</svg>`;
const GROUPS = [
  { e: 4, name: ["정통운세", "Classic"], items: ["health", "month", "life", "tojeong", "money"], art: art('<circle cx="92" cy="48" r="38" fill="#fff"/><path d="M20 98c18-34 34-34 52 0Z" fill="#2b7766"/><path d="M52 98c24-46 46-46 70 0Z" fill="#e3b04b"/><path d="M104 98c16-30 34-30 50 0Z" fill="#b93c32"/><path d="M70 82c10-14 24-14 34 0" fill="none" stroke="#22304a" stroke-width="2" stroke-dasharray="5 4" opacity=".55"/>') },
  { e: 0, name: ["생활운세", "Everyday"], items: ["today", "week", "tarot", "lotto"], art: art('<path d="M66 40c-28 16-32 62 24 62s52-46 24-62Z" fill="#b93c32"/><path d="M60 22c10 8 50 8 60 0l-8 20H68Z" fill="#e3b04b"/><path d="M64 42h52" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M114 42c16 2 18 14 12 26M114 42c22-4 30 8 28 20" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="90" cy="74" r="14" fill="none" stroke="#fff" stroke-width="3"/><path d="M84 68h12v12H84Z" fill="none" stroke="#fff" stroke-width="3"/>') },
  { e: 1, name: ["애정/궁합", "Love"], items: ["half", "spouse", "match"], art: art('<path d="M72 98C38 74 26 58 26 41a23 23 0 0 1 46-7 23 23 0 0 1 46 7c0 17-12 33-46 57Z" fill="#fff"/><path d="M116 100c-26-18-35-30-35-43a17.500 17.500 0 0 1 35-5 17.500 17.500 0 0 1 35 5c0 13-9 25-35 43Z" fill="#e3b04b"/><path d="M116 92c-20-14-28-24-28-34a11 11 0 0 1 20-7" fill="none" stroke="#22304a" stroke-width="2" stroke-dasharray="5 4" opacity=".6"/><path d="M36 44c0-12 12-18 22-12" fill="none" stroke="#22304a" stroke-width="2" stroke-dasharray="5 4" opacity=".5"/>') },
];
const FREE = { today: ["#today", "오늘의 운세", "Today’s Fortune"], tarot: ["tarot.html", "오늘의 타로", "Today’s Tarot"] };

const H = {
  ko: { title: "운세와 사주, 오늘의 운세와 2027년 토정비결", h1: "운세/사주", daily: "오늘의 운세", desc: "오늘의 띠별 운세와 타로는 무료입니다. 2027년 건강운, 토정비결, 월간 운세, 평생운세, 궁합은 생년월일로 봅니다.", hint: "띠를 고르면 오늘의 운세가 나옵니다.", people: "사람", work: "일", money: "돈", free: "무료",
    early: "1월 1일부터 2월 4일 무렵(입춘) 사이에 태어났다면 사주에서는 앞 해의 띠로 봅니다.",
    note: "오늘의 운세와 타로는 무료입니다. 나머지 열 가지는 유료이며, 한 번 구매하면 모두 볼 수 있습니다." },
  en: { title: "Korean fortunes and Saju readings", h1: "Fortunes and Saju", daily: "Today’s fortune", desc: "Free daily fortunes and tarot, plus Korean Saju readings from your birth date: 2027 health, money, Tojeong, love and compatibility.", hint: "Choose your animal to read today’s fortune.", people: "People", work: "Work", money: "Money", free: "Free",
    early: "Born between January 1 and about February 4? In Saju you belong to the animal of the year before.",
    note: "Today’s fortune and tarot are free. The other ten are paid, and one purchase opens them all." },
};
const home = lang => {
  const t = H[lang], i = at(lang);
  const button = k => (FREE[k] ? `<a href="${FREE[k][0]}">${FREE[k][i + 1]} <small>${t.free}</small></a>` : `<a href="read.html#${k}">${TOPICS[k][i][0]}</a>`);
  return page({ lang, path: "", title: t.title, description: t.desc, script: "daily.js",
    schema: `\n  <script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "WebSite", name: W[lang].name, url: `${BASE}${lang === "en" ? "en/" : ""}`, inLanguage: lang, publisher: { "@type": "Organization", name: "Moon & Calm" } })}</script>`,
    body: `<div class="band"><h1>${t.h1}</h1></div>
<div class="groups">
${GROUPS.map(g => `  <section class="patch e${g.e}">
    <h2>${g.name[i]}</h2>
    ${g.art}
    <ul class="menu${g.items.length % 2 && g.items.length > 3 ? " wide-first" : ""}">${g.items.map(k => `<li>${button(k)}</li>`).join("")}</ul>
  </section>`).join("\n")}
</div>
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

const R = {
  ko: { title: "내 사주 풀이", desc: "생년월일과 태어난 시각으로 사주 여덟 글자를 찾고 평생운세, 월간·주간 운세, 2027년 건강·재물·토정비결, 궁합을 풀어 주는 유료 풀이입니다.",
    lead: "구매한 분만 볼 수 있는 풀이입니다. 열쇠를 넣으면 생년월일을 적는 화면이 열립니다.", buy: "구매", price: p => `${p}, 한 번 결제로 열 가지 모두. Gumroad에서 결제하면 메일로 열쇠가 옵니다.`, closed: "곧 판매를 시작합니다.",
    have: "열쇠가 있다면", key: "구매 메일에 있는 열쇠", open: "열기", keep: "열쇠는 이 기기에 저장해 다음에 바로 열립니다.", forget: "열쇠 지우기",
    inside: "풀이에 담긴 것",
    privacy: "생년월일은 서버로 보내거나 저장하지 않습니다. 풀이는 모두 쓰는 분의 기기에서 계산합니다." },
  en: { title: "Your Saju reading", desc: "A paid Korean Saju reading from your date, time and place of birth: lifetime, monthly and weekly readings, 2027 health, money and Tojeong, and compatibility.",
    lead: "This reading is for people who have bought it. Enter your key and the birth date form opens.", buy: "Buy", price: p => `${p}, one payment for all ten. Pay on Gumroad and your key arrives by email.`, closed: "Sales open soon.",
    have: "Already have a key?", key: "The key in your receipt", open: "Open", keep: "We keep the key on this device so the reading opens next time.", forget: "Remove key",
    inside: "What the reading covers",
    privacy: "Your birth date is never sent to or stored on a server. The reading is worked out on your own device." },
};
const read = lang => {
  const t = R[lang], shop = SHOP?.[lang];
  return page({ lang, path: "read", title: t.title, description: t.desc, script: "read.js",
    body: `<div id="gate" class="gate">
  <section class="ask">
    <h1 id="gate-title">${t.title}</h1>
    <p>${t.lead}</p>
    ${shop ? `<p><a class="main-button" href="${shop.url}">${t.buy}</a></p><p>${t.price(shop.price)}</p>` : `<p><b>${t.closed}</b></p>`}
    <form id="unlock" novalidate>
      <h2>${t.have}</h2>
      <div class="field">
        <label for="key">${t.key}</label>
        <input type="text" id="key" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX" aria-describedby="key-error key-note">
        <p class="error" id="key-error" role="alert"></p>
        <p id="key-state" role="status"></p>
      </div>
      <button class="main-button">${t.open}</button>
      <p class="small" id="key-note">${t.keep}</p>
    </form>
  </section>
  <section class="inside">
    <h2>${t.inside}</h2>
    <ul class="five">${Object.entries(TOPICS).map(([k, v]) => `<li data-topic="${k}"><b>${v[at(lang)][0]}</b><span>${v[at(lang)][1]}</span></li>`).join("")}</ul>
    <p class="small">${t.privacy}</p>
  </section>
</div>
<div id="reader" tabindex="-1" hidden></div>
<p class="small forget"><button type="button" class="plain" id="forget">${t.forget}</button></p>` });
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
for (const lang of ["ko", "en"]) for (const [name, make] of [["index", home], ["tarot", tarot], ["read", read], ["ilgan", ilgan], ["guide", guide]]) fs.writeFileSync(new URL(`${lang === "en" ? "en/" : ""}${name}.html`, SITE), make(lang));
const date = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
fs.writeFileSync(new URL("sitemap.xml", SITE), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${["", "en/"].flatMap(l => PATHS.map(p => `  <url><loc>${BASE}${l}${p}</loc><lastmod>${date}</lastmod></url>`)).join("\n")}
</urlset>
`);
