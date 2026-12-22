import assert from "node:assert/strict";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";

// Pass an extracted store ZIP directory to verify the actual release artifact.
const root = process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL("../", import.meta.url));
const domain = "demo-site-123456.org";
const second = "demo-site-234567.org";
const other = "https://example.org/";
const home = `https://${domain}/`;
const sub = `https://sub.${domain}/`;

async function until(description, read, accepts) {
  const limit = Date.now() + 10_000;
  let value;
  do {
    value = await read();
    if (accepts(value)) return value;
    await delay(100);
  } while (Date.now() < limit);
  assert.fail(`${description}: ${JSON.stringify(value)}`);
}

// Inspect closed roots via DevTools, never a test hook in the extension.
async function inspectTimer(context, page) {
  const session = await context.newCDPSession(page);
  function texts(node) {
    if (node.nodeType === 3) return [node.nodeValue];
    return (node.children ?? []).flatMap(texts);
  }
  return async () => {
    const { root } = await session.send("DOM.getDocument", { depth: -1, pierce: true });
    const found = [];
    function walk(node) {
      for (const shadow of node.shadowRoots ?? []) {
        const lines = texts(shadow);
        if (shadow.shadowRootType === "closed" && lines[0] === "今日" && lines[2] === "本次") {
          assert.equal(lines[4], "今日打开");
          found.push({ backendNodeId: node.backendNodeId, today: lines[1], visit: lines[3], opens: lines[5] });
        }
      }
      for (const child of node.children ?? []) walk(child);
      if (node.contentDocument) walk(node.contentDocument);
    }
    walk(root);
    assert.ok(found.length <= 1, "multiple timers, possibly in an iframe");
    if (!found.length) return null;
    const [{ backendNodeId, ...values }] = found;
    const { model } = await session.send("DOM.getBoxModel", { backendNodeId });
    return { ...values, x: model.border[0], y: model.border[1], width: model.width, height: model.height };
  };
}

async function readSite(worker, siteId) {
  return worker.evaluate(async id => {
    const state = (await chrome.storage.session.get("webtraceRuntimeV1")).webtraceRuntimeV1;
    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open("webtrace");
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    try {
      const rows = await new Promise((resolve, reject) => {
        const r = db.transaction("visits").objectStore("visits").getAll();
        r.onsuccess = () => resolve(r.result.filter(v => v.siteId === id));
        r.onerror = () => reject(r.error);
      });
      const [visit] = rows;
      return {
        count: rows.length, visitId: visit?.id, active: !!visit && state.activeVisitId === visit.id,
        duration: visit?.activeIntervals.reduce((sum, span) =>
          sum + ((span.endedAt ?? visit.lastConfirmedAt) - span.startedAt), 0),
      };
    } finally { db.close(); }
  }, siteId);
}

// An empty userDataDir asks Playwright for a disposable profile, removed on close.
const context = await chromium.launchPersistentContext("", {
  channel: "chromium", headless: true, viewport: { width: 1280, height: 800 }, locale: "zh-CN",
  args: [`--disable-extensions-except=${root}`, `--load-extension=${root}`],
});
try {
  console.log(`Chromium ${context.browser().version()}`);
  context.setDefaultTimeout(10_000);
  const errors = [];
  context.on("weberror", error => errors.push(error.error().message));
  await context.route(/^https?:\/\//, route => {
    const url = new URL(route.request().url());
    if (![domain, `sub.${domain}`, second, "example.org"].includes(url.hostname)) return route.abort();
    const frame = url.pathname === "/" ? `<iframe src="${home}frame"></iframe>` : "";
    return route.fulfill({ contentType: "text/html; charset=utf-8", body: `<!doctype html>
      <style>body{margin:0;height:3000px}main{height:60vh;background:#f5f7fa}div{font-size:50px;color:red}</style>
      <main><a href="${home}" target="_blank" rel="opener">同站页面</a>${frame}</main>` });
  });
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent("serviceworker");
  const page = await context.newPage();
  await page.goto(home);
  const timer = await inspectTimer(context, page);
  const ui = await context.newPage();
  await ui.goto(new URL("analysis.html", worker.url()).href);
  await ui.click("#manage-sites");
  for (const input of [domain, second]) {
    await ui.fill("input[name=name]", input);
    await ui.fill("input[name=input]", input);
    await ui.check("input[name=privacyConsent]");
    await ui.click('[data-action="add-site"]');
    await ui.locator(".manager-site").filter({ hasText: input }).waitFor();
  }
  await ui.click('[data-action="close-manager"]');
  const id = await ui.locator(".site-option").first().getAttribute("data-site-id");
  const site = () => readSite(worker, id);
  await page.bringToFront();
  await page.reload();
  await delay(400);
  assert.equal(await timer(), null);
  assert.equal((await site()).count, 0);
  await page.goto(other);
  await delay(400);
  assert.equal(await timer(), null);
  await page.goto(home);
  const card = await until("running timer", timer, value => value?.visit && value.visit !== "00:00:00");
  assert.equal(card.today, card.visit);
  assert.equal(card.opens, "1 次");
  assert.deepEqual([card.x, card.y, card.width, card.height], [1084, 80, 180, 112]);
  await page.reload();
  await until("refresh keeps the visit", timer, v => v?.opens === "1 次");
  await page.evaluate(() => scrollTo(0, 240));
  assert.equal((await timer()).y, 80);
  await page.evaluate(() => scrollTo(0, 0));
  await page.evaluate(() => document.querySelector("main").requestFullscreen());
  await page.waitForFunction(() => document.fullscreenElement?.querySelector(":scope > div"));
  assert.equal((await timer()).opens, "1 次");
  await page.evaluate(() => document.exitFullscreen());
  await page.waitForFunction(() => document.querySelector("html > div"));
  await page.mouse.move(1124, 100);
  await page.mouse.down();
  await page.mouse.move(72, 60, { steps: 6 });
  await page.mouse.up();
  await until("saved position", () => worker.evaluate(async key => (await chrome.storage.local.get(key))[key],
    `webtraceTimerPositionV1:${id}`), p => p?.dx === 32 && p.dy === 40);
  await page.goto(sub);
  await until("subdomain position and count", timer, v => v?.x === 32 && v.y === 40 && v.opens === "1 次");
  const popup = page.waitForEvent("popup");
  await page.click("main > a");
  const child = await popup;
  await child.bringToFront();
  await until("inherited child", await inspectTimer(context, child), v => v?.x === 32 && v.opens === "1 次");
  assert.equal((await site()).count, 1);
  await child.close();
  await page.bringToFront();
  await until("parent resumes", timer, Boolean);
  const before = await until("first confirmation", site, s => s.active && s.duration > 0);
  const { id: tabId, windowId: originalWindow } = await worker.evaluate(async url => {
    const { id, windowId } = (await chrome.tabs.query({})).find(t => t.url === url);
    return { id, windowId };
  }, sub);
  await worker.evaluate(async tabId => {
    const win = await chrome.windows.create({ tabId, focused: true });
    await chrome.windows.update(win.id, { focused: true });
  }, tabId);
  const after = await until("move without reload", site, s => s.active && s.duration >= before.duration + 3000);
  assert.equal(after.count, 1);
  assert.equal(after.visitId, before.visitId);
  assert.equal((await timer()).x, 32);
  // Headless Chromium can report both windows focused. Switch the active tab
  // in the target window for a deterministic pause, not synthetic focus events.
  const otherTab = await worker.evaluate(async id => {
    const { windowId } = await chrome.tabs.get(id);
    return (await chrome.tabs.create({ windowId, url: "about:blank", active: true })).id;
  }, tabId);
  const paused = await until("switch away from target tab", site, s => !s.active);
  await delay(1200);
  assert.equal((await site()).duration, paused.duration);
  await worker.evaluate(id => chrome.tabs.remove(id), otherTab);
  await worker.evaluate(async ({ tabId, windowId }) => {
    await chrome.tabs.move(tabId, { windowId, index: -1 });
    await chrome.tabs.update(tabId, { active: true });
    await chrome.windows.update(windowId, { focused: true });
  }, { tabId, windowId: originalWindow });
  const returned = await until("move back from single-tab window", site, s => s.active && s.duration > paused.duration);
  assert.equal(returned.count, 1);
  assert.equal(returned.visitId, before.visitId);
  await until("position and count after move", timer, v => v?.x === 32 && v.opens === "1 次");
  console.log("PASS: no backfill, one timer, seconds, scroll, fullscreen, drag, subdomain, child, tab pause and two window moves");

  // Some Chromium builds leave document.visibilityState at 'visible' while minimized.
  await worker.evaluate(id => chrome.windows.update(id, { state: "minimized" }), originalWindow);
  const minimized = await until("pause on minimize", site, s => !s.active);
  await delay(1200);
  assert.equal((await site()).duration, minimized.duration);
  await worker.evaluate(async id => {
    await chrome.windows.update(id, { state: "normal" });
    await chrome.windows.update(id, { focused: true });
  }, originalWindow);
  const resumed = await until("resume after restoring window", site, s => s.active && s.duration > minimized.duration);
  assert.equal(resumed.visitId, before.visitId);
  assert.equal(resumed.count, 1);
  console.log("PASS: minimize pauses and restore resumes the same visit");

  const independent = await context.newPage();
  // Chromium may set the active same-site tab as opener. Enter from outside the site.
  await independent.goto(other);
  await independent.goto(home);
  await independent.bringToFront();
  await until("two distinct visits", site, s => s.count === 2);
  await until("independent visit", await inspectTimer(context, independent), v => v?.opens === "2 次");
  await page.bringToFront();
  await until("original visit sees the site total", timer, v => v?.opens === "2 次");
  await ui.bringToFront();
  await ui.locator(".site-option").first().click();
  const count = ui.locator("#summary .summary-card").filter({ hasText: "今日打开次数" }).locator(".summary-value");
  await until("analysis and both timers agree", () => count.textContent(), value => value === "2");
  await independent.close();
  console.log("PASS: independent visits share today's opening count with the analysis page");

  await ui.click("#manage-sites");
  await ui.locator(".manager-site").filter({ hasText: domain }).locator('[data-action="request-delete"]').click();
  await ui.click('[data-action="confirm-delete"]');
  await until("history deleted", site, s => s.count === 0);
  await page.bringToFront();
  await until("old timer removed", timer, v => v === null);
  await page.goto(`https://${second}/`);
  await until("other site's default position and count", timer, v => v?.x === 1084 && v.opens === "1 次");
  await page.goto(home);
  await until("new visit, retained position", timer, v => v?.x === 32 && v.visit === "00:00:00" && v.opens === "1 次");
  assert.notEqual((await site()).visitId, before.visitId);
  assert.deepEqual(errors, []);
  console.log("PASS: deletion, site isolation, retained position and fresh visit");
} finally {
  await context.close();
}
