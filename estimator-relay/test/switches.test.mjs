// 멈춤 스위치, 설정 실수, 요청 횟수 제한
import assert from "node:assert/strict";
import { test } from "node:test";
import { fakeServices, startRelay } from "./helpers.mjs";

async function withRelay(vars, fn) {
  const fake = await fakeServices();
  const relay = await startRelay(fake, vars);
  try {
    await fn(relay, fake);
  } finally {
    await relay.stop();
    fake.stop();
  }
}

test("RELAY_ENABLED=false면 즉시 멈춤", () =>
  withRelay({ RELAY_ENABLED: "false" }, async (relay) => {
    assert.equal((await relay.session()).error.code, "paused");
  }));

test("예산을 잘못 적으면 0으로 봐서 분석하지 않고, 상품 번호가 없으면 이용권을 받지 않음", () =>
  withRelay({ TRIAL_MONTH_USD: "abc", GUMROAD_PRODUCT_ID: "" }, async (relay, fake) => {
    assert.equal((await relay.session()).error.code, "trial_closed");
    assert.equal((await relay.session("KEY-ANY1")).error.code, "license_invalid");
    assert.equal(fake.messages.length, 0);
  }));

test("같은 곳에서 한 시간에 세션을 10번까지만 만듦", () =>
  withRelay({}, async (relay) => {
    for (let i = 0; i < 10; i++) assert.equal((await relay.session("KEY-RATE")).status, 200);
    assert.equal((await relay.session("KEY-RATE")).error.code, "rate_limited");
  }));
