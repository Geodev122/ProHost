import { test } from "node:test";
import assert from "node:assert/strict";
import { grantPlanId, hasSameGrant, parseGrantTier } from "./adminGrantPremium";

test("tier parsing and plan ids", () => {
  assert.equal(parseGrantTier(undefined), "UNLIMITED");
  assert.equal(parseGrantTier("single"), "SINGLE");
  assert.throws(() => parseGrantTier("gold"));
  assert.equal(grantPlanId("SINGLE"), "admin_forced_single");
  assert.equal(grantPlanId("UNLIMITED"), "admin_forced");
});

test("same grant is refused, a different tier or a store plan is not", () => {
  assert.ok(hasSameGrant({ entitlementSource: "admin_forced", ownerPackageId: "admin_forced" }, "UNLIMITED"));
  assert.ok(hasSameGrant({ entitlementSource: "admin_forced", ownerPackageId: "admin_unlimited_grant" }, "UNLIMITED"));
  assert.ok(!hasSameGrant({ entitlementSource: "admin_forced", ownerPackageId: "admin_forced" }, "SINGLE"));
  assert.ok(hasSameGrant({ entitlementSource: "admin_forced", ownerPackageId: "admin_forced_single" }, "SINGLE"));
  assert.ok(!hasSameGrant({ entitlementSource: "google_play", ownerPackageId: "pro-yearly" }, "UNLIMITED"));
  assert.ok(!hasSameGrant(undefined, "UNLIMITED"));
});
