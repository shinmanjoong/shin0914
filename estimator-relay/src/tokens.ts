// 세션 토큰과 파일 표를 암호화하고, IP와 이용권 코드를 되돌릴 수 없는 값으로 바꿉니다.
const enc = new TextEncoder();
const dec = new TextDecoder();

const toText = (b: Uint8Array) =>
  btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const toBytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function aesKey(secret: string) {
  const raw = await crypto.subtle.digest("SHA-256", enc.encode(secret));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

/** 내용을 볼 수도 고칠 수도 없는 표를 만듭니다. kind가 다르면 열리지 않습니다. */
export async function seal(secret: string, kind: string, data: { exp: number }): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: enc.encode(kind) },
    await aesKey(secret),
    enc.encode(JSON.stringify(data)),
  );
  const out = new Uint8Array(12 + body.byteLength);
  out.set(iv);
  out.set(new Uint8Array(body), 12);
  return toText(out);
}

export async function open<T extends { exp: number }>(secret: string, kind: string, token: unknown): Promise<T | null> {
  if (typeof token !== "string" || token.length > 4000) return null;
  try {
    const b = toBytes(token);
    const body = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: b.slice(0, 12), additionalData: enc.encode(kind) },
      await aesKey(secret),
      b.slice(12),
    );
    const data = JSON.parse(dec.decode(body)) as T;
    return data.exp > Date.now() ? data : null;
  } catch {
    return null;
  }
}

export async function fingerprint(salt: string, kind: string, value: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(salt), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, enc.encode(`${kind}:${value}`));
  return `${kind}:${toText(new Uint8Array(mac))}`;
}

/** IPv6는 한 집이 주소를 수없이 바꿔 쓸 수 있어 앞 64비트만 봅니다. */
export function ipGroup(ip: string): string {
  if (!ip.includes(":")) return ip;
  const [head, tail] = ip.toLowerCase().split("::");
  const h = head ? head.split(":") : [];
  const t = tail ? tail.split(":") : [];
  const full = tail === undefined ? h : [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill("0"), ...t];
  return full.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "")).join(":");
}
