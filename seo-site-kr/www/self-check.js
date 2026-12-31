// 이 사이트의 페이지를 불러와 같은 규칙으로 점검한다. 다른 사이트에는 접속하지 않는다.
(async function () {
  "use strict";
  const { el } = UI, box = document.getElementById("self");
  const pages = [["index.html", "첫 화면"], ...[...document.querySelectorAll("#menu a")].map((a) => [a.getAttribute("href"), a.textContent])];
  try {
    const rows = await Promise.all(pages.map(async ([href, name]) => {
      const res = await fetch(href);
      if (!res.ok) throw new Error(href);
      return [name, PageCheck.analyze(await res.text()).items];
    }));
    const ul = el("ul", "self-list");
    for (const [name, items] of rows) {
      const left = items.filter((i) => i.level !== "ok"), li = el("li");
      li.append(el("strong", "", name), el("span", "", `${items.length}가지 중 ${items.length - left.length}가지 통과`), el("span", "small", left.map((i) => i.title).join(" / ") || "손볼 곳이 없어요"));
      ul.append(li);
    }
    box.replaceChildren(ul);
  } catch {
    box.replaceChildren(el("p", "", "페이지를 불러오지 못해 점검하지 못했어요. 새로고침해 보세요."));
  }
})();
