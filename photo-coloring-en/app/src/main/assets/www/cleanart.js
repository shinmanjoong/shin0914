/* Photo → coloring page, "clean outlines" style. Pure functions, no DOM: used by app.js and the tests.
 * Method: smooth away texture (edge-preserving) → group pixels into a few flat colour areas (k-means in Lab)
 * → round off and merge tiny areas → draw the borders between areas, plus long dark feature lines (eyes, mouth),
 * as even, smooth strokes. Everything runs on the device; the photo is never sent anywhere. */
(function (root) {
  "use strict";
  const MERGE = 8; // colour distance (Lab, lightness weighted) under which two areas are one
  function toLab(rgba, w, h, sw, sh) {
    // area-average downscale, then sRGB -> CIE Lab
    const L = new Float32Array(sw * sh), A = new Float32Array(sw * sh), B = new Float32Array(sw * sh);
    const lin = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const c = i / 255; lin[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const kx = w / sw, ky = h / sh;
    for (let y = 0; y < sh; y++) {
      const y0 = Math.floor(y * ky), y1 = Math.max(y0 + 1, Math.floor((y + 1) * ky));
      for (let x = 0; x < sw; x++) {
        const x0 = Math.floor(x * kx), x1 = Math.max(x0 + 1, Math.floor((x + 1) * kx));
        let r = 0, g = 0, b = 0, n = 0;
        for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
          const i = (yy * w + xx) * 4; const a = rgba[i + 3] / 255; r += lin[rgba[i]] * a + 1 - a; g += lin[rgba[i + 1]] * a + 1 - a; b += lin[rgba[i + 2]] * a + 1 - a; n++;
        }
        r /= n; g /= n; b /= n;
        const X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505, Y = 0.2126 * r + 0.7152 * g + 0.0722 * b, Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089;
        const fx = f(X), fy = f(Y), fz = f(Z), j = y * sw + x;
        L[j] = 116 * fy - 16; A[j] = 500 * (fx - fy); B[j] = 200 * (fy - fz);
      }
    }
    return [L, A, B];
  }

  /** Edge-preserving smoothing (bilateral, 5x5), flattens texture like fur, grass and brick. */
  function bilateral([L, A, B], w, h, passes, sr) {
    const ws = [];
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) ws.push([dx, dy, Math.exp(-(dx * dx + dy * dy) / 8)]);
    const inv = 1 / (2 * sr * sr);
    for (let p = 0; p < passes; p++) {
      const nL = new Float32Array(L.length), nA = new Float32Array(L.length), nB = new Float32Array(L.length);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x, l0 = L[i], a0 = A[i], b0 = B[i];
        let sl = 0, sa = 0, sb = 0, sw = 0;
        for (const [dx, dy, g] of ws) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const j = yy * w + xx, dl = L[j] - l0, da = A[j] - a0, db = B[j] - b0;
          const wt = g * Math.exp(-(dl * dl + da * da + db * db) * inv);
          sl += L[j] * wt; sa += A[j] * wt; sb += B[j] * wt; sw += wt;
        }
        nL[i] = sl / sw; nA[i] = sa / sw; nB[i] = sb / sw;
      }
      L = nL; A = nA; B = nB;
    }
    return [L, A, B];
  }

  /** k-means in Lab on a sample of pixels; deterministic farthest-point seeding. */
  function kmeans([L0, A, B], n, k, wL = 1) {
    const L = wL === 1 ? L0 : L0.map((v) => v * wL);
    const step = Math.max(1, Math.floor(n / 20000));
    const idx = []; for (let i = 0; i < n; i += step) idx.push(i);
    const C = [];
    let m = [0, 0, 0]; for (const i of idx) { m[0] += L[i]; m[1] += A[i]; m[2] += B[i]; }
    m = m.map((v) => v / idx.length);
    const d2 = (i, c) => { const a = L[i] - c[0], b = A[i] - c[1], d = B[i] - c[2]; return a * a + b * b + d * d; };
    const near = new Float32Array(idx.length).fill(Infinity);
    let cur = m;
    for (let c = 0; c < k; c++) {
      let best = -1, bi = 0;
      for (let s = 0; s < idx.length; s++) { near[s] = Math.min(near[s], d2(idx[s], cur)); if (near[s] > best) { best = near[s]; bi = s; } }
      if (c === 0) { /* first real centre: farthest from the mean */ }
      cur = [L[idx[bi]], A[idx[bi]], B[idx[bi]]];
      C.push(cur);
    }
    for (let it = 0; it < 10; it++) {
      const acc = C.map(() => [0, 0, 0, 0]);
      for (const i of idx) {
        let bc = 0, bd = Infinity;
        for (let c = 0; c < k; c++) { const dd = d2(i, C[c]); if (dd < bd) { bd = dd; bc = c; } }
        const a = acc[bc]; a[0] += L[i]; a[1] += A[i]; a[2] += B[i]; a[3]++;
      }
      for (let c = 0; c < k; c++) if (acc[c][3]) C[c] = [acc[c][0] / acc[c][3], acc[c][1] / acc[c][3], acc[c][2] / acc[c][3]];
    }
    // Colours that are nearly the same (noise, soft shading) become one area.
    const root = C.map((_, i) => i), find = (i) => (root[i] === i ? i : (root[i] = find(root[i])));
    for (let a = 0; a < k; a++) for (let b = a + 1; b < k; b++) {
      const dl = C[a][0] - C[b][0], da = C[a][1] - C[b][1], db = C[a][2] - C[b][2];
      if (dl * dl + da * da + db * db < MERGE * MERGE) root[find(b)] = find(a);
    }
    const lab = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      let bc = 0, bd = Infinity;
      for (let c = 0; c < k; c++) { const dd = d2(i, C[c]); if (dd < bd) { bd = dd; bc = c; } }
      lab[i] = find(bc);
    }
    return lab;
  }

  /** Majority filter: rounds off ragged region edges. */
  function modeFilter(lab, w, h, k, r) {
    const out = new Uint8Array(lab.length), cnt = new Int32Array(k);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      cnt.fill(0);
      for (let yy = Math.max(0, y - r); yy <= Math.min(h - 1, y + r); yy++)
        for (let xx = Math.max(0, x - r); xx <= Math.min(w - 1, x + r); xx++) cnt[lab[yy * w + xx]]++;
      let best = lab[y * w + x], bn = cnt[best];
      for (let c = 0; c < k; c++) if (cnt[c] > bn) { bn = cnt[c]; best = c; }
      out[y * w + x] = best;
    }
    return out;
  }

  /** Merges connected regions smaller than minArea into the neighbour they share most border with. */
  function mergeSmall(lab, w, h, minArea) {
    for (let pass = 0; pass < 4; pass++) {
      const comp = new Int32Array(w * h).fill(-1), sizes = [], stack = new Int32Array(w * h);
      let nc = 0;
      for (let s = 0; s < w * h; s++) {
        if (comp[s] >= 0) continue;
        let sp = 0, size = 0; stack[sp++] = s; comp[s] = nc; const v = lab[s];
        while (sp) {
          const i = stack[--sp]; size++;
          const x = i % w, y = (i / w) | 0;
          if (x > 0 && comp[i - 1] < 0 && lab[i - 1] === v) { comp[i - 1] = nc; stack[sp++] = i - 1; }
          if (x < w - 1 && comp[i + 1] < 0 && lab[i + 1] === v) { comp[i + 1] = nc; stack[sp++] = i + 1; }
          if (y > 0 && comp[i - w] < 0 && lab[i - w] === v) { comp[i - w] = nc; stack[sp++] = i - w; }
          if (y < h - 1 && comp[i + w] < 0 && lab[i + w] === v) { comp[i + w] = nc; stack[sp++] = i + w; }
        }
        sizes.push(size); nc++;
      }
      let changed = 0;
      const border = new Map();
      for (let i = 0; i < w * h; i++) {
        const c = comp[i]; if (sizes[c] >= minArea) continue;
        const x = i % w, y = (i / w) | 0;
        for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) {
          if (j < 0 || comp[j] === c) continue;
          let m = border.get(c); if (!m) border.set(c, (m = new Map()));
          const key = comp[j]; m.set(key, (m.get(key) || 0) + 1);
        }
      }
      const target = new Map();
      for (const [c, m] of border) {
        let best = -1, bn = -1;
        for (const [o, n] of m) { const score = n + (sizes[o] >= minArea ? 1e6 : 0); if (score > bn) { bn = score; best = o; } }
        target.set(c, best);
      }
      const compLab = new Uint8Array(nc); for (let i = 0; i < w * h; i++) compLab[comp[i]] = lab[i];
      for (let i = 0; i < w * h; i++) { const t = target.get(comp[i]); if (t !== undefined) { lab[i] = compLab[t]; changed++; } }
      if (!changed) break;
    }
    return lab;
  }

  /** Upscales the label map smoothly: each label's soft mask is blurred and the largest wins, so outlines become curves. */
  function upscaleLabels(lab, sw, sh, k, W, H) {
    const soft = [];
    for (let c = 0; c < k; c++) {
      const m = new Float32Array(sw * sh);
      for (let i = 0; i < m.length; i++) m[i] = lab[i] === c ? 1 : 0;
      soft.push(boxBlur(boxBlur(m, sw, sh, 1), sw, sh, 1));
    }
    const out = new Uint8Array(W * H);
    const kx = sw / W, ky = sh / H;
    for (let y = 0; y < H; y++) {
      const fy = Math.min(sh - 1.001, Math.max(0, (y + 0.5) * ky - 0.5)), y0 = fy | 0, ty = fy - y0;
      for (let x = 0; x < W; x++) {
        const fx = Math.min(sw - 1.001, Math.max(0, (x + 0.5) * kx - 0.5)), x0 = fx | 0, tx = fx - x0;
        const i00 = y0 * sw + x0;
        // fast path: all four neighbours share a label
        const a = lab[i00], b = lab[i00 + 1], c = lab[i00 + sw], d = lab[i00 + sw + 1];
        if (a === b && a === c && a === d) { out[y * W + x] = a; continue; }
        let best = a, bv = -1;
        for (const cc of new Set([a, b, c, d])) {
          const s = soft[cc];
          const v = (s[i00] * (1 - tx) + s[i00 + 1] * tx) * (1 - ty) + (s[i00 + sw] * (1 - tx) + s[i00 + sw + 1] * tx) * ty;
          if (v > bv) { bv = v; best = cc; }
        }
        out[y * W + x] = best;
      }
    }
    return out;
  }

  function boxBlur(src, w, h, r) {
    const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0, n = 0;
      for (let d = -r; d <= r; d++) { const xx = x + d; if (xx >= 0 && xx < w) { s += src[y * w + xx]; n++; } }
      tmp[y * w + x] = s / n;
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0, n = 0;
      for (let d = -r; d <= r; d++) { const yy = y + d; if (yy >= 0 && yy < h) { s += tmp[yy * w + x]; n++; } }
      out[y * w + x] = s / n;
    }
    return out;
  }

  function toCleanArt(rgba, w, h, opts = {}) {
    if (!(w > 0 && h > 0) || rgba.length < w * h * 4) throw new Error("Bad image size");
    const ci = (v, lo, hi, d) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
    const detail = ci(opts.detail, 1, 5, 3), thickness = ci(opts.thickness, 1, 3, 2), cleanup = ci(opts.cleanup, 0, 3, 2);
    const WORK = [260, 340, 440, 560, 720][detail - 1];
    const K = [4, 6, 8, 10, 14][detail - 1];
    const s = Math.min(1, WORK / Math.max(w, h)), sw = Math.max(8, Math.round(w * s)), sh = Math.max(8, Math.round(h * s));
    let lab3 = toLab(rgba, w, h, sw, sh);
    { // stretch lightness (2nd–98th percentile to 0–100) so dim or washed-out photos still separate
      const L = lab3[0], sorted = Float32Array.from(L).sort();
      const lo = sorted[Math.floor(L.length * 0.02)], hi = sorted[Math.floor(L.length * 0.98)], k = 100 / Math.max(25, hi - lo);
      for (let i = 0; i < L.length; i++) L[i] = Math.min(100, Math.max(0, (L[i] - lo) * k));
    }
    lab3 = bilateral(lab3, sw, sh, 4, 10);
    let lab = kmeans(lab3, sw * sh, K, opts.wL ?? 0.55);
    lab = modeFilter(lab, sw, sh, K, 3);
    const minArea = Math.round(sw * sh * [0.0006, 0.002, 0.004, 0.008][cleanup]);
    lab = mergeSmall(lab, sw, sh, Math.max(4, minArea));
    lab = modeFilter(lab, sw, sh, K, 1);
    const big = upscaleLabels(lab, sw, sh, K, w, h);
    // boundaries
    const edge = new Uint8Array(w * h);
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
      const i = y * w + x;
      if (big[i] !== big[i + 1] || big[i] !== big[i + w]) edge[i] = 1;
    }
    if (opts.features !== false) {
      const sk = featureLines(lab3[0], sw, sh, [5, 4.2, 3.6, 3.2, 2.8][detail - 1], [40, 30, 22, 16, 12][detail - 1]);
      const fx = w / sw, fy = h / sh;
      for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
        if (!sk[y * sw + x]) continue;
        for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1], [0, 0]]) {
          const xx = x + dx, yy = y + dy; if (xx < 0 || yy >= sh || xx >= sw || !sk[yy * sw + xx]) continue;
          const ax = (x + 0.5) * fx, ay = (y + 0.5) * fy, bx = (xx + 0.5) * fx, by = (yy + 0.5) * fy;
          const n = Math.ceil(Math.hypot(bx - ax, by - ay)) + 1;
          for (let t = 0; t <= n; t++) { const px = Math.round(ax + (bx - ax) * t / n), py = Math.round(ay + (by - ay) * t / n); if (px >= 0 && py >= 0 && px < w && py < h) edge[py * w + px] = 1; }
        }
      }
    }
    // even stroke: round dilation, radius scales with page size
    const scale = Math.max(w, h) / 1000;
    const r = Math.max(1, [1.1, 1.8, 2.8][thickness - 1] * scale);
    const dist = new Float32Array(w * h).fill(1e9);
    const R = Math.ceil(r);
    // stamp a disc at every boundary pixel (antialiased by distance)
    const offs = [];
    for (let dy = -R - 1; dy <= R + 1; dy++) for (let dx = -R - 1; dx <= R + 1; dx++) { const d = Math.hypot(dx, dy); if (d < r + 0.5) offs.push(dx, dy, d); }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!edge[y * w + x]) continue;
      for (let o = 0; o < offs.length; o += 3) {
        const xx = x + offs[o], yy = y + offs[o + 1];
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const j = yy * w + xx;
        if (offs[o + 2] < dist[j]) dist[j] = offs[o + 2];
      }
    }
    const gray = new Uint8ClampedArray(w * h);
    let inkN = 0;
    for (let i = 0; i < w * h; i++) {
      const a = Math.min(1, Math.max(0, r + 0.5 - dist[i]));
      gray[i] = 255 - 255 * a; if (a > 0.5) inkN++;
    }
    return { gray, inkRatio: inkN / (w * h) };
  }


  function gaussBlur(src, w, h, sigma) {
    const r = Math.ceil(sigma * 3), k = []; let ks = 0;
    for (let i = -r; i <= r; i++) { const v = Math.exp(-(i * i) / (2 * sigma * sigma)); k.push(v); ks += v; }
    const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let i = -r; i <= r; i++) { const xx = Math.min(w - 1, Math.max(0, x + i)); s += src[y * w + xx] * k[i + r]; } tmp[y * w + x] = s / ks; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let i = -r; i <= r; i++) { const yy = Math.min(h - 1, Math.max(0, y + i)); s += tmp[yy * w + x] * k[i + r]; } out[y * w + x] = s / ks; }
    return out;
  }
  /** Dark, thin features: DoG of lightness, hysteresis, then only long pieces, thinned to one pixel. */
  function featureLines(L, w, h, tHi, minLen) {
    const g1 = gaussBlur(L, w, h, 1.0), g2 = gaussBlur(L, w, h, 1.6);
    const d = new Float32Array(w * h); for (let i = 0; i < d.length; i++) d[i] = g2[i] - g1[i]; // positive on dark lines
    const strong = new Uint8Array(w * h), weak = new Uint8Array(w * h);
    for (let i = 0; i < d.length; i++) { if (d[i] > tHi) strong[i] = 1; if (d[i] > tHi * 0.5) weak[i] = 1; }
    // grow strong into weak (8-connected), measure piece sizes, keep long pieces
    const comp = new Int32Array(w * h).fill(-1), st = new Int32Array(w * h), keep = new Uint8Array(w * h);
    let nc = 0;
    for (let s = 0; s < w * h; s++) {
      if (!strong[s] || comp[s] >= 0) continue;
      let sp = 0; const pix = []; st[sp++] = s; comp[s] = nc;
      while (sp) { const i = st[--sp]; pix.push(i); const x = i % w, y = (i / w) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const j = yy * w + xx; if (weak[j] && comp[j] < 0) { comp[j] = nc; st[sp++] = j; } } }
      if (pix.length >= minLen) for (const i of pix) keep[i] = 1;
      nc++;
    }
    return thin(keep, w, h);
  }
  /** Zhang-Suen thinning. */
  function thin(m, w, h) {
    const img = m.slice(); let changed = true;
    const P = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : img[y * w + x]);
    while (changed) { changed = false;
      for (const step of [0, 1]) { const del = [];
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!img[y * w + x]) continue;
          const p = [P(x, y - 1), P(x + 1, y - 1), P(x + 1, y), P(x + 1, y + 1), P(x, y + 1), P(x - 1, y + 1), P(x - 1, y), P(x - 1, y - 1)];
          const B = p.reduce((a, b) => a + b, 0); if (B < 2 || B > 6) continue;
          let A = 0; for (let i = 0; i < 8; i++) if (!p[i] && p[(i + 1) % 8]) A++; if (A !== 1) continue;
          if (step === 0 ? (p[0] * p[2] * p[4] || p[2] * p[4] * p[6]) : (p[0] * p[2] * p[6] || p[0] * p[4] * p[6])) continue;
          del.push(y * w + x); }
        for (const i of del) img[i] = 0; if (del.length) changed = true; } }
    return img;
  }

  const api = { toCleanArt };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.CleanArt = api;
})(typeof self !== "undefined" ? self : this);
