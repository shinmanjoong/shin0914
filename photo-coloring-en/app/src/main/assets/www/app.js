/* Photo Coloring Pages — Moon & Calm. Everything runs in the browser; photos are never uploaded. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const EDITION = window.PC_EDITION || { id: "global", langs: ["en"], paper: null };
  const STORE = "photo-coloring.settings.v1" + (EDITION.id === "global" ? "" : "." + EDITION.id);
  const t = I18N.t;
  const WORK_MAX = 1400; // longest side used for drawing the lines
  const DPI = 200; // page image resolution
  const TITLE_FONT = 'Georgia, "Times New Roman", "Noto Serif KR", "Nanum Myeongjo", AppleMyungjo, serif';
  const PAPER = { letter: { w: 8.5, h: 11, css: "letter" }, a4: { w: 8.27, h: 11.69, css: "A4" } };
  const android = window.MoonCalmAndroid; // only present inside the Android app
  const inShell = location.hostname === "appassets.androidplatform.net" || !!android;

  const settings = Object.assign(
    { preset: "classic", method: "clean", paper: EDITION.paper || guessPaper(), title: "" },
    LineArt.PRESETS.classic,
    readSettings(),
  );
  let photo = null; // { canvas, data: ImageData }
  let art = null; // canvas with the line art at photo size
  let renderTimer = 0, renderSeq = 0, peeking = false;

  function readSettings() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE) || "{}");
      return s && typeof s === "object" ? s : {};
    } catch {
      return {};
    }
  }
  function saveSettings() {
    try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch { /* private mode */ }
  }
  function guessPaper() {
    const lang = (navigator.language || "en-US").toUpperCase();
    return /-(US|CA|MX|PH)$/.test(lang) ? "letter" : "a4";
  }

  function toast(msg, ms = 2600) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove("show"), ms);
  }

  // ---------- choosing a photo ----------
  async function openFile(file) {
    if (!file) return;
    if (file.type && !file.type.startsWith("image/")) return toast(t("notPhoto"));
    let img;
    try {
      img = await decode(file);
    } catch {
      return toast(t("cantOpen"), 6000);
    }
    const k = Math.min(1, WORK_MAX / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * k)), h = Math.max(1, Math.round(img.height * k));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    if (img.close) img.close();
    photo = { canvas: c, data: ctx.getImageData(0, 0, w, h) };
    show("edit");
    scheduleRender(0);
  }

  async function decode(file) {
    if (window.createImageBitmap) {
      try { return await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { /* fall back below */ }
    }
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }

  // ---------- drawing ----------
  function scheduleRender(delay = 120) {
    clearTimeout(renderTimer);
    $("busy").hidden = false;
    renderTimer = setTimeout(renderArt, delay);
  }

  function renderArt() {
    if (!photo) return;
    const seq = ++renderSeq;
    // Let the "Drawing…" overlay paint before the heavy work.
    requestAnimationFrame(() => setTimeout(() => {
      if (seq !== renderSeq) return;
      const { data } = photo;
      const draw = settings.method === "sketch" ? LineArt.toLineArt : CleanArt.toCleanArt;
      const { gray } = draw(data.data, data.width, data.height, settings);
      const c = document.createElement("canvas");
      c.width = data.width;
      c.height = data.height;
      const ctx = c.getContext("2d");
      const img = ctx.createImageData(c.width, c.height);
      for (let i = 0, j = 0; i < gray.length; i++, j += 4) {
        img.data[j] = img.data[j + 1] = img.data[j + 2] = gray[i];
        img.data[j + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      art = c;
      composePage();
      $("busy").hidden = true;
    }, 0));
  }

  /** Lays the art out on a printable page: margins, optional title, small credit line. */
  function composePage() {
    if (!art) return;
    const paper = PAPER[settings.paper] || PAPER.letter;
    const landscape = art.width > art.height * 1.15;
    const pw = Math.round((landscape ? paper.h : paper.w) * DPI), ph = Math.round((landscape ? paper.w : paper.h) * DPI);
    const out = $("out");
    out.width = pw;
    out.height = ph;
    const ctx = out.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, pw, ph);

    const margin = Math.round(0.45 * DPI);
    let top = margin;
    const title = settings.title.trim();
    if (title) {
      ctx.fillStyle = "#1f2638";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      let size = Math.round(0.42 * DPI);
      ctx.font = `700 ${size}px ${TITLE_FONT}`;
      while (ctx.measureText(title).width > pw - margin * 2 && size > 24) {
        size -= 4;
        ctx.font = `700 ${size}px ${TITLE_FONT}`;
      }
      ctx.fillText(title, pw / 2, top + size * 0.6);
      top += Math.round(size * 1.5);
    }
    const credit = Math.round(0.16 * DPI);
    const boxW = pw - margin * 2, boxH = ph - top - margin - credit * 1.6;
    const src = peeking ? photo.canvas : art;
    const k = Math.min(boxW / src.width, boxH / src.height);
    const dw = Math.round(src.width * k), dh = Math.round(src.height * k);
    const dx = Math.round((pw - dw) / 2), dy = Math.round(top + (boxH - dh) / 2);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(src, dx, dy, dw, dh);
    if (!peeking) {
      ctx.strokeStyle = "#1f2638";
      ctx.lineWidth = Math.max(3, Math.round(DPI / 60));
      ctx.strokeRect(dx, dy, dw, dh); // a frame keeps the page tidy where lines run off the edge
    }
    ctx.fillStyle = "#9a9fb0";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `${credit}px system-ui, sans-serif`;
    // The books are in English, so the books address is printed only on English pages.
    ctx.fillText(t("books") ? "Moon & Calm · moonandcalm-books.netlify.app" : "Moon & Calm", pw / 2, ph - margin * 0.6);
  }

  // ---------- output ----------
  function fileName() {
    // Browsers drop non-ASCII download names, so accents are removed (Khu vườn → khu-vuon); other scripts fall back.
    const base = settings.title.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").replace(/['’]/g, "").replace(/[^\w\- ]+/g, " ").trim().replace(/\s+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "coloring-page";
    return `${base.toLowerCase()}.png`;
  }

  function pageDataUrl() {
    if (peeking) { peeking = false; composePage(); }
    return $("out").toDataURL("image/png");
  }

  function doPrint() {
    if (!art) return;
    const url = pageDataUrl();
    if (android && android.printImage) return android.printImage(url, settings.title.trim() || t("pageName"));
    const landscape = $("out").width > $("out").height;
    const paper = PAPER[settings.paper] || PAPER.letter;
    $("page-size").textContent = `@page { size: ${paper.css} ${landscape ? "landscape" : "portrait"}; margin: 0; }`;
    const img = $("print-img");
    img.onload = () => setTimeout(() => window.print(), 50);
    img.src = url;
  }

  function doSave() {
    if (!art) return;
    if (android && android.saveImage) {
      const key = { saved: "savedApp", chooser: "chooser", error: "saveError" }[android.saveImage(pageDataUrl(), fileName())];
      return key ? toast(t(key)) : undefined; // "" means the app refused (not its own page)
    }
    $("out").toBlob((blob) => {
      if (!blob) return toast(t("imageError"));
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = fileName();
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast(t("saved"));
    }, "image/png");
  }

  async function doShare() {
    if (!art) return;
    if (android && android.shareImage) return android.shareImage(pageDataUrl(), fileName());
    const blob = await new Promise((r) => $("out").toBlob(r, "image/png"));
    const file = new File([blob], fileName(), { type: "image/png" });
    try {
      await navigator.share({ files: [file], title: settings.title.trim() || t("pageName") });
    } catch (e) {
      if (e && e.name !== "AbortError") toast(t("noShare"));
    }
  }

  function canShareFiles() {
    if (android) return !!android.shareImage;
    try {
      return !!(navigator.canShare && navigator.canShare({ files: [new File([""], "x.png", { type: "image/png" })] }));
    } catch {
      return false;
    }
  }

  // ---------- screens & controls ----------
  function show(name) {
    $("pick").hidden = name !== "pick";
    $("edit").hidden = name !== "edit";
    window.scrollTo(0, 0);
  }

  function syncControls() {
    document.querySelectorAll("[data-preset]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.preset === settings.preset)));
    document.querySelectorAll("[data-paper]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.paper === settings.paper)));
    document.querySelectorAll("[data-method]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.method === settings.method)));
    $("detail").value = settings.detail;
    $("thickness").value = settings.thickness;
    $("cleanup").value = settings.cleanup;
    $("title").value = settings.title;
  }

  /** Shows the screen in the chosen language; the language menu appears only when the edition offers more than one. */
  function setLanguage(lang) {
    I18N.lang = lang;
    I18N.apply(document);
    $("books").hidden = !t("books");
    $("lang").value = I18N.lang;
    composePage();
  }

  function setUpLanguages() {
    const langs = EDITION.langs.filter((l) => I18N.STRINGS[l]);
    const sel = $("lang");
    for (const l of langs) sel.add(new Option(I18N.STRINGS[l].langName, l));
    $("lang-box").hidden = langs.length < 2;
    setLanguage(I18N.pick(langs, settings.lang, navigator.languages || [navigator.language]));
    sel.addEventListener("change", () => {
      setLanguage(sel.value);
      settings.lang = I18N.lang; // only a language picked from the menu is remembered
      saveSettings();
    });
  }

  function setUp() {
    setUpLanguages();
    syncControls();
    $("share").hidden = !canShareFiles();

    $("file").addEventListener("change", (e) => {
      openFile(e.target.files[0]);
      e.target.value = "";
    });
    const drop = $("drop");
    drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("over"); });
    drop.addEventListener("dragleave", () => drop.classList.remove("over"));
    drop.addEventListener("drop", (e) => {
      e.preventDefault();
      drop.classList.remove("over");
      openFile(e.dataTransfer.files[0]);
    });
    window.addEventListener("paste", (e) => {
      const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith("image/"));
      if (item) openFile(item.getAsFile());
    });

    document.querySelectorAll("[data-preset]").forEach((b) => b.addEventListener("click", () => {
      settings.preset = b.dataset.preset;
      Object.assign(settings, LineArt.PRESETS[settings.preset]);
      syncControls();
      saveSettings();
      scheduleRender(0);
    }));
    for (const id of ["detail", "thickness", "cleanup"]) {
      $(id).addEventListener("input", () => {
        settings[id] = Number($(id).value);
        settings.preset = "custom";
        syncControls();
        saveSettings();
        scheduleRender();
      });
    }
    document.querySelectorAll("[data-method]").forEach((b) => b.addEventListener("click", () => {
      settings.method = b.dataset.method;
      syncControls();
      saveSettings();
      scheduleRender(0);
    }));
    document.querySelectorAll("[data-paper]").forEach((b) => b.addEventListener("click", () => {
      settings.paper = b.dataset.paper;
      syncControls();
      saveSettings();
      composePage();
    }));
    $("title").addEventListener("input", () => {
      settings.title = $("title").value;
      saveSettings();
      composePage();
    });

    const peek = $("peek");
    const setPeek = (on) => {
      if (!art || peeking === on) return;
      peeking = on;
      peek.setAttribute("aria-pressed", String(on));
      composePage();
    };
    peek.addEventListener("pointerdown", (e) => { e.preventDefault(); setPeek(true); });
    for (const ev of ["pointerup", "pointerleave", "pointercancel"]) peek.addEventListener(ev, () => setPeek(false));
    peek.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); setPeek(true); } });
    peek.addEventListener("keyup", () => setPeek(false));

    $("print").addEventListener("click", doPrint);
    $("save").addEventListener("click", doSave);
    $("share").addEventListener("click", doShare);
    $("again").addEventListener("click", () => window.__onBack());

    // Android Back button: from the editor go back to choosing a photo.
    window.__onBack = () => {
      if (!$("edit").hidden) {
        photo = art = null;
        renderSeq++;
        show("pick");
        return true;
      }
      return false;
    };

    // Offline support for the website version only (the app shells already have the files).
    if (!inShell && location.protocol === "https:" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
  }

  // Test hook: lets the automated tests open a photo without a file dialog.
  window.__openPhoto = openFile;
  setUp();
})();
