// 도구의 계산 부분. 화면과 네트워크를 쓰지 않는다.
(function () {
  "use strict";

  /* 주소 */
  /** 사람이 적은 주소를 정리한다. 공개 사이트 주소가 아니면 null */
  function parseAddress(text) {
    const t = text.trim();
    if (!t || /\s/.test(t) || (/^[a-z][a-z0-9+.-]*:/i.test(t) && !/^https?:\/\//i.test(t) && !/^[^/:]+:\d+(\/|$)/.test(t))) return null;
    let url;
    try { url = new URL(/^https?:\/\//i.test(t) ? t : "https://" + t); } catch { return null; }
    if (url.username || url.password || !/^([a-z0-9-]+\.)+([a-z]{2,}|xn--[a-z0-9-]+)$/i.test(url.hostname)) return null;
    return { host: url.host, path: url.pathname.replace(/\/$/, ""), origin: url.origin };
  }

  /* robots.txt: RFC 9309와 Google 해석 규칙 (가장 길게 맞는 규칙, 길이가 같으면 허용) */
  const enc = (p) => { try { return encodeURI(decodeURI(p)); } catch { return p; } };
  function parseRobots(text) {
    const groups = [], sitemaps = [];
    let group = null, open = false;
    text.replace(/^\uFEFF/, "").split(/\r\n|\r|\n/).forEach((raw, i) => {
      const m = raw.replace(/#.*/, "").match(/^\s*([A-Za-z-]+)\s*:\s*(.*?)\s*$/);
      if (!m) return;
      const key = m[1].toLowerCase(), value = m[2];
      if (key === "user-agent") {
        if (!open) { group = { agents: [], rules: [] }; groups.push(group); open = true; }
        // 이름 뒤의 버전이나 별표는 무시한다: Googlebot/1.2, Googlebot* → googlebot
        group.agents.push(value.startsWith("*") ? "*" : value.toLowerCase().match(/^[a-z_-]*/)[0]);
      } else if (key === "allow" || key === "disallow") {
        open = false;
        if (group && value) group.rules.push({ allow: key === "allow", path: enc(value), line: i + 1, raw: raw.trim() });
      } else if (key === "sitemap") sitemaps.push(value);
    });
    return { groups, sitemaps };
  }
  const matches = (rule, path) => {
    const end = rule.endsWith("$");
    const re = (end ? rule.slice(0, -1) : rule).split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*");
    return new RegExp("^" + re + (end ? "$" : "")).test(path);
  };
  /** 그 로봇이 그 경로를 읽어도 되는지. rule은 결정에 쓰인 줄, own은 로봇 이름을 직접 적었는지 */
  function robotAccess(parsed, agent, path) {
    const pick = (name) => parsed.groups.filter((g) => g.agents.includes(name));
    const mine = pick(agent.toLowerCase()), used = mine.length ? mine : pick("*");
    const p = enc(path.startsWith("/") ? path : "/" + path);
    let best = null;
    for (const r of used.flatMap((g) => g.rules)) {
      if (!matches(r.path, p)) continue;
      if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow && !best.allow)) best = r;
    }
    return { allowed: !best || best.allow, rule: best, own: mine.length > 0 };
  }

  /* 구조화 데이터 */
  const script = (data) => '<script type="application/ld+json">\n' + JSON.stringify(data, null, 2).replace(/</g, "\\u003c") + "\n</" + "script>";
  function businessSchema(f) {
    const data = { "@context": "https://schema.org", "@type": f.type || "LocalBusiness", name: f.name };
    if (f.url) data.url = f.url;
    if (f.image) data.image = f.image;
    if (f.telephone) data.telephone = f.telephone;
    if (f.region || f.locality || f.street || f.postal) {
      data.address = { "@type": "PostalAddress", addressCountry: "KR" };
      if (f.region) data.address.addressRegion = f.region;
      if (f.locality) data.address.addressLocality = f.locality;
      if (f.street) data.address.streetAddress = f.street;
      if (f.postal) data.address.postalCode = f.postal;
    }
    if (f.days?.length && f.opens && f.closes) data.openingHoursSpecification = [{ "@type": "OpeningHoursSpecification", dayOfWeek: f.days, opens: f.opens, closes: f.closes }];
    return script(data);
  }

  /* llms.txt (https://llmstxt.org 의 형식) */
  function llmsTxt({ name, summary, links }) {
    const rows = [], bad = [];
    links.split("\n").forEach((line, i) => {
      if (!line.trim()) return;
      const [title, url, ...rest] = line.split("|").map((s) => s.trim());
      if (!title || !/^https?:\/\/\S+$/.test(url || "")) return bad.push(i + 1);
      rows.push(`- [${title.replace(/[[\]]/g, "")}](${url})${rest.length ? ": " + rest.join(" ") : ""}`);
    });
    const text = [`# ${name}`, summary && `> ${summary}`, rows.length && `## 주요 페이지\n\n${rows.join("\n")}`].filter(Boolean).join("\n\n") + "\n";
    return { text, bad };
  }

  /* hreflang */
  const attr = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  /** rows: [[언어 값, 전체 주소]], fallback: 언어가 맞지 않는 손님에게 보일 주소의 언어 값 */
  function hreflang(rows, fallback) {
    const tags = rows.map(([lang, url]) => `<link rel="alternate" hreflang="${lang}" href="${attr(url)}">`);
    const def = rows.find(([lang]) => lang === fallback);
    if (def) tags.push(`<link rel="alternate" hreflang="x-default" href="${attr(def[1])}">`);
    return tags.join("\n");
  }

  /* 주소로 직접 열어 볼 곳 */
  function places({ host, path, origin }) {
    const site = encodeURIComponent("site:" + host + path);
    return {
      google: "https://www.google.com/search?q=" + site,
      naver: "https://search.naver.com/search.naver?query=" + site,
      robots: origin + "/robots.txt",
      sitemap: origin + "/sitemap.xml",
      speed: "https://pagespeed.web.dev/analysis?url=" + encodeURIComponent(origin + path)
    };
  }

  window.SignTools = { parseAddress, places, parseRobots, robotAccess, businessSchema, llmsTxt, hreflang };
})();
