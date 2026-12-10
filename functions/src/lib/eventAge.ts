/**
 * Cost and resilience limits for background functions (backlog E12, docs/migration/BACKLOG_BACKEND_COST.md Q4).
 *
 * Retried event triggers (`retry: true`) give up on an event older than a limit: Eventarc redelivers a failing event with
 * backoff for up to a day, so one bad event would keep failing, and running, until then. Every caller has a repair path for a
 * dropped event (Maintenance `favrecount` for save counts; `retryPendingPlayActivations` every 15 min and the daily
 * `billingSyncJob` for Play subscriptions).
 */

/** Scheduled batch jobs run on one instance, so two runs of the same job never overlap. */
export const ONE_INSTANCE = { maxInstances: 1 } as const;

/** Saves: the counter is rebuilt by `favrecount`, so an hour of retries is plenty. */
export const FAVORITES_MAX_EVENT_AGE_MS = 60 * 60 * 1000;

/** Play notifications: the subscription is re-read from Google by the 15-minute retry and the daily sync anyway. */
export const RTDN_MAX_EVENT_AGE_MS = 6 * 60 * 60 * 1000;

/** True when the event at [eventTime] (RFC 3339, as CloudEvents carry it) is older than [maxAgeMs]; an unreadable time is never too old. */
export function isTooOldToRetry(eventTime: string | undefined, maxAgeMs: number, now: number = Date.now()): boolean {
  const t = Date.parse(eventTime ?? "");
  return Number.isFinite(t) && now - t > maxAgeMs;
}
