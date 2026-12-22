import test from "node:test";
import assert from "node:assert/strict";
import { setImmediate } from "node:timers/promises";
import { createPage, loadScripts, pointer } from "./helpers/content-harness.js";

const values = { todayMs: 5_565_000, visitMs: 756_000, todayOpenCount: 12 };
function setup(success = true) {
  const page = createPage();
  const { createView } = loadScripts(["src/content/timer-model.js", "src/content/timer-view.js"]);
  const saves = [];
  const view = createView({ ...page, onSave: async p => { saves.push(structuredClone(p)); return success; } });
  assert.equal(page.hosts.length, 0);
  view.render(values, null);
  return { ...page, view, host: page.hosts[0], saves };
}

test("one closed timer survives fullscreen transitions without changing the saved anchor", () => {
  const { document, window, texts, hosts, view, host, saves } = setup();
  view.render(values, null);
  assert.equal(hosts.length, 1);
  assert.deepEqual(texts(), ["今日", "01:32:45", "本次", "00:12:36", "今日打开", "12 次"]);
  assert.deepEqual(host.getBoundingClientRect(), { left: 804, top: 80 });
  const player = document.createElement("div");
  document.fullscreenElement = player;
  document.emit("fullscreenchange");
  assert.equal(player.children[0], host);
  document.fullscreenElement = document.createElement("video");
  document.emit("fullscreenchange");
  assert.equal(document.fullscreenElement.children.length, 0);
  document.fullscreenElement = null;
  document.emit("fullscreenchange");
  assert.equal(hosts[0], host);
  assert.deepEqual(saves, []);
  view.remove();
  view.remove();
  assert.equal(hosts.length, 0);
  assert.equal(document.listeners.size + window.listeners.size, 0);
  // The page can retain a detached DOM node. It must no longer control the timer.
  assert.equal(host.listeners.size, 0);
  assert.deepEqual(texts(host), []);
});

test("zero and multi-digit opening counts update in place", () => {
  const { view, texts, host, hosts } = setup();
  view.render({ ...values, todayOpenCount: 0 }, null);
  assert.equal(texts()[5], "0 次");
  view.render({ ...values, todayOpenCount: 1234 }, null);
  assert.equal(texts()[5], "1234 次");
  assert.equal(hosts[0], host);
  assert.equal(hosts.length, 1);
});

test("drag retains the grab offset across renders and saves only once at release", async () => {
  const { host, saves, view, window } = setup();
  pointer(host, "pointerdown", 814, 90);
  pointer(host, "pointermove", 30, 484);
  view.render({ ...values, todayOpenCount: 13 }, null);
  assert.deepEqual(host.getBoundingClientRect(), { left: 20, top: 474 });
  assert.equal(saves.length, 0);
  pointer(host, "pointerup", 30, 484);
  pointer(host, "lostpointercapture", 30, 484);
  await setImmediate();
  assert.deepEqual(saves, [{ xEdge: "left", yEdge: "bottom", dx: 20, dy: 14 }]);
  window.innerHeight = 100;
  window.emit("resize");
  assert.equal(host.style.top, "0px");
  window.innerHeight = 600;
  window.emit("resize");
  assert.equal(host.style.top, "474px");
  assert.equal(saves.length, 1);
});

test("untrusted or cancelled drags cannot persist, and failed saves roll back", async () => {
  const { host, saves } = setup(false);
  for (const [end, options] of [["pointerup", { isTrusted: false }], ["pointercancel"], ["lostpointercapture"]]) {
    pointer(host, "pointerdown", 810, 90, options);
    pointer(host, "pointermove", 100, 50);
    pointer(host, end, 100, 50);
    assert.equal(host.style.left, "804px");
  }
  assert.deepEqual(saves, []);
  pointer(host, "pointerdown", 810, 90);
  pointer(host, "pointermove", 120, 55);
  pointer(host, "pointerup", 120, 55);
  await setImmediate();
  assert.equal(saves.length, 1);
  assert.equal(host.style.left, "804px");
});
