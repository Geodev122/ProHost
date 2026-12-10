/**
 * Cost and resilience limits for background functions (backlog E12, docs/migration/BACKLOG_BACKEND_COST.md Q4).
 *
 * A retried event trigger (`retry: true`) may give up on an event older than a limit: Eventarc redelivers a failing event with
 * backoff for up to a day, so one bad event would keep failing, and running, until then. Only a trigger whose dropped event has
 * a repair path uses a limit: `favoritesSync` (Maintenance `favrecount` rebuilds the counter). `playBillingRtdn` has none on
 * purpose: a notification can be the only record of a purchase that still needs its acknowledgement.
 */

/**
 * Scheduled batch jobs run on one instance handling one request at a time, so two runs of the same job (a Scheduler retry,
 * a manual run) never overlap: a second run waits for a free slot or is refused and retried by Cloud Scheduler.
 */
export const ONE_INSTANCE = { maxInstances: 1, concurrency: 1 } as const;

/** Saves: the counter is rebuilt by `favrecount`, so an hour of retries is plenty. */
export const FAVORITES_MAX_EVENT_AGE_MS = 60 * 60 * 1000;

/** True when the event at [eventTime] (RFC 3339, as CloudEvents carry it) is older than [maxAgeMs]; an unreadable time is never too old. */
export function isTooOldToRetry(eventTime: string | undefined, maxAgeMs: number, now: number = Date.now()): boolean {
  const t = Date.parse(eventTime ?? "");
  return Number.isFinite(t) && now - t > maxAgeMs;
}
