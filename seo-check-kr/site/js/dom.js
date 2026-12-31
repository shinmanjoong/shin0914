// 점검 화면과 도구 화면이 함께 쓰는 요소 만들기와 복사 버튼
(function () {
  "use strict";

  function el(tag, props = {}, ...children) {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...children);
    return n;
  }

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch {
      const t = el("textarea", { value: text });
      document.body.append(t);
      t.select();
      const ok = document.execCommand("copy");
      t.remove();
      return ok;
    }
  }

  function onCopy(button, getText) {
    const label = button.textContent;
    button.addEventListener("click", async () => {
      button.textContent = await copy(getText()) ? "복사했습니다" : "복사하지 못했습니다";
      setTimeout(() => { button.textContent = label; }, 1800);
    });
    return button;
  }

  /** 복사 버튼이 달린 코드 상자 */
  function codeBox(code, name) {
    const b = el("button", { type: "button", className: "small", textContent: "복사" });
    b.setAttribute("aria-label", `${name} 복사`);
    return el("div", { className: "code" }, el("pre", {}, el("code", { textContent: code })), onCopy(b, () => code));
  }

  window.SignDom = { el, onCopy, codeBox };
})();
