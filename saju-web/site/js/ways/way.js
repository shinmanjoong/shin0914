// 점술 쪽의 시작점. <main data-way>에 적힌 점술 하나만 불러온다
const way = document.querySelector("[data-way]").dataset.way, fill = document.getElementById("fill"), reading = document.getElementById("reading");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const show = (html, focus = true) => { reading.innerHTML = html; reading.hidden = false; if (focus) { reading.focus({ preventScroll: true }); reading.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth", block: "start" }); } };
const hide = () => { reading.hidden = true; reading.innerHTML = ""; };
const { mount } = await import(`./${way}.js`);
mount({ fill, show, hide });
document.documentElement.dataset.ready = "1";
