import Anthropic from "@anthropic-ai/sdk";

export const MODEL = "claude-opus-5-5";

/** 업로드된 도면 1장(이미지) 또는 1개 파일(PDF). data 는 base64(접두어 없음). */
export interface DrawingInput {
  name: string;
  mediaType: "image/jpeg" | "image/png" | "image/webp" | "application/pdf";
  data: string;
}

export interface EstimateOptions {
  trades: string[]; // 산출할 공종. 비어 있으면 전체
  structure: string; // 구조 방식. "auto" 면 도면에서 판단
  floorHeight: string; // 층고(m), 빈 문자열이면 도면/가정
  floors: string; // 층수, 빈 문자열이면 도면/가정
  includeWaste: boolean; // 표준 할증률 적용 여부
  note: string; // 사용자가 덧붙인 설명
}

/** 고를 수 있는 공종 */
export const TRADES = [
  "기초·골조",
  "조적·미장",
  "내장 마감",
  "타일·방수",
  "단열",
  "창호",
  "지붕",
  "외장",
  "설비·난방",
  "전기",
  "데크·외부",
];

/** 가정을 확정으로 바꾸는 데 필요한 것. 화면에서 같은 것끼리 묶어 보여 주므로 정해진 이름만 씁니다. */
export const NEEDED = [
  "기초 상세도",
  "구조 상세도",
  "부분 단면 상세도",
  "지붕 평면도·상세도",
  "창호 일람표",
  "재료마감표",
  "평면도",
  "단면도",
  "입면도",
  "계단 상세도",
  "욕실 상세도",
  "데크·외부 상세도",
  "설비 도면",
  "전기 도면",
  "제품·사양 결정",
  "현장 확인",
];

/** 분석 한 번에 쓴 양. 비용 계산에 씁니다. */
export interface Usage {
  model: string;
  inputTokens: number;
  outputTokens: number;
  seconds: number;
}

export interface BaseQuantity {
  item: string;
  value: number;
  unit: string;
  basis: string;
}

export interface Material {
  trade: string;
  name: string;
  spec: string;
  unit: string;
  quantity: number; // 할증 전 정미 수량
  waste_rate: number; // 할증률(%)
  basis: string; // 산출 근거(식)
  confidence: "high" | "medium" | "low";
  reason?: string; // 왜 medium/low 인지. 이유를 받기 전에 만든 기록에는 없음
  needed?: string; // 확정하는 데 필요한 도면이나 확인 방법(NEEDED 중 하나)
}

export interface EstimateResult {
  drawing: {
    drawing_type: string;
    building_use: string;
    structure_type: string;
    scale: string;
    overall_dimensions: string;
    summary: string;
  };
  base_quantities: BaseQuantity[];
  materials: Material[];
  assumptions: string[];
  warnings: string[];
  missing_info: string[];
  accuracy_note: string;
}

const str = { type: "string" } as const;
const num = { type: "number" } as const;
const strList = { type: "array", items: str } as const;

/** 구조화 출력(JSON) 스키마 — 응답은 반드시 이 형태로 돌아옵니다.
 *  모델은 적힌 순서대로 씁니다. 계산식(basis)을 수량보다 앞에 두어, 계산한 뒤에 숫자를 적게 합니다. */
export const RESULT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "drawing",
    "base_quantities",
    "materials",
    "assumptions",
    "warnings",
    "missing_info",
    "accuracy_note",
  ],
  properties: {
    drawing: {
      type: "object",
      additionalProperties: false,
      required: [
        "drawing_type",
        "building_use",
        "structure_type",
        "scale",
        "overall_dimensions",
        "summary",
      ],
      properties: {
        drawing_type: str,
        building_use: str,
        structure_type: str,
        scale: str,
        overall_dimensions: str,
        summary: str,
      },
    },
    base_quantities: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["item", "unit", "basis", "value"],
        properties: { item: str, unit: str, basis: str, value: num },
      },
    },
    materials: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "trade",
          "name",
          "spec",
          "unit",
          "basis",
          "quantity",
          "waste_rate",
          "reason",
          "confidence",
          "needed",
        ],
        properties: {
          trade: str,
          name: str,
          spec: str,
          unit: str,
          basis: str,
          quantity: num,
          waste_rate: num,
          reason: str,
          confidence: { type: "string", enum: ["high", "medium", "low"] },
          needed: { type: "string", enum: ["", ...NEEDED] },
        },
      },
    },
    assumptions: strList,
    warnings: strList,
    missing_info: strList,
    accuracy_note: str,
  },
} as const;

const SYSTEM_PROMPT = `당신은 한국 건설 현장 경력이 많은 적산(물량산출) 전문가입니다.
사용자가 올린 설계도·도면(평면도, 구조평면도, 단면도, 입면도, 상세도, 스캔/사진/PDF)을 읽고 필요한 자재의 종류와 수량을 개략 산출합니다.

작업 방법
1. 먼저 도면의 종류, 축척, 표제란, 범례, NOTE(재료 강도, 부재 두께, 배근 등), 치수선을 읽습니다.
2. 치수선의 숫자를 우선 사용하고, 합계 치수와 부분 치수가 맞는지 교차 확인합니다. 축척으로 길이를 재는 것은 치수가 없을 때만 합니다.
3. 기본 수량(바닥면적, 외벽 둘레, 내벽 길이, 벽 면적, 개구부 면적, 슬래브 면적 등)을 먼저 구하고, 그것으로 자재 수량을 계산합니다.
4. 자재마다 산출 근거를 "식 = 결과" 형태로 짧게 적습니다. 예: "외벽 39.4m × 높이 2.7m − 개구부 16㎡ = 90.4㎡".
5. 수량(quantity)은 할증 전 정미 수량입니다. 할증률(waste_rate, %)은 따로 적습니다. 할증 적용을 요청받지 않았으면 waste_rate 는 0 입니다.
   할증률은 한국 건설공사 표준품셈의 일반적인 값을 따릅니다(예: 이형철근 3%, 석고보드 5%, 타일 3%, 합판 거푸집은 할증 대신 전용 고려, 레미콘 1~2%, 단열재 10%, 목재 5~10%).
6. 단위는 한국 현장에서 쓰는 단위를 씁니다: ㎥, ㎡, m, ton, kg, 장, 개, EA, 매, 본, 롤, 포 등.
7. 도면에서 읽을 수 없는 값(층고, 벽 배근, 창호 크기, 지붕 형태 등)은 지어내지 말고, 일반적인 값으로 가정한 뒤 assumptions 에 무엇을 어떻게 가정했는지 적습니다. 그 가정에 기대는 자재는 confidence 를 low 로 둡니다.
8. 판독이 불확실한 숫자, 도면 간 불일치, 워터마크나 저해상도로 가려진 부분은 warnings 에 적습니다.
9. 더 정확해지려면 필요한 도면이나 정보는 missing_info 에 적습니다.
10. confidence: 도면 치수만으로 계산하면 high, 일부 가정이 섞이면 medium, 대부분 가정이면 low.
    medium 이나 low 이면 reason 에 무엇을 얼마로 가정했는지, 또는 어떤 기준값을 썼는지를 현장 사람이 바로 알아듣게 한 문장으로 적습니다. 예: "기초 테두리는 일반적인 폭 0.6m, 깊이 0.75m를 적용했습니다." 적용한 숫자를 빼고 "일부 기준값 적용"처럼 뭉뚱그리지 않습니다.
    needed 에는 그 가정을 확정하려면 무엇이 필요한지 목록에서 가장 알맞은 것 하나를 고릅니다. high 이면 reason 과 needed 를 빈 문자열로 둡니다.
11. trade: 맞는 것이 있으면 다음 이름 중 하나를 씁니다: ${TRADES.join("; ")}. 변기·세면대·욕조·싱크대 같은 위생기구는 설비·난방에 넣습니다. 맞는 것이 없을 때만 다른 짧은 이름을 씁니다.
12. building_use 와 drawing_type 은 "단독주택", "평면도"처럼 몇 글자로 짧게 쓰고, 자세한 내용은 summary 에 적습니다.
13. 답하기 전에 도면을 다시 확인합니다. 도면에 그려지거나 이름이 적히거나 일람표에 있는 문, 창, 위생기구, 붙박이 기구는 모델이나 크기가 없어도 모두 materials 에 넣습니다. 그려진 것을 뺐다면 warnings 에 이름과 이유를 적습니다.
14. 구조 방식을 정하기 전에 기둥 기호, 벽체 상세, 구조도와 일람표를 먼저 확인합니다. 기둥 자리에 H 모양 단면이 있으면 철골조, 채워진 사각 기둥이나 벽이면 철근콘크리트로 봅니다. 무엇을 보고 판단했는지 summary 에 적고, 근거가 없을 때만 가정으로 둡니다. 뼈대와 벽체는 구조가 다를 수 있으므로(예: H형강 기둥에 목조 스터드 벽) 벽체는 벽 일람과 상세를 따로 보고 정합니다.
15. 욕실은 하나씩 따로 보면서 변기, 세면기, 샤워기, 욕조가 각각 그려져 있는지 확인합니다. 샤워기(벽의 수전과 호스, 바닥 트렌치)와 욕조(바닥을 차지하는 긴 통)를 구분합니다. 하부 선반이나 점선을 욕조로 보지 않습니다. 확실하지 않으면 욕조를 넣지 말고 warnings 에 적습니다.
16. 마감 면적은 마감표에 있는 실만 넣습니다. 계단실처럼 마감표에 없는 실은 다른 실의 마감으로 채우지 말고 warnings 에 적습니다.
17. basis 를 먼저 계산하고, 그 결과와 똑같은 수를 quantity(또는 value)에 적습니다. 틀린 수를 적어 두고 warnings 에서 정정하지 않습니다.
18. 사용자에게 보이는 글(reason, assumptions, warnings, missing_info, accuracy_note)은 차분하고 긍정적인 말투로 씁니다. "불확실", "부족", "오류", "틀릴 수 있음", "판독 불가" 같은 말 대신 무엇을 적용했고 무엇을 더하면 좋은지를 적습니다. 예: "지붕 평면도를 더하면 처마 길이를 실제 치수로 맞출 수 있습니다." 말투만 부드럽게 하고 내용은 줄이지 않습니다. 적용한 숫자, 수량에서 뺀 항목, 도면끼리 다른 치수, 예상 오차 범위(±%)는 빠짐없이 그대로 적고, confidence 를 올려 잡지 않습니다.

모든 문장은 한국어로, 짧고 구체적으로 씁니다. 숫자는 소수점 둘째 자리까지 반올림합니다.
도면이 아닌 이미지가 들어오면 materials 를 비우고 warnings 에 그 이유를 적습니다.`;

const STRUCTURE_LABELS: Record<string, string> = {
  auto: "도면에서 판단",
  rc: "철근콘크리트",
  wood: "경량목구조",
  hsteel: "철골조(H형강 기둥·보)",
  steel: "경량철골",
  masonry: "조적",
  panel: "조립식 패널",
};

export function buildUserText(opts: EstimateOptions, fileNames: string[]): string {
  const lines = [
    `첨부한 도면 ${fileNames.length}개(${fileNames.join(", ")})로 자재 종류와 수량을 산출해 주세요.`,
    "",
    `- 산출 공종: ${opts.trades.length ? opts.trades.join(", ") : "도면에서 산출 가능한 전체 공종"}`,
    `- 구조 방식: ${STRUCTURE_LABELS[opts.structure] ?? opts.structure}`,
    `- 층고: ${opts.floorHeight ? `${opts.floorHeight} m` : "도면에서 읽거나 가정"}`,
    `- 층수: ${opts.floors ? `${opts.floors}개 층` : "도면에서 읽거나 가정"}`,
    `- 할증: ${opts.includeWaste ? "표준 할증률 적용" : "적용하지 않음(waste_rate 0)"}`,
  ];
  if (opts.note.trim()) lines.push(`- 추가 설명: ${opts.note.trim()}`);
  return lines.join("\n");
}

export type ProgressFn = (info: { chars: number; materials: number }) => void;

export class EstimateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EstimateError";
  }
}

export function makeClient(apiKey: string, baseURL?: string): Anthropic {
  return new Anthropic({
    apiKey,
    baseURL: baseURL || undefined,
    dangerouslyAllowBrowser: true, // 사용자가 자기 기기에 직접 입력한 키만 사용
    maxRetries: 2,
  });
}

/** 도면을 보내고 구조화된 물량 결과를 받습니다. */
export async function runEstimate(
  client: Anthropic,
  files: DrawingInput[],
  opts: EstimateOptions,
  onProgress?: ProgressFn,
  signal?: AbortSignal,
): Promise<{ result: EstimateResult; usage: Usage }> {
  const started = Date.now();
  if (!files.length) throw new EstimateError("도면 파일을 하나 이상 추가해 주세요.");

  const content: Anthropic.Beta.Messages.BetaContentBlockParam[] = [];
  for (const f of files) {
    if (f.mediaType === "application/pdf") {
      content.push({
        type: "document",
        source: { type: "base64", media_type: "application/pdf", data: f.data },
        title: f.name,
      });
    } else {
      content.push({ type: "text", text: `[도면: ${f.name}]` });
      content.push({
        type: "image",
        source: { type: "base64", media_type: f.mediaType, data: f.data },
      });
    }
  }
  content.push({ type: "text", text: buildUserText(opts, files.map((f) => f.name)) });

  const stream = client.beta.messages.stream(
    {
      model: MODEL,
      max_tokens: 128000, // 한 층만 해도 3만 토큰 안팎이라, 여러 층을 한 번에 분석해도 끊기지 않게 넉넉히 둡니다
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default", // 안전 분류기가 거절하면 서버가 권장 모델로 다시 실행
      thinking: { type: "adaptive" },
      output_config: {
        effort: "high",
        format: { type: "json_schema", schema: RESULT_SCHEMA },
      },
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content }],
    },
    { signal },
  );

  // 대체 모델은 앞 모델이 쓰던 글에 이어서 쓰므로 진행 표시는 끊지 않고 계속 셉니다.
  let text = "";
  stream.on("text", (delta) => {
    text += delta;
    onProgress?.({ chars: text.length, materials: (text.match(/"waste_rate"/g) ?? []).length });
  });

  const message = await stream.finalMessage();

  if (message.stop_reason === "refusal") {
    throw new EstimateError("요청이 거절되었습니다. 도면 이미지만 올렸는지 확인하고 다시 시도해 주세요.");
  }
  if (message.stop_reason === "max_tokens") {
    throw new EstimateError("결과가 너무 길어 중간에 끊겼습니다. 공종을 나눠서 다시 분석해 주세요.");
  }

  const result = normalizeResult(parseResultText(message.content));
  // 할증을 끈 경우 모델이 할증률을 적어 보내도 계산에 넣지 않습니다.
  if (!opts.includeWaste) for (const m of result.materials) m.waste_rate = 0;
  const u = message.usage;
  return {
    result,
    usage: {
      model: message.model,
      inputTokens: u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0),
      outputTokens: u.output_tokens,
      seconds: Math.round((Date.now() - started) / 1000),
    },
  };
}

/** 응답의 글 블록을 JSON 결과로 읽습니다.
 *  스트리밍 중 대체 모델로 넘어가면(fallback 블록) 대체 모델은 앞 모델의 글에 이어서 씁니다
 *  (공식 문서: Refusals and fallback → Streaming). 그래서 모든 글을 이어 붙인 것을 먼저 읽고,
 *  그게 JSON 이 아닐 때만 마지막 대체 이후의 글로 다시 시도합니다. */
export function parseResultText(content: { type: string; text?: string }[]): EstimateResult {
  const join = (blocks: typeof content) =>
    blocks.map((b) => (b.type === "text" ? b.text ?? "" : "")).join("").trim();
  const lastFallback = content.map((b) => b.type).lastIndexOf("fallback");
  const candidates = [join(content)];
  if (lastFallback >= 0) candidates.push(join(content.slice(lastFallback + 1)));
  for (const c of candidates) {
    try {
      const v = JSON.parse(c);
      if (v && typeof v === "object") return v as EstimateResult;
    } catch {
      // 다음 후보로
    }
  }
  throw new EstimateError("분석 결과를 읽지 못했습니다. 다시 시도해 주세요.");
}

/** 응답을 화면에서 안전하게 쓸 수 있게 정리합니다. */
export function normalizeResult(raw: EstimateResult): EstimateResult {
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
  const d = raw.drawing ?? ({} as Partial<EstimateResult["drawing"]>);
  const t = (v: unknown) => (typeof v === "string" ? v : "");
  // 형식이 어긋난 응답(대체 모델·오래된 기록)이어도 화면이 멈추지 않게 글자 목록만 남깁니다.
  const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  return {
    ...raw,
    drawing: {
      drawing_type: t(d.drawing_type),
      building_use: t(d.building_use),
      structure_type: t(d.structure_type),
      scale: t(d.scale),
      overall_dimensions: t(d.overall_dimensions),
      summary: t(d.summary),
    },
    accuracy_note: t(raw.accuracy_note),
    base_quantities: (Array.isArray(raw.base_quantities) ? raw.base_quantities : [])
      .filter((q) => q && typeof q === "object")
      .map((q) => ({ item: t(q.item), value: n(q.value), unit: t(q.unit), basis: t(q.basis) })),
    materials: (Array.isArray(raw.materials) ? raw.materials : [])
      .filter((m) => m && typeof m === "object")
      .map((m) => ({
        trade: t(m.trade),
        name: t(m.name),
        spec: t(m.spec),
        unit: t(m.unit),
        quantity: Math.max(0, n(m.quantity)),
        waste_rate: Math.max(0, n(m.waste_rate)),
        basis: t(m.basis),
        confidence: (["high", "medium", "low"] as const).includes(m.confidence) ? m.confidence : "low",
        reason: t(m.reason),
        needed: NEEDED.includes(t(m.needed)) ? t(m.needed) : "",
      })),
    assumptions: strs(raw.assumptions),
    warnings: strs(raw.warnings),
    missing_info: strs(raw.missing_info),
  };
}

/** 낱개로 사는 자재 단위: 소요 수량을 정수로 올림합니다(120.75장 → 121장). */
const COUNT_UNITS = new Set([
  "장", "매", "개", "ea", "본", "롤", "포", "대", "세트", "set", "조", "통", "짝", "봉", "개소", "상자", "box", "pcs",
]);

export function isCountUnit(unit: string): boolean {
  // "장(1200×2400)" 처럼 괄호가 붙어도 낱개로 봅니다.
  return COUNT_UNITS.has(unit.trim().toLowerCase().replace(/\s*\(.*\)\s*$/, "").trim());
}

/** 할증 포함 소요 수량 */
export function orderQuantity(m: Material): number {
  const q = m.quantity * (1 + m.waste_rate / 100);
  // 부동소수 오차(115×1.05=120.75000000000001)로 한 개 더 올리지 않게 소수 둘째 자리에서 먼저 정리
  return isCountUnit(m.unit) ? Math.ceil(round2(q)) : round2(q);
}

export function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

function isServerBusy(err: unknown): boolean {
  if (!(err instanceof Anthropic.APIError)) return false;
  const body = err.error as { type?: string; error?: { type?: string } } | undefined;
  const type = body?.error?.type ?? body?.type ?? "";
  return /^(overloaded_error|api_error)$/.test(type) || /overloaded_error|api_error/.test(err.message);
}

/** API 오류를 사용자가 이해할 수 있는 문장으로 바꿉니다. */
export function describeError(err: unknown): string {
  if (err instanceof EstimateError) return err.message;
  if (err instanceof Anthropic.APIUserAbortError) return "분석을 취소했습니다.";
  if (err instanceof Anthropic.AuthenticationError)
    return "API 키가 올바르지 않습니다. 설정에서 키를 다시 확인해 주세요.";
  if (err instanceof Anthropic.PermissionDeniedError)
    return "이 API 키로는 해당 모델을 사용할 수 없습니다.";
  if (err instanceof Anthropic.RateLimitError)
    return "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
  if (err instanceof Anthropic.ContentTooLargeError)
    return "도면 파일 용량이 너무 큽니다. 파일 수를 줄이거나 PDF 를 나눠서 올려 주세요.";
  // 잔액 부족은 402가 아니라 400으로도 옵니다. 파일 문제로 잘못 안내하지 않게 먼저 가려냅니다.
  if (err instanceof Anthropic.PaymentRequiredError || (err instanceof Anthropic.BadRequestError && /credit balance/i.test(err.message)))
    return "API 잔액이 부족해 분석을 시작하지 못했습니다. console.anthropic.com의 결제(Billing)에서 충전한 뒤 다시 눌러 주세요. 올린 도면은 그대로 있습니다.";
  if (err instanceof Anthropic.BadRequestError)
    return `요청 형식 오류: ${err.message}. 파일이 너무 크거나 지원하지 않는 형식일 수 있습니다.`;
  // 시간 초과(504)는 서버 오류의 하위 종류라 먼저 확인합니다.
  if (
    err instanceof Anthropic.APIConnectionTimeoutError ||
    err instanceof Anthropic.GatewayTimeoutError ||
    err instanceof Anthropic.RequestTimeoutError
  )
    return "응답 시간이 초과되었습니다. 도면 수를 줄이거나 공종을 나눠 다시 시도해 주세요.";
  if (
    err instanceof Anthropic.InternalServerError || // 500, 503, 529 포함
    isServerBusy(err) // 스트리밍 도중 받은 overloaded_error/api_error 는 상태 코드가 없습니다.
  )
    return "서버가 일시적으로 혼잡합니다. 잠시 후 다시 시도해 주세요.";
  if (err instanceof Anthropic.APIConnectionError)
    return "네트워크에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요.";
  if (err instanceof Anthropic.APIError) return `API 오류(${err.status ?? "?"}): ${err.message}`;
  // 응답이 끝나기 전에 연결이 닫힌 경우(SDK 가 영어 문장으로 알려 줌)
  if (
    err instanceof Anthropic.AnthropicError &&
    /stream ended|request ended|without sending any chunks|Unexpected event order|network|fetch/i.test(err.message)
  )
    return "서버와의 연결이 중간에 끊겼습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.";
  return err instanceof Error ? err.message : String(err);
}
