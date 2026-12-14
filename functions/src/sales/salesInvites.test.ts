import { test } from "node:test";
import assert from "node:assert/strict";
import { claimDecision, inviteRequestOf, inviteState, isJoinToken, normalizePhone, sendsToday } from "./salesInvites";

test("phone numbers: international format only", () => {
  assert.equal(normalizePhone("+961 70-123 456"), "+96170123456");
  assert.equal(normalizePhone("0096170123456"), "+96170123456");
  assert.equal(normalizePhone("70123456"), null, "no country code");
  assert.equal(normalizePhone("+0123456789"), null);
  assert.equal(normalizePhone("+1234567"), null, "too short");
  assert.equal(normalizePhone(42), null);
});

test("invite arguments: a name and exactly one of email or phone", () => {
  assert.deepEqual(inviteRequestOf({ name: "  Rima   Haddad ", email: " Rima@Example.COM " }), { name: "Rima Haddad", channel: "email", email: "rima@example.com", phone: null });
  assert.deepEqual(inviteRequestOf({ name: "Rima", phone: "+961 70 123 456" }), { name: "Rima", channel: "phone", email: null, phone: "+96170123456" });
  assert.throws(() => inviteRequestOf({ name: "R", email: "a@b.co" }), /name/);
  assert.throws(() => inviteRequestOf({ name: "x".repeat(101), email: "a@b.co" }), /name/);
  assert.throws(() => inviteRequestOf({ name: "Rima" }), /exactly one/);
  assert.throws(() => inviteRequestOf({ name: "Rima", email: "a@b.co", phone: "+96170123456" }), /exactly one/);
  assert.throws(() => inviteRequestOf({ name: "Rima", email: "not-an-email" }), /email/);
  assert.throws(() => inviteRequestOf({ name: "Rima", phone: "123" }), /phone/);
});

test("invite state and the daily mail count", () => {
  const now = Date.UTC(2026, 11, 14, 12);
  assert.equal(inviteState({ expiresAt: now + 1 }, false, now), "sent");
  assert.equal(inviteState({ expiresAt: now - 1 }, false, now), "expired");
  assert.equal(inviteState({ expiresAt: now - 1 }, true, now), "joined");
  assert.equal(sendsToday([now - 25 * 3600 * 1000, now - 3600 * 1000, now], now), 2);
});

test("join links: token format, and what a claim does", () => {
  assert.equal(isJoinToken("abcdefghijklmnopqrstuvwx"), true);
  assert.equal(isJoinToken("short"), false);
  assert.equal(isJoinToken("abc/def/ghi/jkl/mno/pqr/stu"), false);
  assert.equal(isJoinToken(42), false);
  const open = { channel: "phone", uid: null, expiresAt: 2000 };
  assert.equal(claimDecision(open, "u1", false, 1000), "linked");
  assert.equal(claimDecision(open, "u1", true, 1000), "already_linked", "one agent per account: the first stays");
  assert.equal(claimDecision(open, "u1", false, 3000), "expired");
  assert.equal(claimDecision({ ...open, uid: "u1" }, "u1", true, 3000), "already_linked", "the same person again");
  assert.equal(claimDecision({ ...open, uid: "u2" }, "u1", false, 1000), "invalid", "used by someone else");
  assert.equal(claimDecision({ ...open, channel: "email" }, "u1", false, 1000), "invalid");
  assert.equal(claimDecision(null, "u1", false, 1000), "invalid");
});
