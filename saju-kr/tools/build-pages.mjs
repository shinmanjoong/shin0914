// 세 쪽(index, ilgan, guide)과 sitemap.xml을 만든다. 실행: node tools/build-pages.mjs
// 글을 고치면 이 파일이나 site/js/texts.js를 고친 뒤 다시 돌리고, 글꼴도 다시 만든다(tools/subset-fonts.sh).
import fs from "node:fs";
import { DAY_MASTERS } from "../site/js/texts.js";
const SITE = new URL("../site/", import.meta.url);
const URL_BASE = "https://moonandcalm.netlify.app/saju-kr/";

const page = ({ path, title, description, body, script = "", schema = "" }) => `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="${description}">
  <link rel="canonical" href="${URL_BASE}${path}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="ko_KR">
  <meta property="og:site_name" content="여덟조각 사주">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${URL_BASE}${path}">
  <meta property="og:image" content="${URL_BASE}share.png">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="theme-color" content="#e3eae8">
  <link rel="icon" href="icon.svg" type="image/svg+xml">
  <link rel="preload" href="fonts/hahmlet.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="css/style.css">${schema}${script}
</head>
<body>
<header class="top">
  <a class="name" href="./">여덟조각 사주</a>
  <nav aria-label="주 메뉴">
    <a href="ilgan.html"${path === "ilgan" ? ' aria-current="page"' : ""}>일간 풀이</a>
    <a href="guide.html"${path === "guide" ? ' aria-current="page"' : ""}>보는 법</a>
  </nav>
</header>
<main>
${body}
</main>
<footer class="bottom">
  <p>여덟조각 사주는 Moon &amp; Calm이 만들었습니다. 재미와 자기 이해를 위한 글이며, 건강·돈·법과 관련된 결정은 전문가와 상의하세요.</p>
</footer>
</body>
</html>
`;

const index = page({
  path: "", title: "무료 사주 풀이 | 여덟조각 사주",
  description: "생년월일과 태어난 시각으로 사주 여덟 글자와 일간, 오행, 2027년 정미년 풀이를 무료로 봅니다. 가입이 없고 생일을 저장하지 않습니다.",
  script: `\n  <script type="module" src="js/app.js"></script>`,
  schema: `\n  <script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "WebApplication", name: "여덟조각 사주", url: URL_BASE, applicationCategory: "EntertainmentApplication", operatingSystem: "Web", inLanguage: "ko", offers: { "@type": "Offer", price: "0", priceCurrency: "KRW" }, publisher: { "@type": "Organization", name: "Moon & Calm" } })}</script>`,
  body: `<section class="hero">
  <div class="ask">
    <h1>태어난 순간을<br>여덟 조각으로 풀다</h1>
    <p>생일을 넣으면 사주 여덟 글자와 타고난 성향, 2027년의 주제를 보여 드립니다. 무료이고 가입이 없습니다.</p>
    <form id="form" novalidate>
      <div class="field">
        <label for="birth">생년월일 여덟 자리</label>
        <input type="text" id="birth" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="19900515" aria-describedby="birth-error">
        <p class="error" id="birth-error" role="alert"></p>
      </div>
      <fieldset>
        <legend>달력</legend>
        <div class="choices">
          <label><input type="radio" name="calendar" value="solar" checked> 양력</label>
          <label><input type="radio" name="calendar" value="lunar"> 음력</label>
          <label><input type="radio" name="calendar" value="leap"> 음력 윤달</label>
        </div>
      </fieldset>
      <div class="field">
        <label for="time">태어난 시각 네 자리(24시간제)</label>
        <div class="pair">
          <input type="text" id="time" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="1430" aria-describedby="time-error">
          <label class="check"><input type="checkbox" id="unknown"> 모름</label>
        </div>
        <p class="error" id="time-error" role="alert"></p>
      </div>
      <button class="main-button">풀이</button>
      <p class="small">생일은 이 기기 안에서만 계산하고 어디에도 보내거나 저장하지 않습니다. 한국에서 태어난 분을 기준으로 합니다.</p>
    </form>
  </div>
  <div class="cloth-wrap" id="cloth-wrap" tabindex="-1" role="group" aria-labelledby="cloth-caption">
    <ol class="cloth" id="cloth"></ol>
    <p class="small" id="cloth-caption" aria-live="polite"></p>
    <p id="to-reading" hidden><a href="#reading">아래 풀이 읽기</a></p>
    <noscript><p>풀이를 보려면 브라우저에서 자바스크립트를 켜 주세요.</p></noscript>
  </div>
</section>
<section class="reading" id="reading" aria-labelledby="r-title" hidden>
  <div class="reading-head">
    <h2 id="r-title"></h2>
    <p id="r-lead"></p>
  </div>
  <div class="two">
    <div><h3>힘이 되는 점</h3><p id="r-good"></p></div>
    <div><h3>돌아볼 점</h3><p id="r-care"></p></div>
  </div>
  <div class="part">
    <h2>오행은 이렇게 나뉩니다</h2>
    <ul class="scraps" id="r-scraps"></ul>
    <ul class="notes" id="r-elements"></ul>
    <p class="small">글자 수만 센 값입니다. 많거나 없다고 좋고 나쁨이 정해지지 않습니다.</p>
  </div>
  <div class="two">
    <div class="part"><h2>2027년 정미년</h2><p id="r-year"></p><p class="small">사주에서 2027년은 2월 4일 입춘부터입니다.</p></div>
    <div class="part"><h2 id="r-today-title"></h2><p id="r-today"></p></div>
  </div>
  <div class="part">
    <h2>이렇게 계산했습니다</h2>
    <ul class="notes" id="r-notes"></ul>
    <div id="late" hidden><p id="late-text"></p><div class="actions" style="padding-top:.75rem"><button type="button" class="quiet" id="late-button"></button></div></div>
  </div>
  <div class="actions"><button type="button" class="quiet" id="copy">결과 복사</button><span id="copied" role="status"></span></div>
</section>
<section class="text">
  <h2>사주를 조금 더 알고 싶다면</h2>
  <div class="links">
    <div><a href="ilgan.html">일간 열 가지</a><p>갑목부터 계수까지, 나를 나타내는 글자의 성향을 모았습니다.</p></div>
    <div><a href="guide.html">사주 여덟 글자 보는 법</a><p>네 기둥의 뜻과 입춘, 시각 보정, 윤달을 설명합니다.</p></div>
  </div>
</section>`,
});

const ilgan = page({
  path: "ilgan", title: "일간 열 가지 성향, 갑목부터 계수까지 | 여덟조각 사주",
  description: "사주에서 나를 나타내는 글자 일간 열 가지(갑목, 을목, 병화, 정화, 무토, 기토, 경금, 신금, 임수, 계수)의 성향과 2027년 풀이를 모았습니다.",
  body: `<article class="article">
  <h1>일간 열 가지</h1>
  <p>일간은 태어난 날의 윗글자입니다. 사주에서는 이 글자를 ‘나’로 보고 나머지 일곱 글자와의 관계를 읽습니다. 내 일간을 모르면 <a href="./">생일로 먼저 찾아보세요</a>.</p>
  <div class="masters">
${DAY_MASTERS.map((t, i) => `    <section class="master" id="m${i}">
      <div class="patch e${i >> 1}"><b>${t.key[0]}</b><span class="hanja" lang="zh-Hant">${t.hanja}</span></div>
      <div>
        <h2>${t.key}, ${t.image}</h2>
        <p>${t.lead} ${t.body}</p>
        <p>${t.good} ${t.care}</p>
        <p>${t.year}</p>
      </div>
    </section>`).join("\n")}
  </div>
</article>`,
});

const guide = page({
  path: "guide", title: "사주 여덟 글자 보는 법 | 여덟조각 사주",
  description: "사주의 네 기둥과 여덟 글자가 무엇인지, 입춘과 절기, 태어난 시각 보정, 자시, 음력 윤달을 쉽게 설명합니다.",
  body: `<article class="article">
  <h1>사주 여덟 글자 보는 법</h1>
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
  <p>사주의 새해는 1월 1일이나 설날이 아니라 입춘(2월 4일 무렵)에 시작합니다. 달도 매달 드는 절기에 바뀝니다. 그래서 1월이나 2월 초에 태어난 분은 알고 있던 띠와 연주가 다를 수 있습니다. 2027년 입춘은 2월 4일 오후 7시 46분입니다.</p>
  <h2>태어난 시각을 바로잡는 까닭</h2>
  <p>한국 시계는 동경 135도에 맞춰져 있지만 서울은 동경 127도 근처입니다. 해가 가장 높이 뜨는 때가 시계의 12시보다 평균 32분쯤 늦습니다. 이 사이트는 시계 시각에서 그 차이를 빼고 시주를 정합니다. 1954년부터 1961년까지 쓰던 옛 표준시와 1948~1951년, 1955~1960년, 1987~1988년의 서머타임도 반영합니다.</p>
  <h2>밤 11시가 넘어 태어났다면</h2>
  <p>자시는 밤 11시부터 새벽 1시까지입니다. 자시가 시작되면 다음 날로 보는 방법과 자정까지는 그날로 보는 방법이 모두 쓰입니다. 이 사이트는 다음 날로 풀고, 결과에서 다른 방법으로 바꿔 볼 수 있습니다.</p>
  <h2>음력과 윤달</h2>
  <p>음력을 고르면 한국천문연구원 기준의 음력표로 양력 날짜를 찾은 뒤 계산합니다. 같은 달이 두 번 든 해의 두 번째 달에 태어났다면 ‘음력 윤달’을 고르세요.</p>
  <h2>이 풀이의 한계</h2>
  <p>같은 여덟 글자도 보는 사람과 유파에 따라 풀이가 다릅니다. 여기서는 일간과 오행의 개수, 그해와 그날의 글자만 봅니다. 앞날을 맞히는 도구가 아니라 나를 돌아보는 글로 읽어 주세요. 사주와 미래의 관계는 과학으로 확인된 것이 아닙니다.</p>
  <p><a href="./">내 사주 보기</a></p>
</article>`,
});

fs.writeFileSync(new URL("index.html", SITE), index);
fs.writeFileSync(new URL("ilgan.html", SITE), ilgan);
fs.writeFileSync(new URL("guide.html", SITE), guide);
const date = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
fs.writeFileSync(new URL("sitemap.xml", SITE), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${["", "ilgan", "guide"].map(p => `  <url><loc>${URL_BASE}${p}</loc><lastmod>${date}</lastmod></url>`).join("\n")}
</urlset>
`);
