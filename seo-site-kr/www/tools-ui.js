// 무료 도구 화면. 페이지에 있는 도구만 켠다. 입력은 브라우저 밖으로 보내지 않는다.
(function () {
  "use strict";
  const { el, fixBox } = UI;
  const $ = (id) => document.getElementById(id);
  const val = (id) => $(id).value.trim();
  const isUrl = (s) => { try { return /^https?:$/.test(new URL(s).protocol); } catch { return false; } };
  /** 폼을 보내면 make()를 실행한다. 문자열을 돌려주면 오류 문구, 요소 배열이면 결과 */
  function wire(form, make) {
    $(form).addEventListener("submit", (e) => {
      e.preventDefault();
      const out = make(), bad = typeof out === "string";
      $("tool-error").textContent = bad ? out : "";
      const box = $("tool-result");
      box.hidden = bad;
      if (bad) return;
      box.replaceChildren(...out);
      box.focus({ preventScroll: true });
      box.scrollIntoView({ block: "nearest" });
    });
  }

  /* robots.txt 검사기 */
  if ($("robots-form")) {
    const BOTS = [
      ["검색과 AI 답변에 나오려면 열어 둘 로봇", [["Googlebot", "구글 검색"], ["Yeti", "네이버 검색"], ["OAI-SearchBot", "챗GPT 검색"], ["Claude-SearchBot", "클로드 검색"], ["PerplexityBot", "퍼플렉시티 검색"]]],
      ["AI 학습과 활용을 고르는 이름", [["GPTBot", "오픈AI 학습"], ["ClaudeBot", "앤트로픽 학습"], ["Google-Extended", "제미나이 학습과 답변 근거"]]],
    ];
    $("robots-sample").addEventListener("click", () => {
      $("robots").value = "User-agent: *\nDisallow: /admin/\n\nUser-agent: GPTBot\nDisallow: /\n\nUser-agent: Yeti\nAllow: /\n\nSitemap: https://example.com/sitemap.xml";
      $("robots-path").value = "/";
      $("robots-form").requestSubmit();
    });
    wire("robots-form", () => {
      const text = $("robots").value, path = val("robots-path") || "/";
      if (/<(!doctype|html)\b/i.test(text)) return "웹페이지 소스예요. 내주소/robots.txt를 열었을 때 나오는 글자를 넣어 주세요.";
      if (text.trim() && !/^\s*(user-agent|sitemap)\s*:/im.test(text)) return "User-agent로 시작하는 줄이 없어요. robots.txt 내용이 맞는지 확인하세요.";
      const parsed = Tools.parseRobots(text), out = [];
      out.push(el("h2", "", `${path} 경로를 이렇게 읽어요`));
      if (!text.trim()) out.push(el("p", "", "내용이 비어 있으면 모든 로봇이 읽을 수 있어요."));
      for (const [heading, bots] of BOTS) {
        const ul = el("ul", "bots");
        for (const [name, use] of bots) {
          const r = Tools.robotAccess(parsed, name, path), li = el("li", r.allowed ? "yes" : "no");
          li.append(el("strong", "", name), el("span", "", use), el("span", "level", r.allowed ? "허용" : "차단"),
            el("span", "why", r.rule ? `${r.rule.line}번째 줄: ${r.rule.raw}` : r.own ? "이 로봇 규칙에 걸리는 줄이 없어요" : "막는 줄이 없어요"));
          ul.append(li);
        }
        out.push(el("h3", "", heading), ul);
      }
      out.push(el("p", "small", parsed.sitemaps.length ? `사이트맵 줄이 있어요: ${parsed.sitemaps.join(", ")}` : "사이트맵 줄은 없어요. 있다면 Sitemap: 전체주소 형식으로 한 줄 적어 두세요."));
      return out;
    });
  }

  /* 구조화 데이터 */
  if ($("schema-form")) wire("schema-form", () => {
    const f = Object.fromEntries(["type", "name", "url", "image", "telephone", "region", "locality", "street", "postal", "opens", "closes"].map((k) => [k, val("s-" + k)]));
    f.days = [...document.querySelectorAll("input[name=day]:checked")].map((i) => i.value);
    if (!f.name) return "가게 이름을 적어 주세요.";
    for (const k of ["url", "image"]) if (f[k] && !isUrl(f[k])) return "주소는 https://부터 모두 적어 주세요.";
    if (f.days.length && !(f.opens && f.closes)) return "요일을 골랐다면 여는 시간과 닫는 시간도 적어 주세요.";
    const missing = [["region", "시와 도"], ["locality", "시, 군, 구"], ["street", "나머지 주소"]].filter(([k]) => !f[k]).map(([, label]) => label);
    return [el("h2", "", "이 코드를 head 안에 넣으세요"), ...(missing.length ? [el("p", "", `주소에서 ${missing.join(", ")} 칸이 비어 있어요. 구글은 가게 주소를 꼭 넣으라고 해요.`)] : []), fixBox(Tools.businessSchema(f)), el("p", "small", "넣은 뒤에는 구글의 리치 결과 테스트에서 오류가 없는지 확인하세요. 페이지에 보이지 않는 정보는 넣지 마세요.")];
  });

  /* llms.txt */
  if ($("llms-form")) wire("llms-form", () => {
    if (!val("l-name")) return "사이트 이름을 적어 주세요.";
    const { text, bad } = Tools.llmsTxt({ name: val("l-name"), summary: val("l-summary"), links: $("l-links").value });
    if (bad.length) return `${bad.join(", ")}번째 줄을 읽을 수 없어요. 이름 | https://주소 | 설명 순서로 적어 주세요.`;
    return [el("h2", "", "llms.txt 내용"), fixBox(text), el("p", "small", "llms.txt라는 이름으로 저장해 사이트 맨 위 폴더에 올리면 돼요.")];
  });

  /* 제목과 설명 미리보기 */
  if ($("preview-form")) {
    const len = (s) => Array.from(s).length;
    const draw = () => {
      for (const [id, max, empty] of [["title", 40, "제목을 적어 보세요"], ["desc", 80, "설명을 적으면 여기에 보여요"]]) {
        const text = val("p-" + id), n = len(text), count = $(`p-${id}-count`);
        count.textContent = n > max ? `${n}자예요. ${n - max}자 줄여 보세요.` : `${n}자 / ${max}자`;
        count.classList.toggle("over", n > max);
        $("card-" + id).textContent = text || empty;
      }
    };
    $("preview-form").addEventListener("submit", (e) => e.preventDefault());
    $("preview-form").addEventListener("input", draw);
    draw();
  }

  /* hreflang */
  if ($("lang-form")) wire("lang-form", () => {
    const rows = [...document.querySelectorAll("[data-lang]")].map((i) => [i.dataset.lang, i.value.trim()]).filter(([, u]) => u);
    if (rows.length < 2) return "두 언어 이상의 주소를 적어 주세요.";
    if (rows.some(([, u]) => !isUrl(u))) return "주소는 https://부터 모두 적어 주세요.";
    return [el("h2", "", "모든 언어 페이지에 똑같이 넣으세요"), fixBox(Tools.hreflang(rows, val("fallback")))];
  });
})();
