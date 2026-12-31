// Claude 호출: 도면 임시 보관, 토큰 계산, 분석, 비용 계산
import Anthropic from "@anthropic-ai/sdk";
import {
  buildUserText,
  readResult,
  REQUEST_SETTINGS,
  type EstimateOptions,
  type EstimateResult,
} from "../../material-estimator-en/web/src/spec.ts";
import type { FileType } from "./checks.ts";

export const MAX_INPUT_TOKENS = 100_000;

export interface StoredFile {
  id: string;
  type: FileType;
  name: string;
}

export const makeClient = (apiKey: string, baseURL: string) => new Anthropic({ apiKey, baseURL, maxRetries: 1 });

/** 원래 파일 이름은 Anthropic의 파일 목록에 남기지 않습니다. 1시간 뒤 저절로 만료됩니다. */
export async function storeFile(client: Anthropic, parts: Uint8Array[], type: FileType): Promise<string> {
  const file = new File(parts, `drawing.${type.split("/")[1]}`, { type });
  return (await client.files.upload({ file, expires_in_seconds: 3600 })).id;
}

export async function deleteFiles(client: Anthropic, files: StoredFile[]): Promise<void> {
  const done = await Promise.allSettled(files.map((f) => client.files.delete(f.id)));
  const failed = done.filter((d) => d.status === "rejected").length;
  if (failed) console.warn(JSON.stringify({ event: "delete_failed", files: failed }));
}

type Content = Anthropic.Beta.Messages.BetaContentBlockParam[];

export function buildContent(files: StoredFile[], opts: EstimateOptions): Content {
  const content: Content = [];
  for (const f of files) {
    const source = { type: "file", file_id: f.id } as const;
    if (f.type === "application/pdf") content.push({ type: "document", source, title: f.name });
    else content.push({ type: "text", text: `[Drawing: ${f.name}]` }, { type: "image", source });
  }
  content.push({ type: "text", text: buildUserText(opts, files.map((f) => f.name)) });
  return content;
}

export async function countTokens(client: Anthropic, content: Content): Promise<number> {
  const { model, system, thinking, output_config } = REQUEST_SETTINGS;
  const r = await client.beta.messages.countTokens({
    model,
    system,
    thinking,
    output_config,
    messages: [{ role: "user", content }],
  });
  return r.input_tokens;
}

/** 100만 토큰당 달러(2026-12-10 기준). 목록에 없는 모델은 비싼 쪽으로 셉니다. */
const PRICES: Record<string, [input: number, output: number]> = { "claude-opus-5-5": [4, 20] };
const OTHER_PRICE: [number, number] = [5, 25];

interface Tokens {
  model?: string | null;
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
}

/** 실제 비용(100만분의 1달러). 다른 모델로 넘어갔으면 모델마다 따로 셉니다. */
export function costOf(model: string, usage: Tokens & { iterations?: unknown }): number {
  const steps = (Array.isArray(usage.iterations) && usage.iterations.length ? usage.iterations : [usage]) as Tokens[];
  let sum = 0;
  for (const s of steps) {
    const [i, o] = PRICES[s.model ?? model] ?? OTHER_PRICE;
    const input = s.input_tokens + 1.25 * (s.cache_creation_input_tokens ?? 0) + (s.cache_read_input_tokens ?? 0);
    sum += input * i + s.output_tokens * o;
  }
  return Math.ceil(sum);
}

export type Analysis =
  | { ok: true; result: EstimateResult; cost: number }
  | { ok: false; error: unknown; cost: number | null };

/** 분석을 돌립니다. 비용을 알 수 없는 상태로 끝나면 cost는 null입니다. */
export async function analyze(
  client: Anthropic,
  content: Content,
  opts: EstimateOptions,
  onProgress: (p: { chars: number; materials: number }) => void,
  signal: AbortSignal,
): Promise<Analysis> {
  let cost: number | null = null;
  try {
    // 다시 시도하면 비용이 두 번 들 수 있으므로 여기서는 재시도하지 않습니다.
    const stream = client.beta.messages.stream(
      { ...REQUEST_SETTINGS, betas: [...REQUEST_SETTINGS.betas], messages: [{ role: "user", content }] },
      { signal, maxRetries: 0 },
    );
    let chars = 0;
    let materials = 0;
    let tail = "";
    stream.on("text", (delta) => {
      chars += delta.length;
      const text = tail + delta;
      const found = text.split('"waste_rate"');
      materials += found.length - 1;
      tail = found[found.length - 1].slice(-11); // 두 조각에 걸친 "waste_rate"도 셉니다.
      onProgress({ chars, materials });
    });
    const message = await stream.finalMessage();
    cost = costOf(message.model, message.usage);
    return { ok: true, result: readResult(message, opts), cost };
  } catch (error) {
    // 상태 코드가 있는 오류는 분석이 시작되기 전에 거절된 것이라 비용이 없습니다.
    if (cost === null && error instanceof Anthropic.APIError && error.status) cost = 0;
    return { ok: false, error, cost };
  }
}
