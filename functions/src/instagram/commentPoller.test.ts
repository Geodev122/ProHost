import { test } from "node:test";
import assert from "node:assert/strict";
import { IDLE_EVERY_MS, QUIET_MS, pollDue } from "./commentPoller";

test("comments are polled every minute while active, every 5 minutes when quiet, at once after an error", () => {
  const now = 10 * QUIET_MS;
  assert.equal(pollDue(undefined, now), true);
  assert.equal(pollDue({ lastRun: now - 60_000, lastActivityAt: now - 60_000 }, now), true, "active");
  assert.equal(pollDue({ lastRun: now - 60_000, lastActivityAt: now - QUIET_MS - 1 }, now), false, "quiet, polled a minute ago");
  assert.equal(pollDue({ lastRun: now - IDLE_EVERY_MS, lastActivityAt: 0 }, now), true, "quiet, 5 minutes passed");
  assert.equal(pollDue({ lastRun: now - 60_000, lastActivityAt: 0, lastError: "boom" }, now), true, "retry after an error");
});
