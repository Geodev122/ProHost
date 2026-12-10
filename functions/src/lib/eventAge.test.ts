import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { FAVORITES_MAX_EVENT_AGE_MS, isTooOldToRetry } from "./eventAge";
import * as exported from "../index";

const now = Date.parse("2026-12-10T12:00:00Z");

test("an event older than the limit is not retried", () => {
  assert.equal(isTooOldToRetry("2026-12-10T10:59:59Z", FAVORITES_MAX_EVENT_AGE_MS, now), true);
  assert.equal(isTooOldToRetry("2026-12-10T11:00:00Z", FAVORITES_MAX_EVENT_AGE_MS, now), false);
});

test("an unreadable event time is never too old", () => {
  assert.equal(isTooOldToRetry(undefined, 1, now), false);
  assert.equal(isTooOldToRetry("", 1, now), false);
  assert.equal(isTooOldToRetry("not a time", 1, now), false);
});

type Endpoint = { maxInstances?: number | null; concurrency?: number | null; scheduleTrigger?: unknown };

process.env.GCLOUD_PROJECT ??= "prohost-f766f";
test("every scheduled job runs on one instance, one run at a time", () => {
  const scheduled = Object.entries(exported)
    .map(([name, fn]) => [name, (fn as unknown as { __endpoint?: Endpoint }).__endpoint] as const)
    .filter(([, ep]) => !!ep?.scheduleTrigger);
  assert.ok(scheduled.length >= 5, `only ${scheduled.length} scheduled jobs found`);
  assert.deepEqual(scheduled.filter(([, ep]) => ep?.maxInstances !== 1 || ep?.concurrency !== 1).map(([n]) => n), []);
});

test("Play notifications keep their full retry window (a purchase may still need its acknowledgement)", () => {
  const src = readFileSync(path.join(__dirname, "..", "..", "src", "billing", "playBillingRtdn.ts"), "utf8");
  assert.ok(!src.includes("isTooOldToRetry"), "playBillingRtdn must not drop old events");
});
