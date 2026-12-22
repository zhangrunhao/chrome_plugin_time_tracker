import { localDateKey, resolveDateRange } from "../domain/local-date-range.js";
import { aggregateReport } from "../domain/report.js";
import { getVisitDurationMs } from "../domain/visit-time.js";

export async function readTimerSnapshot(repository, target, now) {
  if (!target) return null;
  const { siteId, visitId, running } = target;
  // A visit paused before midnight can be absent from today's report query.
  const visit = await repository.getVisit(visitId);
  if (!visit || visit.siteId !== siteId || visit.endedAt !== null) return null;

  const at = running ? visit.lastConfirmedAt : now;
  const day = localDateKey(at);
  const todayWindow = resolveDateRange({ startDateKey: day, endDateKey: day, todayDateKey: day });
  const todayVisits = await repository.queryVisitsForReport(siteId, todayWindow.startAt, todayWindow.endAt);
  const { todaySummary } = aggregateReport(
    { rangeVisits: [], todayVisits },
    { now: at, rangeWindow: todayWindow, todayWindow, selectedDateKey: null },
  );
  return {
    at,
    running,
    todayMs: todaySummary.activeMs,
    visitMs: getVisitDurationMs(visit, { asOf: at }),
    todayOpenCount: todaySummary.openCount,
  };
}
