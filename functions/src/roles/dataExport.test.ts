import { test } from "node:test";
import assert from "node:assert/strict";
import { bookingForExport, buildDataExport, plain, withoutTechnical } from "./dataExport";

const ts = (iso: string) => ({ toDate: () => new Date(iso) });

test("profile: push tokens and secret-like keys are dropped, timestamps become ISO strings", () => {
  const out = withoutTechnical({ fullName: "A", fcmTokens: ["x"], fcmToken: "y", nested: { apiSecret: "s", ok: 1 } });
  assert.deepEqual(out, { fullName: "A", nested: { ok: 1 } });
  assert.equal(plain(ts("2026-12-01T10:00:00Z")), "2026-12-01T10:00:00.000Z");
  assert.deepEqual(plain({ at: { latitude: 1, longitude: 2 } }), { at: { latitude: 1, longitude: 2 } });
});

test("bookings: the other party's contact details and notes are left out", () => {
  const b = {
    id: "b1", status: "ACCEPTED", totalAmountUsd: 20,
    ownerId: "h", ownerName: "Host", ownerPhone: "+1",
    practitionerId: "s", practitionerName: "Spec", practitionerEmail: "s@x.y", practitionerPhone: "+2",
    practitionerSpecialty: "Psy", clinicalNotes: "note", agreementUrl: "https://x",
  };
  const asSpecialist = bookingForExport(b, "specialist");
  assert.equal(asSpecialist.ownerPhone, undefined);
  assert.equal(asSpecialist.ownerName, undefined);
  assert.equal(asSpecialist.practitionerEmail, "s@x.y");
  assert.equal(asSpecialist.clinicalNotes, "note");
  const asHost = bookingForExport(b, "host");
  for (const k of ["practitionerName", "practitionerEmail", "practitionerPhone", "practitionerSpecialty", "clinicalNotes", "agreementUrl"]) {
    assert.equal(asHost[k], undefined, k);
  }
  assert.equal(asHost.ownerPhone, "+1");
  assert.equal(asHost.totalAmountUsd, 20);
});

test("export shape", () => {
  const e = buildDataExport({
    uid: "u1", exportedAt: new Date("2026-12-03T00:00:00Z"),
    profile: { fullName: "A", fcmTokens: ["t"], createdAt: ts("2026-11-01T00:00:00Z") },
    notifications: [{ id: "n1", title: "Hi" }], listings: [], bookingsAsSpecialist: [], bookingsAsHost: [],
  });
  assert.equal(e.schemaVersion, 1);
  assert.equal(e.accountId, "u1");
  assert.deepEqual(e.profile, { fullName: "A", createdAt: "2026-11-01T00:00:00.000Z" });
  assert.equal((e.notifications as unknown[]).length, 1);
  assert.equal(buildDataExport({ uid: "u2", exportedAt: new Date(0), profile: null, notifications: [], listings: [],
    bookingsAsSpecialist: [], bookingsAsHost: [] }).profile, null);
});

test("the incentive program request is included only when there is one, without who decided it", () => {
  const base = { uid: "u", exportedAt: new Date(0), profile: null, notifications: [], listings: [], bookingsAsSpecialist: [], bookingsAsHost: [] };
  assert.ok(!("incentiveProgramRequest" in buildDataExport(base)));
  assert.deepEqual(buildDataExport({ ...base, incentiveRequest: { uid: "u", status: "pending", decidedBy: "admin" } }).incentiveProgramRequest, { uid: "u", status: "pending" });
});
