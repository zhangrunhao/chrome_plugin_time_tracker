import {
  WEBTRACE_PAGE_VISIBILITY,
  WEBTRACE_TIMER_INVALIDATE,
  WEBTRACE_TIMER_POSITION_SET,
  WEBTRACE_TIMER_PROBE,
  WEBTRACE_TIMER_READ,
} from "../shared/protocol.js";
import { readTimerSnapshot } from "./timer-snapshot.js";

export function invalidateTimers(chrome, tabIds) {
  return Promise.allSettled(tabIds.map(tabId => chrome.tabs.sendMessage(
    tabId, { type: WEBTRACE_TIMER_INVALIDATE }, { frameId: 0 },
  )));
}

// Chrome 102–105 and startup snapshots can lack documentId. Ask the *current*
// main frame for its random key, without revealing the key we expect.
async function probeDocument(chrome, tabId, pageKey) {
  if (typeof pageKey !== "string" || !pageKey) return false;
  let timeout;
  try {
    const response = await Promise.race([
      chrome.tabs.sendMessage(tabId, { type: WEBTRACE_TIMER_PROBE }, { frameId: 0 }),
      new Promise(resolve => { timeout = setTimeout(resolve, 500); }),
    ]);
    return response?.pageKey === pageKey;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

export function createTimerMessages({ chrome, tracker, trackingRepository, positions, clock }) {
  async function handle(message, sender, at) {
    if (sender?.id !== chrome.runtime.id || sender.frameId !== 0 || !Number.isInteger(sender.tab?.id) ||
      !/^https?:\/\//i.test(sender.url) || "siteId" in message || "visitId" in message || "tabId" in message) {
      return null;
    }
    const page = { tabId: sender.tab.id, documentId: sender.documentId ?? null, url: sender.url };
    const current = tracker.getTimerDocument(page);
    if (!current) return null;
    const matches = current.documentId && page.documentId
      ? current.documentId === page.documentId
      : await probeDocument(chrome, page.tabId, message.pageKey);
    if (!matches) return null;

    if (message.type === WEBTRACE_PAGE_VISIBILITY) {
      if (typeof message.visible !== "boolean") return null;
      const event = {
        type: "PAGE_VISIBILITY", tabId: page.tabId, documentId: page.documentId,
        visible: message.visible, at,
      };
      // Minimizing a window may leave the page visible without a bounds or focus event.
      if (message.visible && Number.isInteger(current.activeWindowId)) {
        const window = await chrome.windows.get(current.activeWindowId);
        event.windowId = window.id;
        event.windowState = window.state;
      }
      await tracker.dispatch(event);
      if (!message.visible) return null;
    } else if (message.type !== WEBTRACE_TIMER_READ && message.type !== WEBTRACE_TIMER_POSITION_SET) {
      return null;
    }

    const target = tracker.getTimerTarget(page);
    if (!target) return null;
    if (message.type === WEBTRACE_TIMER_POSITION_SET) {
      await positions.save(target.siteId, message.position);
      return true;
    }
    const totals = await readTimerSnapshot(trackingRepository, target, clock.now());
    if (!totals) return null;
    return { ...totals, position: await positions.get(target.siteId) };
  }
  return { handle };
}
