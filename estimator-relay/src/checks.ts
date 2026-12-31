// 사용자가 보낸 값 확인과 외부 서비스(Turnstile, Gumroad) 확인
import { STRUCTURE_LABELS, TRADES, type EstimateOptions } from "../../material-estimator-en/web/src/spec.ts";

export const FILE_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;
export type FileType = (typeof FILE_TYPES)[number];

/** 이름이나 헤더가 아니라 파일의 실제 앞부분으로 종류를 정합니다. */
export function sniff(b: Uint8Array): FileType | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (ascii(0, 5) === "%PDF-") return "application/pdf";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && ascii(1, 4) === "PNG") return "image/png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

export function cleanName(raw: string | null): string {
  let name = raw ?? "";
  try {
    name = decodeURIComponent(name);
  } catch {
    // 인코딩이 깨진 이름은 그대로 정리만 합니다.
  }
  return name.replace(/[\u0000-\u001f\u007f<>[\]]/g, " ").trim().slice(0, 100) || "drawing";
}

const positive = (v: unknown, max: number) => {
  const n = typeof v === "string" && /^\d{1,4}(\.\d{1,2})?$/.test(v) ? Number(v) : 0;
  return n > 0 && n <= max ? String(n) : "";
};

/** 정해진 값만 통과시킵니다. 모양이 틀리면 null. */
export function cleanOptions(v: any): EstimateOptions | null {
  if (!v || typeof v !== "object") return null;
  if (v.units !== "imperial" && v.units !== "metric") return null;
  if (typeof v.structure !== "string" || !Object.hasOwn(STRUCTURE_LABELS, v.structure)) return null;
  if (!Array.isArray(v.trades) || !v.trades.every((t: unknown) => TRADES.includes(t as string))) return null;
  return {
    units: v.units,
    structure: v.structure,
    trades: TRADES.filter((t) => v.trades.includes(t)),
    floorHeight: positive(v.floorHeight, 200),
    floors: positive(v.floors, 200),
    includeWaste: v.includeWaste === true,
    note: typeof v.note === "string" ? v.note.slice(0, 1000) : "",
  };
}

export async function humanCheck(url: string, secret: string, response: unknown): Promise<boolean> {
  if (typeof response !== "string" || !response || response.length > 2048) return false;
  try {
    const r = await fetch(`${url}/turnstile/v0/siteverify`, {
      method: "POST",
      body: new URLSearchParams({ secret, response }),
      signal: AbortSignal.timeout(10_000),
    });
    return ((await r.json()) as { success?: boolean }).success === true;
  } catch {
    return false; // 확인할 수 없으면 통과시키지 않습니다.
  }
}

export type LicenseCheck = { state: "valid"; quantity: number } | { state: "invalid" } | { state: "unknown" };

/** Gumroad에는 구매가 유효한지만 묻습니다. 사용 횟수는 우리 장부가 셉니다. */
export async function checkLicense(url: string, productId: string, key: string): Promise<LicenseCheck> {
  try {
    const r = await fetch(`${url}/v2/licenses/verify`, {
      method: "POST",
      body: new URLSearchParams({ product_id: productId, license_key: key, increment_uses_count: "false" }),
      signal: AbortSignal.timeout(10_000),
    });
    if (r.status === 404) return { state: "invalid" };
    if (!r.ok) return { state: "unknown" };
    const body = (await r.json()) as { success?: boolean; purchase?: Record<string, unknown> };
    const p = body.purchase;
    if (!body.success || !p) return { state: "invalid" };
    if (p.refunded || p.chargebacked || (p.disputed && !p.dispute_won)) return { state: "invalid" };
    const q = Number(p.quantity);
    return { state: "valid", quantity: Number.isInteger(q) && q > 0 ? q : 1 };
  } catch {
    return { state: "unknown" };
  }
}
