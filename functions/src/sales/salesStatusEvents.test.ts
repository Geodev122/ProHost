import { test } from "node:test";
import assert from "node:assert/strict";
import { becameActive, becamePublished, isActiveProfile, isPublishedListing, listingCodeOf, statusEventId } from "./salesStatusEvents";

const link = { agentId: "agent-7", leadId: "lead-42" };

test("event ids: stable, one per lead, hashed", () => {
  const a = statusEventId({ status: "activated", key: "uid-1" }, link);
  assert.equal(a, statusEventId({ status: "activated", key: "uid-1" }, link), "the same event twice has the same id");
  assert.notEqual(a, statusEventId({ status: "activated", key: "uid-1" }, { agentId: "agent-8", leadId: "lead-9" }), "moved to another agent: reported again");
  assert.notEqual(a, statusEventId({ status: "activated", key: "uid-1" }, { agentId: "agent-7", leadId: "lead-43" }), "another lead of the same agent");
  assert.notEqual(a, statusEventId({ status: "activated", key: "uid-2" }, link));
  assert.match(statusEventId({ status: "listing_published", key: "space-9" }, link), /^st:listing:[0-9a-f]{20}$/);
  assert.equal(statusEventId({ status: "invited", key: "inv_abc123XYZ" }, link), "st:invited:inv_abc123XYZ", "the console already knows the invite id");
});

test("activated: registered (a name, or an admin) and not suspended; once, when it becomes so", () => {
  assert.equal(isActiveProfile({ fullName: "Rana K" }), true);
  assert.equal(isActiveProfile({ fullName: "  " }), false);
  assert.equal(isActiveProfile({ role: "ADMIN" }), true);
  assert.equal(isActiveProfile({ fullName: "Rana K", isSuspended: true }), false);
  assert.equal(isActiveProfile(undefined), false);
  assert.equal(becameActive(undefined, { fullName: "Rana K" }), true, "registered in one write");
  assert.equal(becameActive({ displayCode: "U-AB12CD" }, { displayCode: "U-AB12CD", fullName: "Rana K" }), true);
  assert.equal(becameActive({ fullName: "Rana K" }, { fullName: "Rana K", fcmToken: "x" }), false, "any later write: nothing");
  assert.equal(becameActive({ fullName: "Rana K", isSuspended: true }, { fullName: "Rana K" }), true, "unsuspended (the id is the same: no second event)");
  assert.equal(becameActive({ fullName: "Rana K" }, undefined), false, "deleted");
});

test("listing published: ACTIVE (or no status) with its L- code, once, even when the code comes in a later write", () => {
  assert.equal(listingCodeOf(" l-qw12er "), "L-QW12ER");
  assert.equal(listingCodeOf("U-AB12CD"), null);
  assert.equal(isPublishedListing({ status: "ACTIVE" }), true);
  assert.equal(isPublishedListing({}), true, "no status reads as ACTIVE");
  assert.equal(isPublishedListing({ status: "DRAFT" }), false);
  assert.equal(isPublishedListing({ status: "PAUSED" }), false);
  assert.equal(becamePublished({ status: "DRAFT", displayCode: "L-QW12ER" }, { status: "ACTIVE", displayCode: "L-QW12ER" }), true);
  assert.equal(becamePublished(undefined, { status: "ACTIVE" }), false, "new listing without its code yet: wait");
  assert.equal(becamePublished({ status: "ACTIVE" }, { status: "ACTIVE", displayCode: "L-QW12ER" }), true, "the code arrived");
  assert.equal(becamePublished({ status: "ACTIVE", displayCode: "L-QW12ER" }, { status: "ACTIVE", displayCode: "L-QW12ER", title: "x" }), false);
  assert.equal(becamePublished({ status: "ACTIVE", displayCode: "L-QW12ER" }, { status: "PAUSED", displayCode: "L-QW12ER" }), false);
  assert.equal(becamePublished({ status: "ACTIVE", displayCode: "L-QW12ER" }, undefined), false);
});
