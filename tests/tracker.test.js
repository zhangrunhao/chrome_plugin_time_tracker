import test from "node:test";
import assert from "node:assert/strict";
import {
  createTrackerHarness,
  openVisit,
  runtimeState,
  siteConfigurationSignatureForTest,
  trackerSites,
} from "./helpers/tracker-fakes.js";

const navigationEvent = {
  type: "NAVIGATION_COMMITTED",
  tabId: 1,
  windowId: 1,
  url: "https://www.zhihu.com/",
  documentId: "doc-1",
  at: 1_000,
};

function trackedTab({
  tabId = 1,
  windowId = 1,
  siteId = "zhihu",
  visitId = "v1",
  visible = true,
  documentId = "doc-1",
} = {}) {
  return {
    tabId,
    windowId,
    openerTabId: null,
    documentId,
    currentSiteId: siteId,
    visitId,
    pendingInheritance: false,
    visible,
  };
}

function stateWithTrackedTab({ revision = 0, visible = true } = {}) {
  return runtimeState({
    revision,
    tabs: { "1": trackedTab({ visible }) },
    activeTabByWindow: { "1": 1 },
    windowStateById: { "1": "normal" },
    focusedWindowId: 1,
    activeVisitId: visible ? "v1" : null,
    lastEventAt: 1_000,
  });
}

function browserTab({
  id = 1,
  windowId = 1,
  url = "https://www.zhihu.com/",
  active = true,
  visible = true,
} = {}) {
  return { id, windowId, url, active, visible, title: "must not persist" };
}

function normalBrowserSnapshot(tabs = [browserTab()]) {
  return {
    windows: [{ id: 1, state: "normal", focused: true }],
    tabs,
    focusedWindowId: 1,
    idleState: "active",
  };
}

test("only the foreground tab can project time on a shared visit", async () => {
  const { tracker, repository } = createTrackerHarness();
  await tracker.ready;
  const page = { tabId: 1, documentId: "doc-1", url: "https://www.zhihu.com/" };
  await tracker.dispatch(navigationEvent);
  await tracker.dispatch({ type: "WINDOW_FOCUSED", windowId: 1 });
  await tracker.dispatch({ type: "TAB_ACTIVATED", tabId: 1, windowId: 1 });
  await tracker.dispatch({ type: "PAGE_VISIBILITY", ...page, visible: true });
  await tracker.dispatch({ type: "TAB_CREATED", windowId: 1, tabId: 2, openerTabId: 1, candidateUrl: page.url });
  const child = { ...page, tabId: 2, documentId: "doc-2" };
  assert.equal(tracker.getTimerTarget(child), null);
  await tracker.dispatch({ ...navigationEvent, ...child });
  const commits = repository.commitCalls;
  const current = tracker.getTimerTarget(page);
  assert.equal(current.running, true);
  assert.deepEqual(tracker.getTimerTarget(child), { ...current, running: false });
  assert.equal(tracker.getTimerTarget({ ...page, documentId: "old" }), null);
  assert.equal(tracker.getTimerTarget({ ...page, url: "https://bilibili.com/" }), null);
  assert.equal(repository.commitCalls, commits);
  await tracker.deleteSiteHistory("zhihu", 2_000);
  assert.equal(tracker.getTimerTarget(page), null);
});

test("only committed association and activity changes invalidate the affected timer", async () => {
  const notifications = [];
  const { tracker, repository } = createTrackerHarness({
    checkpoint: stateWithTrackedTab(), browserSnapshot: normalBrowserSnapshot(),
    openVisits: [openVisit({ activeIntervals: [{ startedAt: 1000, endedAt: null }] })],
    onTimerInvalidated: ids => notifications.push(ids),
  });
  await tracker.ready;
  await tracker.dispatch({ type: "PAGE_VISIBILITY", tabId: 1, visible: true, at: 5000 });
  assert.deepEqual(notifications, []);
  await tracker.dispatch({ type: "IDLE_STATE_CHANGED", state: "locked", at: 6000 });
  await tracker.dispatch({ type: "IDLE_STATE_CHANGED", state: "active", at: 7000 });
  assert.deepEqual(notifications, [[1], [1]]);
  repository.setCommitFailures(3);
  await assert.rejects(tracker.deleteSiteHistory("zhihu", 8000), /write failed/);
  assert.equal(notifications.length, 2);
  await tracker.deleteSiteHistory("zhihu", 9000);
  assert.deepEqual(notifications, [[1], [1], [1]]);
});

test("waits for initialization before reducing an event", async () => {
  const harness = createTrackerHarness({ snapshotDeferred: true });
  await harness.repository.browserSnapshot.waitForCapture();

  const dispatch = harness.tracker.dispatch(navigationEvent);
  await Promise.resolve();
  assert.equal(harness.repository.commitCalls, 0);

  harness.repository.browserSnapshot.release();
  await Promise.all([harness.tracker.ready, dispatch]);
  assert.equal(harness.tracker.getStateForTest().revision, 1);
});

test("serializes concurrent public calls behind the authoritative commit", async () => {
  const harness = createTrackerHarness();
  await harness.tracker.ready;
  harness.repository.holdCommits();

  const first = harness.tracker.dispatch(navigationEvent);
  const second = harness.tracker.dispatch({
    type: "PAGE_VISIBILITY",
    tabId: 1,
    documentId: "doc-1",
    visible: true,
    at: 2_000,
  });
  await harness.repository.waitForCommitCall(1);
  assert.equal(harness.repository.commitCalls, 1);
  assert.equal(harness.tracker.getStateForTest().revision, 0);

  harness.repository.releaseNextCommit();
  await first;
  await harness.repository.waitForCommitCall(2);
  assert.equal(harness.repository.commits[0].checkpoint.revision, 1);
  assert.equal(harness.repository.commits[1].checkpoint.revision, 2);

  harness.repository.releaseNextCommit();
  await second;
  assert.equal(harness.tracker.getStateForTest().revision, 2);
});

test("retries an authoritative commit twice with the exact injected delays", async () => {
  const harness = createTrackerHarness({ commitFailures: 2, now: 1_000 });
  await harness.tracker.ready;

  await harness.tracker.dispatch(navigationEvent);

  assert.equal(harness.repository.commitCalls, 3);
  assert.equal(harness.tracker.getStateForTest().revision, 1);
  assert.deepEqual(harness.delays, [50, 150]);
});

test("keeps committed memory unchanged when all three commit attempts fail", async () => {
  const harness = createTrackerHarness({ commitFailures: 3, now: 1_000 });
  await harness.tracker.ready;
  const before = harness.tracker.getStateForTest();

  await assert.rejects(harness.tracker.dispatch(navigationEvent), /write failed/);

  assert.deepEqual(harness.tracker.getStateForTest(), before);
  assert.equal(harness.tracker.getStateForTest().revision, 0);
  assert.equal(harness.repository.snapshotCheckpoint().revision, 0);
  assert.equal(harness.errors[0].code, "TRACKING_COMMIT_FAILED");
  assert.deepEqual(harness.delays, [50, 150]);
});

test("loads only effect visit IDs and applies effects in array order", async () => {
  const checkpoint = stateWithTrackedTab();
  const v1 = openVisit({
    id: "v1",
    activeIntervals: [{ startedAt: 1_000, endedAt: null }],
    lastConfirmedAt: 1_000,
    lastActivityAt: 1_000,
  });
  const unrelated = openVisit({ id: "unrelated" });
  const harness = createTrackerHarness({
    checkpoint,
    sessionState: checkpoint,
    openVisits: [v1, unrelated],
    browserSnapshot: normalBrowserSnapshot(),
    ids: ["v2"],
  });
  await harness.tracker.ready;
  harness.repository.getVisitCalls.length = 0;

  await harness.tracker.dispatch({
    ...navigationEvent,
    url: "https://www.bilibili.com/video/1",
    documentId: "doc-2",
    at: 2_000,
  });

  assert.deepEqual(harness.repository.getVisitCalls, ["v1"]);
  const commit = harness.repository.successfulCommits.at(-1);
  assert.deepEqual(commit.putVisits.map(visit => visit.id), ["v1", "v2"]);
  assert.equal(commit.putVisits[0].endedAt, 2_000);
  assert.equal(commit.putVisits[1].openedAt, 2_000);
  assert.equal(unrelated.endedAt, null);
});

test("restores a matching worker session without creating another visit", async () => {
  const checkpoint = stateWithTrackedTab({ revision: 2, visible: true });
  const visit = openVisit({
    activeIntervals: [{ startedAt: 1_000, endedAt: null }],
    lastConfirmedAt: 5_000,
    lastActivityAt: 5_000,
  });
  const harness = createTrackerHarness({
    checkpoint,
    sessionState: checkpoint,
    openVisits: [visit],
    browserSnapshot: normalBrowserSnapshot(),
    now: 6_000,
  });

  await harness.tracker.ready;

  assert.equal(harness.tracker.getStateForTest().revision, 2);
  assert.deepEqual(harness.repository.generatedIds, []);
  assert.equal(harness.repository.commitCalls, 1);
  assert.deepEqual(harness.repository.successfulCommits[0].putVisits, []);

  await harness.tracker.dispatch({
    type: "PAGE_VISIBILITY",
    tabId: 1,
    documentId: "doc-1",
    visible: true,
    at: 6_000,
  });
  assert.equal(harness.repository.snapshotVisits()[0].id, "v1");
  assert.equal(harness.repository.snapshotVisits()[0].lastConfirmedAt, 6_000);
  assert.equal(harness.tracker.getTimerTarget(navigationEvent).visitId, "v1");
  assert.equal(harness.repository.snapshotVisits().length, 1);
});

test("does not let a mismatched startup snapshot suppress its queued navigation", async () => {
  const checkpoint = runtimeState({
    tabs: { "1": trackedTab({ siteId: "bilibili", visitId: "old", visible: false }) },
    activeTabByWindow: { "1": 1 },
    windowStateById: { "1": "normal" },
    focusedWindowId: 1,
    lastEventAt: 1_000,
  });
  const harness = createTrackerHarness({
    checkpoint,
    sessionState: checkpoint,
    openVisits: [openVisit({ id: "old", siteId: "bilibili" })],
    browserSnapshot: normalBrowserSnapshot([
      browserTab({ url: "https://www.zhihu.com/", visible: false }),
    ]),
    now: 1_500,
    ids: ["new-visit"],
  });

  await harness.tracker.dispatch({ ...navigationEvent, at: 2_000 });

  const visits = Object.fromEntries(
    harness.repository.snapshotVisits().map(visit => [visit.id, visit]),
  );
  assert.equal(visits.old.endedAt, 1_500);
  assert.equal(visits["new-visit"].openedAt, 2_000);
  assert.equal(harness.tracker.getStateForTest().tabs["1"].visitId, "new-visit");
});

test("clamps queued events to the worker reconciliation timestamp", async () => {
  const checkpoint = runtimeState({
    tabs: { "1": trackedTab({ siteId: "bilibili", visitId: "old", visible: true }) },
    activeTabByWindow: { "1": 1 },
    windowStateById: { "1": "normal" },
    focusedWindowId: 1,
    activeVisitId: "old",
    lastEventAt: 900,
  });
  const harness = createTrackerHarness({
    checkpoint,
    sessionState: checkpoint,
    openVisits: [openVisit({
      id: "old",
      siteId: "bilibili",
      activeIntervals: [{ startedAt: 500, endedAt: null }],
      lastConfirmedAt: 1_500,
      lastActivityAt: 1_500,
    })],
    browserSnapshot: normalBrowserSnapshot([
      browserTab({ url: "https://www.zhihu.com/", visible: false }),
    ]),
    now: 1_500,
    ids: ["new-visit"],
  });

  const navigation = harness.tracker.dispatch({ ...navigationEvent, at: 1_000 });
  const visible = harness.tracker.dispatch({
    type: "PAGE_VISIBILITY",
    tabId: 1,
    documentId: "doc-1",
    visible: true,
    at: 1_100,
  });
  await Promise.all([navigation, visible]);

  const visits = Object.fromEntries(
    harness.repository.snapshotVisits().map(visit => [visit.id, visit]),
  );
  assert.equal(visits.old.endedAt, 1_500);
  assert.equal(visits["new-visit"].openedAt, 1_500);
  assert.deepEqual(visits["new-visit"].activeIntervals, [
    { startedAt: 1_500, endedAt: null },
  ]);
  assert.equal(harness.tracker.getStateForTest().lastEventAt, 1_500);
});

test("chooses a newer same-session IDB checkpoint and repairs the mirror", async () => {
  const mirror = runtimeState({ revision: 2, lastEventAt: 2_000 });
  const checkpoint = runtimeState({ revision: 3, lastEventAt: 3_000 });
  const harness = createTrackerHarness({ checkpoint, sessionState: mirror });

  await harness.tracker.ready;

  assert.equal(harness.tracker.getStateForTest().revision, 3);
  assert.equal(harness.session.saveCalls, 1);
  assert.deepEqual(harness.session.snapshot(), checkpoint);
  assert.equal(harness.repository.commitCalls, 0);
});

test("treats a missing session mirror as a browser restart and truncates old visits", async () => {
  const oldVisit = openVisit({
    id: "old",
    activeIntervals: [{ startedAt: 1_000, endedAt: null }],
    lastConfirmedAt: 5_000,
    lastActivityAt: 5_000,
  });
  const harness = createTrackerHarness({
    sessionState: null,
    checkpoint: runtimeState({ sessionId: "old-session", revision: 9 }),
    openVisits: [oldVisit],
    browserSnapshot: normalBrowserSnapshot([
      browserTab({ id: 1, active: true, visible: true }),
      browserTab({ id: 2, active: false, visible: false }),
    ]),
    now: 20_000,
    ids: ["new-session", "foreground", "background"],
  });

  await harness.tracker.ready;

  const visits = Object.fromEntries(
    harness.repository.snapshotVisits().map(visit => [visit.id, visit]),
  );
  assert.equal(visits.old.endedAt, 5_000);
  assert.deepEqual(visits.old.activeIntervals, [{ startedAt: 1_000, endedAt: 5_000 }]);
  assert.equal(visits.foreground.openedAt, 20_000);
  assert.equal(harness.tracker.getTimerTarget(navigationEvent).visitId, "foreground");
  assert.deepEqual(visits.foreground.activeIntervals, [{ startedAt: 20_000, endedAt: null }]);
  assert.equal(visits.background.openedAt, 20_000);
  assert.deepEqual(visits.background.activeIntervals, []);
  assert.equal(harness.tracker.getStateForTest().tabs["1"].visitId, "foreground");
  assert.equal(harness.tracker.getStateForTest().tabs["2"].visitId, "background");
  assert.equal(harness.tracker.getStateForTest().revision, 0);

  const serialized = JSON.stringify(harness.repository.snapshotCheckpoint());
  assert.equal(serialized.includes("https://"), false);
  assert.equal(serialized.includes("must not persist"), false);

  await harness.tracker.dispatch({ type: "TAB_ACTIVATED", tabId: 2, windowId: 1, at: 21_000 });
  assert.deepEqual(
    harness.repository.snapshotVisits().find(visit => visit.id === "background").activeIntervals,
    [],
  );
  await harness.tracker.dispatch({
    type: "PAGE_VISIBILITY",
    tabId: 2,
    documentId: null,
    visible: true,
    at: 22_000,
  });
  assert.deepEqual(
    harness.repository.snapshotVisits().find(visit => visit.id === "background").activeIntervals,
    [{ startedAt: 22_000, endedAt: null }],
  );
});

test("rejects browser-restart readiness when its required mirror save fails", async () => {
  const harness = createTrackerHarness({
    sessionState: null,
    checkpoint: null,
    sessionFailures: 1,
    browserSnapshot: normalBrowserSnapshot([
      browserTab({ active: true, visible: false }),
    ]),
    now: 20_000,
    ids: ["new-session", "restored"],
  });

  await assert.rejects(harness.tracker.ready, /session write failed/);
  assert.equal(harness.repository.snapshotVisits().length, 1);
  assert.equal(harness.repository.snapshotCheckpoint().bootstrapPending, true);
  assert.equal(harness.session.snapshot(), null);
});

test("resumes an interrupted browser bootstrap without duplicating its restored opening", async () => {
  const first = createTrackerHarness({
    sessionState: null,
    checkpoint: null,
    sessionFailures: 1,
    browserSnapshot: normalBrowserSnapshot([
      browserTab({ active: true, visible: false }),
    ]),
    now: 20_000,
    ids: ["new-session", "restored"],
  });
  await first.tracker.ready.catch(() => {});

  const second = createTrackerHarness({
    sessionState: first.session.snapshot(),
    checkpoint: first.repository.snapshotCheckpoint(),
    openVisits: first.repository.snapshotVisits(),
    browserSnapshot: normalBrowserSnapshot([
      browserTab({ active: true, visible: false }),
    ]),
    now: 21_000,
    ids: ["duplicate-session", "duplicate-visit"],
  });

  await second.tracker.ready;

  assert.deepEqual(second.repository.generatedIds, []);
  assert.deepEqual(
    second.repository.snapshotVisits().map(visit => visit.id),
    ["restored"],
  );
  assert.equal(second.tracker.getStateForTest().tabs["1"].visitId, "restored");
  assert.equal(Object.hasOwn(second.repository.snapshotCheckpoint(), "bootstrapPending"), false);
  assert.deepEqual(second.session.snapshot(), second.repository.snapshotCheckpoint());
  assert.deepEqual(second.tracker.getStateForTest(), second.repository.snapshotCheckpoint());
});

test("keeps readiness strict when session exists but IDB bootstrap is still pending", async () => {
  const finalState = runtimeState({
    sessionId: "new-session",
    tabs: { "1": trackedTab({ visitId: "restored", visible: false }) },
    activeTabByWindow: { "1": 1 },
    windowStateById: { "1": "normal" },
    focusedWindowId: 1,
    lastEventAt: 20_000,
  });
  const harness = createTrackerHarness({
    checkpoint: { ...finalState, bootstrapPending: true },
    sessionState: finalState,
    sessionFailures: 1,
    openVisits: [openVisit({ id: "restored", openedAt: 20_000 })],
    browserSnapshot: normalBrowserSnapshot([
      browserTab({ active: true, visible: false }),
    ]),
    now: 21_000,
  });

  await assert.rejects(harness.tracker.ready, /session write failed/);
  assert.equal(harness.repository.snapshotCheckpoint().bootstrapPending, true);
});

test("ignores tabs from non-normal browser windows during restart recovery", async () => {
  const harness = createTrackerHarness({
    sessionState: null,
    checkpoint: null,
    browserSnapshot: {
      windows: [{ id: 9, type: "popup", state: "normal", focused: true }],
      tabs: [browserTab({ id: 9, windowId: 9 })],
      focusedWindowId: 9,
      idleState: "active",
    },
    ids: ["new-session", "must-not-be-used"],
  });

  await harness.tracker.ready;

  assert.deepEqual(harness.tracker.getStateForTest().tabs, {});
  assert.deepEqual(harness.repository.snapshotVisits(), []);
  assert.deepEqual(harness.repository.generatedIds, ["new-session"]);
});

test("repairs a failed session mirror before the next event without replaying effects", async () => {
  const harness = createTrackerHarness({ sessionFailures: 1 });
  await harness.tracker.ready;

  await harness.tracker.dispatch(navigationEvent);

  assert.equal(harness.tracker.getStateForTest().revision, 1);
  assert.equal(harness.repository.snapshotCheckpoint().revision, 1);
  assert.equal(harness.session.snapshot().revision, 0);
  assert.equal(harness.errors[0].code, "SESSION_MIRROR_FAILED");
  assert.equal(harness.repository.snapshotVisits().length, 1);

  const logStart = harness.repository.operationLog.length;
  await harness.tracker.dispatch({
    type: "PAGE_VISIBILITY",
    tabId: 1,
    documentId: "doc-1",
    visible: false,
    at: 2_000,
  });

  assert.deepEqual(harness.repository.operationLog.slice(logStart, logStart + 2), [
    "session:save:1",
    "repository:commit:2",
  ]);
  assert.equal(harness.repository.snapshotVisits().length, 1);
  assert.deepEqual(harness.repository.successfulCommits[1].putVisits, []);
  assert.equal(harness.session.snapshot().revision, 2);
});

test("does not checkpoint a stale visibility message", async () => {
  const harness = createTrackerHarness();
  await harness.tracker.ready;

  await harness.tracker.dispatch({
    type: "PAGE_VISIBILITY",
    tabId: 99,
    documentId: "stale-document",
    visible: true,
    at: 9_000,
  });

  assert.equal(harness.repository.commitCalls, 0);
  assert.equal(harness.session.saveCalls, 0);
  assert.equal(harness.tracker.getStateForTest().revision, 0);
});

test("updates site policy from a fresh sanitized snapshot without backfill", async () => {
  const checkpoint = stateWithTrackedTab();
  const visit = openVisit({
    activeIntervals: [{ startedAt: 1_000, endedAt: null }],
    lastConfirmedAt: 1_000,
  });
  const harness = createTrackerHarness({
    checkpoint,
    sessionState: checkpoint,
    openVisits: [visit],
    browserSnapshot: normalBrowserSnapshot(),
  });
  await harness.tracker.ready;
  const disabledSites = trackerSites.map(site =>
    site.id === "zhihu" ? { ...site, enabled: false } : site,
  );

  await harness.tracker.updateSites(disabledSites, { at: 2_000, allowBackfill: false });

  assert.equal(harness.repository.browserSnapshot.captureCalls, 2);
  assert.equal(harness.repository.snapshotVisits()[0].endedAt, 2_000);
  assert.equal(harness.tracker.getStateForTest().tabs["1"].currentSiteId, "zhihu");
  assert.equal(harness.tracker.getStateForTest().tabs["1"].visitId, null);
  assert.equal(JSON.stringify(harness.repository.snapshotCheckpoint()).includes("https://"), false);
});

test("preserves no-backfill policy across termination after a failed site sync", async () => {
  const oldSites = trackerSites.filter(site => site.id === "bilibili");
  const oldState = runtimeState({
    tabs: { "1": trackedTab({ siteId: null, visitId: null, visible: false }) },
    activeTabByWindow: { "1": 1 },
    windowStateById: { "1": "normal" },
    focusedWindowId: 1,
    lastEventAt: 1_000,
    siteConfigSignature: siteConfigurationSignatureForTest(oldSites),
  });
  const first = createTrackerHarness({
    sites: oldSites,
    checkpoint: oldState,
    sessionState: oldState,
    browserSnapshot: normalBrowserSnapshot([
      browserTab({ url: "https://www.zhihu.com/", visible: false }),
    ]),
  });
  await first.tracker.ready;
  first.repository.setCommitFailures(3);
  await assert.rejects(
    first.tracker.updateSites(trackerSites, { at: 2_000, allowBackfill: false }),
    /write failed/,
  );
  await first.tracker.markSitesDirty(trackerSites);

  const second = createTrackerHarness({
    sites: trackerSites,
    checkpoint: first.repository.snapshotCheckpoint(),
    sessionState: first.session.snapshot(),
    openVisits: first.repository.snapshotVisits(),
    browserSnapshot: normalBrowserSnapshot([
      browserTab({ url: "https://www.zhihu.com/", visible: false }),
    ]),
    now: 2_500,
    ids: ["new-visit"],
  });
  await second.tracker.ready;

  assert.equal(second.tracker.getStateForTest().tabs["1"].currentSiteId, "zhihu");
  assert.equal(second.tracker.getStateForTest().tabs["1"].visitId, null);
  await second.tracker.dispatch({ ...navigationEvent, at: 3_000 });
  assert.deepEqual(second.repository.generatedIds, []);

  await second.tracker.dispatch({
    ...navigationEvent,
    url: "https://example.org/",
    documentId: "doc-outside",
    at: 4_000,
  });
  await second.tracker.dispatch({
    ...navigationEvent,
    documentId: "doc-return",
    at: 5_000,
  });

  assert.deepEqual(second.repository.generatedIds, ["new-visit"]);
  assert.equal(second.repository.snapshotVisits()[0].openedAt, 5_000);
  const serialized = JSON.stringify(second.repository.snapshotCheckpoint());
  assert.equal(serialized.includes("zhihu.com"), false);
  assert.equal(serialized.includes("https://"), false);
});

test("deletes one site's history through the same serialized transaction", async () => {
  const checkpoint = stateWithTrackedTab();
  const harness = createTrackerHarness({
    checkpoint,
    sessionState: checkpoint,
    openVisits: [openVisit()],
    browserSnapshot: normalBrowserSnapshot(),
  });
  await harness.tracker.ready;

  await harness.tracker.deleteSiteHistory("zhihu", 2_000);

  const commit = harness.repository.successfulCommits.at(-1);
  assert.deepEqual(commit.deleteSiteIds, ["zhihu"]);
  assert.deepEqual(harness.repository.snapshotVisits(), []);
  assert.equal(harness.tracker.getStateForTest().tabs["1"].currentSiteId, "zhihu");
  assert.equal(harness.tracker.getStateForTest().tabs["1"].visitId, null);
});
