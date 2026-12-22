import test from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import { makeTrackingRepository } from "./helpers/storage-fakes.js";
import { openVisit } from "./helpers/tracker-fakes.js";
import { readTimerSnapshot } from "../src/background/timer-snapshot.js";

const at = (day, hour, minute) => new Date(2026, 11, day, hour, minute).getTime();
const target = { siteId: "zhihu", visitId: "v1", running: true };

async function seed(...visits) {
  const repository = await makeTrackingRepository();
  await repository.commit({ putVisits: visits, deleteSiteIds: [], checkpoint: { revision: 1 } });
  return repository;
}

test("today includes earlier visits, this visit excludes the pause and unconfirmed seconds", async () => {
  const early = openVisit({ id: "early", openedAt: at(1, 8, 0), lastConfirmedAt: at(1, 8, 20),
    activeIntervals: [{ startedAt: at(1, 8, 0), endedAt: at(1, 8, 20) }] });
  const now = at(1, 9, 25);
  const visit = openVisit({ openedAt: at(1, 9, 0), lastConfirmedAt: now, activeIntervals: [
    { startedAt: at(1, 9, 0), endedAt: at(1, 9, 10) }, { startedAt: at(1, 9, 20), endedAt: null },
  ] });
  const repo = await seed(early, visit);
  assert.deepEqual(await readTimerSnapshot(repo, target, now + 2500), {
    at: now, running: true, todayMs: 2_100_000, visitMs: 900_000, todayOpenCount: 2,
  });
  assert.equal((await readTimerSnapshot(repo, { ...target, visitId: "early", running: false }, now)).visitMs, 1_200_000);
  assert.deepEqual(await repo.getVisit("v1"), visit);
  assert.deepEqual(await repo.getCheckpoint(), { revision: 1 });
});

test("midnight splits today but not a visit spanning two days", async () => {
  const openedAt = at(1, 23, 50);
  const now = at(2, 0, 10);
  const repo = await seed(openVisit({ openedAt, lastConfirmedAt: now,
    activeIntervals: [{ startedAt: openedAt, endedAt: null }] }));
  assert.deepEqual(await readTimerSnapshot(repo, target, now), {
    at: now, running: true, todayMs: 600_000, visitMs: 1_200_000, todayOpenCount: 0,
  });
});

test("an overnight visit counts only today's new opens for its own site, even without viewing time", async () => {
  const openedAt = at(1, 23, 50);
  const now = at(2, 0, 10);
  const repo = await seed(
    openVisit({ openedAt, lastConfirmedAt: now, activeIntervals: [{ startedAt: openedAt, endedAt: null }] }),
    openVisit({ id: "new", openedAt: now }),
    openVisit({ id: "other", siteId: "bilibili", openedAt: now }),
  );
  assert.equal((await readTimerSnapshot(repo, target, now)).todayOpenCount, 1);
});

test("a paused visit not in today's index still has a lifetime total", async () => {
  const openedAt = at(1, 22, 0);
  const endedAt = at(1, 22, 10);
  const repo = await seed(openVisit({ openedAt, lastConfirmedAt: endedAt,
    activeIntervals: [{ startedAt: openedAt, endedAt }] }));
  const now = at(2, 8, 0);
  assert.deepEqual(await readTimerSnapshot(repo, { ...target, running: false }, now), {
    at: now, running: false, todayMs: 0, visitMs: 600_000, todayOpenCount: 0,
  });
});

test("a restored visit starts at zero; absent, ended and mismatched visits do not display", async () => {
  const repo = await seed(openVisit({ openedAt: 20_000 }), { ...openVisit({ id: "old" }), endedAt: 5000 });
  const snapshot = await readTimerSnapshot(repo, target, 20_000);
  assert.equal(snapshot.visitMs, 0);
  assert.equal(snapshot.todayOpenCount, 2);
  assert.equal(await readTimerSnapshot(null, null, 20_000), null);
  for (const overrides of [{ siteId: "other" }, { visitId: "missing" }, { visitId: "old" }]) {
    assert.equal(await readTimerSnapshot(repo, { ...target, ...overrides }, 20_000), null);
  }
});
