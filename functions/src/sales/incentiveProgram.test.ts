import { test } from "node:test";
import assert from "node:assert/strict";
import { DECISIONS, requestEmail, requestFromProfile, statusOf } from "./incentiveProgram";

const NOW = Date.UTC(2027, 0, 1, 9, 0, 0);
const profile = (over: Record<string, unknown> = {}) =>
  ({ role: "SPECIALIST", fullName: " Maya  Example ", email: "old@example.com", phone: "+96170000000", displayCode: "U-AB12CD", city: "Beirut", appLanguage: "ar", ...over });

test("professionals and hosts can ask; the request comes from their own profile", () => {
  assert.deepEqual(requestFromProfile("u1", profile(), "maya@example.com", NOW), {
    uid: "u1", name: "Maya Example", email: "maya@example.com", phone: "+96170000000", role: "SPECIALIST", userCode: "U-AB12CD",
    city: "Beirut", lang: "ar", status: "pending", createdAtMillis: NOW, updatedAtMillis: NOW,
  });
  const host = requestFromProfile("u2", profile({ role: "PRO_HOST", phone: undefined, appLanguage: undefined }), undefined, NOW);
  assert.equal(host?.role, "PRO_HOST");
  assert.equal(host?.email, "old@example.com", "no address on the sign-in: the profile's");
  assert.equal(host?.phone, "");
  assert.equal(host?.lang, "en");
});

test("admins, unfinished sign-ups and missing profiles can't ask", () => {
  assert.equal(requestFromProfile("u1", profile({ role: "ADMIN" }), "a@example.com", NOW), null);
  assert.equal(requestFromProfile("u1", profile({ fullName: " " }), "a@example.com", NOW), null);
  assert.equal(requestFromProfile("u1", undefined, "a@example.com", NOW), null);
});

test("the card's state", () => {
  assert.equal(statusOf(undefined), "none");
  assert.equal(statusOf({ status: "pending" }), "pending");
  assert.equal(statusOf({ status: "accepted" }), "accepted");
  assert.equal(statusOf({ status: "declined" }), "declined");
  assert.equal(statusOf({ status: "x" }), "none");
  assert.deepEqual(DECISIONS, { accept: "accepted", decline: "declined", reopen: "pending" });
});

test("the admin's email: escaped, with no empty rows, and it says that nothing was sent or opened", () => {
  const r = requestFromProfile("u1", profile({ fullName: "<b>Maya</b>", city: "" }), "maya@example.com", NOW)!;
  const mail = requestEmail(r);
  assert.ok(mail.html.includes("&lt;b&gt;Maya&lt;/b&gt;") && !mail.html.includes("<b>Maya"));
  assert.ok(!mail.text.includes("City:"));
  assert.ok(mail.text.includes("no account was opened"));
});
