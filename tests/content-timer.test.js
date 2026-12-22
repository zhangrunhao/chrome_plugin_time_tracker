import test from "node:test";
import assert from "node:assert/strict";
import { setImmediate } from "node:timers/promises";
import { pointer, runContent } from "./helpers/content-harness.js";

const snapshot = (overrides = {}) => ({ ok: true, data: {
  at: 0, todayMs: 60_000, visitMs: 0, todayOpenCount: 1, running: true, position: null, ...overrides,
} });
const invalidate = "WEBTRACE_TIMER_INVALIDATE";

test("visible timer updates once a second locally and stops estimating after one missed heartbeat", async () => {
  const page = runContent((message, at) => at === 0 ? snapshot() : { ok: false });
  await setImmediate();
  assert.deepEqual(page.intervals(), [1000, 4000]);
  assert.deepEqual(page.texts(), ["今日", "00:01:00", "本次", "00:00:00", "今日打开", "1 次"]);
  for (let i = 1; i <= 8; i++) {
    page.tick(i * 1000);
    await setImmediate();
    assert.equal(page.texts()[3], `00:00:0${Math.min(i, 4)}`);
    assert.equal(page.texts()[5], "1 次");
  }
  assert.equal(page.calls.length, 3);
  assert.ok(page.calls.every(m => m.type === "WEBTRACE_PAGE_VISIBILITY" && m.visible));
  assert.ok(page.calls[0].pageKey);
  assert.equal(page.deliver("WEBTRACE_TIMER_PROBE").pageKey, page.calls[0].pageKey);
  assert.equal(page.deliver("WEBTRACE_TIMER_PROBE", "other"), undefined);
});

test("a late heartbeat cannot replace a newer count", async () => {
  let response = snapshot();
  const page = runContent(() => response);
  await setImmediate();
  let resolve;
  response = new Promise(done => { resolve = done; });
  page.tick(4000);
  response = snapshot({ at: 4000, todayOpenCount: 2, running: false });
  page.deliver(invalidate);
  await setImmediate();
  assert.equal(page.texts()[5], "2 次");
  resolve(snapshot());
  await setImmediate();
  assert.equal(page.texts()[5], "2 次");
});

test("a deletion beats an older heartbeat and a hidden page cannot remount from a delayed reply", async () => {
  let response = snapshot();
  const page = runContent(() => response);
  await setImmediate();
  assert.equal(page.hosts.length, 1);
  let resolve;
  response = new Promise(done => { resolve = done; });
  page.tick(4000);
  response = { ok: true, data: null };
  page.deliver(invalidate);
  await setImmediate();
  assert.equal(page.hosts.length, 0);
  resolve(snapshot());
  await setImmediate();
  assert.equal(page.hosts.length, 0);
  assert.deepEqual(page.intervals(), [4000]);
  response = new Promise(done => { resolve = done; });
  page.tick(8000);
  page.window.emit("pagehide");
  resolve(snapshot());
  await setImmediate();
  assert.deepEqual(page.intervals(), []);
  assert.equal(page.hosts.length, 0);
  response = snapshot({ at: 8000, running: false, todayOpenCount: 2 });
  page.window.emit("pageshow", { persisted: true });
  page.document.emit("visibilitychange");
  await setImmediate();
  page.tick(9000);
  assert.equal(page.hosts.length, 1);
  assert.deepEqual(page.intervals(), [1000, 4000]);
  assert.equal(page.texts()[3], "00:00:00");
  assert.equal(page.texts()[5], "2 次");
});

test("activity invalidation freezes projection and resumes from fresh totals, without extra confirmations", async () => {
  let response = snapshot();
  const page = runContent(() => response);
  await setImmediate();
  page.tick(1000);
  response = snapshot({ at: 1000, visitMs: 1000, running: false });
  page.deliver(invalidate);
  await setImmediate();
  page.tick(2000);
  assert.equal(page.texts()[3], "00:00:01");
  response = snapshot({ at: 2000, visitMs: 1000, todayMs: 61000 });
  page.document.emit("fullscreenchange");
  await setImmediate();
  page.tick(3000);
  assert.deepEqual(page.texts(), ["今日", "00:01:02", "本次", "00:00:02", "今日打开", "1 次"]);
  assert.deepEqual(page.calls.map(m => m.type), ["WEBTRACE_PAGE_VISIBILITY", "WEBTRACE_TIMER_READ", "WEBTRACE_TIMER_READ"]);
});

test("a read requested before drag cannot overwrite a successful save", async () => {
  let resolve;
  const pending = new Promise(done => { resolve = done; });
  const page = runContent((message, now) => {
    if (message.type === "WEBTRACE_TIMER_POSITION_SET") return { ok: true, data: true };
    return now === 0 ? snapshot() : pending;
  });
  await setImmediate();
  const host = page.hosts[0];
  page.tick(4000);
  pointer(host, "pointerdown", 810, 90);
  pointer(host, "pointermove", 106, 110);
  pointer(host, "pointerup", 106, 110);
  await setImmediate();
  assert.deepEqual(page.calls.at(-1).position, { xEdge: "left", yEdge: "top", dx: 100, dy: 100 });
  resolve(snapshot());
  await setImmediate();
  page.tick(5000);
  assert.equal(host.style.left, "100px");
});
