import { test } from "node:test";
import assert from "node:assert/strict";
import { inviteRequestOf, inviteState, normalizePhone, sendsToday } from "./salesInvites";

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
