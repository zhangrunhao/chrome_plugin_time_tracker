import { chromium } from "playwright";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const MINUTE_MS = 60_000;
const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const screenshotDirectory = join(projectRoot, "store-assets", "screenshots");

const DEMO_SITES = Object.freeze([
  { id: "trail", name: "山野手记", domain: "shanji-demo.org" },
  { id: "books", name: "纸间书房", domain: "paper-demo.net" },
  { id: "code", name: "代码手册", domain: "code-demo.org" },
]);

function localDayStart(now, daysAgo) {
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - daysAgo);
  return date.getTime();
}

function buildClosedVisit({ id, siteId, openedAt, activeMinutes }) {
  const firstIntervalMs = Math.round(activeMinutes * MINUTE_MS * 0.58);
  const secondIntervalMs = activeMinutes * MINUTE_MS - firstIntervalMs;
  const firstStartedAt = openedAt + MINUTE_MS;
  const firstEndedAt = firstStartedAt + firstIntervalMs;
  const secondStartedAt = firstEndedAt + 5 * MINUTE_MS;
  const secondEndedAt = secondStartedAt + secondIntervalMs;
  const endedAt = secondEndedAt + MINUTE_MS;

  return {
    id,
    siteId,
    openedAt,
    endedAt,
    activeIntervals: [
      { startedAt: firstStartedAt, endedAt: firstEndedAt },
      { startedAt: secondStartedAt, endedAt: secondEndedAt },
    ],
    lastConfirmedAt: endedAt,
    lastActivityAt: endedAt,
  };
}

export function buildDemoVisits(now = Date.now()) {
  const openPattern = [2, 3, 1, 4, 2, 5, 3, 4, 2, 3, 5, 4, 2, 3];
  const visits = [];

  for (let daysAgo = 13; daysAgo >= 0; daysAgo -= 1) {
    const patternIndex = 13 - daysAgo;
    const dayStart = localDayStart(now, daysAgo);
    const count = openPattern[patternIndex];

    for (let index = 0; index < count; index += 1) {
      const activeMinutes = 12 + ((patternIndex * 7 + index * 11) % 34);
      let openedAt = dayStart + (8 * 60 + 20 + index * 105) * MINUTE_MS;
      if (daysAgo === 0) {
        const latestEndedAt = now - 10 * MINUTE_MS - (count - 1 - index) * 82 * MINUTE_MS;
        openedAt = latestEndedAt - (activeMinutes + 7) * MINUTE_MS;
      }
      visits.push(buildClosedVisit({
        id: `trail-${daysAgo}-${index}`,
        siteId: "trail",
        openedAt,
        activeMinutes,
      }));
    }
  }

  for (const [siteId, dayOffset, activeMinutes] of [
    ["books", 1, 38],
    ["books", 4, 24],
    ["code", 2, 19],
    ["code", 7, 31],
  ]) {
    const openedAt = localDayStart(now, dayOffset) + (13 * 60 + dayOffset * 9) * MINUTE_MS;
    visits.push(buildClosedVisit({
      id: `${siteId}-${dayOffset}`,
      siteId,
      openedAt,
      activeMinutes,
    }));
  }

  return visits;
}

async function seedSyntheticData(page, now) {
  const visits = buildDemoVisits(now);
  await page.evaluate(async ({ sites, seededVisits }) => {
    // Register through the background so its live tracker sees the same sites.
    const ids = new Map();
    for (const { id, name, domain } of sites) {
      const result = await globalThis.chrome.runtime.sendMessage({ type: "WEBTRACE_ADD_SITE", name, input: domain });
      if (!result?.ok) throw new Error(`Cannot register sample site: ${name}`);
      ids.set(id, result.data.id);
    }

    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open("webtrace", 1);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
    const transaction = database.transaction("visits", "readwrite");
    const visitStore = transaction.objectStore("visits");
    for (const visit of seededVisits) {
      visitStore.put({ ...visit, siteId: ids.get(visit.siteId) });
    }
    await new Promise((resolve, reject) => {
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
    database.close();
  }, { sites: DEMO_SITES, seededVisits: visits });
}

async function captureFloatingTimer(context, page) {
  // A 2× screen keeps the actual 180px floating timer readable at store thumbnail size.
  const cdp = await context.newCDPSession(page);
  const url = `https://${DEMO_SITES[0].domain}/sunrise`;
  await page.route(url, route => route.fulfill({
    path: join(projectRoot, "scripts", "fixtures", "reading.html"), contentType: "text/html; charset=utf-8",
  }));
  await page.goto(url);
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 640, height: 400, deviceScaleFactor: 2, mobile: false,
  });
  await page.locator("html > div").waitFor({ state: "visible" });
  // Capture only once the extension itself has populated and advanced both counters.
  for (let attempt = 0; attempt < 40; attempt++) {
    const { root } = await cdp.send("DOM.getDocument", { depth: -1, pierce: true });
    const html = root.children.find(node => node.nodeName === "HTML");
    const shadow = html.children.find(node => node.shadowRoots)?.shadowRoots[0];
    const cells = shadow?.children[0]?.children ?? [];
    const [today, visit] = cells.filter(cell => cell.nodeName === "TIME").map(cell => cell.children[0].nodeValue);
    const opens = cells.find(cell => cell.nodeName === "DIV")?.children?.map(cell => cell.children?.[0]?.nodeValue);
    if (today && visit && today >= visit && visit >= "00:00:05" &&
      opens?.[0] === "今日打开" && /^\d+ 次$/.test(opens[1])) {
      const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
      await writeFile(join(screenshotDirectory, "03-floating-timer-1280x800.png"), Buffer.from(data, "base64"));
      console.log(`Floating timer: today ${today}, visit ${visit}, ${opens.join(" ")}`);
      return opens[1];
    }
    await page.waitForTimeout(250);
  }
  throw new Error("The live floating timer did not show both durations and today's opening count");
}

async function captureStoreScreenshots() {
  const extensionRoot = process.argv[2] ? resolve(process.argv[2]) : projectRoot;
  await mkdir(screenshotDirectory, { recursive: true });
  const profileDirectory = await mkdtemp(join(tmpdir(), "webtrace-store-profile-"));
  let context;

  try {
    context = await chromium.launchPersistentContext(profileDirectory, {
      channel: "chromium",
      headless: true,
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
      colorScheme: "light",
      locale: "zh-CN",
      timezoneId: "Asia/Shanghai",
      args: [
        `--disable-extensions-except=${extensionRoot}`,
        `--load-extension=${extensionRoot}`,
      ],
    });

    let [serviceWorker] = context.serviceWorkers();
    serviceWorker ??= await context.waitForEvent("serviceworker");
    const extensionId = new URL(serviceWorker.url()).host;
    await context.route(/^https?:/, route => route.abort());
    const page = await context.newPage();
    const runtimeErrors = [];
    context.on("weberror", error => runtimeErrors.push(error.error().message));
    context.on("console", message => {
      if (message.type() === "error") {
        runtimeErrors.push(message.text());
      }
    });

    await page.goto(`chrome-extension://${extensionId}/analysis.html`);
    await page.getByRole("button", { name: "管理网站" }).click();
    const manager = page.locator("#site-manager");
    await manager.locator('input[name="name"]').fill(DEMO_SITES[0].name);
    await manager.locator('input[name="input"]').fill(DEMO_SITES[0].domain);
    await manager.locator('input[name="input"]').blur();
    await page.screenshot({
      path: join(screenshotDirectory, "02-add-site-1280x800.png"),
      animations: "disabled",
    });
    await manager.getByRole("button", { name: "关闭" }).click();
    await seedSyntheticData(page, Date.now());
    // Include the same live visit in the timer and dashboard screenshots.
    const sample = await context.newPage();
    const opens = await captureFloatingTimer(context, sample);
    await sample.close();
    await page.bringToFront();
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.locator("#summary .summary-value").first().waitFor();
    await page.locator(".site-option").filter({ hasText: DEMO_SITES[0].name }).waitFor();
    await page.locator(".chart-point").first().waitFor();
    const count = await page.locator("#summary .summary-card").filter({ hasText: "今日打开次数" }).locator(".summary-value").textContent();
    if (`${count} 次` !== opens) throw new Error("Timer and dashboard opening counts differ");

    await page.screenshot({
      path: join(screenshotDirectory, "01-dashboard-1280x800.png"),
      animations: "disabled",
    });

    if (runtimeErrors.length > 0) {
      throw new Error(`Browser errors during capture:\n${runtimeErrors.join("\n")}`);
    }
  } finally {
    await context?.close();
    await rm(profileDirectory, { recursive: true, force: true });
  }
}

const invokedPath = process.argv[1] === undefined
  ? null
  : pathToFileURL(process.argv[1]).href;
if (invokedPath === import.meta.url) {
  captureStoreScreenshots().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
