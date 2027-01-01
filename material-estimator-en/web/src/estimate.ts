import Anthropic from "@anthropic-ai/sdk";
import {
  buildUserText,
  EstimateError,
  readResult,
  REQUEST_SETTINGS,
  type DrawingInput,
  type EstimateOptions,
  type EstimateResult,
  type Material,
} from "./spec";

export * from "./spec";

export type ProgressFn = (info: { chars: number; materials: number }) => void;

export function makeClient(apiKey: string, baseURL?: string): Anthropic {
  return new Anthropic({
    apiKey,
    baseURL: baseURL || undefined,
    dangerouslyAllowBrowser: true, // only a key the user typed into their own device
    maxRetries: 2,
  });
}

/** Sends the drawings and returns the structured take-off. */
export async function runEstimate(
  client: Anthropic,
  files: DrawingInput[],
  opts: EstimateOptions,
  onProgress?: ProgressFn,
  signal?: AbortSignal,
): Promise<EstimateResult> {
  if (!files.length) throw new EstimateError("Please add at least one drawing file.");

  const content: Anthropic.Beta.Messages.BetaContentBlockParam[] = [];
  for (const f of files) {
    if (f.mediaType === "application/pdf") {
      content.push({
        type: "document",
        source: { type: "base64", media_type: "application/pdf", data: f.data },
        title: f.name,
      });
    } else {
      content.push({ type: "text", text: `[Drawing: ${f.name}]` });
      content.push({
        type: "image",
        source: { type: "base64", media_type: f.mediaType, data: f.data },
      });
    }
  }
  content.push({ type: "text", text: buildUserText(opts, files.map((f) => f.name)) });

  const stream = client.beta.messages.stream(
    { ...REQUEST_SETTINGS, betas: [...REQUEST_SETTINGS.betas], messages: [{ role: "user", content }] },
    { signal },
  );

  // The fallback model continues the previous text, so progress keeps counting.
  let text = "";
  stream.on("text", (delta) => {
    text += delta;
    onProgress?.({ chars: text.length, materials: (text.match(/"waste_rate"/g) ?? []).length });
  });

  const message = await stream.finalMessage();

  return readResult(message, opts);
}

/** Units bought as whole pieces: order quantity is rounded up (120.75 sheets -> 121). */
const COUNT_UNITS = new Set([
  "ea", "each", "pc", "pcs", "piece", "pieces", "sheet", "sheets", "box", "boxes", "roll", "rolls", "bag", "bags",
  "bundle", "bundles", "set", "sets", "unit", "units", "stick", "sticks", "pail", "pails", "tube", "tubes",
  "carton", "cartons", "pallet", "pallets", "square", "squares", "sq", "board", "boards", "block", "blocks",
  "brick", "bricks", "panel", "panels", "door", "doors", "window", "windows",
  "stud", "studs", "joist", "joists", "rafter", "rafters", "truss", "trusses", "post", "posts", "bar", "bars",
  "length", "lengths", "bucket", "buckets", "can", "cans", "keg", "kegs", "cartridge", "cartridges",
  "pkg", "pkgs", "package", "packages", "pack", "packs",
]);

/** "Sheets (4×8 ft)", "pcs." and "EA" all count as whole pieces; "sq ft" and "lin ft" do not. */
export function isCountUnit(unit: string): boolean {
  const u = unit.trim().toLowerCase().replace(/\s*\(.*\)\s*$/, "").replace(/\.$/, "").trim();
  return COUNT_UNITS.has(u);
}

/** Order quantity including waste */
export function orderQuantity(m: Material): number {
  const q = m.quantity * (1 + m.waste_rate / 100);
  // Round to 2 decimals first so float error (115×1.05=120.75000000000001) does not add an extra piece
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

/** Turns API errors into sentences the user can understand. */
export function describeError(err: unknown): string {
  if (err instanceof EstimateError) return err.message;
  if (err instanceof Anthropic.APIUserAbortError) return "Analysis cancelled.";
  if (err instanceof Anthropic.AuthenticationError)
    return "The API key is invalid. Please check it in Settings.";
  if (err instanceof Anthropic.PermissionDeniedError)
    return "This API key cannot use the required model.";
  if (err instanceof Anthropic.RateLimitError)
    return "Too many requests. Please wait a moment and try again.";
  if (err instanceof Anthropic.ContentTooLargeError)
    return "The drawing files are too large. Upload fewer files or split the PDF.";
  // A low balance also arrives as a 400, so catch it before blaming the file.
  if (err instanceof Anthropic.PaymentRequiredError || (err instanceof Anthropic.BadRequestError && /credit balance/i.test(err.message)))
    return "Your API credit balance is too low. Check billing at console.anthropic.com.";
  if (err instanceof Anthropic.BadRequestError)
    return `Bad request: ${err.message}. A file may be too large or in an unsupported format.`;
  // Timeouts (504) are a subtype of server errors, so check them first.
  if (
    err instanceof Anthropic.APIConnectionTimeoutError ||
    err instanceof Anthropic.GatewayTimeoutError ||
    err instanceof Anthropic.RequestTimeoutError
  )
    return "The request timed out. Use fewer drawings or split the trades and try again.";
  if (
    err instanceof Anthropic.InternalServerError || // includes 500, 503, 529
    isServerBusy(err) // overloaded_error/api_error received mid-stream has no status code.
  )
    return "The server is busy right now. Please try again shortly.";
  if (err instanceof Anthropic.APIConnectionError)
    return "Cannot reach the network. Check your internet connection.";
  if (err instanceof Anthropic.APIError) return `API error (${err.status ?? "?"}): ${err.message}`;
  // The connection closed before the response finished (the SDK reports it in English)
  if (
    err instanceof Anthropic.AnthropicError &&
    /stream ended|request ended|without sending any chunks|Unexpected event order|network|fetch/i.test(err.message)
  )
    return "The connection to the server dropped. Check your internet connection and try again.";
  return err instanceof Error ? err.message : String(err);
}
