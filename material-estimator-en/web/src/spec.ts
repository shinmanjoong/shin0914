// What to ask Claude for and how to read the answer. No SDK or browser code here:
// the relay server (estimator-relay/) imports this file too.

export const MODEL = "claude-opus-5-5";

/** One uploaded drawing (image) or file (PDF). data is base64 without a prefix. */
export interface DrawingInput {
  name: string;
  mediaType: "image/jpeg" | "image/png" | "image/webp" | "application/pdf";
  data: string;
}

export interface EstimateOptions {
  units: "imperial" | "metric"; // unit system for the take-off
  trades: string[]; // trades to estimate; empty means all
  structure: string; // structure type; "auto" = read from drawings
  floorHeight: string; // floor-to-floor height in the chosen unit; empty = read/assume
  floors: string; // number of storeys; empty = read/assume
  includeWaste: boolean; // apply standard waste allowances
  note: string; // extra notes from the user
}

export interface BaseQuantity {
  item: string;
  value: number;
  unit: string;
  basis: string;
}

/** Trades the user can pick. The relay server accepts only these names. */
export const TRADES = [
  "Concrete & rebar",
  "Framing",
  "Masonry & plaster",
  "Drywall & interior finishes",
  "Tile & waterproofing",
  "Insulation",
  "Doors & windows",
  "Roofing",
  "Siding & exterior",
  "Plumbing & HVAC",
  "Electrical",
  "Decks & sitework",
];

export interface Material {
  trade: string;
  name: string;
  spec: string;
  unit: string;
  quantity: number; // net quantity before waste
  waste_rate: number; // waste allowance (%)
  basis: string; // calculation basis (formula)
  confidence: "high" | "medium" | "low";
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

/** Structured output (JSON) schema: the response always comes back in this shape. */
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
        required: ["item", "value", "unit", "basis"],
        properties: { item: str, value: num, unit: str, basis: str },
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
          "quantity",
          "waste_rate",
          "basis",
          "confidence",
        ],
        properties: {
          trade: str,
          name: str,
          spec: str,
          unit: str,
          quantity: num,
          waste_rate: num,
          basis: str,
          confidence: { type: "string", enum: ["high", "medium", "low"] },
        },
      },
    },
    assumptions: strList,
    warnings: strList,
    missing_info: strList,
    accuracy_note: str,
  },
} as const;

const SYSTEM_PROMPT = `You are an experienced construction quantity surveyor / estimator.
The user uploads architectural or structural drawings (floor plans, framing/structural plans, sections, elevations, details; scans, photos or PDFs). Read them and produce a preliminary take-off of the materials needed and their quantities.

Method
1. First read the drawing type, scale, title block, legend, general notes (material grades, member sizes, reinforcement, etc.) and dimension strings.
2. Prefer written dimensions. Cross-check that overall dimensions match the sum of the partial dimensions. Only scale lengths off the drawing when no dimension is given.
3. Work out base quantities first (floor area, exterior wall perimeter, interior wall length, wall area, opening area, slab area, etc.), then derive material quantities from them.
4. For each material give a short calculation in the form "formula = result". Example: "Ext. wall 129.3 ft × 9 ft − openings 172 sq ft = 991.7 sq ft".
5. quantity is the net quantity before waste. Give the waste allowance separately as waste_rate (%). If waste was not requested, waste_rate is 0.
   Use common industry waste allowances (e.g. rebar 3–5%, drywall/gypsum board 10%, tile 10%, ready-mix concrete 3–5%, insulation 5–10%, framing lumber 10%, roofing shingles 10–15%).
6. Use the unit system the user asks for. Imperial: cu yd, sq ft, lin ft, ft, lb, ton, pcs, sheets, boxes, rolls, bags, squares (roofing). Metric: m³, m², m, kg, t, pcs, sheets, boxes, rolls, bags. Use standard North American / international product sizes that match the unit system (e.g. 4×8 ft or 1200×2400 mm sheets).
7. Never invent values you cannot read from the drawings (ceiling/floor height, wall reinforcement, window sizes, roof shape, etc.). Assume a typical value and record what you assumed in assumptions. Materials that depend on such an assumption get confidence low.
8. Record uncertain readings, inconsistencies between drawings, and areas hidden by watermarks or low resolution in warnings.
9. List the drawings or information that would improve accuracy in missing_info.
10. confidence: high when computed purely from drawing dimensions, medium when some assumptions are involved, low when mostly assumed.
11. trade: use one of these names whenever it fits: ${TRADES.join("; ")}. Sheathing belongs to Framing. Use another short name only when none fits.
12. building_use and drawing_type: a few words each, such as "Single-family house" and "Floor plan". Put details in summary.
13. Before answering, check the drawing again: every door, window, plumbing fixture and appliance that is drawn, labelled or scheduled must be in materials, even when its model or size is not given. If you leave out anything that is drawn, name it in warnings and say why.

Write every sentence in English, short and specific. Round numbers to two decimal places.
If an image is not a drawing, leave materials empty and explain why in warnings.`;

export const STRUCTURE_LABELS: Record<string, string> = {
  auto: "determine from drawings",
  rc: "reinforced concrete",
  wood: "light wood frame",
  steel: "light-gauge steel",
  masonry: "masonry",
  panel: "prefabricated / SIP panels",
};

const UNIT_LABELS: Record<string, string> = {
  imperial: "Imperial / US customary (ft, sq ft, cu yd, lb)",
  metric: "Metric (m, m², m³, kg)",
};

export function buildUserText(opts: EstimateOptions, fileNames: string[]): string {
  const h = opts.units === "metric" ? "m" : "ft";
  const lines = [
    `Please estimate material types and quantities from the ${fileNames.length} attached drawing(s) (${fileNames.join(", ")}).`,
    "",
    `- Units: ${UNIT_LABELS[opts.units] ?? opts.units}`,
    `- Trades: ${opts.trades.length ? opts.trades.join(", ") : "all trades that can be estimated from the drawings"}`,
    `- Structure: ${STRUCTURE_LABELS[opts.structure] ?? opts.structure}`,
    `- Floor-to-floor height: ${opts.floorHeight ? `${opts.floorHeight} ${h}` : "read from drawings or assume"}`,
    `- Number of storeys: ${opts.floors ? opts.floors : "read from drawings or assume"}`,
    `- Waste: ${opts.includeWaste ? "apply standard waste allowances" : "do not apply (waste_rate 0)"}`,
  ];
  if (opts.note.trim()) lines.push(`- Additional notes: ${opts.note.trim()}`);
  return lines.join("\n");
}

export class EstimateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EstimateError";
  }
}

/** Request settings shared by the app and the relay server, so both ask for the same take-off. */
export const REQUEST_SETTINGS = {
  model: MODEL,
  max_tokens: 64000,
  betas: ["server-side-fallback-2026-07-01"],
  fallbacks: "default", // if a safety classifier refuses, the server retries on the recommended model
  thinking: { type: "adaptive" },
  output_config: {
    effort: "high",
    format: { type: "json_schema", schema: RESULT_SCHEMA },
  },
  system: SYSTEM_PROMPT,
} as const;

/** Turns a finished response into a take-off, or throws an EstimateError the user can read. */
export function readResult(
  message: { stop_reason: string | null; content: { type: string; text?: string }[] },
  opts: Pick<EstimateOptions, "includeWaste">,
): EstimateResult {
  if (message.stop_reason === "refusal") {
    throw new EstimateError("The request was declined. Make sure you uploaded drawings only and try again.");
  }
  if (message.stop_reason === "max_tokens") {
    throw new EstimateError("The result was too long and got cut off. Split the trades into separate runs and try again.");
  }
  const result = normalizeResult(parseResultText(message.content));
  // With waste turned off, ignore any waste rate the model still sent.
  if (!opts.includeWaste) for (const m of result.materials) m.waste_rate = 0;
  return result;
}

/** Parses the response text blocks as the JSON result.
 *  If the stream switched to a fallback model (fallback block), that model continues the earlier
 *  text (docs: Refusals and fallback -> Streaming). So first try all text joined together, and
 *  only if that is not JSON, retry with the text after the last fallback. */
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
      // try the next candidate
    }
  }
  throw new EstimateError("Could not read the analysis result. Please try again.");
}

/** Cleans up the response so the UI can use it safely. */
export function normalizeResult(raw: EstimateResult): EstimateResult {
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
  const d = raw.drawing ?? ({} as Partial<EstimateResult["drawing"]>);
  const t = (v: unknown) => (typeof v === "string" ? v : "");
  // Keep only string items so malformed responses (fallback model, old history) never break the UI.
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
      })),
    assumptions: strs(raw.assumptions),
    warnings: strs(raw.warnings),
    missing_info: strs(raw.missing_info),
  };
}
