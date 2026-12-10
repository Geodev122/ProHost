import { test } from "node:test";
import assert from "node:assert/strict";
import { FAVORITES_MAX_EVENT_AGE_MS, isTooOldToRetry, RTDN_MAX_EVENT_AGE_MS } from "./eventAge";
import * as exported from "../index";

const now = Date.parse("2026-12-10T12:00:00Z");

test("an event older than the limit is not retried", () => {
  assert.equal(isTooOldToRetry("2026-12-10T10:59:59Z", FAVORITES_MAX_EVENT_AGE_MS, now), true);
  assert.equal(isTooOldToRetry("2026-12-10T11:00:00Z", FAVORITES_MAX_EVENT_AGE_MS, now), false);
  assert.equal(isTooOldToRetry("2026-12-10T05:00:00Z", RTDN_MAX_EVENT_AGE_MS, now), true);
  assert.equal(isTooOldToRetry("2026-12-10T07:00:00Z", RTDN_MAX_EVENT_AGE_MS, now), false);
});

test("an unreadable event time is never too old", () => {
  assert.equal(isTooOldToRetry(undefined, 1, now), false);
  assert.equal(isTooOldToRetry("", 1, now), false);
  assert.equal(isTooOldToRetry("not a time", 1, now), false);
});

type Endpoint = { maxInstances?: number | null; scheduleTrigger?: unknown };

process.env.GCLOUD_PROJECT ??= "prohost-f766f";
test("every scheduled job runs on one instance", () => {
  const scheduled = Object.entries(exported)
    .map(([name, fn]) => [name, (fn as unknown as { __endpoint?: Endpoint }).__endpoint] as const)
    .filter(([, ep]) => !!ep?.scheduleTrigger);
  assert.ok(scheduled.length >= 5, `only ${scheduled.length} scheduled jobs found`);
  assert.deepEqual(scheduled.filter(([, ep]) => ep?.maxInstances !== 1).map(([n]) => n), []);
});
