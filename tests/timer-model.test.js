import test from "node:test";
import assert from "node:assert/strict";
import { loadScripts } from "./helpers/content-harness.js";

const { project, format, anchor, place } = loadScripts(["src/content/timer-model.js"]);
const box = { width: 1000, height: 600, w: 180, h: 112 };

test("project only the last confirmation gap; split the projection at local midnight", () => {
  const at = new Date(2026, 10, 1, 23, 59, 58).getTime();
  const s = { at, todayMs: 600000, visitMs: 600000, todayOpenCount: 12, running: true };
  assert.equal(project(s, at - 1000).visitMs, 600000);
  assert.equal(project(s, at + 1000).todayMs, 601000);
  assert.equal(project(s, at + 1000).todayOpenCount, 12);
  assert.equal(project(s, at + 2000).todayOpenCount, 0);
  assert.deepEqual(structuredClone(project(s, at + 3000)), { todayMs: 1000, visitMs: 603000, todayOpenCount: 0 });
  assert.deepEqual(structuredClone(project(s, at + 60000)), { todayMs: 2000, visitMs: 604000, todayOpenCount: 0 });
  assert.deepEqual(structuredClone(project({ ...s, running: false }, at + 60000)), {
    todayMs: 0, visitMs: 600000, todayOpenCount: 0,
  });
  const next = { ...s, at: at + 3000, todayMs: 1000, visitMs: 603000, todayOpenCount: 1 };
  assert.equal(project(next, at + 4000).todayOpenCount, 1);
});

test("format floors the total, without wrapping on long visits", () => {
  assert.equal(format(999), "00:00:00");
  assert.equal(format(90061999), "25:01:01");
  assert.equal(format(360000000), "100:00:00");
});

test("position follows the nearest edges and temporary clamping preserves the saved distances", () => {
  assert.deepEqual(structuredClone(place(null, box)), { left: 804, top: 80 });
  for (const [left, xEdge] of [[12, "left"], [808, "right"]]) {
    for (const [top, yEdge] of [[10, "top"], [478, "bottom"]]) {
      const p = anchor({ left, top }, box);
      assert.deepEqual(structuredClone(p), { xEdge, yEdge, dx: 12, dy: 10 });
      assert.deepEqual(structuredClone(place(p, { ...box, width: 50, height: 60 })), { left: 0, top: 0 });
      assert.deepEqual(structuredClone(place(p, box)), { left, top });
    }
  }
  const p = anchor({ left: 1200, top: -5 }, box);
  assert.deepEqual(structuredClone(place(p, box)), { left: 820, top: 0 });
});
