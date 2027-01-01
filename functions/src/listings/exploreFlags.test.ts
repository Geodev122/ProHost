import { test } from "node:test";
import assert from "node:assert/strict";
import { missingExploreFlags } from "./listingCountTracker";

test("a listing saved by the app without the server flags gets both, so Explore's query finds it", () => {
  assert.deepEqual(missingExploreFlags({ status: "ACTIVE" }, {}), { isOwnerSuspended: false, isOwnerPackageLapsed: false });
});

test("a suspended host's listing is stamped as suspended, never shown", () => {
  assert.deepEqual(missingExploreFlags({}, { isSuspended: true }), { isOwnerSuspended: true, isOwnerPackageLapsed: false });
});

test("stored values are never overwritten", () => {
  assert.deepEqual(missingExploreFlags({ isOwnerSuspended: true, isOwnerPackageLapsed: true }, {}), {});
  assert.deepEqual(missingExploreFlags({ isOwnerPackageLapsed: true }, {}), { isOwnerSuspended: false });
});
