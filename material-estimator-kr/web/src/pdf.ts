import { EncryptedPDFError, PDFDocument } from "pdf-lib";

/** "3, 5, 8-10" 을 [3,5,8,9,10] 으로 읽습니다. 빈칸이면 전체. 잘못 적었으면 이유를 담아 오류를 냅니다. */
export function parsePages(text: string, pageCount: number): number[] {
  const t = text.trim();
  if (!t) return Array.from({ length: pageCount }, (_, i) => i + 1);
  const pages = new Set<number>();
  for (const part of t.replace(/쪽|페이지/g, "").replace(/\s*[-~–]\s*/g, "-").split(/[\s,，、]+/).filter(Boolean)) {
    const m = /^(\d+)(?:-(\d+))?$/.exec(part);
    if (!m) throw new Error(`쪽 번호를 읽을 수 없습니다: “${part}”. 3, 5, 8-10처럼 적어 주세요.`);
    const from = Number(m[1]);
    const to = m[2] ? Number(m[2]) : from;
    if (from < 1 || to < from || to > pageCount) throw new Error(`이 PDF는 1~${pageCount}쪽입니다. “${part}”를 다시 확인해 주세요.`);
    for (let p = from; p <= to; p++) pages.add(p);
  }
  return [...pages].sort((a, b) => a - b);
}

/** [3,5,8,9,10] → "3, 5, 8-10" */
export function pagesLabel(pages: number[]): string {
  const out: string[] = [];
  for (let i = 0; i < pages.length; i++) {
    const start = pages[i];
    while (pages[i + 1] === pages[i] + 1) i++;
    out.push(pages[i] > start ? `${start}-${pages[i]}` : String(start));
  }
  return out.join(", ");
}

/** 쪽수. 암호가 걸렸거나 구조가 특이해 열 수 없으면 0(쪽 고르기 없이 파일째 보냅니다). */
export async function countPages(file: Blob): Promise<number> {
  try {
    return (await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false })).getPageCount();
  } catch {
    return 0;
  }
}

/** 고른 쪽만 담은 새 PDF. 그림을 다시 압축하지 않으므로 글자가 흐려지지 않습니다. */
export async function extractPages(file: Blob, pages: number[]): Promise<Blob> {
  const bytes = await file.arrayBuffer().catch(() => {
    throw new Error("파일을 다시 읽지 못했습니다. 파일을 옮기거나 지웠다면 다시 올려 주세요.");
  });
  try {
    const src = await PDFDocument.load(bytes, { updateMetadata: false });
    const out = await PDFDocument.create();
    for (const p of await out.copyPages(src, pages.map((n) => n - 1))) out.addPage(p);
    return new Blob([(await out.save()) as Uint8Array<ArrayBuffer>], { type: "application/pdf" });
  } catch (e) {
    throw new Error(
      e instanceof EncryptedPDFError
        ? "암호나 편집 제한이 걸린 PDF라 쪽을 고를 수 없습니다. 제한을 푼 파일로 올려 주세요."
        : "이 PDF에서 쪽을 뽑지 못했습니다. 필요한 쪽을 화면 캡처해 그림으로 올려 주세요.",
    );
  }
}
