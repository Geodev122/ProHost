import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import { cancellationReason, systemReason } from "./reasonTexts";

const src = path.resolve(__dirname, "../../src");

test("every reason the system can give has its Arabic", () => {
  const texts = ["bookings/dateSlots.ts", "bookings/datedBookingCheck.ts", "bookings/expireStaleRequests.ts", "notifications/bookingNotifications.ts", "reports/reports.ts"].flatMap((f) => {
    const code = fs.readFileSync(path.join(src, f), "utf8");
    return [...code.matchAll(/(?:return |\? |: |problem = |dated = |REASON = |rejectionReason: )"([A-Z][^"]{12,}\.)"/g)].map((m) => m[1])
      .concat([...code.matchAll(/return `([^`]{12,}\.)`/g)].map((m) => m[1].replace(/\$\{(s\.date)\}/g, "2027-01-05").replace(/\$\{[A-Z_]+\}/g, "12")));
  }).filter((t) => t !== "Sign in required." && !/^(Only|The report|Report|Listing|User|Nothing|You can't|You've sent|Your blocked|This account|This listing no longer|Unknown)/.test(t));
  assert.ok(texts.length >= 20, `found only ${texts.length}`);
  assert.deepEqual([...new Set(texts)].filter((t) => !systemReason(t, "ar")), []);
});

test("a date or a number stays in the Arabic, and English never slips in", () => {
  assert.equal(systemReason("The host is closed on 2027-01-05.", "ar"), "المضيف مغلق في 2027-01-05");
  assert.equal(systemReason("The host is closed on 2027-01-05.", "en"), "The host is closed on 2027-01-05");
  assert.equal(systemReason("Something new.", "ar"), null);
  assert.equal(systemReason(undefined, "en"), null);
});

test("why a booking was cancelled: the reason's name and the person's own note", () => {
  assert.equal(cancellationReason("PROPERTY_CONDITION_ISSUE", "  No water\nfor days ", "en"), " (property condition issue: No water for days)");
  assert.equal(cancellationReason("PROPERTY_CONDITION_ISSUE", null, "ar"), " (مشكلة في حالة المكان)");
  assert.equal(cancellationReason("OTHER", "moving abroad", "en"), " (moving abroad)");
  assert.equal(cancellationReason("OTHER", "", "en"), "");
  assert.equal(cancellationReason("OTHER", "Account deleted", "ar"), " (حُذف الحساب)");
  assert.equal(cancellationReason(undefined, undefined, "en"), "");
});

test("every cancellation reason of the app has its words here", () => {
  const model = fs.readFileSync(path.resolve(src, "../../shared/src/commonMain/kotlin/com/example/data/model/DataModels.kt"), "utf8");
  const codes = [...model.slice(model.indexOf("enum class CancellationReasonCode")).split("}")[0].matchAll(/^ {4}([A-Z_]+)\(/gm)].map((m) => m[1]);
  assert.ok(codes.length >= 6);
  for (const c of codes.filter((x) => x !== "OTHER")) for (const lang of ["en", "ar"] as const) assert.ok(cancellationReason(c, null, lang), `${c} ${lang}`);
});
