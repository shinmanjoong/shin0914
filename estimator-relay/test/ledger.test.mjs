// 장부 규칙: 날짜가 바뀔 때와 정산. Node 내장 SQLite로 시험합니다.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { FREE_DROPS, LedgerCore, RESERVE, STALE, TRIAL_WINDOW } from "../src/ledger.ts";

const USD = 1_000_000;
const DAY = 86_400_000;
const NOW = Date.parse("2027-01-10T12:00:00Z");
const base = { trialDay: 4.2 * USD, trialMonth: 15 * USD, trialDayRuns: 5, licenseDay: 20 * USD, licenseMonth: 50 * USD };

function ledger(limits = {}) {
  const db = new DatabaseSync(":memory:");
  const sql = (q, ...a) => db.prepare(q).all(...a);
  return Object.assign(new LedgerCore(sql, { ...base, ...limits }), { q: sql });
}
const code = (r) => (r.ok ? "ok" : r.code);
let n = 0;
const run = () => `run-${++n}`;

test("무료 체험은 30일에 한 번", () => {
  const l = ledger();
  const r = l.reserve(NOW, "trial", "a", run());
  l.settle(r.id, "delivered", 0.3 * USD);
  assert.equal(code(l.reserve(NOW + 29 * DAY, "trial", "a", run())), "trial_used");
  assert.equal(code(l.reserve(NOW + 30 * DAY, "trial", "a", run())), "ok");
});

test("비용 없이 실패한 체험은 다시 할 수 있고, 돈이 든 시도는 3번까지", () => {
  const l = ledger({ trialDayRuns: 99 });
  for (let i = 0; i < 5; i++) l.settle(l.reserve(NOW, "trial", "a", run()).id, "failed", 0);
  for (let i = 0; i < 3; i++) l.settle(l.reserve(NOW, "trial", "a", run()).id, "failed", 1000);
  assert.equal(code(l.reserve(NOW, "trial", "a", run())), "trial_used");
});

test("하루 체험은 5회까지, 다음 날(UTC) 다시 열림", () => {
  const l = ledger();
  for (let i = 0; i < 5; i++) l.settle(l.reserve(NOW, "trial", `p${i}`, run()).id, "delivered", 0.1 * USD);
  assert.equal(code(l.reserve(NOW, "trial", "new", run())), "trial_closed");
  assert.equal(code(l.reserve(NOW + 12 * 3_600_000, "trial", "new", run())), "ok");
});

test("동시에 2건까지만 체험하고, 실제 비용으로 정산하면 자리가 다시 남", () => {
  const l = ledger();
  const a = l.reserve(NOW, "trial", "a", run());
  assert.equal(code(l.reserve(NOW, "trial", "b", run())), "ok");
  assert.equal(code(l.reserve(NOW, "trial", "c", run())), "trial_closed");
  l.settle(a.id, "failed", 0);
  assert.equal(code(l.reserve(NOW, "trial", "c", run())), "ok");
});

test("한 달 예산을 넘기지 않고, 다음 달에 다시 열림", () => {
  const l = ledger({ trialDayRuns: 99, trialDay: 99 * USD });
  let total = 0;
  for (let i = 0; ; i++) {
    const r = l.reserve(NOW, "trial", `p${i}`, run());
    if (!r.ok) break;
    l.settle(r.id, "delivered", 0.5 * USD);
    total += 0.5;
  }
  assert.equal(total, 13); // 15달러 - 예약액 2.10달러 = 12.90달러를 넘는 순간 멈춤
  assert.ok(l.spent(NOW, "trial").month <= 15 * USD);
  assert.equal(code(l.reserve(Date.parse("2027-01-31T23:59:59Z"), "trial", "z", run())), "trial_closed");
  assert.equal(code(l.reserve(Date.parse("2027-02-01T00:00:00Z"), "trial", "z", run())), "ok");
});

test("체험 예산이 다 차도 이용권은 쓸 수 있음", () => {
  const l = ledger({ trialMonth: 0 });
  l.putLicense("L", 10);
  assert.equal(code(l.reserve(NOW, "trial", "a", run())), "trial_closed");
  assert.equal(code(l.reserve(NOW, "license", "L", run())), "ok");
});

test("이용권 횟수: 결과를 받으면 빼고, 실패하면 빼지 않음", () => {
  const l = ledger();
  assert.equal(l.licenseLeft("L"), null);
  assert.equal(l.putLicense("L", 2), 2);
  l.settle(l.reserve(NOW, "license", "L", run()).id, "failed", 0.2 * USD);
  assert.equal(l.licenseLeft("L"), 2);
  const r = l.reserve(NOW, "license", "L", run());
  assert.equal(r.remaining, 1);
  l.settle(r.id, "delivered", 0.2 * USD);
  assert.equal(l.putLicense("L", 2), 1); // 다시 확인해도 쓴 횟수는 그대로
  l.settle(l.reserve(NOW, "license", "L", run()).id, "delivered", 0.2 * USD);
  assert.equal(code(l.reserve(NOW, "license", "L", run())), "license_empty");
  assert.equal(l.putLicense("L", 12), 10); // 수량을 더 사면 늘어남
});

test("끊긴 분석은 하루 2번까지 봐주고, 비용을 모르면 예약액 전부를 씀", () => {
  const l = ledger();
  l.putLicense("L", 10);
  for (let i = 0; i < FREE_DROPS; i++)
    assert.equal(l.settle(l.reserve(NOW, "license", "L", run()).id, "dropped", null).charged, false);
  assert.equal(l.settle(l.reserve(NOW, "license", "L", run()).id, "dropped", null).charged, true);
  assert.equal(l.licenseLeft("L"), 9);
  assert.equal(l.spent(NOW, "license").day, 3 * RESERVE);
  assert.equal(l.settle(l.reserve(NOW + DAY, "license", "L", run()).id, "dropped", null).charged, false);
});

test("같은 분석 번호와 동시 분석을 막고, 두 번 정산해도 한 번만 뺌", () => {
  const l = ledger();
  l.putLicense("L", 10);
  const r = l.reserve(NOW, "license", "L", "same-run");
  assert.equal(code(l.reserve(NOW, "license", "L", "same-run")), "duplicate_run");
  assert.equal(code(l.reserve(NOW, "license", "L", run())), "already_running");
  l.settle(r.id, "delivered", 1000);
  l.settle(r.id, "delivered", 1000);
  assert.equal(l.licenseLeft("L"), 9);
  assert.equal(code(l.reserve(NOW, "license", "L", "same-run")), "duplicate_run");
});

test("서버가 도중에 꺼진 분석은 20분 뒤 예약액 전부로 정산", () => {
  const l = ledger();
  l.putLicense("L", 10);
  l.reserve(NOW, "license", "L", run());
  assert.equal(code(l.reserve(NOW + STALE - 1, "license", "L", run())), "already_running");
  assert.equal(code(l.reserve(NOW + STALE, "license", "L", run())), "ok");
  assert.equal(l.spent(NOW, "license").day, 2 * RESERVE);
});

test("예산이 0이면 이용권 분석을 시작하지 않음", () => {
  const l = ledger({ licenseDay: 0, licenseMonth: 0 });
  l.putLicense("L", 10);
  assert.equal(code(l.reserve(NOW, "license", "L", run())), "busy");
});

test("한 달 예산의 80%에 닿으면 알림", () => {
  const l = ledger({ licenseDay: 99 * USD, licenseMonth: 10 * USD });
  l.putLicense("L", 10);
  const flags = [];
  for (let i = 0; i < 4; i++) {
    const r = l.reserve(NOW, "license", "L", run());
    flags.push(r.nearLimit);
    l.settle(r.id, "delivered", 2 * USD);
  }
  assert.deepEqual(flags, [false, false, false, true]);
});

test("30일이 지난 체험의 IP 값은 지우고 금액은 남김", () => {
  const l = ledger();
  l.settle(l.reserve(NOW, "trial", "ip:secret", run()).id, "delivered", 500);
  l.cleanup(NOW + TRIAL_WINDOW - 1);
  assert.equal(l.q("SELECT subject FROM runs")[0].subject, "ip:secret");
  l.cleanup(NOW + TRIAL_WINDOW);
  assert.match(l.q("SELECT subject FROM runs")[0].subject, /^expired:/);
  assert.equal(l.spent(NOW, "trial").month, 500);
});

test("업로드는 세션당 10개, 합계 22MB까지", () => {
  const l = ledger();
  for (let i = 0; i < 10; i++) assert.equal(l.addUpload("s", 1000, NOW), true);
  assert.equal(l.addUpload("s", 1000, NOW), false);
  assert.equal(l.addUpload("t", 20 * 1024 * 1024, NOW), true);
  assert.equal(l.addUpload("t", 3 * 1024 * 1024, NOW), false);
});

test("요청 횟수 제한은 시간이 지나면 풀림", () => {
  const l = ledger();
  assert.equal(l.hit(NOW, "k", 2, 1000), true);
  assert.equal(l.hit(NOW, "k", 2, 1000), true);
  assert.equal(l.hit(NOW, "k", 2, 1000), false);
  assert.equal(l.hit(NOW + 1000, "k", 2, 1000), true);
});
