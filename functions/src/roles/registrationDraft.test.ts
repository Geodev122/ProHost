import { test } from "node:test";
import * as assert from "node:assert/strict";
import {
  checkRegistrationDraftFormat, consentFields, CURRENT_CONSENT_VERSION, shouldMailVerification,
} from "./registrationDraft";

const ok = { fullName: "  Rana Haddad ", email: " rana@example.com ", tosAccepted: true };

test("a valid draft passes, trimmed", () => {
  assert.deepEqual(checkRegistrationDraftFormat(ok), { fullName: "Rana Haddad", email: "rana@example.com" });
  assert.deepEqual(checkRegistrationDraftFormat({ ...ok, tosAccepted: 1 }).fullName, "Rana Haddad"); // iOS build 22 form
});

test("name 2..100 characters, a real email and an explicit terms acceptance are required", () => {
  const code = (d: object) => { try { checkRegistrationDraftFormat(d); return "ok"; } catch (e) { return (e as { code?: string }).code; } };
  assert.equal(code({ ...ok, fullName: "R" }), "invalid-argument");
  assert.equal(code({ ...ok, fullName: " R " }), "invalid-argument");
  assert.equal(code({ ...ok, fullName: "x".repeat(101) }), "invalid-argument");
  assert.equal(code({ ...ok, fullName: "xy" }), "ok");
  assert.equal(code({ ...ok, email: "nope" }), "invalid-argument");
  assert.equal(code({ ...ok, tosAccepted: undefined }), "invalid-argument");
  assert.equal(code({ ...ok, tosAccepted: "true" }), "invalid-argument");
  assert.equal(code({ ...ok, tosAccepted: false }), "invalid-argument");
});

test("consent is stamped once: first registration only, never overwritten, never on a plain sign-in", () => {
  assert.deepEqual(consentFields(true, undefined, 5), { tosAcceptedAtMillis: 5, consentVersion: CURRENT_CONSENT_VERSION });
  assert.deepEqual(consentFields(true, { tosAcceptedAtMillis: 0 }, 5), { tosAcceptedAtMillis: 5, consentVersion: CURRENT_CONSENT_VERSION });
  assert.deepEqual(consentFields(true, { tosAcceptedAtMillis: 3 }, 5), {});
  assert.deepEqual(consentFields(false, undefined, 5), {});
});

test("one verification mail, with the first consent, for unverified email + password accounts only", () => {
  assert.equal(shouldMailVerification({ firstConsent: true, emailVerified: false, signInProvider: "password" }), true);
  assert.equal(shouldMailVerification({ firstConsent: false, emailVerified: false, signInProvider: "password" }), false);
  assert.equal(shouldMailVerification({ firstConsent: true, emailVerified: true, signInProvider: "google.com" }), false);
  assert.equal(shouldMailVerification({ firstConsent: true, emailVerified: false, signInProvider: "emailLink" }), false);
});
