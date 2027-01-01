import type { DrawingInput } from "./estimate";
import { countPages, extractPages, pagesLabel, parsePages } from "./pdf";

/** Claude 가 처리하는 이미지 한도: 긴 변 2576px, 이미지당 약 4,784토큰(28×28px 당 1토큰).
 *  이보다 크면 서버가 어차피 줄이므로, 미리 맞춰 보내 업로드 시간과 데이터를 아낍니다. */
export const MAX_EDGE = 2576;
export const MAX_PIXELS = 4784 * 784;
/** API 요청 한 번의 최대 크기는 32MB. 지시문·여유분을 빼고 파일(base64) 합계를 30MB 로 제한합니다. */
export const MAX_TOTAL_BASE64 = 30 * 1024 * 1024;
export const MAX_FILES = 10;

export interface PreparedFile extends DrawingInput {
  id: string;
  thumb: string; // 미리보기용 data URL
  sizeLabel: string;
  /** 파일 전체 쪽수(그림은 1). 쪽수를 셀 수 없는 PDF는 0 */
  pageCount: number;
  /** 여러 쪽짜리 PDF: 쓸 쪽을 고를 수 있습니다. data 가 비어 있으면 아직 골라야 하는 상태입니다. */
  pdf?: {
    source: File;
    pageCount: number;
    draft: string; // 입력칸에 적힌 글
    used: number[] | null; // 고른 쪽(null 이면 전체)
  };
}

/** 보내는 파일 이름. 뽑아낸 PDF는 쪽 번호가 새로 매겨지므로 원본 쪽 번호를 함께 알려 줍니다. */
export const sendName = (f: PreparedFile) => (f.pdf?.used ? `${f.name} (원본 ${pagesLabel(f.pdf.used)}쪽)` : f.name);

/** 실제로 분석하는 쪽수. 셀 수 없으면 0 */
export const usedPages = (f: PreparedFile) => f.pdf?.used?.length ?? f.pageCount;

/** 결과에 남기는 이름: "집.pdf (22쪽 전체)", "집.pdf (81쪽 중 3쪽: 3, 8-9)", 그림은 이름만 */
export function fileLabel(f: PreparedFile): string {
  if (f.mediaType !== "application/pdf" || !f.pageCount) return f.name;
  if (f.pdf?.used) return `${f.name} (${f.pageCount}쪽 중 ${f.pdf.used.length}쪽: ${pagesLabel(f.pdf.used)})`;
  return `${f.name} (${f.pageCount}쪽${f.pageCount > 1 ? " 전체" : ""})`;
}

function readAsDataURL(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error ?? new Error("파일을 읽지 못했습니다."));
    r.readAsDataURL(blob);
  });
}

async function toBase64(blob: Blob): Promise<string> {
  const url = await readAsDataURL(blob);
  return url.slice(url.indexOf(",") + 1);
}

/** 파일을 그대로 디코딩합니다(data URL 로 바꾸면 큰 사진에서 메모리를 몇 배 더 씁니다). */
function loadImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(
        new Error(
          isHeic(file)
            ? `${file.name}: HEIC(고효율) 사진은 열 수 없습니다. 앱의 ‘촬영’ 버튼으로 찍거나, 카메라 설정에서 ‘고효율 사진’을 끄고 다시 찍어 주세요.`
            : `${file.name}: 이미지를 열 수 없습니다. JPG/PNG 형식인지 확인해 주세요.`,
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

/** 파일 앞부분이 "%PDF-" 인지 확인합니다. 일부 파일 앱은 이름·형식 정보 없이 파일을 넘겨줍니다. */
async function looksLikePdf(file: File): Promise<boolean> {
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) return true;
  const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  return String.fromCharCode(...head) === "%PDF-";
}

/** base64 로 바뀐 뒤의 크기(원본의 약 4/3) */
export const base64Size = (bytes: number) => Math.ceil(bytes / 3) * 4;

/** 사진·스캔·PDF 를 API 에 보낼 형태로 바꿉니다. 이미지는 처리 한도 안의 JPEG 로 줄입니다.
 *  budget: 아직 쓸 수 있는 요청 용량(base64 기준) */
export async function prepareFile(file: File, budget: number): Promise<PreparedFile> {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const tooBig = () =>
    new Error(`${file.name}: 용량이 커서 더 올릴 수 없습니다. 한 번에 보낼 수 있는 도면은 모두 합쳐 약 22MB 입니다.`);
  if (await looksLikePdf(file)) {
    const pageCount = await countPages(file);
    const pdf: PreparedFile = {
      id,
      name: /\.pdf$/i.test(file.name) ? file.name : `${file.name || "도면"}.pdf`,
      mediaType: "application/pdf",
      data: "",
      thumb: PDF_THUMB,
      sizeLabel: `${pageCount ? `${pageCount}쪽 · ` : ""}${humanSize(file.size)}`,
      pageCount,
      ...(pageCount > 1 ? { pdf: { source: file, pageCount, draft: "", used: null } } : {}),
    };
    if (base64Size(file.size) > budget) {
      // 여러 쪽이면 올려 둔 채로 쓸 쪽을 고르게 하고, 한 쪽짜리거나 열 수 없는 파일이면 막습니다.
      if (pageCount > 1) return pdf;
      throw tooBig();
    }
    pdf.data = await toBase64(file);
    return pdf;
  }
  if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) {
    throw new Error(`${file.name}: 이미지(JPG, PNG) 또는 PDF 파일만 올릴 수 있습니다.`);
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
    pageCount: 1,
  };
}

/** PDF에서 적어 준 쪽만 남깁니다. 너무 크면 이유를 담아 오류를 내고 f 는 그대로 둡니다. */
export async function applyPages(f: PreparedFile, text: string, budget: number): Promise<void> {
  if (!f.pdf) return;
  const { source, pageCount } = f.pdf;
  const pages = parsePages(text, pageCount);
  const all = pages.length === pageCount;
  const blob = all ? source : await extractPages(source, pages);
  if (base64Size(blob.size) > budget) {
    throw new Error(
      `고른 ${pages.length}쪽이 ${humanSize(blob.size)}라 한도(다른 도면과 합쳐 약 22MB)를 넘습니다. 쪽을 더 줄이거나 화면 캡처한 그림으로 올려 주세요.`,
    );
  }
  f.data = await toBase64(blob);
  f.pdf.used = all ? null : pages;
  f.pdf.draft = all ? "" : pagesLabel(pages);
  f.sizeLabel = all ? `${pageCount}쪽 전체 · ${humanSize(blob.size)}` : `${pageCount}쪽 중 ${pages.length}쪽 사용 · ${humanSize(blob.size)}`;
}
