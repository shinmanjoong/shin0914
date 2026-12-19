/* Fortune · Tarot · Lotto — app logic (no network, no dependencies). */
"use strict";

const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// ---------- storage ----------
const K_PROFILE = "fortune-en.profile.v1";
const K_SAVED = "fortune-en.saved.v1";
const MAX_SAVED = 50;

function readJson(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}
function loadProfile() {
  const p = readJson(K_PROFILE, {}) || {};
  return {
    birth: typeof p.birth === "string" && parseDate(p.birth) ? p.birth : "",
    name: typeof p.name === "string" ? p.name.slice(0, 40) : "",
  };
}
const STORAGE_ERROR = "Could not save on this device. Storage may be full or turned off.";
/** Writes to localStorage; false when the browser refuses (quota full, private mode, storage disabled). */
function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
function saveProfile(p) {
  return writeJson(K_PROFILE, p);
}
function loadSaved() {
  const list = readJson(K_SAVED, []);
  return Array.isArray(list) ? list.filter((x) => x && typeof x.game === "string" && Array.isArray(x.lines)) : [];
}
function storeSaved(list) {
  return writeJson(K_SAVED, list.slice(0, MAX_SAVED));
}

// ---------- dates ----------
/** "YYYY-MM-DD" -> {y, m, d} or null */
function parseDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || "");
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  if (y < 1900 || y > 2099) return null;
  return { y, m: mo, d };
}
function todayParts(now = new Date()) {
  return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
}
const isoOf = (p) => `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
const mod = (a, n) => ((a % n) + n) % n;

/** Julian Day Number of a Gregorian date. */
function jdn(p) {
  return Math.floor(Date.UTC(p.y, p.m - 1, p.d) / 86400000) + 2440588;
}

// ---------- Saju ----------
function pillar(index60) {
  return { index: index60, stem: STEMS[index60 % 10], branch: BRANCHES[index60 % 12], stemIdx: index60 % 10, branchIdx: index60 % 12 };
}
/** Day pillar: exact (2000-01-01 is 무오, index 54). */
function dayPillar(p) {
  return pillar(mod(jdn(p) + 49, 60));
}
/** Day of month m (1–12) of year y on which that month's solar term begins. */
function termDay(y, m) {
  return TERM_BASE[m - 1] + +TERM_OFFSETS[(y - 1900) * 12 + (m - 1)];
}
/** Solar month index (0 = Tiger month from 입춘 in February … 10 = Rat from 대설, 11 = Ox from 소한) and the Saju year. */
function solarMonth(p) {
  const started = p.d >= termDay(p.y, p.m); // has this calendar month's solar term begun?
  const idx = mod(p.m - 2 - (started ? 0 : 1), 12);
  const sajuYear = p.m === 1 || (p.m === 2 && !started) ? p.y - 1 : p.y;
  return { idx, sajuYear };
}
function yearPillar(p) {
  return pillar(mod(solarMonth(p).sajuYear - 4, 60)); // 1984 = 갑자
}
function monthPillar(p) {
  const { idx } = solarMonth(p);
  const yStem = yearPillar(p).stemIdx;
  const stem = mod((yStem % 5) * 2 + 2 + idx, 10); // Tiger month stem follows the year stem
  const branch = mod(2 + idx, 12); // Tiger = branch 2
  // find the 60-cycle index with this stem and branch
  for (let i = 0; i < 60; i++) if (i % 10 === stem && i % 12 === branch) return pillar(i);
  return pillar(0);
}
function chart(birth) {
  const year = yearPillar(birth), month = monthPillar(birth), day = dayPillar(birth);
  const counts = Object.fromEntries(ELEMENTS.map((e) => [e, 0]));
  for (const pl of [year, month, day]) {
    counts[pl.stem.element]++;
    counts[pl.branch.element]++;
  }
  return { year, month, day, counts, dayMaster: day.stem };
}

const GENERATES = { Wood: "Fire", Fire: "Earth", Earth: "Metal", Metal: "Water", Water: "Wood" };
const CONTROLS = { Wood: "Earth", Earth: "Water", Water: "Fire", Fire: "Metal", Metal: "Wood" };
const parentOf = (e) => ELEMENTS.find((x) => GENERATES[x] === e);

/** How today's element relates to the Day Master. */
function relation(dm, today) {
  if (dm === today) return "companion";
  if (GENERATES[today] === dm) return "resource";
  if (GENERATES[dm] === today) return "output";
  if (CONTROLS[dm] === today) return "wealth";
  return "officer";
}

function westernSign(p) {
  const md = p.m * 100 + p.d;
  let sign = WESTERN_SIGNS[0];
  for (const s of WESTERN_SIGNS) if (md >= s[2] * 100 + s[3]) sign = s;
  if (md >= 1222) sign = WESTERN_SIGNS[0];
  return { name: sign[0], symbol: sign[1] };
}

// ---------- randomness ----------
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Unbiased crypto random in [0, 1). */
function cryptoRandom() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] / 4294967296;
}
const randInt = (rng, n) => Math.floor(rng() * n); // 0..n-1

// ---------- daily reading ----------
function dailyReading(birth, today) {
  const c = chart(birth);
  const t = dayPillar(today);
  const rel = relation(c.dayMaster.element, t.stem.element);
  const R = RELATIONS[rel];
  const rng = seeded(hashStr(`${isoOf(birth)}|${isoOf(today)}|daily`));
  const jitter = () => randInt(rng, 17) - 8;
  const clamp = (v) => Math.max(35, Math.min(99, v));
  const scores = {
    overall: clamp(R.base + jitter()),
    love: clamp(R.base + jitter() + (rel === "output" ? 4 : 0)),
    money: clamp(R.base + jitter() + (rel === "wealth" ? 6 : 0)),
    work: clamp(R.base + jitter() + (rel === "officer" ? 6 : 0)),
    health: clamp(R.base + jitter() + (rel === "resource" ? 4 : 0)),
  };
  const lucky = ELEMENT_INFO[parentOf(c.dayMaster.element)]; // the element that feeds your Day Master
  const luckyNumber = lucky.numbers[randInt(rng, 2)] + 10 * randInt(rng, 3);
  return { chart: c, todayPillar: t, rel, R, scores, lucky, luckyNumber };
}

/** CSP forbids inline style attributes, so set CSS variables through the CSSOM after rendering. */
function applyVars(root) {
  root.querySelectorAll("[data-w]").forEach((el) => el.style.setProperty("--w", `${el.dataset.w}%`));
  root.querySelectorAll("[data-p]").forEach((el) => el.style.setProperty("--p", el.dataset.p));
  root.querySelectorAll("[data-c]").forEach((el) => el.style.setProperty("--c", el.dataset.c));
  root.querySelectorAll("[data-i]").forEach((el) => el.style.setProperty("--i", el.dataset.i));
}

// ---------- state & navigation ----------
let tab = "today";
const TITLES = { today: "Today's Fortune", tarot: "Tarot", lotto: "US Lotto Picks", me: "Me" };

function go(next) {
  tab = next;
  for (const t of Object.keys(TITLES)) $(`view-${t}`).hidden = t !== tab;
  document.querySelectorAll(".tab").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === tab);
    if (b.dataset.tab === tab) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
  $("title").textContent = TITLES[tab];
  $("btn-back").hidden = tab === "today";
  if (tab === "today") renderToday();
  if (tab === "me") renderMe();
  if (tab === "lotto") renderSaved();
  window.scrollTo(0, 0);
}

let toastTimer = 0;
function toast(msg, isError = false) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.toggle("error", isError);
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), isError ? 5000 : 2200);
}

// ---------- Today view ----------
function pillarHtml(label, pl) {
  return `<div class="pillar">
    <div class="pl-label">${label}</div>
    <div class="pl-char el-${pl.stem.element}" title="${esc(pl.stem.rom)}">${pl.stem.hanja}<small>${esc(pl.stem.rom)}</small></div>
    <div class="pl-char el-${pl.branch.element}" title="${esc(pl.branch.rom)}">${pl.branch.hanja}<small>${esc(pl.branch.rom)}</small></div>
  </div>`;
}

function meter(label, v) {
  return `<div class="meter"><span>${label}</span><div class="bar" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}" aria-label="${label}"><i data-w="${v}"></i></div><b>${v}</b></div>`;
}

function renderToday() {
  const prof = loadProfile();
  const birth = parseDate(prof.birth);
  $("today-setup").hidden = !!birth;
  if (!birth) {
    $("today-content").innerHTML = "";
    return;
  }
  const today = todayParts();
  const r = dailyReading(birth, today);
  const sign = westernSign(birth);
  const dm = r.chart.dayMaster;
  const animal = r.chart.year.branch;
  const dateLabel = new Date(today.y, today.m - 1, today.d).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  $("today-content").innerHTML = `
    <div class="card hero">
      <div class="hero-date">${esc(dateLabel)}</div>
      <div class="hero-greet">${prof.name ? `${esc(prof.name)}, today` : "Today"} is ${/^[AEIOU]/.test(r.R.name) ? "an" : "a"} <b>${esc(r.R.name)}</b></div>
      <div class="score-ring" data-p="${r.scores.overall}"><b>${r.scores.overall}</b><span>overall</span></div>
      <p class="hero-text">${esc(r.R.overall)}</p>
      <div class="tags">
        <span class="tag">${animal.emoji} ${esc(animal.animal)} year</span>
        <span class="tag">${sign.symbol} ${esc(sign.name)}</span>
        <span class="tag el-${dm.element}-bg">${ELEMENT_INFO[dm.element].emoji} ${dm.yang ? "Yang" : "Yin"} ${esc(dm.element)}</span>
      </div>
    </div>
    <div class="card">
      <div class="card-title">Your day in detail</div>
      ${meter("Love", r.scores.love)}<p class="detail">${esc(r.R.love)}</p>
      ${meter("Money", r.scores.money)}<p class="detail">${esc(r.R.money)}</p>
      ${meter("Work", r.scores.work)}<p class="detail">${esc(r.R.work)}</p>
      ${meter("Health", r.scores.health)}<p class="detail">${esc(r.R.health)}</p>
    </div>
    <div class="card">
      <div class="card-title">Today's luck</div>
      <div class="lucky-grid">
        <div><span>Color</span><b><i class="swatch" data-c="${r.lucky.hex}"></i>${esc(r.lucky.color)}</b></div>
        <div><span>Number</span><b>${r.luckyNumber}</b></div>
        <div><span>Direction</span><b>${esc(r.lucky.direction)}</b></div>
      </div>
      <p class="tip">💡 ${esc(r.R.tip)}</p>
    </div>
    <div class="card">
      <div class="card-title">Why today feels this way</div>
      <p class="hint">Your Day Master is <b>${esc(dm.rom)} (${dm.hanja}), ${dm.yang ? "Yang" : "Yin"} ${esc(dm.element)}</b> — ${esc(dm.image)}. Today is a <b>${esc(r.todayPillar.stem.rom)}-${esc(r.todayPillar.branch.rom)} (${r.todayPillar.stem.hanja}${r.todayPillar.branch.hanja})</b> day, ruled by ${esc(r.todayPillar.stem.element)}. ${esc(relationWhy(r.rel, dm.element, r.todayPillar.stem.element))}</p>
    </div>
    <p class="disclaimer">For entertainment and self-reflection only.</p>`;
  applyVars($("today-content"));
}

function relationWhy(rel, dm, t) {
  switch (rel) {
    case "companion": return `${t} meets ${dm}: the same element stands beside you.`;
    case "resource": return `${t} feeds ${dm}, so today supports you.`;
    case "output": return `Your ${dm} feeds ${t}, so energy flows out as expression.`;
    case "wealth": return `Your ${dm} shapes ${t}, which Saju reads as wealth you can work with.`;
    default: return `${t} pressures ${dm}, which Saju reads as duty and discipline.`;
  }
}

// ---------- Tarot view ----------
let spreadId = "daily";
function renderSpreads() {
  $("spread-list").innerHTML = SPREADS.map(
    (s) => `<button type="button" role="radio" aria-checked="${s.id === spreadId}" class="spread${s.id === spreadId ? " on" : ""}" data-spread="${s.id}">
      <b>${esc(s.name)}</b><span>${s.positions.length} card${s.positions.length > 1 ? "s" : ""}</span></button>`,
  ).join("");
}

function drawCards(count, rng = cryptoRandom) {
  const deck = TAROT.map((c) => c.n);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = randInt(rng, i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck.slice(0, count).map((n) => ({ card: TAROT[n], reversed: rng() < 0.3 }));
}

function cardHtml(draw, position, i) {
  const c = draw.card;
  return `<div class="tarot-slot" data-i="${i}">
    <div class="tarot-pos">${esc(position)}</div>
    <div class="tarot-card${draw.reversed ? " reversed" : ""}" aria-label="${esc(c.name)}${draw.reversed ? ", reversed" : ""}">
      <div class="tc-num">${roman(c.n)}</div>
      <div class="tc-sym" aria-hidden="true">${c.sym}</div>
      <div class="tc-name">${esc(c.name)}</div>
    </div>
    <div class="tarot-meaning"><b>${esc(c.name)}${draw.reversed ? " (reversed)" : ""}</b><p>${esc(draw.reversed ? c.rev : c.up)}.</p></div>
  </div>`;
}

function roman(n) {
  if (n === 0) return "0";
  const map = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  let out = "";
  for (const [v, s] of map) while (n >= v) { out += s; n -= v; }
  return out;
}

function draw() {
  const spread = SPREADS.find((s) => s.id === spreadId) || SPREADS[0];
  const draws = drawCards(spread.positions.length);
  const q = $("tarot-question").value.trim();
  let summary = "";
  if (spread.id === "yesno") {
    const d = draws[0];
    let ans = d.card.yes === null ? "Maybe — the answer depends on you" : d.card.yes ? "Yes" : "No";
    if (d.card.yes !== null && d.reversed) ans = d.card.yes ? "Not yet" : "Possibly, once something changes";
    summary = `<div class="answer">${esc(ans)}</div>`;
  } else {
    const ups = draws.filter((d) => !d.reversed).length;
    if (draws.length === 1) summary = `<p class="hint">${ups ? "Upright: this energy is active in your day." : "Reversed: this energy is delayed or turned inward today."}</p>`;
    else summary = `<p class="hint">${ups === draws.length ? "All cards upright: the energy is open and moving forward." : ups === 0 ? "All cards reversed: something is blocked. Look inward before acting." : "A mix of upright and reversed cards: progress with a few things to work through."}</p>`;
  }
  $("tarot-result").innerHTML = `<div class="card">
      ${q ? `<div class="question">“${esc(q)}”</div>` : ""}
      <div class="tarot-row n${draws.length}">${draws.map((d, i) => cardHtml(d, spread.positions[i], i)).join("")}</div>
      ${summary}
    </div>
    <p class="disclaimer">Tarot is for reflection and entertainment. Card meanings follow common Major Arcana interpretations.</p>`;
  applyVars($("tarot-result"));
  $("tarot-result").scrollIntoView({ behavior: "smooth", block: "start" });
}

// ---------- Lotto view ----------
function comb(n, k) {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return Math.round(r);
}
function jackpotOdds(g) {
  if (g.digits) return Math.pow(10, g.digits); // straight bet, exact order
  return comb(g.main.max, g.main.count) * (g.bonus ? comb(g.bonus.max, g.bonus.count) : 1);
}

function renderGameSelect() {
  const groups = [...new Set(LOTTO_GAMES.map((g) => g.group))];
  $("lotto-game").innerHTML = groups
    .map((grp) => `<optgroup label="${esc(grp)}">${LOTTO_GAMES.filter((g) => g.group === grp).map((g) => `<option value="${g.id}">${esc(g.name)}</option>`).join("")}</optgroup>`)
    .join("");
}

function currentGame() {
  return LOTTO_GAMES.find((g) => g.id === $("lotto-game").value) || LOTTO_GAMES[0];
}

function renderGameInfo() {
  const g = currentGame();
  const how = g.digits
    ? `Pick ${g.digits} digits from 0–9 (repeats allowed, order matters for a straight bet).`
    : `Pick ${g.main.count} ${g.main.label.toLowerCase()} from 1–${g.main.max}${g.bonus ? ` + 1 ${g.bonus.label} from 1–${g.bonus.max}` : ""}.`;
  const odds = jackpotOdds(g).toLocaleString("en-US");
  $("game-info").innerHTML = `
    <p class="how">${esc(how)}</p>
    <dl class="kv">
      <dt>${g.digits ? "Straight odds" : "Jackpot odds"}</dt><dd>1 in ${odds}</dd>
      ${g.price ? `<dt>Price</dt><dd>${esc(g.price)}</dd>` : ""}
      ${g.draws ? `<dt>Draws</dt><dd>${esc(g.draws)}</dd>` : ""}
    </dl>
    ${g.note ? `<p class="hint">${esc(g.note)}</p>` : ""}`;
}

function pickDistinct(rng, count, max) {
  const set = new Set();
  while (set.size < count) set.add(randInt(rng, max) + 1);
  return [...set].sort((a, b) => a - b);
}

function generateLine(g, rng) {
  if (g.digits) return { main: Array.from({ length: g.digits }, () => randInt(rng, 10)), bonus: [] };
  return { main: pickDistinct(rng, g.main.count, g.main.max), bonus: g.bonus ? pickDistinct(rng, g.bonus.count, g.bonus.max) : [] };
}

function ballsHtml(g, line) {
  const pad = (n) => (g.digits ? String(n) : String(n).padStart(2, "0"));
  return `<span class="balls">${line.main.map((n) => `<i class="ball">${pad(n)}</i>`).join("")}${line.bonus
    .map((n) => `<i class="ball bonus ${g.bonus.color}" title="${esc(g.bonus.label)}">${pad(n)}</i>`)
    .join("")}</span>`;
}

function lineText(g, line) {
  if (g.digits) return line.main.join("-");
  return line.main.join(" ") + (line.bonus.length ? ` | ${g.bonus.label} ${line.bonus.join(" ")}` : "");
}

let lastPick = null;
function generate() {
  const g = currentGame();
  const n = Math.max(1, Math.min(10, parseInt($("lotto-lines").value, 10) || 1));
  let rng = cryptoRandom;
  if ($("lotto-mode").value === "lucky") {
    const birth = parseDate(loadProfile().birth);
    if (!birth) {
      toast("Add your birthday in Me to get lucky numbers.", true);
      return;
    }
    rng = seeded(hashStr(`${isoOf(birth)}|${isoOf(todayParts())}|${g.id}`));
  }
  const lines = Array.from({ length: n }, () => generateLine(g, rng));
  lastPick = { game: g.id, lines, at: Date.now(), mode: $("lotto-mode").value };
  $("lotto-result").innerHTML = `<div class="card">
      <div class="card-title">${esc(g.name)} <span class="muted">${n} line${n > 1 ? "s" : ""}</span></div>
      <ol class="lines">${lines.map((l) => `<li>${ballsHtml(g, l)}</li>`).join("")}</ol>
      <div class="row-btns">
        <button class="btn" id="btn-copy">Copy</button>
        <button class="btn primary" id="btn-save-pick">Save</button>
      </div>
    </div>`;
}

async function copyPick() {
  if (!lastPick) return;
  const g = LOTTO_GAMES.find((x) => x.id === lastPick.game);
  const text = `${g.name}\n` + lastPick.lines.map((l, i) => `${i + 1}. ${lineText(g, l)}`).join("\n");
  try {
    await navigator.clipboard.writeText(text);
    toast("Copied.");
  } catch {
    const ta = Object.assign(document.createElement("textarea"), { value: text });
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand && document.execCommand("copy");
    ta.remove();
    toast(ok ? "Copied." : "Could not copy on this device.", !ok);
  }
}

function savePick() {
  if (!lastPick) return;
  const list = loadSaved();
  if (list.some((x) => x.at === lastPick.at)) {
    toast("Already saved.");
    return;
  }
  if (!storeSaved([lastPick, ...list])) return toast(STORAGE_ERROR, true);
  renderSaved();
  toast("Saved.");
}

function renderSaved() {
  const list = loadSaved();
  $("saved-card").hidden = list.length === 0;
  $("saved-list").innerHTML = list
    .map((s) => {
      const g = LOTTO_GAMES.find((x) => x.id === s.game);
      if (!g) return "";
      const when = new Date(s.at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      return `<li><div class="sv-head"><b>${esc(g.name)}</b><span>${esc(when)}</span>
        <button class="rm" data-del="${s.at}" aria-label="Delete saved pick"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
        ${s.lines.map((l) => `<div>${ballsHtml(g, l)}</div>`).join("")}</li>`;
    })
    .join("");
}

// ---------- Me view ----------
function renderMe() {
  const p = loadProfile();
  $("me-birth").value = p.birth;
  $("me-name").value = p.name;
  const birth = parseDate(p.birth);
  $("pillars-card").hidden = !birth;
  if (!birth) return;
  const c = chart(birth);
  const sign = westernSign(birth);
  const max = Math.max(...Object.values(c.counts), 1);
  $("pillars-card").innerHTML = `
    <div class="card-title">Your Saju chart</div>
    <div class="pillars">${pillarHtml("Day", c.day)}${pillarHtml("Month", c.month)}${pillarHtml("Year", c.year)}</div>
    <p class="hint"><b>Day Master: ${esc(c.dayMaster.rom)} (${c.dayMaster.hanja}), ${c.dayMaster.yang ? "Yang" : "Yin"} ${esc(c.dayMaster.element)}.</b> ${esc(DAY_MASTER_TEXT[c.dayMaster.element])}</p>
    <div class="card-title sub">Five elements balance</div>
    ${ELEMENTS.map((e) => `<div class="meter el"><span>${ELEMENT_INFO[e].emoji} ${e}</span><div class="bar"><i class="el-${e}-bg" data-w="${Math.round((c.counts[e] / max) * 100)}"></i></div><b>${c.counts[e]}</b></div>`).join("")}
    <p class="hint">Zodiac animal: ${c.year.branch.emoji} ${esc(c.year.branch.animal)} · Western sign: ${sign.symbol} ${esc(sign.name)}</p>`;
  applyVars($("pillars-card"));
}

function saveFrom(birthId, nameId) {
  const birth = $(birthId).value;
  if (!parseDate(birth)) {
    toast("Please enter a valid date of birth (1900–2099).", true);
    return false;
  }
  if (birth > isoOf(todayParts())) {
    toast("Your date of birth can't be in the future.", true);
    return false;
  }
  if (!saveProfile({ birth, name: $(nameId).value.trim().slice(0, 40) })) {
    toast(STORAGE_ERROR, true);
    return false;
  }
  return true;
}

// ---------- events ----------
function bind() {
  document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => go(b.dataset.tab)));
  $("btn-back").addEventListener("click", () => window.__onBack());
  $("btn-setup-save").addEventListener("click", () => {
    if (saveFrom("setup-birth", "setup-name")) renderToday();
  });
  $("btn-me-save").addEventListener("click", () => {
    if (!saveFrom("me-birth", "me-name")) return;
    renderMe();
    $("me-saved").hidden = false;
    setTimeout(() => ($("me-saved").hidden = true), 1800);
  });
  $("btn-reset").addEventListener("click", () => {
    if (!confirm("Erase your profile and saved picks from this device?")) return;
    localStorage.removeItem(K_PROFILE);
    localStorage.removeItem(K_SAVED);
    $("lotto-result").innerHTML = "";
    lastPick = null;
    renderMe();
    toast("All data erased.");
  });
  $("spread-list").addEventListener("click", (e) => {
    const id = e.target.closest("[data-spread]")?.dataset.spread;
    if (!id) return;
    spreadId = id;
    renderSpreads();
  });
  $("btn-draw").addEventListener("click", draw);
  $("lotto-game").addEventListener("change", () => {
    renderGameInfo();
    $("lotto-result").innerHTML = "";
    lastPick = null;
  });
  $("btn-generate").addEventListener("click", generate);
  $("lotto-result").addEventListener("click", (e) => {
    if (e.target.closest("#btn-copy")) copyPick();
    if (e.target.closest("#btn-save-pick")) savePick();
  });
  $("saved-list").addEventListener("click", (e) => {
    const at = e.target.closest("[data-del]")?.dataset.del;
    if (!at) return;
    if (!storeSaved(loadSaved().filter((s) => String(s.at) !== at))) toast(STORAGE_ERROR, true);
    renderSaved();
  });
  $("btn-clear-saved").addEventListener("click", () => {
    if (!confirm("Delete all saved picks?")) return;
    if (!storeSaved([])) toast(STORAGE_ERROR, true);
    renderSaved();
  });

  // Android/iOS/desktop Back: true if handled, false lets the OS close or background the app.
  window.__onBack = () => {
    if (tab !== "today") {
      go("today");
      return true;
    }
    return false;
  };
}

// Service worker only on a real website (not inside the Android/iOS/desktop app shells).
function registerServiceWorker() {
  const inShell = location.hostname === "appassets.androidplatform.net" || location.protocol === "app:";
  if (!inShell && location.protocol === "https:" && "serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

// The e-book card links to an outside store, so it appears on the website only, not in the app shells.
function showBook() {
  const inShell = location.hostname === "appassets.androidplatform.net" || location.protocol === "app:";
  $("book-card").hidden = inShell;
}

// Expose pure functions for tests.
window.__fortune = { parseDate, dayPillar, yearPillar, monthPillar, chart, westernSign, jackpotOdds, generateLine, relation, dailyReading };

// Birth dates can't be later than today.
for (const id of ["setup-birth", "me-birth"]) $(id).max = isoOf(todayParts());
renderSpreads();
renderGameSelect();
renderGameInfo();
bind();
go("today");
showBook();
registerServiceWorker();
