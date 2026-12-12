import { test } from "node:test";
import assert from "node:assert/strict";
import { profileReminderTemplate, signInMethodOf } from "./profileReminderEmail";

test("sign-in method from provider ids", () => {
  assert.equal(signInMethodOf(["password", "google.com"]), "google");
  assert.equal(signInMethodOf(["apple.com"]), "apple");
  assert.equal(signInMethodOf(["password"]), "password");
  assert.equal(signInMethodOf([]), "other");
});

test("reminder: English + Arabic, names the sign-in method, link to the app, no prices", () => {
  const { subject, html } = profileReminderTemplate("Rana K", "google", new Date("2026-12-02T10:00:00Z"));
  assert.match(subject, /Finish setting up/);
  assert.match(html, /Hi Rana, you're almost in/);
  assert.ok(html.includes("<strong>Google</strong>"));
  assert.ok(html.includes('dir="rtl"'));
  assert.ok(html.includes("https://pro-host.tech/get"));
  assert.ok(html.includes("REDDECEMBER"), "the live campaign is named in December");
  assert.ok(!/\$\s?\d/.test(html), "no prices");
});

test("reminder: campaign line only until 31 Dec, names escaped, greeting without a name", () => {
  const jan = profileReminderTemplate("", "password", new Date("2027-01-01T10:00:00Z")).html;
  assert.ok(!jan.includes("REDDECEMBER"));
  assert.match(jan, /Hi there, you're almost in/);
  assert.ok(jan.includes("Forgot password"));
  const esc = profileReminderTemplate("<b>x</b>", "apple", new Date("2026-12-31T20:00:00Z")).html;
  assert.ok(!esc.includes("<b>x</b>"));
  assert.ok(esc.includes("REDDECEMBER"));
});
