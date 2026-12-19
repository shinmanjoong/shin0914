import type { DrawingInput } from "./estimate";

/** Claude's image limit: 2576 px on the long edge, about 4,784 tokens per image (1 token per 28×28 px).
 *  Larger images get downscaled by the server anyway, so resize first to save upload time and data. */
export const MAX_EDGE = 2576;
export const MAX_PIXELS = 4784 * 784;
/** One API request can be at most 32 MB. Leaving room for the prompt, files (base64) are capped at 30 MB total. */
export const MAX_TOTAL_BASE64 = 30 * 1024 * 1024;
export const MAX_FILES = 10;

export interface PreparedFile extends DrawingInput {
  id: string;
  thumb: string; // data URL for the preview
  sizeLabel: string;
}

function readAsDataURL(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error ?? new Error("Could not read the file."));
    r.readAsDataURL(blob);
  });
}

/** Decodes the file directly (a data URL would use several times more memory for large photos). */
function loadImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(
        new Error(
          isHeic(file)
            ? `${file.name}: HEIC (high-efficiency) photos cannot be opened. Use the app's Camera button, or turn off high-efficiency photos in your camera settings and retake it.`
            : `${file.name}: cannot open this image. Make sure it is a JPG or PNG.`,
        ),
      );
    img.src = url;
  }).finally(() => URL.revokeObjectURL(url));
}

const isHeic = (f: File) => /^image\/hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name);

function draw(img: HTMLImageElement, maxEdge: number, mime: string, quality: number, maxPixels = Infinity): string {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const scale = Math.min(1, maxEdge / Math.max(iw, ih), Math.sqrt(maxPixels / (iw * ih)));
  const w = Math.max(1, Math.floor(iw * scale));
  const h = Math.max(1, Math.floor(ih * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; // put transparent PNG drawings on a white background
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL(mime, quality);
}

function humanSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const PDF_THUMB =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="10" fill="#fde8e8"/><text x="48" y="58" font-family="sans-serif" font-size="26" font-weight="700" text-anchor="middle" fill="#c0392b">PDF</text></svg>',
  );

/** Checks whether the file starts with "%PDF-". Some file apps hand over files without a name or type. */
async function looksLikePdf(file: File): Promise<boolean> {
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) return true;
  const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  return String.fromCharCode(...head) === "%PDF-";
}

/** Size after base64 encoding (about 4/3 of the original) */
export const base64Size = (bytes: number) => Math.ceil(bytes / 3) * 4;

/** Converts photos, scans and PDFs into the form sent to the API. Images become JPEGs within the limit.
 *  budget: request capacity still available (base64 bytes) */
export async function prepareFile(file: File, budget: number): Promise<PreparedFile> {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const tooBig = () =>
    new Error(`${file.name}: too large to add. All drawings in one analysis can total about 22 MB.`);
  if (await looksLikePdf(file)) {
    if (base64Size(file.size) > budget) throw tooBig();
    const url = await readAsDataURL(file);
    return {
      id,
      name: /\.pdf$/i.test(file.name) ? file.name : `${file.name || "document"}.pdf`,
      mediaType: "application/pdf",
      data: url.slice(url.indexOf(",") + 1),
      thumb: PDF_THUMB,
      sizeLabel: humanSize(file.size),
    };
  }
  if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) {
    throw new Error(`${file.name}: only images (JPG, PNG) or PDF files can be uploaded.`);
  }
  const img = await loadImage(file);
  const full = draw(img, MAX_EDGE, "image/jpeg", 0.92, MAX_PIXELS);
  const thumb = draw(img, 240, "image/jpeg", 0.8);
  const data = full.slice(full.indexOf(",") + 1);
  if (data.length > budget) throw tooBig();
  return {
    id,
    name: file.name || "photo.jpg",
    mediaType: "image/jpeg",
    data,
    thumb,
    sizeLabel: humanSize(Math.round((data.length * 3) / 4)),
  };
}
