// 한국어(site/)와 영어(site/en/) 네 쪽씩과 sitemap.xml을 만든다. 실행: node tools/build-pages.mjs
// 글을 고치면 이 파일이나 site/js/의 글 파일을 고친 뒤 다시 돌리고, 글꼴도 다시 만든다(tools/subset-fonts.sh).
import fs from "node:fs";
import * as KO from "../site/js/texts.js";
import * as EN from "../site/js/texts-en.js";
const SITE = new URL("../site/", import.meta.url);
const BASE = "https://moonandcalm.netlify.app/saju/";
// 결제 상품. Gumroad 상품이 공개되고 쪽이 열리는 것을 확인한 뒤에만 넣는다: { ko: { url, price }, en: { url, price } }
const SHOP = null;

const W = {
  ko: { name: "쉬운 사주 노트", nav: ["오늘의 운세", "사주 풀이", "일간", "보는 법"], menu: "주 메뉴", lang: "언어", locale: "ko_KR",
    foot: "쉬운 사주 노트는 Moon &amp; Calm이 만들었습니다. 재미와 자기 이해를 위한 글이며, 건강·돈·법과 관련된 결정은 전문가와 상의하세요.", noscript: "이 화면을 쓰려면 브라우저에서 자바스크립트를 켜 주세요." },
  en: { name: "Easy Saju Notes", nav: ["Today", "Reading", "Day Masters", "Guide"], menu: "Main menu", lang: "Language", locale: "en_US",
    foot: "Easy Saju Notes is made by Moon &amp; Calm. It is for fun and self-reflection. For decisions about health, money or law, talk to a professional.", noscript: "Turn on JavaScript in your browser to use this page." },
};
const PATHS = ["", "read", "ilgan", "guide"];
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

const H = {
  ko: { title: "오늘의 띠별 운세", desc: "열두 띠의 오늘 운세를 무료로 봅니다. 생일을 넣지 않고 띠만 고르면 됩니다. 매일 그날의 일진으로 새로 바뀝니다.", hint: "띠를 고르면 오늘의 운세가 나옵니다.", people: "사람", work: "일", money: "돈",
    early: "1월 1일부터 2월 4일 무렵(입춘) 사이에 태어났다면 사주에서는 앞 해의 띠로 봅니다.",
    more: "내 생일로 더 자세히", moreText: "생년월일과 태어난 시각으로 여덟 글자를 찾고 성향, 연애, 일, 대운, 날마다의 운세를 풀어 드립니다. 유료 풀이입니다.", go: "사주 풀이 보기" },
  en: { title: "Today’s fortune by birth animal", desc: "Free daily fortunes for the twelve animals of Korean Saju. No birthday needed. Choose your animal and read a new fortune each day.", hint: "Choose your animal to read today’s fortune.", people: "People", work: "Work", money: "Money",
    early: "Born between January 1 and about February 4? In Saju you belong to the animal of the year before.",
    more: "A reading from your own birth date", moreText: "Your date and time of birth give eight characters. The paid reading covers your character, love, work, ten-year seasons and daily fortunes.", go: "See the full reading" },
};
const home = lang => {
  const t = H[lang];
  return page({ lang, path: "", title: t.title, description: t.desc, script: "daily.js",
    schema: `\n  <script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "WebSite", name: W[lang].name, url: `${BASE}${lang === "en" ? "en/" : ""}`, inLanguage: lang, publisher: { "@type": "Organization", name: "Moon & Calm" } })}</script>`,
    body: `<section class="hero daily">
  <div class="ask">
    <h1>${t.title}</h1>
    <p><span id="date"></span><br><span id="day"></span></p>
    <p id="hint">${t.hint}</p>
    <div id="fortune" aria-live="polite" hidden>
      <h2 id="f-title"></h2>
      <p id="f-text"></p>
      <dl class="lines"><div><dt>${t.people}</dt><dd id="f-people"></dd></div><div><dt>${t.work}</dt><dd id="f-work"></dd></div><div><dt>${t.money}</dt><dd id="f-money"></dd></div></dl>
      <p class="small" id="f-years"></p>
      <p class="small">${t.early}</p>
    </div>
  </div>
  <ul class="animals" id="animals"></ul>
</section>
<section class="text">
  <h2>${t.more}</h2>
  <p>${t.moreText}</p>
  <p><a href="read.html">${t.go}</a></p>
</section>` });
};

const R = {
  ko: { title: "내 사주 풀이", desc: "생년월일과 태어난 시각으로 사주 여덟 글자를 찾고 성향, 연애, 일, 대운, 신살, 날마다의 운세를 풀어 주는 유료 풀이입니다.",
    lead: "구매한 분만 볼 수 있는 풀이입니다. 열쇠를 넣으면 생년월일을 적는 화면이 열립니다.", buy: "구매", price: p => `${p}, 한 번 결제`, closed: "곧 판매를 시작합니다.",
    have: "열쇠가 있다면", key: "구매 메일에 있는 열쇠", open: "열기", keep: "열쇠는 이 기기에 저장해 다음에 바로 열립니다.", forget: "열쇠 지우기",
    inside: "풀이에 담긴 것", items: ["사주 여덟 글자와 일간 성향, 연애와 일", "오행 균형과 나의 다섯 가지 힘", "2027년의 흐름과 십 년마다 바뀌는 대운", "신살, 지장간, 12운성, 납음, 합·충·형, 공망", "내 사주로 보는 오늘, 주간, 월별, 한 해 운세"],
    privacy: "생년월일은 서버로 보내거나 저장하지 않습니다. 풀이는 모두 쓰는 분의 기기에서 계산합니다." },
  en: { title: "Your Saju reading", desc: "A paid Korean Saju reading from your date, time and place of birth: eight characters, character, love, work, ten-year seasons and daily fortunes.",
    lead: "This reading is for people who have bought it. Enter your key and the birth date form opens.", buy: "Buy", price: p => `${p}, one payment`, closed: "Sales open soon.",
    have: "Already have a key?", key: "The key in your receipt", open: "Open", keep: "We keep the key on this device so the reading opens next time.", forget: "Remove key",
    inside: "What the reading covers", items: ["Your eight characters, Day Master, love and work", "Your balance of elements and five powers", "The theme of 2027 and your ten-year seasons", "Special stars, hidden stems, life stages and how your characters relate", "Daily, weekly, monthly and yearly fortunes from your own chart"],
    privacy: "Your birth date is never sent to or stored on a server. The reading is worked out on your own device." },
};
const read = lang => {
  const t = R[lang], shop = SHOP?.[lang];
  return page({ lang, path: "read", title: t.title, description: t.desc, script: "read.js",
    body: `<div id="gate" class="gate">
  <section class="ask">
    <h1>${t.title}</h1>
    <p>${t.lead}</p>
    ${shop ? `<p><a class="main-button" href="${shop.url}">${t.buy}</a> <span>${t.price(shop.price)}</span></p>` : `<p><b>${t.closed}</b></p>`}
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
    <ul class="notes">${t.items.map(x => `<li>${x}</li>`).join("")}</ul>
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
for (const lang of ["ko", "en"]) for (const [name, make] of [["index", home], ["read", read], ["ilgan", ilgan], ["guide", guide]]) fs.writeFileSync(new URL(`${lang === "en" ? "en/" : ""}${name}.html`, SITE), make(lang));
const date = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
fs.writeFileSync(new URL("sitemap.xml", SITE), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${["", "en/"].flatMap(l => PATHS.map(p => `  <url><loc>${BASE}${l}${p}</loc><lastmod>${date}</lastmod></url>`)).join("\n")}
</urlset>
`);
