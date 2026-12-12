import { test } from "node:test";
import assert from "node:assert/strict";
import { ADMIN_FROM, firstName, premiumGrantedTemplate } from "./premiumGrantEmail";
import { tierOf, listingLimitFor, planLabel, planInterval, isAdminGrantPlan } from "../billing/playCatalog";

test("unlimited grant email: English + Arabic, steps in the app's words, no prices", () => {
  const { subject, html } = premiumGrantedTemplate("Maria Kassar", "UNLIMITED");
  assert.match(subject, /Unlimited/);
  assert.match(html, /Congratulations, Maria!/);
  assert.match(html, /Unlimited listings/);
  for (const s of ["Create listing", "Space", "Details", "Divisions", "Publish listing", "إنشاء إعلان", "نشر الإعلان", 'dir="rtl"']) {
    assert.ok(html.includes(s), s);
  }
  assert.ok(html.includes("https://pro-host.tech/get"));
  assert.ok(!/\$\s?\d/.test(html), "no prices in a grant email");
  assert.equal(ADMIN_FROM, "ProHost <admin@pro-host.tech>");
});

test("1 listing grant email and escaping", () => {
  const { subject, html } = premiumGrantedTemplate("<b>x</b> Y", "SINGLE");
  assert.match(subject, /1 listing/);
  assert.match(html, /One published listing/);
  assert.ok(!html.includes("<b>x</b>"));
  assert.ok(html.includes("&lt;b&gt;x&lt;/b&gt;"));
  assert.equal(firstName("  "), "");
  assert.match(premiumGrantedTemplate("", "SINGLE").html, /Congratulations!/);
});

test("grant plan ids: tiers, listing limits, labels", () => {
  assert.equal(tierOf("admin_forced_single"), "SINGLE");
  assert.equal(listingLimitFor("admin_forced_single"), 1);
  assert.equal(tierOf("admin_forced"), "UNLIMITED");
  assert.equal(listingLimitFor("admin_forced"), null);
  assert.equal(planInterval("admin_forced_single"), null);
  assert.equal(planLabel("admin_forced_single"), "Pro Host 1 listing (granted)");
  assert.equal(planLabel("admin_forced"), "Pro Host (granted)");
  assert.ok(isAdminGrantPlan("admin_forced_single") && isAdminGrantPlan("admin_unlimited_grant") && !isAdminGrantPlan("pro-yearly"));
});
