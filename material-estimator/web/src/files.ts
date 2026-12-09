import type { DrawingInput } from "./estimate";

/** Claude 가 처리하는 이미지 최대 해상도(긴 변). 더 크면 서버에서 줄이므로 미리 맞춰 보냅니다. */
export const MAX_EDGE = 2576;
export const MAX_PDF_BYTES = 30 * 1024 * 1024;
export const MAX_FILES = 10;

export interface PreparedFile extends DrawingInput {
  id: string;
  thumb: string; // 미리보기용 data URL
  sizeLabel: string;
}

function readAsDataURL(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error ?? new Error("파일을 읽지 못했습니다."));
    r.readAsDataURL(blob);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("이미지를 열 수 없습니다. JPG/PNG 형식인지 확인해 주세요."));
    img.src = src;
  });
}

function draw(img: HTMLImageElement, maxEdge: number, mime: string, quality: number): string {
  const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; // 투명 배경 PNG 도면을 흰 바탕으로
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

/** 사진·스캔·PDF 를 API 에 보낼 형태로 바꿉니다. 이미지는 긴 변 2576px 이하 JPEG 로 줄입니다. */
export async function prepareFile(file: File): Promise<PreparedFile> {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (isPdf) {
    if (file.size > MAX_PDF_BYTES) throw new Error(`${file.name}: PDF 는 30MB 이하만 올릴 수 있습니다.`);
    const url = await readAsDataURL(file);
    return {
      id,
      name: file.name,
      mediaType: "application/pdf",
      data: url.slice(url.indexOf(",") + 1),
      thumb: PDF_THUMB,
      sizeLabel: humanSize(file.size),
    };
  }
  if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) {
    throw new Error(`${file.name}: 이미지(JPG, PNG) 또는 PDF 파일만 올릴 수 있습니다.`);
  }
  const img = await loadImage(await readAsDataURL(file));
  const full = draw(img, MAX_EDGE, "image/jpeg", 0.92);
  const thumb = draw(img, 240, "image/jpeg", 0.8);
  const data = full.slice(full.indexOf(",") + 1);
  return {
    id,
    name: file.name || "photo.jpg",
    mediaType: "image/jpeg",
    data,
    thumb,
    sizeLabel: humanSize(Math.round((data.length * 3) / 4)),
  };
}
