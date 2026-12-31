(function () {
  "use strict";
  const { ITEMS, run, inputProblem } = window.SignCheck;
  const $ = s => document.querySelector(s);
  const STATE = { pass: "통과", warn: "주의", fail: "수정 필요" };
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const letters = [...document.querySelectorAll(".sign a")];
  const caption = $("#sign-caption");
  const input = $("#html");
  const problem = $("#problem");
  const result = $("#result");
  const hero = $(".hero");
  let last = null;
  let timers = [];

  function el(tag, props = {}, ...children) {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...children);
    return n;
  }

  /** 간판 글자에 결과를 비춘다. 차례로 켜지는 것은 점검 버튼을 눌렀을 때뿐이다. */
  function light(report, target, step) {
    timers.forEach(clearTimeout);
    timers = [];
    letters.forEach(a => delete a.dataset.state);
    // 켜진 글자가 많을수록 벽에 번지는 빛도 밝아진다
    hero.style.setProperty("--lit", report.counts.pass / report.items.length);
    report.items.forEach((item, i) => {
      const a = letters[i];
      a.href = `#${target}-${item.id}`;
      a.setAttribute("aria-label", `${item.name}: ${STATE[item.status]}`);
      a.title = `${item.name}: ${STATE[item.status]}`;
      const on = () => { a.dataset.state = item.status; };
      if (step && !still) timers.push(setTimeout(on, 150 + i * step)); else on();
    });
  }

  function countLine({ pass, warn, fail }) {
    return `열세 글자 가운데 ${pass}개가 켜졌습니다. 주의 ${warn}개, 수정 필요 ${fail}개입니다.`;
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

  function codeButton(item) {
    const b = el("button", { type: "button", className: "small", textContent: "복사" });
    b.setAttribute("aria-label", `${item.name} 예시 코드 복사`);
    return onCopy(b, () => item.code);
  }

  function row(item) {
    const lamp = el("span", { className: "lamp", textContent: item.letter });
    lamp.dataset.state = item.status;
    lamp.setAttribute("aria-hidden", "true");
    const head = el("summary", {}, lamp,
      el("span", { className: "what" }, el("b", { textContent: item.name }), el("span", { className: "found", textContent: item.found })),
      el("span", { className: `state ${item.status}`, textContent: STATE[item.status] }));
    const body = el("div", { className: "advice" }, el("p", { textContent: item.why }));
    if (item.fix) body.append(el("p", { className: "fix", textContent: item.fix }));
    if (item.code) body.append(el("div", { className: "code" }, el("pre", {}, el("code", { textContent: item.code })), codeButton(item)));
    const d = el("details", { id: `result-${item.id}`, open: item.status === "fail" }, head, body);
    return el("li", {}, d);
  }

  function reportText(report) {
    const todo = report.items.filter(i => i.status !== "pass");
    const lines = [`홈페이지 점검 결과: ${report.title || "제목 없는 페이지"}`, countLine(report.counts), ""];
    for (const i of todo) {
      lines.push(`[${STATE[i.status]}] ${i.name}`, `현재: ${i.found}`, `요청: ${i.fix}`);
      if (i.code) lines.push("예시:", i.code);
      lines.push("");
    }
    if (!todo.length) lines.push("고칠 항목이 없습니다.");
    return lines.join("\n").trim() + "\n";
  }

  /** 점검 창과 점검 결과를 바꿔 보여 준다. */
  function showResult(on) {
    $("#ask").hidden = on;
    $("#done").hidden = !on;
    result.hidden = !on;
  }

  function show(report, isSample) {
    last = report;
    $("#result-title").textContent = report.title || "제목이 없는 페이지";
    $("#result-count").textContent = countLine(report.counts);
    $("#result-partial").hidden = !report.partial;
    $("#result-sample").hidden = !isSample;
    const order = { fail: 0, warn: 1, pass: 2 };
    $("#result-list").replaceChildren(...[...report.items].sort((a, b) => order[a.status] - order[b.status]).map(row));
    showResult(true);
    light(report, "result", 90);
  }

  function check() {
    const message = inputProblem(input.value);
    problem.textContent = message;
    input.toggleAttribute("aria-invalid", !!message);
    if (message) return input.focus();
    show(run(input.value), input.value === window.SAMPLE_HTML);
    // 불이 켜지는 모습을 먼저 보여 준다. 결과는 바로 아래에 이어진다.
    hero.scrollIntoView({ behavior: still ? "auto" : "smooth" });
    $("#result-title").focus({ preventScroll: true });
  }

  $("#form").addEventListener("submit", e => { e.preventDefault(); check(); });
  $("#sample").addEventListener("click", () => { input.value = window.SAMPLE_HTML; check(); });
  $("#file").addEventListener("change", async e => {
    const f = e.target.files[0];
    if (!f) return;
    input.value = await f.text();
    e.target.value = "";
    check();
  });
  input.addEventListener("input", () => { problem.textContent = ""; input.removeAttribute("aria-invalid"); });

  // 간판 글자를 누르면 해당 항목을 펼친다
  letters.forEach(a => a.addEventListener("click", () => {
    const d = document.getElementById(a.getAttribute("href").slice(1));
    if (d && d.tagName === "DETAILS") d.open = true;
  }));
  onCopy($("#report"), () => reportText(last));
  $("#again").addEventListener("click", () => {
    input.value = "";
    showResult(false);
    lightSelf();
    input.focus();
  });

  // 처음에는 이 페이지 자신을 점검한 결과로 간판을 켠다
  const own = run(document.documentElement.outerHTML);
  function lightSelf() { light(own, "item", 0); }
  lightSelf();
  const off = own.items.filter(i => i.status !== "pass").map(i => `‘${i.letter}’(${i.name})`);
  caption.textContent = "글자 하나가 점검 항목 하나입니다. 지금은 이 사이트를 점검한 결과입니다." +
    (off.length ? ` 매장이 없는 사이트라 ${off.join(", ")}만 덜 켜졌습니다.` : "");
})();
