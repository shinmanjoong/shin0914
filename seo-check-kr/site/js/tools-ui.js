// 도구 화면. 페이지에 있는 도구만 켠다. 입력은 브라우저 밖으로 보내지 않는다.
(function () {
  "use strict";
  const { el, codeBox } = window.SignDom;
  const T = window.SignTools;
  const $ = id => document.getElementById(id);
  const val = id => $(id).value.trim();
  const text = (tag, textContent, className = "") => el(tag, { textContent, className });
  const isUrl = s => { try { return /^https?:$/.test(new URL(s).protocol); } catch { return false; } };

  /** 폼을 보내면 make()를 실행한다. [입력 칸, 문구]를 돌려주면 오류, { show }면 결과 */
  function wire(id, make) {
    const form = $(id);
    if (!form) return;
    const problem = $("problem"), result = $("tool-result");
    const clear = () => { problem.textContent = ""; form.querySelectorAll("[aria-invalid]").forEach(n => n.removeAttribute("aria-invalid")); };
    form.addEventListener("input", clear);
    form.addEventListener("submit", e => {
      e.preventDefault();
      clear();
      const out = make();
      result.hidden = !out.show;
      if (!out.show) {
        const [field, message] = out;
        problem.textContent = message;
        field.setAttribute("aria-invalid", "true");
        field.focus();
        return;
      }
      result.replaceChildren(...out.show);
      result.focus({ preventScroll: true });
      result.scrollIntoView({ block: "nearest" });
    });
  }

  /* 주소로 확인할 곳 */
  wire("lookup-form", () => {
    const site = T.parseAddress($("address").value);
    if (!site) return [$("address"), "주소를 알아볼 수 없습니다. example.com처럼 적어 주세요."];
    const to = T.places(site);
    const rows = [
      ["Google에 나오는지", "페이지가 하나라도 보이면 Google이 알고 있는 것입니다. 보이지 않아도 빠졌다고 단정할 수는 없으니 Search Console에서 확인하세요.", to.google, "Google에서 보기"],
      ["네이버에 나오는지", "같은 방법으로 찾아봅니다. 정확한 상태는 서치어드바이저에 등록하면 볼 수 있습니다.", to.naver, "네이버에서 보기"],
      ["로봇을 막고 있는지", "Disallow: / 라는 줄이 있으면 내용을 복사해 robots.txt 검사기에 넣어 보세요.", to.robots, "robots.txt 열기"],
      ["페이지 목록이 있는지", "사이트맵이 열리면 네이버와 Google에 제출할 수 있습니다. 다른 주소를 쓰는 곳도 있습니다.", to.sitemap, "사이트맵 열기"],
      ["휴대폰에서 빠른지", "Google의 속도 측정 도구로 이동합니다. 결과가 나오기까지 조금 걸립니다.", to.speed, "속도 재 보기"]
    ];
    return { show: [text("h2", "직접 열어 볼 다섯 곳"), text("p", "새 창에서 열립니다. 간판불이 대신 읽은 결과가 아니라 눈으로 확인하는 곳입니다."),
      el("ul", { className: "rows" }, ...rows.map(([name, why, href, label]) =>
        el("li", {}, text("b", name), el("a", { href, target: "_blank", rel: "noopener noreferrer", textContent: label }), text("span", why, "found"))))] };
  });

  /* robots.txt 검사기 */
  const BOTS = [
    ["검색과 AI 답변에 나오려면 열어 둘 로봇", [["Googlebot", "Google 검색"], ["Yeti", "네이버 검색"], ["OAI-SearchBot", "ChatGPT 검색"], ["Claude-SearchBot", "Claude 검색"], ["PerplexityBot", "Perplexity 검색"]]],
    ["AI 학습과 활용을 고르는 이름", [["GPTBot", "OpenAI 학습"], ["ClaudeBot", "Anthropic 학습"], ["Google-Extended", "Gemini 학습과 답변 근거"]]]
  ];
  wire("robots-form", () => {
    const source = $("robots").value, path = val("robots-path") || "/";
    if (/<(!doctype|html)\b/i.test(source)) return [$("robots"), "웹페이지 소스입니다. 우리 가게 주소 뒤에 /robots.txt를 붙여 열었을 때 나오는 글자를 넣어 주세요."];
    if (source.trim() && !/^\s*(user-agent|sitemap)\s*:/im.test(source)) return [$("robots"), "User-agent로 시작하는 줄이 없습니다. robots.txt 내용이 맞는지 확인하세요."];
    const parsed = T.parseRobots(source);
    const show = [text("h2", `${path} 경로를 이렇게 읽습니다`)];
    if (!source.trim()) show.push(text("p", "내용이 비어 있으면 모든 로봇이 읽을 수 있습니다."));
    for (const [heading, bots] of BOTS) {
      show.push(text("h3", heading), el("ul", { className: "rows" }, ...bots.map(([name, use]) => {
        const r = T.robotAccess(parsed, name, path);
        const why = r.rule ? `${r.rule.line}번째 줄: ${r.rule.raw}` : r.own ? "이 로봇 규칙에 걸리는 줄이 없습니다" : "막는 줄이 없습니다";
        return el("li", {}, text("b", name), text("span", r.allowed ? "허용" : "차단", `state ${r.allowed ? "pass" : "fail"}`), text("span", `${use}. ${why}`, "found"));
      })));
    }
    show.push(text("p", parsed.sitemaps.length ? `사이트맵 줄이 있습니다: ${parsed.sitemaps.join(", ")}` : "사이트맵 줄은 없습니다. 사이트맵이 있다면 ‘Sitemap: 전체 주소’ 모양으로 한 줄 적어 두세요.", "quiet"));
    return { show };
  });
  $("robots-sample")?.addEventListener("click", () => {
    $("robots").value = "User-agent: *\nDisallow: /admin/\n\nUser-agent: GPTBot\nDisallow: /\n\nUser-agent: Yeti\nAllow: /\n\nSitemap: https://example.com/sitemap.xml";
    $("robots-path").value = "/";
    $("robots-form").requestSubmit();
  });

  /* 구조화 데이터 만들기 */
  wire("schema-form", () => {
    const f = Object.fromEntries(["type", "name", "url", "image", "telephone", "region", "locality", "street", "postal", "opens", "closes"].map(k => [k, val("s-" + k)]));
    f.days = [...document.querySelectorAll("input[name=day]:checked")].map(i => i.value);
    if (!f.name) return [$("s-name"), "가게 이름을 적어 주세요."];
    for (const k of ["url", "image"]) if (f[k] && !isUrl(f[k])) return [$("s-" + k), "주소는 https://부터 모두 적어 주세요."];
    if (f.days.length && !(f.opens && f.closes)) return [$(f.opens ? "s-closes" : "s-opens"), "요일을 골랐다면 여는 시간과 닫는 시간도 적어 주세요."];
    if (!f.days.length && (f.opens || f.closes)) return [document.querySelector("input[name=day]"), "시간을 적었다면 여는 요일도 골라 주세요."];
    const missing = [["region", "시와 도"], ["locality", "시, 군, 구"], ["street", "나머지 주소"]].filter(([k]) => !f[k]).map(([, label]) => label);
    const show = [text("h2", "이 코드를 head 안에 넣으세요")];
    if (missing.length) show.push(text("p", `주소에서 ${missing.join(", ")} 칸이 비어 있습니다. Google은 가게 주소를 꼭 넣으라고 안내합니다.`));
    show.push(codeBox(T.businessSchema(f), "구조화 데이터"),
      el("p", {}, "넣은 뒤에는 ", el("a", { href: "https://search.google.com/test/rich-results", textContent: "Google 리치 결과 테스트" }), "에서 오류가 없는지 확인하세요. 페이지에 보이지 않는 정보는 넣지 마세요."));
    return { show };
  });

  /* llms.txt 만들기 */
  wire("llms-form", () => {
    if (!val("l-name")) return [$("l-name"), "사이트 이름을 적어 주세요."];
    const { text: body, bad } = T.llmsTxt({ name: val("l-name"), summary: val("l-summary"), links: $("l-links").value });
    if (bad.length) return [$("l-links"), `${bad.join(", ")}번째 줄을 읽을 수 없습니다. 이름 | https://주소 | 설명 순서로 적어 주세요.`];
    return { show: [text("h2", "llms.txt 내용"), codeBox(body, "llms.txt 내용"), text("p", "llms.txt라는 이름으로 저장해 사이트 맨 위 폴더에 올리면 됩니다.")] };
  });

  /* 언어 표시 코드 만들기 */
  wire("lang-form", () => {
    const inputs = [...document.querySelectorAll("[data-lang]")].filter(i => i.value.trim());
    if (inputs.length < 2) return [document.querySelector("[data-lang]"), "두 언어 이상의 주소를 적어 주세요."];
    const wrong = inputs.find(i => !isUrl(i.value.trim()));
    if (wrong) return [wrong, "주소는 https://부터 모두 적어 주세요."];
    return { show: [text("h2", "모든 언어 페이지에 똑같이 넣으세요"), codeBox(T.hreflang(inputs.map(i => [i.dataset.lang, i.value.trim()]), val("fallback")), "언어 표시 코드")] };
  });

  /* 제목과 설명 미리 보기 */
  if ($("preview-form")) {
    const draw = () => {
      for (const [id, max, empty] of [["title", 40, "제목을 적어 보세요"], ["desc", 80, "설명을 적으면 여기에 보입니다"]]) {
        const s = val("p-" + id), n = Array.from(s).length, count = $(`p-${id}-count`);
        count.textContent = n > max ? `${n}자입니다. ${n - max}자 줄여 보세요.` : `${n}자 / ${max}자`;
        count.classList.toggle("over", n > max);
        $("card-" + id).textContent = s || empty;
      }
    };
    $("preview-form").addEventListener("submit", e => e.preventDefault());
    $("preview-form").addEventListener("input", draw);
    draw();
  }
})();
