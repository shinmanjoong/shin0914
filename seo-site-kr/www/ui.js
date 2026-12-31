// 여러 페이지가 함께 쓰는 화면 조각: 점검 결과, 코드 상자, 예시 페이지
(function () {
  "use strict";
  const LEVEL = { block: "막힘", fix: "고치기", look: "살펴보기", ok: "좋아요" };

  // 지어낸 가게의 예시 페이지. 실제 가게가 아니다.
  const SAMPLE = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>홈</title>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta property="og:title" content="예시 비누 가게">
</head>
<body>
  <h1>예시 비누 가게</h1>
  <img src="soap1.jpg">
  <img src="soap2.jpg">
  <img src="shop.jpg" alt="나무 선반에 비누가 놓인 가게 안">
  <p>작은 작업실에서 비누를 만들어요. 선물 상자로도 포장해 드려요.</p>
</body>
</html>`;

  // 붙여 넣은 내용은 모두 textContent로만 넣는다 (HTML로 해석하지 않는다)
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /** 코드와 복사 버튼 */
  function fixBox(code) {
    const box = el("div", "code");
    const pre = el("pre");
    pre.tabIndex = 0;
    pre.append(el("code", "", code));
    const btn = el("button", "copy", "코드 복사");
    btn.type = "button";
    btn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(code);
        btn.textContent = "복사했어요";
      } catch {
        getSelection().selectAllChildren(pre);
        btn.textContent = "선택했어요. 직접 복사하세요";
      }
      setTimeout(() => { btn.textContent = "코드 복사"; }, 2500);
    });
    box.append(pre, btn);
    return box;
  }

  function row(item) {
    const li = el("li", "item " + item.level);
    const body = el("div");
    body.append(el("h4", "", item.title), el("p", "", item.text));
    if (item.fix) body.append(fixBox(item.fix));
    li.append(el("span", "level", LEVEL[item.level]), body);
    return li;
  }

  /** 점검 결과를 box 안에 그린다. */
  function showReport(box, report, isSample) {
    const todo = report.items.filter((i) => i.level !== "ok");
    const ok = report.items.filter((i) => i.level === "ok");
    const head = el("div", "sheet-head"), main = el("div", "sheet-body"), tally = el("ul", "tally"), sheet = el("div", "sheet");
    head.append(el("h3", "", (isSample ? "예시 결과: " : "") + (todo.length ? `손볼 곳이 ${todo.length}가지 있어요` : "확인한 항목에서는 손볼 곳이 없어요")), tally);
    for (const [level, label] of Object.entries(LEVEL)) {
      const n = report.items.filter((i) => i.level === level).length;
      if (n) tally.append(el("li", "level " + level, `${label} ${n}`));
    }

    const { title, desc, host } = report.preview;
    const fig = el("figure", "preview");
    const card = el("div", "preview-card");
    card.append(el("span", "p-host", host || "내 사이트 주소"), el("span", "p-title", title || "(제목 없음)"), el("span", "p-desc", desc || "(설명이 없어 검색 엔진이 본문에서 골라요)"));
    fig.append(el("figcaption", "", "검색 결과에 이렇게 보일 수 있어요. 실제 모습은 검색 엔진이 정해요."), card);
    main.append(fig);

    if (todo.length) {
      const ul = el("ul", "items");
      ul.append(...todo.map(row));
      main.append(ul);
    }
    if (ok.length) {
      const d = el("details", "passed");
      const ul = el("ul", "items");
      ul.append(...ok.map(row));
      d.append(el("summary", "", `잘된 곳 ${ok.length}가지 보기`), ul);
      d.open = !todo.length;
      main.append(d);
    }
    sheet.append(head, main);
    box.replaceChildren(sheet);
  }

  window.UI = { el, fixBox, showReport, SAMPLE };
})();
