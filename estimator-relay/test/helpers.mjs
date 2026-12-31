// 가짜 Anthropic·Gumroad·Turnstile 서버와, 실제 wrangler dev로 띄운 중계 서버
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import http from "node:http";
import net from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";

export const ORIGIN = "https://moonandcalm.netlify.app";
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const PDF = Buffer.from("%PDF-1.4\nfake drawing");

const TAKEOFF = {
  drawing: { drawing_type: "Floor plan", building_use: "Cabin", structure_type: "Wood", scale: "1/4", overall_dimensions: "24x20", summary: "" },
  base_quantities: [{ item: "Floor", value: 480, unit: "sq ft", basis: "24 × 20" }],
  materials: [1, 2].map((i) => ({ trade: "Framing", name: `Stud ${i}`, spec: "2x6", unit: "pcs", quantity: 70, waste_rate: 10, basis: "x", confidence: "high" })),
  assumptions: [], warnings: [], missing_info: [], accuracy_note: "",
};

/** 분석 요청의 메모(note)로 가짜 Claude의 행동을 고릅니다. */
export async function fakeServices() {
  const f = { messages: [], uploads: [], deleted: [], counts: 0, active: 0, maxActive: 0, closedEarly: 0, gumroad: {}, gumroadDown: false, gumroadCalls: [] };
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = Buffer.concat(chunks);
    const url = req.url.split("?")[0];
    const json = (status, v) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(v));

    if (url === "/turnstile/v0/siteverify") return json(200, { success: new URLSearchParams(body.toString()).get("response") === "human" });
    if (url === "/v2/licenses/verify") {
      const p = new URLSearchParams(body.toString());
      f.gumroadCalls.push(Object.fromEntries(p));
      if (f.gumroadDown) return json(500, {});
      const purchase = f.gumroad[p.get("license_key")];
      return purchase ? json(200, { success: true, purchase }) : json(404, { success: false });
    }
    if (req.headers.authorization !== "Bearer test-anthropic-key") return json(401, { type: "error", error: { type: "authentication_error", message: "no" } });
    if (url === "/v1/files" && req.method === "POST") {
      const id = `file_${f.uploads.length + 1}`;
      f.uploads.push({ id, body });
      return json(200, { id, type: "file", filename: "drawing.pdf", mime_type: "application/pdf", size_bytes: body.length, created_at: "2027-01-01T00:00:00Z", expires_at: null });
    }
    if (url.startsWith("/v1/files/") && req.method === "DELETE") {
      f.deleted.push(url.split("/").pop());
      return json(200, { id: url.split("/").pop(), type: "file_deleted" });
    }
    const request = JSON.parse(body.toString());
    const mode = /Additional notes: (\S+)/.exec(JSON.stringify(request))?.[1]?.replace(/["\\].*/, "") ?? "ok";
    if (url === "/v1/messages/count_tokens") {
      f.counts++;
      if (mode === "count-error") return json(400, { type: "error", error: { type: "invalid_request_error", message: "bad pdf" } });
      return json(200, { input_tokens: mode === "too-long" ? 100_001 : 5000 });
    }
    if (url !== "/v1/messages") return json(404, {});
    f.messages.push({ request, beta: req.headers["anthropic-beta"] });
    if (mode === "overloaded") return json(529, { type: "error", error: { type: "overloaded_error", message: "busy" } });

    f.maxActive = Math.max(f.maxActive, ++f.active);
    let open = true;
    res.on("close", () => {
      f.active--;
      open = false;
      if (!res.writableEnded) f.closedEarly++;
    });
    res.writeHead(200, { "content-type": "text/event-stream" });
    const ev = (type, d) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...d })}\n\n`);
    const usage = { input_tokens: 5000, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
    ev("message_start", { message: { id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-5", content: [], stop_reason: null, stop_sequence: null, usage } });
    ev("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
    if (mode === "slow") for (let i = 0; i < 100 && open; i++) await sleep(100);
    if (mode === "wait") await sleep(1200);
    const text = JSON.stringify(TAKEOFF);
    for (let i = 0; i < text.length; i += 40) ev("content_block_delta", { index: 0, delta: { type: "text_delta", text: text.slice(i, i + 40) } });
    if (mode === "cut") return res.destroy();
    if (mode === "stream-error") {
      ev("error", { error: { type: "overloaded_error", message: "busy" } });
      return res.end();
    }
    ev("content_block_stop", { index: 0 });
    const final = { ...usage, output_tokens: 10_000 };
    if (mode === "fallback")
      final.iterations = [
        { type: "message", model: "claude-opus-5-5", input_tokens: 5000, output_tokens: 1000, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
        { type: "fallback_message", model: "claude-opus-4-8", input_tokens: 5000, output_tokens: 10_000, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
      ];
    ev("message_delta", { delta: { stop_reason: mode === "refusal" ? "refusal" : "end_turn", stop_sequence: null }, usage: final });
    ev("message_stop", {});
    res.end();
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  return Object.assign(f, { url: `http://127.0.0.1:${server.address().port}`, stop: () => (server.closeAllConnections(), server.close()) });
}

const freePort = () =>
  new Promise((resolve) => {
    const s = net.createServer().listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });

export async function startRelay(fake, vars = {}) {
  const [port, inspector, dir] = [await freePort(), await freePort(), await mkdtemp(path.join(tmpdir(), "relay-"))];
  const all = {
    ANTHROPIC_BASE_URL: fake.url, GUMROAD_URL: fake.url, TURNSTILE_URL: fake.url,
    ANTHROPIC_API_KEY: "test-anthropic-key", TURNSTILE_SECRET: "t", TOKEN_SECRET: "token-secret", LEDGER_SALT: "salt",
    GUMROAD_PRODUCT_ID: "prod", LICENSE_DAY_USD: "20", LICENSE_MONTH_USD: "50", PING_MS: "200", ...vars,
  };
  const args = ["wrangler", "dev", "--port", port, "--inspector-port", inspector, "--ip", "127.0.0.1", "--persist-to", dir, "--show-interactive-dev-session=false"];
  for (const [k, v] of Object.entries(all)) args.push("--var", `${k}:${v}`);
  const child = spawn("npx", args.map(String), { cwd: path.join(import.meta.dirname, ".."), detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: "false", WRANGLER_HIDE_BANNER: "true" } });
  const relay = { url: `http://127.0.0.1:${port}`, out: "" };
  child.stdout.on("data", (d) => (relay.out += d));
  child.stderr.on("data", (d) => (relay.out += d));
  relay.stop = async () => {
    const gone = new Promise((r) => child.once("exit", r));
    process.kill(-child.pid, "SIGTERM");
    await gone;
    await rm(dir, { recursive: true, force: true });
  };
  for (let i = 0; ; i++) {
    if (await fetch(relay.url).then(() => true, () => false)) break;
    if (i > 150) throw new Error(`relay did not start:\n${relay.out}`);
    await sleep(200);
  }

  relay.post = (route, body, headers = {}) =>
    fetch(relay.url + route, { method: "POST", headers: { Origin: ORIGIN, ...headers }, body: Buffer.isBuffer(body) ? body : JSON.stringify(body) });
  relay.session = async (license) => {
    if (license && !fake.gumroad[license]) fake.gumroad[license] = { quantity: 1, email: "buyer@example.com" };
    const r = await relay.post("/v1/session", { turnstile: "human", license });
    return { status: r.status, ...(await r.json()) };
  };
  relay.upload = async (token, body = PDF, name = "plan.pdf") => {
    const r = await relay.post("/v1/files", body, { Authorization: `Bearer ${token}`, "X-File-Name": encodeURIComponent(name) });
    return { status: r.status, ...(await r.json()) };
  };
  relay.start = (token, files, note = "ok", extra = {}, init = {}) =>
    fetch(relay.url + "/v1/estimates", {
      method: "POST",
      headers: { Origin: ORIGIN, Authorization: `Bearer ${token}` },
      body: JSON.stringify({ runId: crypto.randomUUID(), files, options: { units: "imperial", structure: "wood", trades: [], floorHeight: "8", floors: "1", includeWaste: true, note }, ...extra }),
      ...init,
    });
  /** 세션부터 결과까지 한 번에 */
  relay.run = async (license, note) => {
    const s = await relay.session(license);
    if (!s.token) return { code: s.error.code };
    const { file } = await relay.upload(s.token);
    return readRun(await relay.start(s.token, [file], note));
  };
  /** 서버 로그에서 정산 기록(run)을 읽습니다. */
  relay.runs = () => [...relay.out.matchAll(/\{"event":"run".*?\}/g)].map((m) => JSON.parse(m[0]));
  relay.waitRuns = async (n) => {
    for (let i = 0; i < 100 && relay.runs().length < n; i++) await sleep(50);
    return relay.runs();
  };
  return relay;
}

export async function readRun(r) {
  if (!r.headers.get("content-type")?.includes("event-stream")) return { status: r.status, code: (await r.json()).error.code };
  const events = (await r.text()).split("\n\n").filter(Boolean).map((e) => {
    const [a, b] = e.split("\n");
    return { event: a.slice(7), data: JSON.parse(b.slice(6)) };
  });
  const last = events.at(-1);
  return { status: r.status, events, ...(last.event === "error" ? last.data : last.data) };
}
