/* Photo → coloring-page line art. Pure functions, no DOM: used by app.js and the tests.
 * Method: grayscale → difference of Gaussians (DoG) threshold → remove specks → thicken → soften edges.
 * Everything runs on the device; the photo is never sent anywhere. */
(function (root) {
  "use strict";

  // Fewer details = work on a smaller copy of the photo, so tiny textures disappear but outlines stay joined.
  const DETAIL = { size: [380, 520, 720, 960, 1280], thresh: [6, 5.2, 4.6, 4.2, 3.8] }; // strong-edge level; weak edges use 55% of it
  const CLEANUP_AREA = [0, 10, 24, 50]; // smallest ink blob kept, in working-size pixels
  const PRESETS = {
    simple: { detail: 2, thickness: 3, cleanup: 3 },
    classic: { detail: 3, thickness: 2, cleanup: 2 },
    detailed: { detail: 5, thickness: 1, cleanup: 1 },
  };

  function clampInt(v, lo, hi, dflt) {
    v = Math.round(Number(v));
    return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt;
  }

  function luminance(rgba, n) {
    const L = new Float32Array(n);
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      const a = rgba[j + 3] / 255; // transparent pixels count as white paper
      L[i] = (0.299 * rgba[j] + 0.587 * rgba[j + 1] + 0.114 * rgba[j + 2]) * a + 255 * (1 - a);
    }
    return L;
  }

  /** Stretch contrast so dim or washed-out photos still give clear lines. */
  function normalize(L) {
    const hist = new Uint32Array(256);
    for (let i = 0; i < L.length; i++) hist[L[i] | 0]++;
    const lowCount = L.length * 0.02, highCount = L.length * 0.98;
    let acc = 0, lo = 0, hi = 255;
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= lowCount) { lo = v; break; } }
    acc = 0;
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= highCount) { hi = v; break; } }
    const range = Math.max(32, hi - lo);
    for (let i = 0; i < L.length; i++) L[i] = Math.min(255, Math.max(0, ((L[i] - lo) * 255) / range));
    return L;
  }

  function kernel(sigma) {
    const r = Math.max(1, Math.ceil(sigma * 3));
    const k = new Float32Array(2 * r + 1);
    let sum = 0;
    for (let i = -r; i <= r; i++) sum += k[i + r] = Math.exp((-i * i) / (2 * sigma * sigma));
    for (let i = 0; i < k.length; i++) k[i] /= sum;
    return { k, r };
  }

  function blur(src, w, h, sigma) {
    const { k, r } = kernel(sigma);
    const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        let s = 0;
        for (let i = -r; i <= r; i++) {
          const xx = x + i < 0 ? 0 : x + i >= w ? w - 1 : x + i;
          s += src[row + xx] * k[i + r];
        }
        tmp[row + x] = s;
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let s = 0;
        for (let i = -r; i <= r; i++) {
          const yy = y + i < 0 ? 0 : y + i >= h ? h - 1 : y + i;
          s += tmp[yy * w + x] * k[i + r];
        }
        out[y * w + x] = s;
      }
    }
    return out;
  }

  /** Clear ink blobs smaller than minArea pixels (4-connected). */
  function removeSpecks(mask, w, h, minArea) {
    if (minArea < 2) return mask;
    const seen = new Uint8Array(mask.length), stack = new Int32Array(mask.length), blob = [];
    for (let start = 0; start < mask.length; start++) {
      if (!mask[start] || seen[start]) continue;
      let sp = 0;
      stack[sp++] = start;
      seen[start] = 1;
      blob.length = 0;
      while (sp) {
        const p = stack[--sp];
        blob.push(p);
        const x = p % w;
        if (x > 0 && mask[p - 1] && !seen[p - 1]) { seen[p - 1] = 1; stack[sp++] = p - 1; }
        if (x < w - 1 && mask[p + 1] && !seen[p + 1]) { seen[p + 1] = 1; stack[sp++] = p + 1; }
        if (p >= w && mask[p - w] && !seen[p - w]) { seen[p - w] = 1; stack[sp++] = p - w; }
        if (p < mask.length - w && mask[p + w] && !seen[p + w]) { seen[p + w] = 1; stack[sp++] = p + w; }
      }
      if (blob.length < minArea) for (const p of blob) mask[p] = 0;
    }
    return mask;
  }

  /** Hysteresis: keep weak-edge pixels only where their 8-connected group touches a strong edge. */
  function keepConnected(weak, strong, w, h) {
    const out = new Uint8Array(weak.length), stack = new Int32Array(weak.length);
    let sp = 0;
    for (let i = 0; i < weak.length; i++) if (strong[i] && weak[i]) { out[i] = 1; stack[sp++] = i; }
    while (sp) {
      const p = stack[--sp], x = p % w, y = (p / w) | 0;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= w) continue;
          const q = yy * w + xx;
          if (weak[q] && !out[q]) { out[q] = 1; stack[sp++] = q; }
        }
      }
    }
    return out;
  }

  /** Thicken lines with a round brush of the given radius. */
  function dilate(mask, w, h, radius) {
    if (radius < 1) return mask;
    const offs = [];
    for (let dy = -radius; dy <= radius; dy++)
      for (let dx = -radius; dx <= radius; dx++) if (dx * dx + dy * dy <= radius * radius + radius) offs.push([dx, dy]);
    const out = new Uint8Array(mask.length);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (!mask[y * w + x]) continue;
        for (const [dx, dy] of offs) {
          const xx = x + dx, yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < w && yy < h) out[yy * w + xx] = 1;
        }
      }
    return out;
  }

  /** Area-average downscale of a grayscale image. */
  function shrink(L, w, h, nw, nh) {
    if (nw === w && nh === h) return L;
    const out = new Float32Array(nw * nh), cnt = new Float32Array(nw * nh);
    for (let y = 0; y < h; y++) {
      const yy = Math.min(nh - 1, ((y * nh) / h) | 0);
      for (let x = 0; x < w; x++) {
        const o = yy * nw + Math.min(nw - 1, ((x * nw) / w) | 0);
        out[o] += L[y * w + x];
        cnt[o]++;
      }
    }
    for (let i = 0; i < out.length; i++) out[i] = cnt[i] ? out[i] / cnt[i] : 255;
    return out;
  }

  /** Bilinear upscale of a 0/1 mask to (w, h), thresholded back to 0/1 for clean edges. */
  function growMask(m, mw, mh, w, h) {
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const fy = Math.max(0, ((y + 0.5) * mh) / h - 0.5), y0 = Math.min(mh - 1, fy | 0), y1 = Math.min(mh - 1, y0 + 1), ty = fy - y0;
      for (let x = 0; x < w; x++) {
        const fx = Math.max(0, ((x + 0.5) * mw) / w - 0.5), x0 = Math.min(mw - 1, fx | 0), x1 = Math.min(mw - 1, x0 + 1), tx = fx - x0;
        const v = (m[y0 * mw + x0] * (1 - tx) + m[y0 * mw + x1] * tx) * (1 - ty) + (m[y1 * mw + x0] * (1 - tx) + m[y1 * mw + x1] * tx) * ty;
        out[y * w + x] = v >= 0.5 ? 1 : 0;
      }
    }
    return out;
  }

  /**
   * rgba: Uint8ClampedArray (w*h*4). opts: { detail 1–5, thickness 1–3, cleanup 0–3 }.
   * Returns { gray: Uint8ClampedArray (w*h, 0 = ink, 255 = paper), inkRatio } at the input size.
   */
  function toLineArt(rgba, w, h, opts = {}) {
    const n = w * h;
    if (!(w > 0 && h > 0) || rgba.length < n * 4) throw new Error("Bad image size");
    const detail = clampInt(opts.detail, 1, 5, 3), thickness = clampInt(opts.thickness, 1, 3, 2), cleanup = clampInt(opts.cleanup, 0, 3, 2);
    const k = Math.min(1, DETAIL.size[detail - 1] / Math.max(w, h));
    const ww = Math.max(8, Math.round(w * k)), wh = Math.max(8, Math.round(h * k)), wn = ww * wh;
    const L = shrink(normalize(luminance(rgba, n)), w, h, ww, wh);
    const g1 = blur(L, ww, wh, 1.0), g2 = blur(L, ww, wh, 1.6);
    const tHi = DETAIL.thresh[detail - 1], tLo = tHi * 0.55;
    const weak = new Uint8Array(wn), strong = new Uint8Array(wn);
    for (let i = 0; i < wn; i++) {
      const d = g2[i] - g1[i]; // positive on the dark side of an edge
      if (d > tLo) weak[i] = 1;
      if (d > tHi) strong[i] = 1;
    }
    let m = keepConnected(weak, strong, ww, wh);
    m = removeSpecks(m, ww, wh, CLEANUP_AREA[cleanup]);
    let mask = growMask(m, ww, wh, w, h);
    const unit = Math.max(w, h) / 1200; // line weight relative to a 1200 px image
    mask = dilate(mask, w, h, Math.round((thickness - 1) * 1.3 * Math.max(0.5, unit)));
    const soft = new Float32Array(n);
    let ink = 0;
    for (let i = 0; i < n; i++) { soft[i] = mask[i] ? 0 : 255; ink += mask[i]; }
    const smooth = blur(soft, w, h, 0.7 * Math.max(0.6, unit));
    const gray = new Uint8ClampedArray(n);
    for (let i = 0; i < n; i++) gray[i] = smooth[i];
    return { gray, inkRatio: ink / n };
  }

  const api = { toLineArt, PRESETS, removeSpecks, dilate };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.LineArt = api;
})(typeof self !== "undefined" ? self : this);
