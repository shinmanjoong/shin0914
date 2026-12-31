// 페이지 소스(HTML 문자열)를 읽어 점검 결과를 만든다. 네트워크를 쓰지 않는다.
// DOMParser로 만든 문서에서는 스크립트가 실행되지 않고 이미지도 내려받지 않는다.
(function () {
  "use strict";
  // 네이버 서치어드바이저 "사이트 간단 체크"의 권장 길이 (2026-12-31 확인)
  const TITLE_MAX = 40, DESC_MAX = 80;
  const VAGUE = /^(home|index|main|untitled|홈|메인|메인 ?페이지|제목 ?없음|새 ?페이지)$/i;
  const clean = (s) => (s || "").replace(/\s+/g, " ").trim();
  const len = (s) => Array.from(s).length;

  function analyze(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const metas = (key) => [...doc.querySelectorAll("meta")].filter((m) => (m.getAttribute("name") || m.getAttribute("property") || "").trim().toLowerCase() === key).map((m) => clean(m.getAttribute("content")));
    const meta = (key) => metas(key)[0] || "";
    const items = [];
    const add = (id, level, title, text, fix) => items.push({ id, level, title, text, fix });

    const blocked = ["robots", "googlebot", "yeti"].filter((n) => /\b(noindex|none)\b/i.test(metas(n).join(","))); // 태그가 여럿이면 막는 쪽이 이긴다
    if (blocked.length) add("index", "block", "검색에서 빠지도록 설정되어 있어요", `${blocked.join(", ")} 메타 태그에 noindex 설정이 있어요. 일부러 숨긴 페이지가 아니라면 이 태그를 지우세요. 다른 항목보다 먼저 고쳐야 해요.`);
    else add("index", "ok", "검색을 막는 태그가 없어요", "소스에 noindex 설정이 보이지 않아요. robots.txt나 서버 설정으로 막은 것은 소스에 나오지 않으니 따로 확인하세요.");

    // svg 안의 <title>은 페이지 제목이 아니다
    const title = clean(doc.querySelector("head > title")?.textContent);
    const titleFix = "<title>가게 이름 | 동네와 대표 상품</title>";
    if (!title) add("title", "fix", "페이지 제목이 없어요", "검색 결과에서 가장 크게 보이는 줄이에요. 가게 이름과 무엇을 파는지 적으세요.", titleFix);
    else if (VAGUE.test(title)) add("title", "fix", "제목만 봐서는 어떤 가게인지 알 수 없어요", `지금 제목은 “${title}”이에요. 가게 이름과 대표 상품을 넣으세요.`, titleFix);
    else if (len(title) > TITLE_MAX) add("title", "look", "제목이 길어요", `지금 ${len(title)}자예요. 네이버는 ${TITLE_MAX}자 이내를 권장해요. 뒤가 잘릴 수 있으니 중요한 말을 앞에 두고 줄이세요.`, titleFix);
    else add("title", "ok", "제목이 있어요", `${len(title)}자예요. 다른 페이지와 겹치지 않는지도 확인하세요.`);

    const desc = meta("description");
    const descFix = '<meta name="description" content="무엇을 파는 어떤 가게인지 한두 문장으로 적으세요.">';
    if (!desc) add("desc", "fix", "페이지 설명이 없어요", "검색 결과의 제목 아래에 쓰일 수 있는 소개 문장이에요. 없으면 본문 일부가 대신 나올 수 있어요.", descFix);
    else if (len(desc) > DESC_MAX) add("desc", "look", "페이지 설명이 길어요", `지금 ${len(desc)}자예요. 네이버는 ${DESC_MAX}자 이내를 권장해요. 뒤가 잘릴 수 있어요.`, descFix);
    else if (desc === title) add("desc", "fix", "설명이 제목과 똑같아요", "제목에 못 담은 내용을 한두 문장으로 적으세요.", descFix);
    else add("desc", "ok", "페이지 설명이 있어요", `${len(desc)}자예요.`);

    const h1 = doc.querySelectorAll("h1").length;
    if (h1 === 1) add("h1", "ok", "본문의 큰 제목이 하나 있어요", "로봇이 페이지의 주제를 알아보기 좋아요.");
    else if (!h1) add("h1", "fix", "본문에 큰 제목(h1)이 없어요", "이 페이지가 무엇에 관한 것인지 알려 주는 제목을 하나 넣으세요.", "<h1>이 페이지의 주제</h1>");
    else add("h1", "fix", `큰 제목(h1)이 ${h1}개예요`, "네이버는 여러 개면 구조를 이해하기 어렵다고 안내해요. 대표 제목 하나만 h1로 두고 나머지는 h2로 바꾸세요.");

    const imgs = [...doc.querySelectorAll("img")];
    const noAlt = imgs.filter((i) => !i.hasAttribute("alt")).length;
    if (noAlt) add("alt", "fix", `사진 ${imgs.length}장 중 ${noAlt}장에 설명이 없어요`, "로봇과 화면 낭독기는 사진 대신 이 설명을 읽어요. 사진에 보이는 것을 짧게 적고, 꾸밈용 그림이라면 alt를 빈칸으로 두세요.", '<img src="사진 주소" alt="사진에 보이는 것">');
    else add("alt", "ok", imgs.length ? "사진마다 설명 칸이 있어요" : "확인할 사진이 없어요", imgs.length ? "내용이 사진과 맞는지는 직접 확인하세요." : "소스에 사진 태그가 없어요.");

    // 본문 글자: 스크립트로 나중에 그리는 페이지는 소스에 글자가 거의 없다
    const body = doc.body.cloneNode(true);
    body.querySelectorAll("script,style,noscript,template,svg").forEach((n) => n.remove());
    const chars = len(clean(body.textContent));
    if (chars < 200) add("text", "look", "소스에 읽을 글자가 거의 없어요", `본문 글자가 ${chars}자예요. 200자는 약도가 정한 기준이에요. 가게 정보를 그림으로 넣었거나 화면을 스크립트로 그리는 페이지일 수 있어요. 이름, 주소, 영업시간, 상품은 글자로 적으세요.`);
    else add("text", "ok", "본문을 글자로 읽을 수 있어요", `본문 글자가 약 ${chars.toLocaleString("ko-KR")}자예요.`);

    if (!/width\s*=\s*device-width/i.test(meta("viewport"))) add("viewport", "fix", "휴대폰 화면 설정이 없어요", "휴대폰에서 글자가 아주 작게 보일 수 있어요. head 안에 넣으세요.", '<meta name="viewport" content="width=device-width, initial-scale=1">');
    else add("viewport", "ok", "휴대폰 화면 설정이 있어요", "화면 폭에 맞춰 보이도록 되어 있어요.");

    const lang = clean(doc.documentElement.getAttribute("lang"));
    if (!lang) add("lang", "look", "페이지 언어가 적혀 있지 않아요", "번역 기능과 화면 낭독기가 언어를 알아보게 해 줘요. 한국어 페이지라면 이렇게 적으세요.", '<html lang="ko">');
    else add("lang", "ok", "페이지 언어가 적혀 있어요", `언어 값은 ${lang}이에요.`);

    const ogMissing = [["og:title", "제목"], ["og:description", "설명"], ["og:image", "대표 이미지"]].filter(([k]) => !meta(k));
    if (ogMissing.length) add("og", "look", `공유할 때 보일 ${ogMissing.map((o) => o[1]).join(", ")} 정보가 없어요`, "링크를 메신저나 SNS로 보낼 때 쓰이는 정보예요. 네이버는 검색에도 활용할 수 있다고 안내해요.",
      ogMissing.map(([k, label]) => `<meta property="${k}" content="${k === "og:image" ? "https://내주소/대표이미지.jpg" : label}">`).join("\n"));
    else add("og", "ok", "공유용 정보가 있어요", "제목, 설명, 대표 이미지가 모두 있어요.");

    const ld = [...doc.querySelectorAll("script")].filter((s) => (s.getAttribute("type") || "").trim().toLowerCase() === "application/ld+json");
    const broken = ld.filter((s) => { try { JSON.parse(s.textContent); return false; } catch { return true; } }).length;
    if (broken) add("ld", "fix", "구조화 데이터에 오류가 있어요", `${ld.length}개 중 ${broken}개를 읽을 수 없어요. 쉼표나 따옴표가 빠졌는지 확인하세요.`);
    else if (!ld.length) add("ld", "look", "구조화 데이터가 없어요", "필수는 아니에요. 가게 이름, 주소, 전화번호를 로봇이 헷갈리지 않게 알려 주는 방법이에요. 구글은 이름과 주소를 꼭 넣으라고 해요. 실제 정보로 바꿔 넣으세요.",
      '<script type="application/ld+json">\n{\n  "@context": "https://schema.org",\n  "@type": "LocalBusiness",\n  "name": "가게 이름",\n  "address": {\n    "@type": "PostalAddress",\n    "addressCountry": "KR",\n    "addressRegion": "시와 도",\n    "addressLocality": "시, 군, 구",\n    "streetAddress": "나머지 주소"\n  },\n  "telephone": "+82-2-000-0000",\n  "url": "https://내주소"\n}\n</script>');
    else {
      const types = new Set();
      const collect = (v) => {
        if (Array.isArray(v)) return v.forEach(collect);
        if (!v || typeof v !== "object") return;
        [v["@type"]].flat().forEach((t) => { if (typeof t === "string") types.add(t); });
        collect(v["@graph"]);
      };
      ld.forEach((s) => collect(JSON.parse(s.textContent)));
      add("ld", "ok", "구조화 데이터가 있어요", `${types.size ? `적힌 종류는 ${[...types].slice(0, 5).join(", ")}예요. ` : ""}코드를 읽을 수 있는지만 확인했어요. 빠진 항목이 있는지는 구글의 리치 결과 테스트에서 확인하세요.`);
    }

    const order = { block: 0, fix: 1, look: 2, ok: 3 };
    items.sort((a, b) => order[a.level] - order[b.level]);
    const canonical = clean(doc.querySelector('link[rel~="canonical"]')?.getAttribute("href")) || meta("og:url");
    let host = "";
    try { host = new URL(canonical).host; } catch { /* 주소가 없거나 상대 주소 */ }
    return { items, preview: { title, desc, host } };
  }

  /** 붙여 넣은 내용이 점검할 수 있는 HTML인지 확인하고, 아니면 안내 문구를 돌려준다. */
  function problem(text) {
    const t = text.trim();
    if (!t) return "페이지 소스를 붙여 넣은 뒤 눌러 주세요.";
    if (/^(https?:\/\/|www\.)\S+$/i.test(t) || /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(t)) return "주소만으로는 페이지 내용을 읽을 수 없어요. 그 페이지를 열고 Ctrl+U를 눌러 나온 내용을 붙여 넣으세요.";
    if (!/<(!doctype|html|head|title|meta|body)\b/i.test(t)) return "페이지 소스로 보이지 않아요. <html>이나 <head>가 들어 있는 전체 내용을 복사했는지 확인하세요.";
    return "";
  }

  /** 파일 바이트를 글자로 바꾼다. 오래된 한국어 사이트의 EUC-KR도 읽는다. */
  function decode(buffer) {
    const head = new TextDecoder("latin1").decode(buffer.slice(0, 4096));
    const euc = /charset\s*=\s*["']?\s*(euc-kr|ks_c_5601-1987|cp949)/i.test(head);
    return new TextDecoder(euc ? "euc-kr" : "utf-8").decode(buffer);
  }

  window.PageCheck = { analyze, problem, decode };
})();
