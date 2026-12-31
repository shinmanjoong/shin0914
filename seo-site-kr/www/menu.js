// 좁은 화면의 메뉴 열고 닫기. 자바스크립트가 꺼져 있으면 메뉴는 항상 펼쳐져 있다.
(function () {
  "use strict";
  document.documentElement.classList.add("js");
  document.addEventListener("DOMContentLoaded", () => {
    const btn = document.querySelector(".menu-btn"), menu = document.getElementById("menu");
    const set = (open) => { btn.setAttribute("aria-expanded", String(open)); menu.classList.toggle("open", open); };
    btn.addEventListener("click", () => set(btn.getAttribute("aria-expanded") !== "true"));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && menu.classList.contains("open")) { set(false); btn.focus(); } });
  });
})();
