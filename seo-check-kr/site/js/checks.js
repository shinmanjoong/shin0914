// 간판불 점검 엔진. HTML 문자열을 받아 열세 항목을 점검한다.
// 브라우저의 DOMParser만 쓰므로 붙여 넣은 문서의 스크립트는 실행되지 않고, 네트워크 요청도 없다.
(function (root) {
  "use strict";

  const PASS = "pass", WARN = "warn", FAIL = "fail";

  // 간판 글자 순서와 같다: 우리가게 / 여기예요 / 어서오 / 세요
  const ITEMS = [
    { id: "title", letter: "우", group: "검색 기본", name: "페이지 제목", why: "검색 결과에서 가장 먼저 읽히는 줄입니다. 가게 이름과 하는 일이 함께 보여야 손님이 알아봅니다." },
    { id: "description", letter: "리", group: "검색 기본", name: "페이지 설명", why: "검색 결과에서 제목 아래에 나올 수 있는 소개 글입니다. 검색엔진이 본문에서 다른 문장을 골라 쓰기도 합니다." },
    { id: "canonical", letter: "가", group: "검색 기본", name: "대표 주소", why: "같은 페이지가 여러 주소로 열릴 때 어느 주소가 진짜인지 검색엔진에 알려 줍니다." },
    { id: "robots", letter: "게", group: "검색 기본", name: "검색 허용", why: "검색을 막는 표시가 남아 있으면 다른 항목을 아무리 고쳐도 검색에 나오지 않습니다." },
    { id: "headings", letter: "여", group: "본문", name: "제목 구조", why: "큰 제목과 작은 제목이 정리되어 있으면 사람도 검색엔진도 페이지 내용을 빨리 파악합니다." },
    { id: "text", letter: "기", group: "본문", name: "글 분량", why: "사진 속 글자는 검색엔진이 놓치기 쉽습니다. 메뉴, 가격, 위치 같은 정보는 글자로도 있어야 합니다." },
    { id: "alt", letter: "예", group: "본문", name: "사진 설명", why: "사진을 볼 수 없는 사람과 검색엔진은 대체 텍스트로 사진의 내용을 압니다." },
    { id: "links", letter: "요", group: "본문", name: "링크 문구", why: "‘여기’보다 ‘주차 안내’가 낫습니다. 눌렀을 때 무엇이 나오는지 글자만 보고 알 수 있어야 합니다." },
    { id: "share", letter: "어", group: "공유와 AI", name: "공유 미리보기", why: "카카오톡이나 SNS에 주소를 보냈을 때 나오는 제목, 설명, 사진을 직접 정합니다." },
    { id: "schema", letter: "서", group: "공유와 AI", name: "구조화 데이터", why: "가게 이름, 주소, 영업시간을 기계가 헷갈리지 않는 형식으로 적어 둡니다. 순위를 올려 주는 장치는 아닙니다." },
    { id: "contact", letter: "오", group: "공유와 AI", name: "상호와 연락처", why: "상호, 주소, 전화번호가 글자로 있어야 손님도 AI도 어느 가게인지 확인할 수 있습니다." },
    { id: "viewport", letter: "세", group: "휴대폰", name: "휴대폰 화면", why: "이 설정이 없으면 휴대폰에서 PC 화면이 그대로 줄어들어 글자가 아주 작게 보입니다." },
    { id: "lang", letter: "요", group: "휴대폰", name: "문서 언어", why: "화면을 읽어 주는 프로그램과 브라우저 번역이 이 값을 보고 어떤 언어인지 압니다." }
  ];

  const clean = s => (s || "").replace(/\s+/g, " ").trim();
  const esc = s => clean(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const cut = (s, n) => (s.length > n ? s.slice(0, n) + "…" : s);
  const isAbsolute = u => /^https?:\/\/[^\s/]+/i.test(u);
  const out = (status, found, fix = "", code = "") => ({ status, found, fix, code });

  function meta(doc, name) {
    for (const m of doc.querySelectorAll("meta")) {
      const key = (m.getAttribute("name") || m.getAttribute("property") || "").toLowerCase();
      if (key === name) return clean(m.getAttribute("content"));
    }
    return "";
  }

  /** 화면에 보이는 글자. 태그 사이는 띄어 붙인다. */
  function visibleText(doc) {
    if (!doc.body) return "";
    const body = doc.body.cloneNode(true);
    body.querySelectorAll("script,style,noscript,template,svg,[hidden]").forEach(n => n.remove());
    const walker = doc.createTreeWalker(body, 4 /* SHOW_TEXT */);
    const parts = [];
    while (walker.nextNode()) parts.push(walker.currentNode.data);
    return clean(parts.join(" "));
  }

  function readJsonLd(doc) {
    const nodes = [];
    let broken = 0;
    const walk = v => {
      if (Array.isArray(v)) return v.forEach(walk);
      if (!v || typeof v !== "object") return;
      if (v["@type"]) nodes.push(v);
      Object.values(v).forEach(walk);
    };
    for (const s of doc.querySelectorAll('script[type="application/ld+json" i]')) {
      try { walk(JSON.parse(s.textContent)); } catch { broken++; }
    }
    return { nodes, broken };
  }

  const PHONE = /(?:\+82[-\s.]?|0)\d{1,2}[-\s.)]{1,2}\d{3,4}[-\s.]\d{4}|1[5-9]\d{2}[-\s.]\d{4}/;
  const REGION = "서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|충청|전북|전남|전라|경북|경남|경상|제주";
  const ADDRESS = new RegExp(
    `(?:${REGION})[가-힣]{0,6}\\s+(?:[가-힣]{1,8}(?:시|군|구|읍|면)\\s+){0,3}[가-힣0-9·]{1,14}(?:로|길|동|리)\\s?\\d+`
  );
  const VAGUE = /^(여기|이곳|클릭|바로가기|더보기|더 보기|자세히|자세히 보기|링크|보기|here|click here|click|more|read more|learn more|view more)[\s.!>→»]*$/i;
  const CAMERA_NAME = /^(img|dsc|image|photo|사진|이미지|kakaotalk|screenshot)?[\s_-]*\d*(\.(jpe?g|png|webp|gif|heic))?$/i;

  const CHECKS = {
    title(c) {
      const t = c.title;
      const code = `<title>가게 이름 | 동네와 하는 일</title>`;
      if (!t) return out(FAIL, "제목이 없습니다.", "<head> 안에 제목을 한 줄 넣으세요. 가게 이름, 동네, 대표 상품이면 충분합니다.", code);
      const found = `“${cut(t, 70)}” (${t.length}자)`;
      if (/^(home|홈|메인|main|index|untitled|제목 ?없음|새 페이지|document|무제)$/i.test(t))
        return out(FAIL, found, "어느 가게인지 알 수 없는 제목입니다. 가게 이름과 하는 일로 바꾸세요.", code);
      const words = t.toLowerCase().split(/[\s|,·/\-–—:]+/).filter(w => w.length > 1);
      const repeated = words.find(w => words.filter(x => x === w).length >= 3);
      if (repeated) return out(WARN, found, `‘${cut(repeated, 20)}’이(가) 세 번 넘게 나옵니다. 같은 단어를 되풀이하면 오히려 불리할 수 있으니 한 번만 쓰세요.`, code);
      if (t.length < 6) return out(WARN, found, "너무 짧습니다. 동네나 대표 상품을 덧붙이세요.", code);
      if (t.length > 40) return out(WARN, found, "길어서 검색 결과에서 뒷부분이 잘릴 수 있습니다. 중요한 말을 앞에 두세요. 네이버는 40자 안쪽을 권합니다.", code);
      return out(PASS, found);
    },

    description(c) {
      const d = c.description;
      const code = `<meta name="description" content="무엇을 파는 곳인지, 어디에 있는지, 무엇이 다른지 한두 문장으로 적으세요.">`;
      if (!d) return out(FAIL, "설명이 없습니다.", "가게를 처음 듣는 사람에게 소개하듯 한두 문장을 쓰세요.", code);
      const found = `“${cut(d, 110)}” (${d.length}자)`;
      if (d === c.title) return out(WARN, found, "제목과 똑같습니다. 제목에 없는 정보, 예를 들어 위치나 대표 상품을 쓰세요.", code);
      if (d.length < 30) return out(WARN, found, "조금 짧습니다. 위치, 대표 상품, 영업 방식 가운데 하나를 더 쓰세요.", code);
      if (d.length > 80) return out(WARN, found, "길어서 뒷부분이 잘릴 수 있습니다. 중요한 말을 앞에 두세요. 네이버는 80자 안쪽을 권하고, Google은 글자 수를 정해 두지 않았습니다.", code);
      return out(PASS, found);
    },

    canonical(c) {
      const hrefs = [...c.doc.querySelectorAll('link[rel~="canonical" i]')].map(l => clean(l.getAttribute("href")));
      const code = `<link rel="canonical" href="https://가게주소.com/이-페이지">`;
      if (!hrefs.length) return out(WARN, "대표 주소가 적혀 있지 않습니다.", "이 페이지의 정식 주소를 한 줄로 적으세요. 페이지마다 자기 주소를 넣어야 합니다.", code);
      if (new Set(hrefs).size > 1) return out(FAIL, `서로 다른 대표 주소가 ${hrefs.length}개 있습니다.`, "하나만 남기세요. 여러 개면 검색엔진이 무시할 수 있습니다.", code);
      if (!isAbsolute(hrefs[0])) return out(WARN, `“${cut(hrefs[0] || "(빈 값)", 90)}”`, "https://로 시작하는 전체 주소로 쓰세요.", code);
      return out(PASS, cut(hrefs[0], 110));
    },

    robots(c) {
      const rules = [];
      for (const m of c.doc.querySelectorAll("meta[name]")) {
        const who = m.getAttribute("name").toLowerCase();
        if (["robots", "googlebot", "yeti", "bingbot"].includes(who)) rules.push([who, clean(m.getAttribute("content")).toLowerCase()]);
      }
      const blocked = rules.find(([, v]) => /\b(noindex|none)\b/.test(v));
      if (blocked) return out(FAIL, `${blocked[0]}: ${blocked[1]}`, "검색에서 빼 달라는 표시입니다. 일부러 숨긴 페이지가 아니라면 이 줄을 지우세요. 홈페이지 제작 도구의 ‘검색 노출 차단’ 설정에서 끄는 경우도 있습니다.");
      const nofollow = rules.find(([, v]) => /\bnofollow\b/.test(v));
      if (nofollow) return out(WARN, `${nofollow[0]}: ${nofollow[1]}`, "이 페이지의 링크를 따라가지 말라는 표시입니다. 이유가 없다면 nofollow를 지우세요.");
      return out(PASS, "이 페이지에는 검색을 막는 표시가 없습니다. robots.txt 파일은 robots.txt 검사기에서 따로 보세요.");
    },

    headings(c) {
      const hs = [...c.doc.querySelectorAll("h1,h2,h3,h4,h5,h6")];
      const label = h => clean(h.textContent) || clean([...h.querySelectorAll("img[alt]")].map(i => i.alt).join(" "));
      const h1 = hs.filter(h => h.tagName === "H1");
      const code = `<h1>이 페이지의 주제</h1>\n<h2>작은 주제</h2>\n<p>내용</p>`;
      if (!h1.some(label)) return out(FAIL, h1.length ? "큰 제목(h1)이 비어 있습니다." : `큰 제목(h1)이 없습니다. 작은 제목은 ${hs.length}개 있습니다.`, "페이지 주제를 담은 큰 제목을 하나 넣으세요. 로고 그림만으로는 부족합니다.", code);
      const found = `큰 제목 “${cut(label(h1.find(label)), 60)}”, 작은 제목 ${hs.length - h1.length}개`;
      if (h1.length > 1) return out(WARN, `큰 제목(h1)이 ${h1.length}개 있습니다.`, "잘못은 아니지만 주제가 흐려집니다. 가장 중요한 하나만 h1으로 두고 나머지는 h2로 바꾸세요.", code);
      let prev = 0;
      for (const h of hs) {
        const level = +h.tagName[1];
        if (prev && level > prev + 1) return out(WARN, `${found}. h${prev} 다음에 h${level}(으)로 건너뜁니다.`, "글자 크기를 맞추려고 단계를 건너뛰지 말고 h1, h2, h3 순서로 쓰세요. 크기는 디자인에서 조절합니다.", code);
        prev = level;
      }
      return out(PASS, found);
    },

    text(c) {
      const n = c.text.replace(/\s/g, "").length;
      const found = `읽을 수 있는 글자 ${n.toLocaleString("ko-KR")}자`;
      if (n < 200 && c.doc.querySelectorAll("script").length >= 3)
        return out(FAIL, found, "내용을 자바스크립트로 나중에 그리는 페이지로 보입니다. 검색엔진에 따라 빈 페이지로 읽을 수 있으니, 처음 받는 HTML에 내용이 들어가게 해 달라고 제작 업체에 요청하세요.");
      if (n < 200) return out(FAIL, found, "거의 비어 있습니다. 무엇을 파는지, 가격, 위치, 영업시간을 사진이 아닌 글자로 적으세요.");
      if (n < 600) return out(WARN, found, "조금 적습니다. 글자 수를 채우기보다 손님이 전화로 자주 묻는 것과 그 답을 적어 보세요.");
      return out(PASS, found);
    },

    alt(c) {
      const imgs = [...c.doc.querySelectorAll("img")];
      if (!imgs.length) return out(PASS, "사진이 없어 확인할 것이 없습니다.");
      const code = `<img src="cake.jpg" alt="딸기를 올린 2단 생크림 케이크">`;
      const missing = imgs.filter(i => !i.hasAttribute("alt"));
      const useless = imgs.filter(i => clean(i.getAttribute("alt")) && CAMERA_NAME.test(clean(i.getAttribute("alt"))));
      const empty = imgs.filter(i => i.hasAttribute("alt") && !clean(i.getAttribute("alt")));
      const bad = missing.length + useless.length;
      const sample = missing.concat(useless).slice(0, 3).map(i => cut(clean(i.getAttribute("src")).split(/[?#]/)[0].split("/").pop() || "이름 없는 사진", 40)).join(", ");
      if (bad) return out(bad * 2 >= imgs.length ? FAIL : WARN, `사진 ${imgs.length}장 가운데 ${bad}장에 설명이 없습니다. (${sample})`, "사진에 무엇이 보이는지 짧게 적으세요. 꾸밈용 그림이라면 alt=\"\"처럼 비워 두면 됩니다.", code);
      if (empty.length === imgs.length && imgs.length >= 3) return out(WARN, `사진 ${imgs.length}장의 설명이 모두 비어 있습니다.`, "비워 두는 것은 꾸밈용 그림이라는 뜻입니다. 상품이나 매장 사진에는 설명을 적으세요.", code);
      return out(PASS, `사진 ${imgs.length}장을 모두 확인했습니다.`);
    },

    links(c) {
      const links = [...c.doc.querySelectorAll("a[href]")];
      if (!links.length) return out(WARN, "링크가 하나도 없습니다.", "메뉴, 오시는 길, 예약처럼 다른 페이지로 가는 링크를 넣으세요. 검색 로봇도 링크를 따라 다른 페이지를 찾습니다.", `<a href="/location">오시는 길과 주차</a>`);
      const name = a => clean(a.getAttribute("aria-label")) || clean(a.textContent) || clean([...a.querySelectorAll("img[alt]")].map(i => i.getAttribute("alt")).join(" ")) || clean(a.getAttribute("title"));
      const blank = links.filter(a => !name(a)).length;
      const vague = links.filter(a => VAGUE.test(name(a))).length;
      const code = `<a href="/location">오시는 길과 주차</a>`;
      if (!blank && !vague) return out(PASS, `링크 ${links.length}개의 문구가 모두 구체적입니다.`);
      const parts = [];
      if (blank) parts.push(`글자가 없는 링크 ${blank}개`);
      if (vague) parts.push(`‘여기’, ‘더보기’ 같은 링크 ${vague}개`);
      return out((blank + vague) * 2 >= links.length ? FAIL : WARN, `링크 ${links.length}개 가운데 ${parts.join(", ")}`, "눌렀을 때 나오는 내용을 문구로 쓰세요. 아이콘만 있는 링크에는 aria-label로 이름을 붙입니다.", code);
    },

    share(c) {
      const image = meta(c.doc, "og:image") || meta(c.doc, "og:image:url");
      const have = { 제목: meta(c.doc, "og:title"), 설명: meta(c.doc, "og:description"), 사진: image };
      const missing = Object.keys(have).filter(k => !have[k]);
      const code = `<meta property="og:title" content="${esc(c.title) || "가게 이름"}">\n<meta property="og:description" content="${esc(cut(c.description, 120)) || "가게 소개 한두 문장"}">\n<meta property="og:image" content="https://가게주소.com/share.jpg">`;
      if (missing.length === 3) return out(FAIL, "공유용 정보가 없습니다.", "아래 세 줄을 <head> 안에 넣으세요. 사진은 가게나 대표 상품이 잘 보이는 것으로 고릅니다.", code);
      if (missing.length) return out(WARN, `공유용 ${missing.join(", ")} 정보가 빠졌습니다.`, "빠진 줄을 채우세요.", code);
      if (!isAbsolute(image)) return out(WARN, `사진 주소가 “${cut(image, 70)}”입니다.`, "사진 주소는 https://로 시작하는 전체 주소로 쓰세요.", code);
      return out(PASS, "공유용 제목, 설명, 사진이 모두 있습니다.");
    },

    schema(c) {
      const code = `<script type="application/ld+json">\n{\n  "@context": "https://schema.org",\n  "@type": "LocalBusiness",\n  "name": "가게 이름",\n  "telephone": "+82-2-000-0000",\n  "address": {\n    "@type": "PostalAddress",\n    "addressLocality": "시·구",\n    "streetAddress": "도로명과 번호",\n    "addressCountry": "KR"\n  },\n  "openingHours": "Tu-Su 10:00-20:00"\n}\n</script>`;
      if (c.ld.broken) return out(FAIL, `읽을 수 없는 구조화 데이터가 ${c.ld.broken}개 있습니다.`, "쉼표나 따옴표가 빠졌을 가능성이 큽니다. 아래 모양과 비교해 고치세요.", code);
      const micro = [...c.doc.querySelectorAll('[itemscope][itemtype*="schema.org"]')].map(n => n.getAttribute("itemtype").split("/").pop());
      const types = [...new Set(c.ld.nodes.flatMap(n => [].concat(n["@type"])).concat(micro))].map(String);
      if (!types.length) return out(WARN, "구조화 데이터가 없습니다.", "화면에 실제로 적혀 있는 정보만 옮겨 적으세요. Google은 가게 정보에 이름과 주소를 꼭 넣으라고 안내합니다. 없는 평점이나 후기를 넣으면 안 됩니다.", code);
      return out(PASS, `들어 있는 종류: ${cut(types.join(", "), 90)}. 빠진 칸이 있는지는 Google 리치 결과 테스트에서 확인하세요.`);
    },

    contact(c) {
      const inData = key => c.ld.nodes.some(n => n[key]) || !!c.doc.querySelector(`[itemprop="${key}"]`);
      const have = {
        상호: !!meta(c.doc, "og:site_name") || inData("name") || /상호(명)?\s*[:：]?\s*\S/.test(c.text),
        주소: ADDRESS.test(c.text) || inData("address"),
        전화번호: PHONE.test(c.text) || !!c.doc.querySelector('a[href^="tel:" i]') || inData("telephone")
      };
      const missing = Object.keys(have).filter(k => !have[k]);
      if (!missing.length) return out(PASS, "상호, 주소, 전화번호를 모두 찾았습니다.");
      return out(WARN, `${missing.join(", ")}을(를) 찾지 못했습니다.`, "페이지 맨 아래에 글자로 적으세요. 네이버 플레이스나 Google 비즈니스 프로필에 적은 것과 똑같이 맞추는 것이 좋습니다. 매장이 없는 사이트라면 넘어가도 됩니다.", `<address>\n  가게 이름<br>\n  서울 ○○구 ○○로 00<br>\n  <a href="tel:02-000-0000">02-000-0000</a>\n</address>`);
    },

    viewport(c) {
      const v = meta(c.doc, "viewport").toLowerCase();
      const code = `<meta name="viewport" content="width=device-width, initial-scale=1">`;
      if (!v) return out(FAIL, "휴대폰 화면 설정이 없습니다.", "아래 한 줄을 <head> 안에 넣으세요.", code);
      if (!/width\s*=\s*device-width/.test(v)) return out(FAIL, v, "화면 너비를 휴대폰에 맞추는 width=device-width가 빠졌습니다.", code);
      const max = v.match(/maximum-scale\s*=\s*([\d.]+)/);
      if (/user-scalable\s*=\s*(no|0)/.test(v) || (max && +max[1] < 2)) return out(WARN, v, "손가락으로 확대하지 못하게 막혀 있습니다. 작은 글씨가 불편한 손님을 위해 풀어 두세요.", code);
      return out(PASS, "휴대폰 너비에 맞게 설정되어 있습니다.");
    },

    lang(c) {
      const lang = clean(c.doc.documentElement.getAttribute("lang")).toLowerCase();
      const code = `<html lang="ko">`;
      if (!lang) return out(WARN, "문서 언어가 적혀 있지 않습니다.", "맨 위의 html 태그에 한 단어만 더하면 됩니다.", code);
      const hangul = (c.text.match(/[가-힣]/g) || []).length;
      if (hangul > 50 && hangul > c.text.replace(/\s/g, "").length / 2 && !lang.startsWith("ko"))
        return out(WARN, `본문은 한국어인데 “${cut(lang, 20)}”(으)로 적혀 있습니다.`, "ko로 바꾸세요. 외국어 틀을 가져다 쓴 홈페이지에서 자주 생깁니다.", code);
      return out(PASS, `“${cut(lang, 20)}”(으)로 적혀 있습니다.`);
    }
  };

  /** 점검할 수 없는 입력이면 이유를, 괜찮으면 빈 문자열을 돌려준다. */
  function inputProblem(html) {
    const s = (html || "").trim();
    if (!s) return "페이지 소스를 먼저 붙여 넣으세요.";
    if (/^(https?:\/\/|www\.)\S+$/i.test(s) || /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(s)) return "주소만으로는 아직 점검할 수 없습니다. 그 페이지를 열고 소스를 복사해 붙여 넣으세요.";
    if (!/<[a-z!][^>]*>/i.test(s)) return "HTML이 아닌 글로 보입니다. 화면의 글이 아니라 ‘페이지 소스 보기’에 나온 내용을 붙여 넣으세요.";
    if (s.length > 5_000_000) return "내용이 너무 큽니다. 5MB보다 작은 페이지만 점검할 수 있습니다.";
    return "";
  }

  function run(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const c = { doc, title: clean(doc.title), description: meta(doc, "description"), text: visibleText(doc), ld: readJsonLd(doc) };
    const items = ITEMS.map(item => ({ ...item, ...CHECKS[item.id](c) }));
    const count = s => items.filter(i => i.status === s).length;
    return {
      items,
      title: c.title,
      partial: !/<html[\s>]/i.test(html) || !/<\/?(head|title)[\s>]/i.test(html),
      counts: { pass: count(PASS), warn: count(WARN), fail: count(FAIL) }
    };
  }

  root.SignCheck = { ITEMS, run, inputProblem };
})(typeof window !== "undefined" ? window : globalThis);
