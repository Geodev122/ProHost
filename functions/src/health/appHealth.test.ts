import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { HttpsError } from "firebase-functions/v2/https";
import {
  alertDue, alertMail, cleanCode, cleanName, DailyDoc, DAY_MS, IssueRow, OP_NAMES, OPS, OUTCOMES, readReport, recipients, REPEATS, summaryDue, summaryMail, table,
} from "./healthRules";
import { serverCode, watched } from "./serverFailures";

const vectors = JSON.parse(readFileSync(join(__dirname, "../../../tests/vectors/app-health.json"), "utf8"));
const NOW = Date.parse("2027-01-10T10:00:00Z");
const phone = { platform: "android", app: "1.0.66", build: "release", os: "14", device: "samsung SM-A515F", lang: "ar", install: "a1b2c3d4e5f60718" };
const batch = "0123456789abcdef01234567";

test("the phone and the server know the same functions, outcomes and codes", () => {
  assert.deepEqual([...OPS], vectors.ops);
  assert.deepEqual([...OUTCOMES], vectors.outcomes);
  for (const c of vectors.codes) assert.equal(cleanCode(c.in), c.out, c.in);
  assert.deepEqual(Object.keys(OP_NAMES).sort(), [...OPS].sort());
});

test("the report a phone really sends is read whole", () => {
  // The same report is what the app's own test produces (AppHealthTest.kt).
  const at = Date.parse("2027-01-02T12:05:00Z");
  const r = readReport({ ...vectors.report, batch, phone: { ...vectors.report.phone, install: phone.install } }, at)!;
  assert.deepEqual(r.phone, { ...vectors.report.phone, install: phone.install });
  assert.deepEqual(r.counts, vectors.report.counts);
  assert.deepEqual(r.failures.map(({ id: _id, ...f }) => f), vectors.report.failures);
});

test("nothing a person wrote, and nobody's identity, is kept", () => {
  const r = readReport({
    batch, phone: { ...phone, device: "Rima's phone <b>", uid: "abc", email: "rima@example.com" },
    counts: [{ day: "2027-01-10", op: "sign_in", outcome: "ok", n: 2 }, { day: "2027-01-10", op: "rima@example.com", outcome: "ok", n: 1 }, { day: "x", op: "sign_in", outcome: "sad", n: 1 }],
    failures: [{ op: "booking_request", code: "Could not reach Rima at +961 70 123 456", detail: "rima@example.com", screen: "Hamra Clinic, Beirut", at: NOW - 5, note: "secret" }],
  }, NOW)!;
  assert.deepEqual(r.phone, { ...phone, device: "unknown" });
  assert.deepEqual(r.counts, [{ day: "2027-01-10", op: "sign_in", outcome: "ok", n: 2 }]);
  assert.deepEqual(r.failures, [{ id: `${batch}-0`, op: "booking_request", code: "UNKNOWN", detail: "", screen: "", at: NOW - 5, n: 1 }]);
  assert.ok(!/rima|961|hamra|secret/i.test(JSON.stringify(r)));
});

test("a wrong clock, a wrong number and anything that isn't a report are handled", () => {
  assert.equal(readReport(null, NOW), null);
  assert.equal(readReport({ batch: "x", phone }, NOW), null);
  assert.equal(readReport({ batch, phone: { ...phone, platform: "web" } }, NOW), null);
  const r = readReport({ batch, phone, counts: [{ day: "1999-01-01", op: "crash", outcome: "failed", n: 1e9 }], failures: [{ op: "crash", code: "X", at: NOW + DAY_MS }, { op: "crash", code: "X", at: NOW - 30 * DAY_MS }] }, NOW)!;
  assert.deepEqual(r.counts, [{ day: "2027-01-10", op: "crash", outcome: "failed", n: 1000 }]);
  assert.deepEqual(r.failures.map((f) => f.at), [NOW, NOW]);
  assert.equal(readReport({ batch, phone, failures: Array(500).fill({ op: "crash", code: "X", at: NOW }) }, NOW)!.failures.length, 50);
  assert.equal(cleanName("listing_photos"), "listing_photos");
});

test("one mail when a failure is new, then only when it has repeated and a day has passed", () => {
  assert.equal(alertDue({ sinceAlert: 1 }, "PERMISSION_DENIED", NOW), true);
  assert.equal(alertDue({ sinceAlert: 3, alertedAt: NOW - 1000 }, "PERMISSION_DENIED", NOW), false);
  assert.equal(alertDue({ sinceAlert: 500, alertedAt: NOW - 1000 }, "PERMISSION_DENIED", NOW), false);
  assert.equal(alertDue({ sinceAlert: REPEATS, alertedAt: NOW - DAY_MS }, "PERMISSION_DENIED", NOW), true);
  // A phone that lost its connection once is no news.
  assert.equal(alertDue({ sinceAlert: 1 }, "UNAVAILABLE", NOW), false);
  assert.equal(alertDue({ sinceAlert: REPEATS }, "UNAVAILABLE", NOW), true);
});

const days: DailyDoc[] = [
  { day: "2027-01-09", platform: "android", app: "1.0.66", ops: { booking_accept: { started: 10, ok: 8, failed: 2 }, sign_in: { started: 5, ok: 4, user: 1 } } },
  { day: "2027-01-10", platform: "ios", app: "1.0.9", ops: { booking_accept: { started: 2, ok: 2 } } },
];
const issue: IssueRow = { platform: "android", op: "booking_accept", detail: "", code: "PERMISSION_DENIED", total: 2, sinceAlert: 2, isNew: true, versions: ["1.0.66"], firstAt: NOW, lastAt: NOW };

test("the table puts the worst function first; what the person stopped counts for neither side", () => {
  const t = table(days);
  assert.deepEqual(t.map((r) => [r.op, r.failed, r.rate]), [["booking_accept", 2, 83.3], ["sign_in", 0, 100]]);
  assert.deepEqual(t[0].versions.map((v) => [v.platform, v.app, v.rate]), [["android", "1.0.66", 80], ["ios", "1.0.9", 100]]);
});

test("the mails: one line per function, and silence is never 'fine'", () => {
  const s = { from: "2027-01-07", to: "2027-01-10", rows: table(days), issues: [issue], phones: 3, reports: 7 };
  const bad = summaryMail(s);
  assert.match(bad.subject, /^\[ProHost health\] Summary 2027-01-07 to 2027-01-10: 2 FAILURES$/);
  assert.match(bad.text, /- booking_accept \(Accepting a booking\): tries 12, failures 2, worked 83\.3% · Android 1\.0\.66: 2 of 10 failed; iPhone 1\.0\.9: 0 of 2 failed/);
  assert.match(bad.text, /NEW ERRORS \(1\)\n- booking_accept · android · PERMISSION_DENIED/);
  const fine = summaryMail({ ...s, rows: table([days[1]]), issues: [] });
  assert.match(fine.subject, /ALL FINE$/); assert.match(fine.text, /7 reports from 3 phones\. Nothing failed\./);
  const silent = summaryMail({ ...s, rows: [], issues: [], phones: 0, reports: 0 });
  assert.match(silent.subject, /NO REPORTS$/); assert.match(silent.text, /does not mean that all is fine/);
  const alert = alertMail([issue, { ...issue, isNew: false, platform: "ios", sinceAlert: 12, total: 30 }]);
  assert.equal(alert.subject, "[ProHost health] Alert: 1 new, 1 repeating");
  assert.match(alert.text, /iPhone · PERMISSION_DENIED · again, 12 times since the last mail \(30 in all\)/);
});

test("the extra address comes from the settings; the summary goes every third day, in the morning", () => {
  assert.deepEqual(recipients(undefined, "a@x.co"), ["a@x.co"]);
  assert.deepEqual(recipients({ mailTo: ["B@x.co ", "a@x.co", "not an address", "c@x.co, d@x.co", 5] }, "a@x.co"), ["a@x.co", "b@x.co"]);
  assert.equal(summaryDue(undefined, NOW, 8), true);
  assert.equal(summaryDue(undefined, NOW, 5), false);
  assert.equal(summaryDue(NOW - 2 * DAY_MS, NOW, 9), false);
  assert.equal(summaryDue(NOW - 3 * DAY_MS, NOW, 9), true);
});

test("a server error is noted and thrown on; an ordinary answer isn't a failure", async () => {
  assert.equal(serverCode(new HttpsError("not-found", "No such place.")), null);
  assert.equal(serverCode(new HttpsError("internal", "x")), "INTERNAL");
  assert.equal(serverCode(new TypeError("secret of rima@example.com")), "TYPEERROR");
  assert.equal(serverCode({ code: 7 }), "CODE_7");
  assert.equal(await watched(async (n: number) => n + 1)(1), 2);
  await assert.rejects(() => watched(async () => { throw new HttpsError("permission-denied", "no"); })(), /no/);
});
