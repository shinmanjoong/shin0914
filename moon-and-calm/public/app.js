(() => {
  const $ = (s) => document.getElementById(s);
  // Library: search and filters. Without JavaScript the full list simply stays visible.
  const items = [...$("items").children], q = $("q"), chips = [...document.querySelectorAll(".chips button")];
  let filter = "all";
  const draw = () => {
    const words = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let n = 0;
    for (const li of items) {
      const ok = (filter === "all" || li.dataset.tags.split(" ").includes(filter)) && words.every((w) => li.dataset.text.includes(w));
      li.hidden = !ok;
      if (ok) n++;
    }
    for (const b of chips) b.setAttribute("aria-pressed", b.dataset.f === filter);
    $("count").textContent = n === items.length ? `${n} free things, one click each` : `Showing ${n} of ${items.length}`;
    $("none").hidden = n > 0;
  };
  $("tools").hidden = false;
  q.addEventListener("input", draw);
  for (const b of chips) b.addEventListener("click", () => { filter = b.dataset.f; draw(); });
  $("reset").addEventListener("click", () => { filter = "all"; q.value = ""; draw(); q.focus(); });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "/" && !ev.ctrlKey && !ev.metaKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) { ev.preventDefault(); q.focus(); }
  });
  draw();

  // Word search: first letter, then last letter.
  const cells = [...$("ws").children], list = [...$("ws-words").children], left = new Set(list.map((l) => l.textContent));
  const at = (r, c) => cells[r * 8 + c];
  let first = null;
  $("ws").addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    if (!first) { first = b; b.classList.add("pick"); return; }
    const a = first; first = null; a.classList.remove("pick");
    if (a === b) return;
    const r = +a.dataset.r, c = +a.dataset.c, dr = b.dataset.r - r, dc = b.dataset.c - c, len = Math.max(Math.abs(dr), Math.abs(dc));
    const line = dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc);
    const path = line ? Array.from({ length: len + 1 }, (_, i) => at(r + (dr / len) * i, c + (dc / len) * i)) : [];
    const text = path.map((x) => x.textContent).join(""), word = [text, [...text].reverse().join("")].find((w) => left.has(w));
    if (!word) { $("ws-status").textContent = "Not a word on the list. Try again."; return; }
    left.delete(word);
    path.forEach((x) => x.classList.add("hit"));
    list.find((l) => l.textContent === word).classList.add("done");
    $("ws-status").textContent = left.size ? `You found ${word}. ${left.size} to go.` : "All five found. The free library has a bigger one to print.";
  });
})();
