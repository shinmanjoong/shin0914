import { DurableObject } from "cloudflare:workers";
import { EstimateError } from "../../material-estimator-en/web/src/spec.ts";
import { checkLicense, cleanName, cleanOptions, humanCheck, sniff } from "./checks.ts";
import { analyze, buildContent, countTokens, deleteFiles, makeClient, MAX_INPUT_TOKENS, storeFile, type StoredFile } from "./claude.ts";
import { LedgerCore, MAX_FILES, type Limits, type Pool, type ReserveError } from "./ledger.ts";
import { fingerprint, ipGroup, open, seal } from "./tokens.ts";

export interface Env {
  LEDGER: DurableObjectNamespace<Ledger>;
  ANTHROPIC_API_KEY: string;
  TURNSTILE_SECRET: string;
  TOKEN_SECRET: string; // 바꾸면 열려 있던 세션만 끊김
  LEDGER_SALT: string; // 바꾸면 이용권의 남은 횟수가 처음으로 돌아가므로 바꾸지 말 것
  RELAY_ENABLED: string;
  ALLOWED_ORIGINS: string;
  TRIAL_DAY_USD: string;
  TRIAL_MONTH_USD: string;
  TRIAL_DAY_RUNS: string;
  LICENSE_DAY_USD: string;
  LICENSE_MONTH_USD: string;
  RUNS_PER_LICENSE: string;
  SESSIONS_PER_HOUR: string;
  GUMROAD_PRODUCT_ID: string;
  ANTHROPIC_BASE_URL: string;
  GUMROAD_URL: string;
  TURNSTILE_URL: string;
  PING_MS: string;
}

const HOUR = 3_600_000;
const MAX_FILE_BYTES = 20 * 1024 * 1024;

/** 잘못 적은 한도는 0으로 봐서, 설정 실수로 돈이 새지 않게 합니다. */
const number = (v: string) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : 0);
const micro = (v: string) => Math.round(number(v) * 1_000_000);

/** 장부를 하나만 두어 모든 요청이 같은 예산을 보게 합니다. */
export class Ledger extends DurableObject<Env> {
  core: LedgerCore;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const limits: Limits = {
      trialDay: micro(env.TRIAL_DAY_USD),
      trialMonth: micro(env.TRIAL_MONTH_USD),
      trialDayRuns: number(env.TRIAL_DAY_RUNS),
      licenseDay: micro(env.LICENSE_DAY_USD),
      licenseMonth: micro(env.LICENSE_MONTH_USD),
    };
    this.core = new LedgerCore((q, ...args) => ctx.storage.sql.exec(q, ...args).toArray(), limits);
  }

  async hit(key: string, limit: number) {
    // 하루에 한 번 오래된 기록을 지웁니다.
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + 24 * HOUR);
    return this.core.hit(Date.now(), key, limit, HOUR);
  }
  addUpload(sid: string, bytes: number, expires: number) {
    return this.core.addUpload(sid, bytes, expires);
  }
  putLicense(subject: string, granted: number) {
    return this.core.putLicense(subject, granted);
  }
  licenseLeft(subject: string) {
    return this.core.licenseLeft(subject);
  }
  trialState(subject: string) {
    return this.ctx.storage.transactionSync(() => this.core.trialState(Date.now(), subject));
  }
  reserve(pool: Pool, subject: string, runId: string) {
    return this.ctx.storage.transactionSync(() => this.core.reserve(Date.now(), pool, subject, runId));
  }
  settle(id: number, outcome: "delivered" | "failed" | "dropped", cost: number | null) {
    return this.ctx.storage.transactionSync(() => this.core.settle(id, outcome, cost));
  }
  async alarm() {
    this.core.cleanup(Date.now());
    await this.ctx.storage.setAlarm(Date.now() + 24 * HOUR);
  }
}

type Code =
  | ReserveError
  | "bad_request"
  | "forbidden"
  | "session_expired"
  | "human_check_failed"
  | "license_invalid"
  | "license_unavailable"
  | "rate_limited"
  | "too_large"
  | "unsupported_file"
  | "analysis_failed"
  | "paused"
  | "server_error"
  | "not_found";

const ERRORS: Record<Code, [status: number, message: string]> = {
  bad_request: [400, "The request is not valid."],
  forbidden: [403, "This site cannot use the service."],
  session_expired: [401, "Your session has expired. Please try again."],
  human_check_failed: [403, "We could not confirm you are human. Please try again."],
  license_invalid: [403, "This license key is not valid."],
  license_unavailable: [503, "We cannot check license keys right now. Please try again later."],
  license_empty: [402, "This license has no analyses left."],
  trial_used: [402, "You have already used your free trial."],
  trial_closed: [503, "Free trials are full for now. Use a license or your own API key instead."],
  busy: [503, "The service is at capacity right now. No analysis was deducted. Please try again later."],
  duplicate_run: [409, "This analysis was already started."],
  already_running: [409, "Another analysis is still running. Wait for it to finish."],
  rate_limited: [429, "Too many requests. Please wait a while and try again."],
  too_large: [413, "The drawings are too large. Upload fewer pages or split the file."],
  unsupported_file: [415, "Only PDF, JPG, PNG or WebP drawings can be uploaded."],
  analysis_failed: [502, "The analysis failed. No analysis was deducted. Please try again."],
  paused: [503, "The service is paused. You can still use your own API key."],
  server_error: [500, "Something went wrong. Please try again."],
  not_found: [404, "Not found."],
};

class Fail extends Error {
  code: Code;
  constructor(code: Code) {
    super(code);
    this.code = code;
  }
}

interface Session {
  exp: number;
  sid: string;
  pool: Pool;
  subject: string;
}
interface Ticket extends StoredFile {
  exp: number;
  sid: string;
}

const log = (event: string, data: Record<string, unknown> = {}) => console.log(JSON.stringify({ event, ...data }));
const ledgerOf = (env: Env) => env.LEDGER.get(env.LEDGER.idFromName("main"));

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const origin = request.headers.get("Origin") ?? "";
    const allowed = env.ALLOWED_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean).includes(origin);
    const headers = new Headers({ "Cache-Control": "no-store", Vary: "Origin" });
    if (allowed) headers.set("Access-Control-Allow-Origin", origin);
    try {
      if (!allowed) throw new Fail("forbidden");
      if (request.method === "OPTIONS") {
        headers.set("Access-Control-Allow-Methods", "POST");
        headers.set("Access-Control-Allow-Headers", "Authorization, Content-Type, X-File-Name");
        headers.set("Access-Control-Max-Age", "86400");
        return new Response(null, { status: 204, headers });
      }
      const route = request.method === "POST" ? routes[new URL(request.url).pathname] : undefined;
      if (!route) throw new Fail("not_found");
      if (env.RELAY_ENABLED !== "true") throw new Fail("paused");
      if (!env.ANTHROPIC_API_KEY || !env.TURNSTILE_SECRET || !env.TOKEN_SECRET || !env.LEDGER_SALT) {
        log("missing_secret");
        throw new Fail("server_error");
      }
      return await route(request, env, ctx, headers);
    } catch (e) {
      const code = e instanceof Fail ? e.code : "server_error";
      if (!(e instanceof Fail)) log("server_error", { type: e instanceof Error ? e.name : "unknown" });
      const [status, message] = ERRORS[code];
      return Response.json({ error: { code, message } }, { status, headers });
    }
  },
} satisfies ExportedHandler<Env>;

type Route = (request: Request, env: Env, ctx: ExecutionContext, headers: Headers) => Promise<Response>;
const routes: Record<string, Route> = {
  "/v1/session": startSession,
  "/v1/files": uploadFile,
  "/v1/estimates": estimate,
};

/** 한도를 넘는 순간 읽기를 멈춥니다. */
async function readBody(request: Request, max: number): Promise<{ parts: Uint8Array[]; size: number }> {
  if (Number(request.headers.get("Content-Length")) > max) throw new Fail("too_large");
  const parts: Uint8Array[] = [];
  let size = 0;
  if (request.body)
    for await (const part of request.body as ReadableStream<Uint8Array>) {
      size += part.byteLength;
      if (size > max) throw new Fail("too_large");
      parts.push(part);
    }
  return { parts, size };
}

async function readJson(request: Request): Promise<any> {
  const { parts } = await readBody(request, 64 * 1024);
  try {
    const v = JSON.parse(await new Blob(parts).text());
    if (v && typeof v === "object") return v;
  } catch {
    // 아래에서 같은 오류로 알립니다.
  }
  throw new Fail("bad_request");
}

async function readSession(request: Request, env: Env): Promise<Session> {
  const token = request.headers.get("Authorization")?.replace(/^Bearer /, "");
  const session = await open<Session>(env.TOKEN_SECRET, "session", token);
  if (!session) throw new Fail("session_expired");
  return session;
}

async function startSession(request: Request, env: Env, _ctx: ExecutionContext, headers: Headers): Promise<Response> {
  const body = await readJson(request);
  const ledger = ledgerOf(env);
  const ip = await fingerprint(env.LEDGER_SALT, "ip", ipGroup(request.headers.get("CF-Connecting-IP") ?? "unknown"));
  if (!(await ledger.hit(`session:${ip}`, number(env.SESSIONS_PER_HOUR)))) throw new Fail("rate_limited");
  if (!(await humanCheck(env.TURNSTILE_URL, env.TURNSTILE_SECRET, body.turnstile))) throw new Fail("human_check_failed");

  let pool: Pool = "trial";
  let subject = ip;
  let remaining = 1;
  if (body.license !== undefined) {
    const key = typeof body.license === "string" ? body.license.trim().toUpperCase() : "";
    if (!env.GUMROAD_PRODUCT_ID || !/^[A-Z0-9-]{8,80}$/.test(key)) throw new Fail("license_invalid");
    pool = "license";
    subject = await fingerprint(env.LEDGER_SALT, "license", key);
    const check = await checkLicense(env.GUMROAD_URL, env.GUMROAD_PRODUCT_ID, key);
    if (check.state === "invalid") throw new Fail("license_invalid");
    // Gumroad가 응답하지 않으면 이미 아는 이용권만 받습니다.
    const left =
      check.state === "valid"
        ? await ledger.putLicense(subject, check.quantity * number(env.RUNS_PER_LICENSE))
        : await ledger.licenseLeft(subject);
    if (left === null) throw new Fail("license_unavailable");
    if (left < 1) throw new Fail("license_empty");
    remaining = left;
  } else {
    const state = await ledger.trialState(subject);
    if (state !== "ok") throw new Fail(state);
  }
  const session: Session = { exp: Date.now() + HOUR, sid: crypto.randomUUID(), pool, subject };
  return Response.json({ token: await seal(env.TOKEN_SECRET, "session", session), plan: pool, remaining }, { headers });
}

async function uploadFile(request: Request, env: Env, _ctx: ExecutionContext, headers: Headers): Promise<Response> {
  const session = await readSession(request, env);
  const { parts, size } = await readBody(request, MAX_FILE_BYTES);
  const head = new Uint8Array(await new Blob(parts).slice(0, 12).arrayBuffer());
  const type = sniff(head);
  if (!type) throw new Fail("unsupported_file");
  if (!(await ledgerOf(env).addUpload(session.sid, size, session.exp))) throw new Fail("too_large");
  let id: string;
  try {
    id = await storeFile(makeClient(env.ANTHROPIC_API_KEY, env.ANTHROPIC_BASE_URL), parts, type);
  } catch (e) {
    log("upload_failed", { status: (e as { status?: number }).status ?? null });
    throw new Fail("server_error");
  }
  const ticket: Ticket = { exp: session.exp, sid: session.sid, id, type, name: cleanName(request.headers.get("X-File-Name")) };
  return Response.json({ file: await seal(env.TOKEN_SECRET, "file", ticket) }, { headers });
}

async function estimate(request: Request, env: Env, ctx: ExecutionContext, headers: Headers): Promise<Response> {
  const session = await readSession(request, env);
  const body = await readJson(request);
  const options = cleanOptions(body.options);
  const tickets: unknown[] = Array.isArray(body.files) ? body.files : [];
  if (!options || typeof body.runId !== "string" || !/^[\w-]{8,64}$/.test(body.runId)) throw new Fail("bad_request");
  if (tickets.length < 1 || tickets.length > MAX_FILES || new Set(tickets).size !== tickets.length) throw new Fail("bad_request");
  const files: StoredFile[] = [];
  for (const t of tickets) {
    const ticket = await open<Ticket>(env.TOKEN_SECRET, "file", t);
    if (!ticket || ticket.sid !== session.sid) throw new Fail("bad_request");
    files.push({ id: ticket.id, type: ticket.type, name: ticket.name });
  }

  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  // 예산을 잡은 뒤에는 사용자가 끊어도 정산까지 마치도록 waitUntil에 맡깁니다.
  let started!: () => void;
  let refused!: (e: unknown) => void;
  const ready = new Promise<void>((resolve, reject) => ((started = resolve), (refused = reject)));
  ctx.waitUntil(runEstimate(env, session, body.runId, files, options, request.signal, writable, started).catch(refused));
  await ready;
  headers.set("Content-Type", "text/event-stream");
  return new Response(readable, { headers });
}

async function runEstimate(
  env: Env,
  session: Session,
  runId: string,
  files: StoredFile[],
  options: NonNullable<ReturnType<typeof cleanOptions>>,
  clientGone: AbortSignal,
  writable: WritableStream<Uint8Array>,
  started: () => void,
): Promise<void> {
  const ledger = ledgerOf(env);
  const run = await ledger.reserve(session.pool, session.subject, runId);
  if (!run.ok) throw new Fail(run.code);
  if (run.nearLimit) console.warn(JSON.stringify({ event: "budget_80_percent", pool: session.pool }));

  const client = makeClient(env.ANTHROPIC_API_KEY, env.ANTHROPIC_BASE_URL);
  const content = buildContent(files, options);
  const begin = Date.now();
  try {
    let tokens: number;
    try {
      tokens = await countTokens(client, content);
    } catch (e) {
      await ledger.settle(run.id, "failed", 0);
      log("count_failed", { status: (e as { status?: number }).status ?? null });
      throw new Fail("analysis_failed");
    }
    if (tokens > MAX_INPUT_TOKENS) {
      await ledger.settle(run.id, "failed", 0);
      throw new Fail("too_large");
    }

    started();
    const abort = new AbortController();
    const stop = () => abort.abort();
    if (clientGone.aborted) stop();
    clientGone.addEventListener("abort", stop);
    const writer = writable.getWriter();
    writer.closed.catch(stop);
    const encoder = new TextEncoder();
    const send = (event: string, data: unknown) =>
      writer.write(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
    const quietly = (event: string, data: unknown) => void send(event, data).catch(stop);

    quietly("ping", {});
    const ping = setInterval(() => quietly("ping", {}), number(env.PING_MS) || 15_000);
    let last = 0;
    const analysis = await analyze(
      client,
      content,
      options,
      (p) => {
        if (Date.now() - last < 500) return;
        last = Date.now();
        quietly("progress", p);
      },
      abort.signal,
    );
    clearInterval(ping);

    let outcome: "delivered" | "failed" | "dropped" = "failed";
    let error: string | null = null;
    if (abort.signal.aborted) outcome = "dropped";
    else if (analysis.ok) {
      // write는 받는 쪽이 읽어 가야 끝나므로, 여기까지 오면 결과가 나간 것입니다.
      outcome = await send("result", { result: analysis.result, remaining: run.remaining }).then(
        () => "delivered" as const,
        () => "dropped" as const,
      );
    } else {
      const e = analysis.error;
      error = e instanceof Error ? e.name : "unknown";
      const message = e instanceof EstimateError ? e.message : ERRORS.analysis_failed[1];
      await send("error", { code: "analysis_failed", message, charged: false }).catch(() => {});
    }
    const { charged } = await ledger.settle(run.id, outcome, analysis.cost);
    log("run", { pool: session.pool, outcome, charged, cost: analysis.cost, input: tokens, ms: Date.now() - begin, error });
    await writer.close().catch(() => {});
  } finally {
    await deleteFiles(client, files);
  }
}
