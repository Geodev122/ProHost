import { test } from "node:test";
import * as assert from "node:assert/strict";
import { createHash } from "crypto";
import { inviteTokenValid, inviteUrl, isNoAccountError, mailPasswordReset, needsPasswordSetup, resetNeedsRetry, ResetDeps } from "./passwordReset";
import { skipsDelivery } from "../lib/email";
import { passwordResetTemplate, passwordSetupInviteTemplate } from "../lib/emailTemplates";
import { legacyEmailSignInFrom, LEGACY_EMAIL_RETIRED_MESSAGE } from "../lib/authConfig";

const facts = (providerIds: string[], extra: Partial<{ email: string; disabled: boolean; hasPasswordHash: boolean }> = {}) =>
  ({ email: "a@b.com", disabled: false, hasPasswordHash: false, providerIds, ...extra });

test("email-code accounts (no provider) and magic-link accounts (password, no hash) get an invite", () => {
  assert.equal(needsPasswordSetup(facts([])), "email_code");
  assert.equal(needsPasswordSetup(facts(["password"])), "email_link");
});

test("Google, real password, phone, disabled, no email and Play test robots get nothing", () => {
  assert.equal(needsPasswordSetup(facts(["google.com"])), null);
  assert.equal(needsPasswordSetup(facts(["password", "google.com"])), null);
  assert.equal(needsPasswordSetup(facts(["password"], { hasPasswordHash: true })), null);
  assert.equal(needsPasswordSetup(facts(["phone"])), null);
  assert.equal(needsPasswordSetup(facts([], { disabled: true })), null);
  assert.equal(needsPasswordSetup(facts([], { email: "" })), null);
  assert.equal(needsPasswordSetup(facts([], { email: "robot@cloudtestlabaccounts.com" })), null);
});

test("invite tokens: only the matching, unexpired token opens the link", () => {
  const token = "tok-123";
  const doc = { tokenHash: createHash("sha256").update(token).digest("hex"), expiresAt: 2_000 };
  assert.equal(inviteTokenValid(doc, token, 1_000), true);
  assert.equal(inviteTokenValid(doc, "tok-124", 1_000), false);
  assert.equal(inviteTokenValid(doc, token, 2_001), false);
  assert.equal(inviteTokenValid(undefined, token, 1_000), false);
  assert.equal(inviteTokenValid({ ...doc, expiresAt: undefined }, token, 1_000), false);
  assert.equal(inviteTokenValid(doc, "", 1_000), false);
});

test("invite URL carries the uid and token, URL-encoded", () => {
  assert.equal(inviteUrl("u/1", "a+b", "https://fn"), "https://fn/passwordSetupLink?u=u%2F1&t=a%2Bb");
});

test("reset and invite emails escape the address and the link and are bilingual", () => {
  const evil = "<x>@b.com";
  const reset = passwordResetTemplate(evil, "https://l?a=1&b=2");
  assert.ok(!reset.html.includes("<x>"));
  assert.ok(reset.html.includes("&lt;x&gt;@b.com"));
  assert.ok(reset.html.includes('href="https://l?a=1&amp;b=2"'));
  assert.ok(reset.html.includes('dir="rtl"'));
  const invite = passwordSetupInviteTemplate("a@b.com", "https://fn/passwordSetupLink?u=1&t=2");
  assert.match(invite.subject, /password/i);
  assert.ok(invite.html.includes("30 days") && invite.html.includes("Forgot password"));
});

test("legacy email sign-in switch: missing or true = on, only an explicit false retires it", () => {
  assert.equal(legacyEmailSignInFrom(undefined), true);
  assert.equal(legacyEmailSignInFrom({}), true);
  assert.equal(legacyEmailSignInFrom({ legacyEmailSignIn: true }), true);
  assert.equal(legacyEmailSignInFrom({ legacyEmailSignIn: false }), false);
  assert.match(LEGACY_EMAIL_RETIRED_MESSAGE, /Forgot password/);
});

test("reset for a reserved test address answers like a missing account, never 'try again'", async () => {
  assert.equal(skipsDelivery("robot@example.com"), true);
  assert.equal(skipsDelivery("someone@pro-host.tech"), false);
  assert.equal(await mailPasswordReset("robot@example.com"), "undeliverable", "decided before Firebase Auth is called");
  assert.equal(resetNeedsRetry("undeliverable"), false);
  assert.equal(resetNeedsRetry("no_account"), false);
  assert.equal(resetNeedsRetry("sent"), false);
  assert.equal(resetNeedsRetry("mail_failed"), true);
});

// 10 Dec 2026: with email enumeration protection on, a reset for an unknown address made the Admin SDK throw
// "INTERNAL ASSERT FAILED: Unable to create the email action link"; the callable failed with INTERNAL and the error alert mailed the owner.
const linkAssert = Object.assign(new Error("INTERNAL ASSERT FAILED: Unable to create the email action link"), { code: "auth/internal-error" });

function fakeDeps(over: Partial<ResetDeps> = {}) {
  const calls = { link: 0, send: 0 };
  const deps: ResetDeps = {
    hasAccount: async () => true,
    link: async () => { calls.link++; return "https://prohost-f766f.firebaseapp.com/__/auth/action?mode=resetPassword"; },
    send: async () => { calls.send++; return true; },
    ...over,
  };
  return { deps, calls };
}

test("reset for an address with no account is 'no_account' without asking Firebase for a link", async () => {
  const { deps, calls } = fakeDeps({ hasAccount: async () => false, link: async () => { throw linkAssert; } });
  assert.equal(await mailPasswordReset("nobody@pro-host.tech", deps), "no_account");
  assert.equal(calls.link + calls.send, 0);
});

test("the link assert (account gone between lookup and link) is 'no_account', never an unhandled error", async () => {
  const { deps, calls } = fakeDeps({ link: async () => { throw linkAssert; } });
  assert.equal(await mailPasswordReset("gone@pro-host.tech", deps), "no_account");
  assert.equal(calls.send, 0);
});

test("reset for an existing account is mailed; a queue failure asks to retry; other errors still throw", async () => {
  assert.equal(await mailPasswordReset("host@pro-host.tech", fakeDeps().deps), "sent");
  assert.equal(await mailPasswordReset("host@pro-host.tech", fakeDeps({ send: async () => false }).deps), "mail_failed");
  const quota = Object.assign(new Error("QUOTA_EXCEEDED"), { code: "auth/quota-exceeded" });
  await assert.rejects(mailPasswordReset("host@pro-host.tech", fakeDeps({ link: async () => { throw quota; } }).deps), /QUOTA_EXCEEDED/);
});

test("isNoAccountError: user-not-found, email-not-found and only the link assert among internal errors", () => {
  assert.equal(isNoAccountError({ code: "auth/user-not-found" }), true);
  assert.equal(isNoAccountError({ code: "auth/email-not-found" }), true);
  assert.equal(isNoAccountError(linkAssert), true);
  assert.equal(isNoAccountError(Object.assign(new Error("something else"), { code: "auth/internal-error" })), false);
  assert.equal(isNoAccountError(new Error("plain")), false);
});
