// 여러 요청이 한꺼번에 와도 예산과 횟수를 넘지 않는지
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { fakeServices, readRun, startRelay } from "./helpers.mjs";

let fake, relay;
before(async () => {
  fake = await fakeServices();
  // 예약액 2.10달러 × 10건 = 21달러
  relay = await startRelay(fake, { LICENSE_DAY_USD: "21", RUNS_PER_LICENSE: "1", SESSIONS_PER_HOUR: "1000" });
});
after(async () => {
  await relay.stop();
  fake.stop();
});

test("서로 다른 이용권 50개가 동시에 시작해도 예산만큼(10건)만 분석", async () => {
  const ready = [];
  for (let i = 0; i < 50; i++) {
    const s = await relay.session(`LICENSE-${String(i).padStart(4, "0")}`);
    ready.push({ token: s.token, file: (await relay.upload(s.token)).file });
  }
  const results = await Promise.all(ready.map(({ token, file }) => relay.start(token, [file], "wait").then(readRun)));
  const done = results.filter((r) => r.result).length;
  const busy = results.filter((r) => r.code === "busy").length;
  assert.deepEqual({ done, busy }, { done: 10, busy: 40 });
  assert.equal(fake.messages.length, 10);
  // 실제 비용(건당 0.22달러)으로 정산돼 자리가 다시 납니다.
  assert.ok((await relay.waitRuns(10)).every((r) => r.cost === 220_000 && r.charged));
  assert.ok((await relay.run("LICENSE-0999", "ok")).result);
});

test("이용권 1개(1회)로 동시에 50번 요청해도 한 번만 분석", async () => {
  const before = fake.messages.length;
  const s = await relay.session("LICENSE-SAME");
  const { file } = await relay.upload(s.token);
  const results = await Promise.all(Array.from({ length: 50 }, () => relay.start(s.token, [file], "wait").then(readRun)));
  assert.equal(results.filter((r) => r.result).length, 1);
  assert.equal(fake.messages.length - before, 1);
  assert.ok(results.every((r) => r.result || ["already_running", "license_empty"].includes(r.code)));
  assert.equal((await relay.session("LICENSE-SAME")).error.code, "license_empty");
});
