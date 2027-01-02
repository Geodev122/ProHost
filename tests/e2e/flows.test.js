// End-to-end backend flows against the Firebase emulators (functions + firestore + auth):
// the real deployed trigger and callable code (functions/lib) reacting to the same document
// writes the app makes. Rules are covered separately (tests/rules); here writes go through the
// Admin SDK and we check what the server does next: codes, pushes, occupancy, the conflict
// guard, edits, Change price, per-attendee re-pricing, withdrawals and cancellations.
// Sign-up, sign-in, password reset and the migration invite are in auth.test.js.
//
//   cd tests/e2e && npm test
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

// Resolve firebase-admin from the functions package (its exports map needs a package-name import).
const require = createRequire(new URL("../../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");

const PROJECT = "demo-prohost";
initializeApp({ projectId: PROJECT });
const db = getFirestore();
const auth = getAuth();
const FUNCTIONS = `http://127.0.0.1:5001/${PROJECT}/europe-west1`;

const HOST = "e2e-host";
const SPEC1 = "e2e-spec1";
const SPEC2 = "e2e-spec2";
const SPACE = "E2E-SPACE";

// Dates a week or more ahead, so nothing has "ended": Monday/Wednesday of two later weeks.
function iso(d) { return d.toISOString().slice(0, 10); }
const today = new Date(`${iso(new Date())}T00:00:00Z`);
const mon1 = new Date(today);
mon1.setUTCDate(today.getUTCDate() + ((8 - today.getUTCDay()) % 7 || 7) + 7);
const addDays = (d, n) => { const x = new Date(d); x.setUTCDate(x.getUTCDate() + n); return iso(x); };
const WEEK1 = [iso(mon1), addDays(mon1, 2)];
const WEEK2 = [addDays(mon1, 7), addDays(mon1, 9)];

async function waitFor(what, fn, timeoutMs = 45000) {
  const end = Date.now() + timeoutMs;
  let last;
  while (Date.now() < end) {
    last = await fn();
    if (last) return last;
    await new Promise((r) => setTimeout(r, 400));
  }
  assert.fail(`timed out waiting for ${what}`);
}

async function notifications(uid) {
  const s = await db.collection("user_profiles").doc(uid).collection("notifications").get();
  return s.docs.map((d) => d.data());
}
const hasNotification = (uid, title, category) => async () =>
  (await notifications(uid)).find((n) => n.title.includes(title) && (!category || n.category === category));

const booking = (id, practitionerId, overrides = {}) => ({
  id, spaceId: SPACE, spaceTitle: "E2E Clinic", ownerId: HOST, ownerName: "Host",
  practitionerId, practitionerName: practitionerId, subdivisionId: "SUB-1", subdivisionName: "Room A",
  formula: { type: "SHIFT", rateUsd: 20, startHour: "08:00", endHour: "12:00", daysOfWeek: ["Mon", "Wed"] },
  selectedDays: ["Mon", "Wed"], selectedCalendarDates: WEEK1, startDate: WEEK1[0], durationMonths: 1,
  totalAmountUsd: 40, status: "PENDING", createdAt: Date.now(),
  ...overrides,
});
const get = async (id) => (await db.collection("booking_requests").doc(id).get()).data();

async function idTokenFor(uid, role) {
  const email = `${uid}@e2e.test`;
  await auth.createUser({ uid, email, password: "e2e-password-1" }).catch(() => undefined);
  await auth.setCustomUserClaims(uid, { role });
  const res = await fetch(
    `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=e2e`,
    { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: "e2e-password-1", returnSecureToken: true }) }
  );
  return (await res.json()).idToken;
}

async function callable(name, token, data) {
  const res = await fetch(`${FUNCTIONS}/${name}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ data }),
  });
  const body = await res.json();
  return body;
}

before(async () => {
  const profile = (role, name) => ({ role, fullName: name, email: `${name}@e2e.test`, phone: "" });
  await db.collection("user_profiles").doc(HOST).set(profile("PRO_HOST", "host"));
  await db.collection("user_profiles").doc(SPEC1).set(profile("SPECIALIST", "spec1"));
  await db.collection("user_profiles").doc(SPEC2).set(profile("SPECIALIST", "spec2"));
  await db.collection("workspace_listings").doc(SPACE).set({
    ownerId: HOST, title: "E2E Clinic", status: "ACTIVE",
    pricing: { strategyType: "MONTHLY", monthly: { rateUsd: 500 } },
    subdivisions: [
      {
        id: "SUB-1", name: "Room A", type: "ROOMS", displayCode: "D-E2E001", pricingMode: "STRATEGY_BASED",
        pricing: {
          strategyType: "SHIFT_BASED",
          shiftBased: {
            shifts: [{ name: "MORNING", startHour: 8, endHour: 12, isUnavailable: false, price: 20 }],
            distribution: { Mon: ["MORNING"], Wed: ["MORNING"] },
          },
        },
      },
      {
        id: "SUB-2", name: "Hall", type: "CONFERENCE_ROOM", displayCode: "D-E2E002", pricingMode: "PER_ATTENDEE",
        capacity: 20,
        pricing: {
          strategyType: "SHIFT_BASED",
          shiftBased: {
            shifts: [{ name: "MORNING", startHour: 8, endHour: 12, isUnavailable: false, price: 1 }],
            distribution: { Mon: ["MORNING"] },
          },
        },
        attendeeTiers: [{ id: "T1", name: "Standard", pricePerAttendeeUsd: 10, minAttendees: 1, maxAttendees: 20, isEnabled: true }],
      },
    ],
  });
});

test("a new request gets a B- code and reaches the host", async () => {
  await db.collection("booking_requests").doc("B1").set(booking("B1", SPEC1));
  await waitFor("display code", async () => /^B-/.test((await get("B1"))?.displayCode ?? ""));
  await waitFor("host push", hasNotification(HOST, "New Booking Request", "BOOKING_REQUEST"));
});

test("accepting publishes occupancy and tells the specialist", async () => {
  await db.collection("booking_requests").doc("B1").update({ status: "ACCEPTED", reviewedAt: Date.now() });
  const occ = await waitFor("occupancy", async () => (await db.collection("booking_occupancy").doc("B1").get()).data());
  assert.equal(occ.subdivisionId ?? "SUB-1", "SUB-1");
  assert.equal(occ.practitionerId, undefined, "occupancy is person-free");
  await waitFor("specialist push", hasNotification(SPEC1, "Accepted", "BOOKING_UPDATE"));
});

test("the conflict guard reverts an overlapping accept", async () => {
  await db.collection("booking_requests").doc("B2").set(booking("B2", SPEC2));
  await waitFor("B2 host push", async () => (await notifications(HOST)).filter((n) => n.bookingId === "B2").length > 0);
  await db.collection("booking_requests").doc("B2").update({ status: "ACCEPTED", reviewedAt: Date.now() });
  await waitFor("revert to PENDING", async () => (await get("B2")).status === "PENDING");
  await waitFor("host revert push", hasNotification(HOST, "Accept Reverted"));
  await waitFor("occupancy removed", async () => !(await db.collection("booking_occupancy").doc("B2").get()).exists);
});

test("an accepted edit releases the original in the same step", async () => {
  await db.collection("booking_requests").doc("B3").set(booking("B3", SPEC1, {
    replacesBookingId: "B1", selectedCalendarDates: WEEK2, startDate: WEEK2[0],
  }));
  await waitFor("change request push", hasNotification(HOST, "Booking Change Request"));
  await db.collection("booking_requests").doc("B3").update({ status: "ACCEPTED", reviewedAt: Date.now() });
  const b1 = await waitFor("original released", async () => { const b = await get("B1"); return b.status === "CANCELLED" && b; });
  assert.equal(b1.supersededBy, "B3");
  assert.equal((await get("B3")).status, "ACCEPTED");
  await waitFor("occupancy swapped", async () =>
    !(await db.collection("booking_occupancy").doc("B1").get()).exists &&
    (await db.collection("booking_occupancy").doc("B3").get()).exists);
});

test("Change price: only the owner, and each booking gets its chosen treatment", async () => {
  const specToken = await idTokenFor(SPEC1, "SPECIALIST");
  const denied = await callable("changeSlotPrice", specToken, {
    spaceId: SPACE, ref: { scopeId: "SUB-1", kind: "SHIFT", key: "MORNING" }, newPrice: 25, decisions: {},
  });
  assert.equal(denied.error?.status, "PERMISSION_DENIED");

  const hostToken = await idTokenFor(HOST, "PRO_HOST");
  const res = await callable("changeSlotPrice", hostToken, {
    spaceId: SPACE, ref: { scopeId: "SUB-1", kind: "SHIFT", key: "MORNING" }, newPrice: 25,
    decisions: { B3: "NOW", B2: "KEEP" },
  });
  assert.ok(res.result, JSON.stringify(res));
  assert.equal(res.result.affected, 2);
  assert.equal(res.result.now, 1);
  assert.equal(res.result.keep, 1);

  const b3 = await get("B3");
  assert.equal(b3.totalAmountUsd, 50, "2 future mornings × +5");
  assert.equal(b3.lastPriceChange.mode, "NOW");
  const b2 = await get("B2");
  assert.equal(b2.totalAmountUsd, 40, "KEEP leaves the total alone");
  assert.equal(b2.lastPriceChange.mode, "KEEP");

  const listing = (await db.collection("workspace_listings").doc(SPACE).get()).data();
  const sub1 = listing.subdivisions.find((s) => s.id === "SUB-1");
  assert.equal(sub1.pricing.shiftBased.shifts[0].price, 25);
  assert.equal(sub1.displayCode, "D-E2E001", "room code kept");
  assert.equal(listing.subdivisions.find((s) => s.id === "SUB-2").attendeeTiers[0].pricePerAttendeeUsd, 10);

  await waitFor("tenant price push", hasNotification(SPEC1, "Price update", "PRICE_CHANGE"));
  await waitFor("requester price push", hasNotification(SPEC2, "Price update", "PRICE_CHANGE"));

  const same = await callable("changeSlotPrice", hostToken, {
    spaceId: SPACE, ref: { scopeId: "SUB-1", kind: "SHIFT", key: "MORNING" }, newPrice: 25, decisions: {},
  });
  assert.equal(same.error?.status, "INVALID_ARGUMENT", "same price is refused");

  const tier = await callable("changeSlotPrice", hostToken, {
    spaceId: SPACE, ref: { scopeId: "SUB-2", kind: "TIER", key: "T1" }, newPrice: 12, decisions: {},
  });
  assert.ok(tier.result, JSON.stringify(tier));
  const slotOnTierRoom = await callable("changeSlotPrice", hostToken, {
    spaceId: SPACE, ref: { scopeId: "SUB-2", kind: "SHIFT", key: "MORNING" }, newPrice: 9, decisions: {},
  });
  assert.equal(slotOnTierRoom.error?.status, "FAILED_PRECONDITION", "per-attendee rooms change tiers, not markers");
});

test("per-attendee requests are re-priced: a wrong total is rejected by the system", async () => {
  const hall = (id, total) => booking(id, SPEC2, {
    subdivisionId: "SUB-2", subdivisionName: "Hall", selectedCalendarDates: [WEEK1[0]], startDate: WEEK1[0],
    selectedDays: ["Mon"], attendeeCount: 3, selectedAttendeePackageId: "T1", attendeePackageName: "Standard",
    attendeePackagePriceUsd: total / 3, totalAmountUsd: total,
  });
  await db.collection("booking_requests").doc("H1").set(hall("H1", 15));
  const h1 = await waitFor("auto-reject", async () => { const b = await get("H1"); return b.status === "REJECTED" && b; });
  assert.equal(h1.rejectedBySystem, true);
  await waitFor("not-sent push", hasNotification(SPEC2, "Not Sent"));
  assert.equal((await notifications(HOST)).filter((n) => n.bookingId === "H1").length, 0, "host never sees it");

  await db.collection("booking_requests").doc("H2").set(hall("H2", 36));
  await waitFor("valid request reaches host", async () => (await notifications(HOST)).find((n) => n.bookingId === "H2"));
  assert.equal((await get("H2")).status, "PENDING");
});

test("withdrawing a request and cancelling a tenancy notify the other side", async () => {
  await db.collection("booking_requests").doc("B2").update({
    status: "CANCELLED", reviewedAt: Date.now(), cancelledByRole: "SPECIALIST", cancellationReasonCode: "OTHER",
  });
  await waitFor("withdrawn push", hasNotification(HOST, "Request withdrawn"));

  await db.collection("booking_requests").doc("B3").update({
    status: "CANCELLED", reviewedAt: Date.now(), cancelledByRole: "PRO_HOST", cancellationReasonCode: "OTHER",
  });
  await waitFor("tenant cancel push", hasNotification(SPEC1, "Cancelled"));
  await waitFor("occupancy cleared", async () => !(await db.collection("booking_occupancy").doc("B3").get()).exists);
});

test("dated requests: a valid date + slot stays pending, a wrong price or a day not offered is rejected by the system", async () => {
  // A Monday six weeks after WEEK1: past the one-month terms of the weekly bookings accepted above (they still hold
  // Monday mornings for a month) and inside the 3-month booking window.
  const monday = addDays(mon1, 42);
  const dated = (id, date, priceUsd) => booking(id, SPEC2, {
    dateModel: 2, startDate: date, selectedCalendarDates: [date], selectedDays: [],
    bookedSlots: [{ date, key: "MORNING", startHour: 8, endHour: 12, shiftName: "MORNING", priceUsd }],
    totalAmountUsd: priceUsd,
  });

  // The Change price test above moved Room A's morning price: read what the room charges now.
  const room = (await db.collection("workspace_listings").doc(SPACE).get()).data().subdivisions.find((r) => r.id === "SUB-1");
  const price = room.pricing.shiftBased.shifts.find((x) => x.name === "MORNING").price;

  await db.collection("booking_requests").doc("D1").set(dated("D1", monday, price));
  await waitFor("dated request reaches host", async () => {
    const b = await get("D1");
    if (b?.status === "REJECTED") throw new Error(`D1 rejected: ${b.rejectionReason}`);
    return (await notifications(HOST)).find((n) => n.bookingId === "D1");
  });
  assert.equal((await get("D1")).status, "PENDING");

  await db.collection("booking_requests").doc("D2").set(dated("D2", monday, price + 7));
  const d2 = await waitFor("wrong price auto-reject", async () => { const b = await get("D2"); return b.status === "REJECTED" && b; });
  assert.equal(d2.rejectedBySystem, true);

  await db.collection("booking_requests").doc("D3").set(dated("D3", addDays(mon1, 43), price)); // a Tuesday: not offered
  const d3 = await waitFor("day not offered auto-reject", async () => { const b = await get("D3"); return b.status === "REJECTED" && b; });
  assert.equal(d3.rejectedBySystem, true);
  assert.equal((await notifications(HOST)).filter((n) => n.bookingId === "D2" || n.bookingId === "D3").length, 0, "host never sees them");
});

// Owner, 2 Jan 2027: a shift may run past midnight (stored as 20 to 26 of its own day), and one person may wait on two rooms of a place.
test("a shift past midnight is booked, holds the small hours of the next day, and two rooms can be asked for at once", async () => {
  const monday = addDays(mon1, 42), tuesday = addDays(mon1, 43);
  const shifts = { strategyType: "SHIFT_BASED", shiftBased: {
    shifts: [{ name: "NIGHT", startHour: 20, endHour: 2, isUnavailable: false, price: 50 }, { name: "DAWN", startHour: 0, endHour: 6, isUnavailable: false, price: 30 }],
    distribution: { Mon: ["NIGHT"], Tue: ["DAWN"] } } };
  await db.collection("workspace_listings").doc("E2E-NIGHT").set({
    ownerId: HOST, title: "E2E Night Studio", status: "ACTIVE", pricing: shifts,
    schedule: { openingHour: "00:00", closingHour: "24:00", operatingDays: ["Mon", "Tue"], blackoutSlots: [], closedDates: [] },
    subdivisions: ["N-1", "N-2"].map((id) => ({ id, name: id, type: "ROOMS", pricingMode: "STRATEGY_BASED", pricing: shifts })),
  });
  const ask = (id, who, room, date, slot) => db.collection("booking_requests").doc(id).set(booking(id, who, {
    spaceId: "E2E-NIGHT", spaceTitle: "E2E Night Studio", subdivisionId: room, subdivisionName: room, dateModel: 2, startDate: date,
    selectedCalendarDates: [date], selectedDays: [], bookedSlots: [{ date, ...slot }], totalAmountUsd: slot.priceUsd,
  }));
  const night = { key: "NIGHT", startHour: 20, endHour: 26, shiftName: "NIGHT", priceUsd: 50 };
  const reachesHost = (id) => waitFor(`${id} reaches the host`, async () => {
    const b = await get(id);
    if (b?.status === "REJECTED") throw new Error(`${id} rejected: ${b.rejectionReason}`);
    return (await notifications(HOST)).find((n) => n.bookingId === id);
  });
  await ask("NIGHT-1", SPEC1, "N-1", monday, night);
  await ask("NIGHT-2", SPEC1, "N-2", monday, night); // the second room of the same place, same person
  await reachesHost("NIGHT-1"); await reachesHost("NIGHT-2");
  assert.equal((await get("NIGHT-1")).status, "PENDING");
  await db.collection("booking_requests").doc("NIGHT-1").update({ status: "ACCEPTED", reviewedAt: Date.now() });
  await waitFor("the night is held", async () => (await db.collection("booking_occupancy").doc("NIGHT-1").get()).exists);
  // 00:00 to 06:00 of the next day meets the night's last two hours: refused in the same room, taken in the other one.
  const dawn = { key: "DAWN", startHour: 0, endHour: 6, shiftName: "DAWN", priceUsd: 30 };
  await ask("DAWN-1", SPEC2, "N-1", tuesday, dawn);
  await ask("DAWN-2", SPEC2, "N-2", tuesday, dawn);
  const refused = await waitFor("DAWN-1 refused", async () => { const b = await get("DAWN-1"); return b.status === "REJECTED" && b; });
  assert.equal(refused.rejectedBySystem, true);
  await reachesHost("DAWN-2");
  await db.collection("booking_requests").doc("DAWN-2").update({ status: "ACCEPTED", reviewedAt: Date.now() });
  await waitFor("DAWN-2 kept", async () => (await db.collection("booking_occupancy").doc("DAWN-2").get()).exists);
  // The other room's night can't be accepted over that dawn any more.
  await db.collection("booking_requests").doc("NIGHT-2").update({ status: "ACCEPTED", reviewedAt: Date.now() });
  await waitFor("NIGHT-2 taken back", async () => (await get("NIGHT-2")).status === "PENDING" && hasNotification(HOST, "Accept Reverted")());
  assert.equal((await get("NIGHT-1")).status, "ACCEPTED");
});

// A host's own save, as the phone makes it: the app's payload (tests/vectors/listing-owner-write.json, pinned by
// ListingWriteVectorTest) merged with the host's ID token, so firestore.rules decide, then the server's triggers.
// A listing save as the apps send it, under the host's own token: set(fields, mergeFields = the sent keys) = PATCH with an
// update mask of the sent top-level keys, so each sent field is replaced whole and the other fields (the server's) stay.
const firestoreValue = (v) => v === null ? { nullValue: null }
  : typeof v === "boolean" ? { booleanValue: v }
  : typeof v === "number" ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : typeof v === "string" ? { stringValue: v }
  : Array.isArray(v) ? { arrayValue: { values: v.map(firestoreValue) } }
  : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, firestoreValue(x)])) } };
const listingSaver = (token) => async (id, fields) => {
  const mask = Object.keys(fields).map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join("&");
  const res = await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/${PROJECT}/databases/(default)/documents/workspace_listings/${id}?${mask}`, {
    method: "PATCH", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ fields: Object.fromEntries(Object.entries(fields).map(([k, x]) => [k, firestoreValue(x)])) }),
  });
  return res.status;
};

test("a Pro Host creates a draft and publishes it through the rules; the server keeps it live and gives it an L- code", async () => {
  const OWNER = "e2e-vector-host";
  await db.collection("user_profiles").doc(OWNER).set({ role: "PRO_HOST", fullName: "vector", email: `${OWNER}@e2e.test`, phone: "", ownerPackageId: "pro-montly" });
  const save = listingSaver(await idTokenFor(OWNER, "PRO_HOST"));
  const vector = JSON.parse(readFileSync(new URL("../vectors/listing-owner-write.json", import.meta.url), "utf8"));
  const ID = "E2E-VECTOR-1";
  const draft = { ...vector.ownerWrite, id: ID, ownerId: OWNER, updatedAt: Date.now() };
  assert.equal(await save(ID, { ...draft, isActiveSubscription: true }), 403, "the old payload (server flags, isActiveSubscription=true) is refused");
  assert.equal(await save(ID, draft), 200, "the draft auto-save creates the listing");
  assert.equal(await save(ID, { ...draft, status: "ACTIVE", updatedAt: Date.now() }), 200, "Publish");
  const live = await waitFor("an L- code", async () => {
    const d = (await db.collection("workspace_listings").doc(ID).get()).data();
    return /^L-/.test(d?.displayCode || "") && d;
  });
  await new Promise((r) => setTimeout(r, 3000)); // the publish check runs on the same write
  const after = (await db.collection("workspace_listings").doc(ID).get()).data();
  assert.equal(after.status, "ACTIVE", `still live; reasons: ${JSON.stringify(after.publishBlockedReasons)}`);
  assert.equal(live.ownerId, OWNER);
  assert.equal(await save(ID, { ...draft, status: "ACTIVE", title: "Vector office, edited", updatedAt: Date.now() }), 200, "a later edit saves");

  // Removing a nested price key must delete it (a deep merge kept removed hourly cells and the booking window for ever).
  const withExtras = { ...draft.pricing, bookingHorizonMonths: 6, hourly: { cellPrices: { "Mon-9": 10, "Mon-10": 12 } } };
  assert.equal(await save(ID, { ...draft, status: "ACTIVE", pricing: withExtras, updatedAt: Date.now() }), 200, "an edit with a booking window and two hour prices");
  const trimmed = { ...draft.pricing, hourly: { cellPrices: { "Mon-9": 10 } } };
  assert.equal(await save(ID, { ...draft, status: "ACTIVE", pricing: trimmed, updatedAt: Date.now() }), 200, "an edit that removes one hour and the window");
  const edited = (await db.collection("workspace_listings").doc(ID).get()).data();
  assert.deepEqual(edited.pricing.hourly.cellPrices, { "Mon-9": 10 }, "the removed hour is gone");
  assert.equal(edited.pricing.bookingHorizonMonths, undefined, "the removed booking window is gone");
  assert.match(edited.displayCode || "", /^L-/, "server-owned fields the save did not send stay");
});

// The query the app's Explore runs (FirestoreService / IosSeams `exploreListings`), as another signed-in person, through the rules.
async function exploreAs(token) {
  const eq = (field, value) => ({ fieldFilter: { field: { fieldPath: field }, op: "EQUAL", value: firestoreValue(value) } });
  const res = await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/${PROJECT}/databases/(default)/documents:runQuery`, {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ structuredQuery: {
      from: [{ collectionId: "workspace_listings" }],
      where: { compositeFilter: { op: "AND", filters: [eq("status", "ACTIVE"), eq("isOwnerSuspended", false), eq("isOwnerPackageLapsed", false)] } },
      limit: 500,
    } }),
  });
  const body = await res.json();
  assert.equal(res.status, 200, JSON.stringify(body).slice(0, 300));
  return body.filter((r) => r.document).map((r) => r.document.name.split("/").pop());
}

test("a newly published place is found in Explore by another professional (app 1.0.59+ sends no server flags)", async () => {
  const OWNER = "e2e-explore-host";
  await db.collection("user_profiles").doc(OWNER).set({ role: "PRO_HOST", fullName: "explore host", email: `${OWNER}@e2e.test`, phone: "", ownerPackageId: "pro-montly" });
  const save = listingSaver(await idTokenFor(OWNER, "PRO_HOST"));
  const seeker = await idTokenFor("e2e-explore-seeker", "SPECIALIST");
  const vector = JSON.parse(readFileSync(new URL("../vectors/listing-owner-write.json", import.meta.url), "utf8"));
  const draft = (ID) => ({ ...vector.ownerWrite, id: ID, ownerId: OWNER, updatedAt: Date.now() });
  assert.equal(await save("E2E-EXPLORE-1", draft("E2E-EXPLORE-1")), 200, "draft");
  assert.ok(!(await exploreAs(seeker)).includes("E2E-EXPLORE-1"), "a draft never shows");
  assert.equal(await save("E2E-EXPLORE-1", { ...draft("E2E-EXPLORE-1"), status: "ACTIVE" }), 200, "Publish");
  await waitFor("the new place in Explore", async () => (await exploreAs(seeker)).includes("E2E-EXPLORE-1"));

  // A draft that existed before the server stamped the flags: publishing it makes it visible too.
  const OLD = "E2E-EXPLORE-OLD";
  assert.equal(await save(OLD, draft(OLD)), 200, "draft");
  await waitFor("the creation trigger", async () => (await db.collection("workspace_listings").doc(OLD).get()).data()?.createdAtMillis);
  await new Promise((r) => setTimeout(r, 1500));
  const { FieldValue } = require("firebase-admin/firestore");
  await db.collection("workspace_listings").doc(OLD).update({ isOwnerSuspended: FieldValue.delete(), isOwnerPackageLapsed: FieldValue.delete() });
  assert.equal(await save(OLD, { ...draft(OLD), status: "ACTIVE" }), 200, "Publish");
  await waitFor("the old draft in Explore", async () => (await exploreAs(seeker)).includes(OLD));
});

test("a host whose Premium was given by an admin publishes a place, and others find it in Explore", async () => {
  const seeker = await idTokenFor("e2e-explore-seeker", "SPECIALIST");
  const admin = await idTokenFor("e2e-grant-admin", "ADMIN");
  const vector = JSON.parse(readFileSync(new URL("../vectors/listing-owner-write.json", import.meta.url), "utf8"));
  for (const tier of ["unlimited", "single"]) {
    const OWNER = `e2e-granted-${tier}`;
    const ID = `E2E-GRANTED-${tier.toUpperCase()}`;
    await db.collection("user_profiles").doc(OWNER).set({ role: "SPECIALIST", fullName: "granted host", email: `${OWNER}@e2e.test`, phone: "" });
    await idTokenFor(OWNER, "SPECIALIST");
    const granted = await callable("forceProHostUpgrade", admin, { targetUid: OWNER, tier, sendEmail: false });
    assert.ok(granted.result, `grant ${tier}: ${JSON.stringify(granted)}`);
    assert.equal((await auth.getUser(OWNER)).customClaims?.role, "PRO_HOST", "the account is a host");
    const save = listingSaver(await idTokenFor(OWNER, "PRO_HOST"));
    const draft = { ...vector.ownerWrite, id: ID, ownerId: OWNER, updatedAt: Date.now() };
    assert.equal(await save(ID, draft), 200, `${tier}: draft`);
    assert.equal(await save(ID, { ...draft, status: "ACTIVE", updatedAt: Date.now() }), 200, `${tier}: Publish`);
    await waitFor(`${tier}: the place in Explore`, async () => (await exploreAs(seeker)).includes(ID));
    await new Promise((r) => setTimeout(r, 2000));
    const after = (await db.collection("workspace_listings").doc(ID).get()).data();
    assert.equal(after.status, "ACTIVE", `${tier}: still live; reasons: ${JSON.stringify(after.publishBlockedReasons)}`);
  }
});

test("a place nobody can book goes back to Drafts and the host is told why; a refused save reaches the admins once", async () => {
  const OWNER = "e2e-refused-host";
  const ADMIN = "e2e-refused-admin";
  await db.collection("user_profiles").doc(OWNER).set({ role: "PRO_HOST", fullName: "refused host", email: `${OWNER}@e2e.test`, phone: "", ownerPackageId: "pro-montly" });
  await db.collection("user_profiles").doc(ADMIN).set({ role: "ADMIN", fullName: "admin", email: `${ADMIN}@e2e.test`, phone: "" });
  const token = await idTokenFor(OWNER, "PRO_HOST");
  const save = listingSaver(token);
  const vector = JSON.parse(readFileSync(new URL("../vectors/listing-owner-write.json", import.meta.url), "utf8"));
  const ID = "E2E-NOT-BOOKABLE";
  const over = { strategyType: "MONTHLY", monthly: { rateUsd: 300, fromMonth: 1, fromYear: 2025, isIndefinite: false, toMonth: 2, toYear: 2025, excludedRanges: [] } };
  const draft = { ...vector.ownerWrite, id: ID, ownerId: OWNER, title: "Past months", updatedAt: Date.now() };
  draft.subdivisions = draft.subdivisions.map((d) => ({ ...d, pricing: over }));
  assert.equal(await save(ID, draft), 200);
  assert.equal(await save(ID, { ...draft, status: "ACTIVE", updatedAt: Date.now() }), 200);
  const back = await waitFor("back to Drafts", async () => {
    const d = (await db.collection("workspace_listings").doc(ID).get()).data();
    return d.status === "DRAFT" && (d.publishBlockedReasons || []).length && d;
  });
  assert.deepEqual(back.publishBlockedReasons, ["No time can be booked. Check the open days, hours and months."]);
  const told = await waitFor("the host's notification", hasNotification(OWNER, "isn't published"));
  assert.equal(told.targetTab, "manage_listings");
  // The app reports a refused save; the admins get one push, however many times the wizard tries.
  for (let i = 0; i < 3; i++) {
    const r = await callable("recordClientAuditLog", token, { actionType: "LISTING_SAVE_FAILED", details: `step=publish code=PERMISSION_DENIED listing=${ID}`, severity: "WARN" });
    assert.ok(r.result, JSON.stringify(r));
  }
  await waitFor("the admin's notification", hasNotification(ADMIN, "couldn't save a place"));
  assert.equal((await notifications(ADMIN)).filter((n) => n.title.includes("couldn't save a place")).length, 1);
});

test("a sales agent's draft: the host publishes it as an ordinary save, and the server stamps the approval once", async () => {
  const OWNER = "e2e-agent-host";
  await db.collection("user_profiles").doc(OWNER).set({ role: "PRO_HOST", fullName: "agent host", email: `${OWNER}@e2e.test`, phone: "", ownerPackageId: "pro-montly" });
  const save = listingSaver(await idTokenFor(OWNER, "PRO_HOST"));
  const vector = JSON.parse(readFileSync(new URL("../vectors/listing-owner-write.json", import.meta.url), "utf8"));
  const ID = "E2E-AGENT-1";
  const draft = { ...vector.ownerWrite, id: ID, ownerId: OWNER, updatedAt: Date.now() };
  const prepared = { agentId: "agent-e2e", leadId: "lead-e2e", at: 1 };
  // salesAdapter's createDraftListing writes with the Admin SDK (no client may write preparedByAgent).
  await db.collection("workspace_listings").doc(ID).set({ ...draft, status: "DRAFT", isVerified: false, isActiveSubscription: false, preparedByAgent: prepared });
  assert.equal(await save(ID, { ...draft, approvedByHostAt: 5, updatedAt: Date.now() }), 403, "the host can't stamp the approval");
  assert.equal(await save(ID, { ...draft, status: "ACTIVE", updatedAt: Date.now() }), 200, "Publish (the approval)");
  const live = await waitFor("the approval stamp", async () => {
    const d = (await db.collection("workspace_listings").doc(ID).get()).data();
    return typeof d?.approvedByHostAt === "number" && d;
  });
  assert.equal(live.status, "ACTIVE", `still live; reasons: ${JSON.stringify(live.publishBlockedReasons)}`);
  assert.deepEqual(live.preparedByAgent, prepared, "who prepared it stays");
  assert.equal(await save(ID, { ...draft, status: "ACTIVE", title: "Agent office, edited", updatedAt: Date.now() }), 200, "a later edit saves");
  await new Promise((r) => setTimeout(r, 3000));
  assert.equal((await db.collection("workspace_listings").doc(ID).get()).data().approvedByHostAt, live.approvedByHostAt, "stamped once");
});

test("1-listing plan: a second publish is moved back to Draft with the plan reason", async () => {
  const OWNER = "e2e-single-host";
  await db.collection("user_profiles").doc(OWNER).set({ role: "PRO_HOST", fullName: "single", email: "single@e2e.test", phone: "", ownerListingLimit: 1 });
  const listing = (title) => ({
    ownerId: OWNER, title, status: "ACTIVE", lat: 33.9, lng: 35.5, imageUrls: ["https://example.com/a.jpg"],
    pricing: { strategyType: "MONTHLY", monthly: { rateUsd: 300 } }, subdivisions: [],
  });
  await db.collection("workspace_listings").doc("E2E-SINGLE-1").set(listing("First"));
  // Give the publish trigger time to accept the first one (it must stay ACTIVE).
  await new Promise((r) => setTimeout(r, 4000));
  assert.equal((await db.collection("workspace_listings").doc("E2E-SINGLE-1").get()).data().status, "ACTIVE");

  await db.collection("workspace_listings").doc("E2E-SINGLE-2").set(listing("Second"));
  const second = await waitFor("second listing demoted", async () => {
    const d = (await db.collection("workspace_listings").doc("E2E-SINGLE-2").get()).data();
    return d.status === "DRAFT" && d;
  });
  assert.ok((second.publishBlockedReasons || []).some((r) => /1 listing/.test(r)), `reasons: ${JSON.stringify(second.publishBlockedReasons)}`);
  assert.equal((await db.collection("workspace_listings").doc("E2E-SINGLE-1").get()).data().status, "ACTIVE", "the first stays live");
});

test("plan switch Unlimited → 1 listing: the paid Unlimited period is kept, then the 1 listing plan takes over, then access ends", async () => {
  const { grantProHost, removeProHost } = require("./lib/billing/entitlementManager");
  const UID = "e2e-switch-host";
  const DAY = 86_400_000;
  await auth.createUser({ uid: UID, email: "switch@e2e.test" }).catch(() => {});
  await db.collection("user_profiles").doc(UID).set({ role: "SPECIALIST", fullName: "switch", email: "switch@e2e.test", phone: "" });
  const subs = db.collection("subscriptions");
  const unl = { userId: UID, platform: "android", productId: "package_pro_mrr", basePlanId: "pro-monthly1", status: "CANCELED", expiryDate: Date.now() + 5 * DAY, purchaseToken: "tok-unl", orderId: "GPA.unl" };
  const single = { userId: UID, platform: "android", productId: "package_single_mrr", basePlanId: "single-monthly", status: "ACTIVE", expiryDate: Date.now() + 40 * DAY, purchaseToken: "tok-single", orderId: "GPA.single" };
  await subs.doc("e2e-unl").set(unl);
  await subs.doc("e2e-single").set(single);
  const profile = async () => (await db.collection("user_profiles").doc(UID).get()).data();
  const role = async () => (await auth.getUser(UID)).customClaims?.role;

  // The new 1 listing purchase syncs while Unlimited still runs: Unlimited stays in force.
  await grantProHost(UID, { source: "google_play", planId: "single-monthly", expiryMillis: single.expiryDate, orderId: "GPA.single", status: "ACTIVE", subscriptionId: "e2e-single", purchaseToken: "tok-single" });
  let p = await profile();
  assert.equal(p.ownerPackageId, "pro-monthly1");
  assert.equal(p.ownerListingLimit, undefined, "no listing limit while Unlimited is paid");
  assert.equal(await role(), "PRO_HOST");

  // Unlimited ends: the account moves to the 1 listing plan instead of losing access.
  await subs.doc("e2e-unl").update({ status: "EXPIRED", expiryDate: Date.now() - 1000 });
  await removeProHost(UID, { status: "EXPIRED", reason: "e2e", pushMessage: "e2e", subscriptionId: "e2e-unl" });
  p = await profile();
  assert.equal(p.ownerPackageId, "single-monthly");
  assert.equal(p.ownerListingLimit, 1);
  assert.equal(await role(), "PRO_HOST");

  // The 1 listing plan ends too: back to specialist.
  await subs.doc("e2e-single").update({ status: "EXPIRED", expiryDate: Date.now() - 1000 });
  await removeProHost(UID, { status: "EXPIRED", reason: "e2e", pushMessage: "e2e", subscriptionId: "e2e-single" });
  p = await profile();
  assert.equal(p.ownerPackageId ?? null, null);
  assert.notEqual(await role(), "PRO_HOST");
});

test("admin free grant: 1 listing limits publishing, Unlimited lifts it, the email comes from admin@", async () => {
  const { adminGrantPremium } = require("./lib/admin/adminGrantPremium");
  const UID = "e2e-grant-host";
  await auth.createUser({ uid: UID, email: "grant@e2e.test" }).catch(() => {});
  await db.collection("user_profiles").doc(UID).set({ role: "SPECIALIST", fullName: "Grant Tester", email: "grant@e2e.test", phone: "" });
  const actor = { uid: "e2e-admin", email: "admin@e2e.test" };
  const profile = async () => (await db.collection("user_profiles").doc(UID).get()).data();

  let r = await adminGrantPremium(UID, "SINGLE", actor, { sendEmail: true });
  assert.equal(r.planId, "admin_forced_single");
  let p = await profile();
  assert.equal(p.ownerPackageId, "admin_forced_single");
  assert.equal(p.entitlementSource, "admin_forced");
  assert.equal(p.ownerListingLimit, 1);
  assert.equal((await auth.getUser(UID)).customClaims?.role, "PRO_HOST");
  assert.ok(r.emailQueued, "email queued");
  const mail = (await db.collection("mail").where("to", "==", "grant@e2e.test").get()).docs.map((d) => d.data());
  assert.ok(mail.some((m) => m.from === "ProHost <admin@pro-host.tech>" && /1 listing/.test(m.message.subject)), "grant email from admin@");
  await assert.rejects(adminGrantPremium(UID, "SINGLE", actor, { sendEmail: false }), /already/);

  r = await adminGrantPremium(UID, "UNLIMITED", actor, { sendEmail: false });
  p = await profile();
  assert.equal(p.ownerPackageId, "admin_forced");
  assert.equal(p.ownerListingLimit, undefined, "Unlimited grant has no listing limit");
  assert.equal(r.emailQueued, false);
});

test("deleting a place: its renters are told once, the host isn't told that they withdrew, and saved rooms are cleaned", async () => {
  const PLACE = "E2E-DELETED";
  const OWNER = "e2e-delete-host";
  const RENTER = "e2e-delete-renter";
  const SAVER = "e2e-delete-saver";
  for (const [uid, role, extra] of [[OWNER, "PRO_HOST", {}], [RENTER, "SPECIALIST", { appLanguage: "ar" }], [SAVER, "SPECIALIST", { savedSpaceIds: [`${PLACE}#SUB-1`, "OTHER#SUB-1"] }]]) {
    await db.collection("user_profiles").doc(uid).set({ role, fullName: uid, email: `${uid}@e2e.test`, phone: "", ...extra });
  }
  await db.collection("workspace_listings").doc(PLACE).set({ ownerId: OWNER, title: "Gone clinic", status: "DRAFT", subdivisions: [{ id: "SUB-1", name: "Room A" }, { id: "SUB-2", name: "Room B" }] });
  await db.collection("booking_requests").doc("E2E-DEL-1").set({ ...booking("E2E-DEL-1", RENTER), spaceId: PLACE, ownerId: OWNER, status: "PENDING" });
  await waitFor("the request reached the host", async () => (await notifications(OWNER)).length > 0);
  await db.collection("workspace_listings").doc(PLACE).delete();
  const removed = await waitFor("the renter's notification", hasNotification(RENTER, "أُزيل الإعلان"));
  assert.match(removed.body, /Gone clinic/);
  await waitFor("saved rooms cleaned", async () => {
    const left = (await db.collection("user_profiles").doc(SAVER).get()).data().savedSpaceIds;
    return left.length === 1 && left[0] === "OTHER#SUB-1";
  });
  await new Promise((r) => setTimeout(r, 3000));
  assert.equal((await db.collection("booking_requests").doc("E2E-DEL-1").get()).data().status, "CANCELLED");
  assert.equal((await notifications(OWNER)).filter((n) => /withdrawn/i.test(n.title)).length, 0, "the host isn't told that the specialist withdrew");
  assert.equal((await notifications(RENTER)).filter((n) => !/Accepted/.test(n.title)).length, 1, "one message for the renter");
});

test("blocking someone closes the pair's pending requests (neutral reason)", async () => {
  const SPEC3 = "e2e-spec3";
  await db.collection("user_profiles").doc(SPEC3).set({ role: "SPECIALIST", fullName: "spec3", email: "spec3@e2e.test", phone: "" });
  await db.collection("booking_requests").doc("BLK1").set(booking("BLK1", SPEC3));
  // Let onBookingRequestCreated finish with it first (it stays PENDING).
  await new Promise((r) => setTimeout(r, 3000));
  assert.equal((await get("BLK1")).status, "PENDING");
  const hostToken = await idTokenFor(HOST, "PRO_HOST");
  const res = await callable("blockUser", hostToken, { targetUid: SPEC3 });
  assert.equal(res.result?.ok, true, JSON.stringify(res));
  const b = await waitFor("pending request closed by the block", async () => { const x = await get("BLK1"); return x.status === "REJECTED" && x; });
  assert.equal(b.rejectedBySystem, true);
  assert.ok(!/block/i.test(b.rejectionReason ?? ""), "the reason never names a block");
  await callable("unblockUser", hostToken, { targetUid: SPEC3 });
});

// B6 (docs/SALES_API.md): verified ledger rows of accounts linked to a sales agent are queued for the console once; nothing
// else is. With no push URL configured (as here) the queue waits: no attempt, no alert.
test("sales console push: a linked account's verified payment is queued once; unlinked, store-test and older months are not; linking queues this month's", async () => {
  const month = (ms) => {
    const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Beirut", year: "numeric", month: "2-digit" }).formatToParts(new Date(ms));
    return `${p.find((x) => x.type === "year").value}-${p.find((x) => x.type === "month").value}`;
  };
  const now = Date.now();
  const row = (eventId, uid, over = {}) => ({
    eventId, uid, store: "google_play", type: "purchase", amountMicros: 4490000, currency: "USD", productId: "package_single_mrr",
    planId: "single-monthly", tier: "single", interval: "monthly", at: now, month: month(now), ref: eventId.slice(3),
    verifiedBy: "play_orders_api", test: false, userCode: null, recordedAt: now, ...over,
  });
  const outbox = (id) => db.collection("sales_outbox").doc(id).get();
  const pay = (r) => db.collection("sales_payments").doc(r.eventId).set(r);

  await pay(row("gp:E2E-UNLINKED-1", "e2e-sales-unlinked"));
  await db.collection("sales_attributions").doc("e2e-sales-1").set({ agentId: "agent-e2e", leadId: "lead-1", userCode: "U-E2ES01", via: "tag", at: now });
  await pay(row("gp:E2E-LINKED-1", "e2e-sales-1"));
  await pay(row("gp:E2E-LINKED-TEST", "e2e-sales-1", { test: true }));
  const queued = await waitFor("linked payment queued", async () => (await outbox("gp:E2E-LINKED-1")).data());
  assert.equal(queued.state, "pending");
  assert.equal(queued.agentId, "agent-e2e");
  assert.equal(queued.leadId, "lead-1");
  assert.equal(queued.userCode, "U-E2ES01");
  assert.equal(queued.attempts, 0, "no push URL: nothing was sent");

  // Payments made before the account was linked: this month's go when the link is made, older months' do not.
  const lastMonth = now - 40 * 24 * 3600 * 1000;
  await pay(row("gp:E2E-BEFORE-LINK", "e2e-sales-2"));
  await pay(row("gp:E2E-LAST-MONTH", "e2e-sales-2", { at: lastMonth, month: month(lastMonth) }));
  await new Promise((r) => setTimeout(r, 1500));
  assert.equal((await outbox("gp:E2E-BEFORE-LINK")).exists, false, "not linked yet");
  await db.collection("sales_attributions").doc("e2e-sales-2").set({ agentId: "agent-e2e", leadId: "lead-2", userCode: "U-E2ES02", via: "join", at: now });
  const backfilled = await waitFor("this month's payment queued on link", async () => (await outbox("gp:E2E-BEFORE-LINK")).data());
  assert.equal(backfilled.leadId, "lead-2");

  await new Promise((r) => setTimeout(r, 1500));
  assert.equal((await outbox("gp:E2E-UNLINKED-1")).exists, false, "an unlinked account's payment is never queued");
  assert.equal((await outbox("gp:E2E-LINKED-TEST")).exists, false, "a store test purchase is not queued");
  assert.equal((await outbox("gp:E2E-LAST-MONTH")).exists, false, "an older month is not sent on link");

  // A repeat write of the same ledger row does not queue it again.
  await db.collection("sales_payments").doc("gp:E2E-LINKED-1").update({ completedAt: now });
  await new Promise((r) => setTimeout(r, 1500));
  const same = (await outbox("gp:E2E-LINKED-1")).data();
  assert.equal(same.createdAt, queued.createdAt);
});

// Owner, 19 Dec 2026: pushes follow the person's app language (user_profiles.appLanguage, saved by the app). No field or
// "en" reads as English, which every test above relies on.
test("pushes follow the app language: a host whose app runs in Arabic gets the request in Arabic", async () => {
  const SPEC4 = "e2e-spec4";
  await db.collection("user_profiles").doc(SPEC4).set({ role: "SPECIALIST", fullName: "spec4", email: "spec4@e2e.test", phone: "" });
  await db.collection("user_profiles").doc(HOST).update({ appLanguage: "ar" });
  try {
    await db.collection("booking_requests").doc("BAR1").set(booking("BAR1", SPEC4));
    const n = await waitFor("Arabic host push", hasNotification(HOST, "طلب حجز جديد", "BOOKING_REQUEST"));
    assert.match(n.body, /^طلب e2e-spec4 حجز «E2E Clinic»/);
  } finally {
    await db.collection("user_profiles").doc(HOST).update({ appLanguage: "en" });
  }
});

test("marked as paid by the professional, and the host's payment reminder, reach the other side", async () => {
  const id = "E2E-PAID";
  await db.collection("booking_requests").doc(id).set(booking(id, SPEC2, { status: "ACCEPTED", selectedCalendarDates: WEEK2, startDate: WEEK2[0] }));
  const host = await idTokenFor(HOST, "PRO_HOST");
  const stranger = await idTokenFor("e2e-stranger", "SPECIALIST");
  assert.equal((await callable("sendPaymentReminder", stranger, { bookingId: id })).error?.status, "PERMISSION_DENIED", "only the host reminds");
  assert.ok((await callable("sendPaymentReminder", host, { bookingId: id })).result, "the host reminds");
  const reminder = await waitFor("the reminder", hasNotification(SPEC2, "Payment Reminder", "PAYMENT_REMINDER"));
  assert.equal(reminder.targetTab, "pro_rentals");
  assert.equal(reminder.bookingId, id);
  const before = (await notifications(HOST)).length;
  await db.collection("booking_requests").doc(id).update({ paymentAcknowledgedBySpecialist: true });
  const told = await waitFor("the host is told of the payment", async () =>
    (await notifications(HOST)).find((n) => n.bookingId === id && /paid/i.test(`${n.title} ${n.body}`)));
  assert.ok(told.targetTab);
  assert.ok((await notifications(HOST)).length > before);
  // Pressed by mistake: the mark is taken back, and the other side is told that too (owner, 2 Jan 2027).
  await db.collection("booking_requests").doc(id).update({ paymentAcknowledgedBySpecialist: false });
  await waitFor("the host is told the mark was removed", async () =>
    (await notifications(HOST)).find((n) => n.bookingId === id && /removed/i.test(n.title)));
  // A request that isn't accepted has nothing to remind of.
  await db.collection("booking_requests").doc("E2E-PAID-2").set(booking("E2E-PAID-2", SPEC2));
  assert.equal((await callable("sendPaymentReminder", host, { bookingId: "E2E-PAID-2" })).error?.status, "FAILED_PRECONDITION");
});

test("a plan about to end is told once; an auto-renewing one never; an ended one hides the places", async () => {
  // The hourly sweep itself (it is started by the clock in the cloud), on the same database.
  process.env.GCLOUD_PROJECT ||= PROJECT;
  const { expirePackages } = require("./lib/packages/expirePackages.js");
  const day = 24 * 60 * 60 * 1000;
  const people = {
    "e2e-ends-granted": { ownerPackageExpiryMillis: Date.now() + 2 * day },
    "e2e-ends-canceled": { ownerPackageExpiryMillis: Date.now() + 2 * day, entitlementSource: "app_store", billingStatus: "CANCELED", appLanguage: "ar" },
    "e2e-ends-renews": { ownerPackageExpiryMillis: Date.now() + 2 * day, entitlementSource: "app_store", billingStatus: "ACTIVE" },
    "e2e-ends-later": { ownerPackageExpiryMillis: Date.now() + 20 * day },
    "e2e-ended": { ownerPackageExpiryMillis: Date.now() - 1000 },
  };
  for (const [uid, more] of Object.entries(people)) {
    await idTokenFor(uid, "PRO_HOST");
    await db.collection("user_profiles").doc(uid).set({ role: "PRO_HOST", fullName: uid, email: `${uid}@e2e.test`, phone: "", ownerPackageId: "pro-montly", ...more });
  }
  await db.collection("workspace_listings").doc("E2E-ENDED").set({ ownerId: "e2e-ended", title: "Ended", status: "ACTIVE", isOwnerPackageLapsed: false });
  await expirePackages.run({});
  await expirePackages.run({});
  const ends = async (uid) => (await notifications(uid)).filter((n) => /ends soon|ينتهي/.test(n.title));
  assert.equal((await ends("e2e-ends-granted")).length, 1, "told once, not at every sweep");
  assert.match((await ends("e2e-ends-granted"))[0].body, /2 day/);
  assert.match((await ends("e2e-ends-canceled"))[0].body, /يومين/);
  assert.equal((await ends("e2e-ends-renews")).length, 0);
  assert.equal((await ends("e2e-ends-later")).length, 0);
  assert.equal((await auth.getUser("e2e-ended")).customClaims.role, "SPECIALIST");
  assert.equal((await db.collection("workspace_listings").doc("E2E-ENDED").get()).data().isOwnerPackageLapsed, true);
  assert.ok((await notifications("e2e-ended")).some((n) => /expired/.test(n.title)));
});

test("the activity log: an app action is kept with who did it; a made-up or an admin's action is refused", async () => {
  const token = await idTokenFor("e2e-logger", "SPECIALIST");
  const mark = `log-${Date.now()}`;
  assert.ok((await callable("recordClientAuditLog", token, { actionType: "RENTAL_REQUEST_SUBMITTED", details: mark, severity: "INFO" })).result);
  const kept = (await db.collection("audit_security_logs").where("details", "==", mark).get()).docs.map((d) => d.data());
  assert.equal(kept.length, 1);
  assert.equal(kept[0].actionType, "RENTAL_REQUEST_SUBMITTED");
  assert.equal(kept[0].actorEmail, "e2e-logger@e2e.test");
  assert.ok((await callable("recordClientAuditLog", token, { actionType: "ADMIN_ROLE_GRANTED", details: mark })).error, "a server action can't be forged");
  assert.ok((await callable("recordClientAuditLog", token, { actionType: "LEGAL_DOCUMENT_PUBLISHED", details: mark })).error, "nor an admin's");
  assert.equal((await db.collection("audit_security_logs").where("details", "==", mark).get()).size, 1);
});

// Owner, 1 Jan 2027: automatic notices. The job itself is not run by the emulator's clock: each run is given its hour here.
test("automatic notices: off until switched on, each once, in the person's language, only where something still waits", async () => {
  const { runNotices, dueNotices } = require("./lib/notifications/notices.js");
  const H = "n-host", P = "n-pro", NEW = "n-new-host", OLD = "n-old-app", LEFT = "n-left", OFF = "n-news-off";
  const DAY = 86400000, HOUR = 3600000;
  // 12:00 in Beirut today: the hour of the unfinished places; the others get their own.
  const day = iso(new Date());
  const at = (h, plus = 0) => {
    for (let u = 0; u < 24; u++) {
      const t = Date.parse(`${day}T${String(u).padStart(2, "0")}:00:00Z`) + plus * DAY;
      if (Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Beirut", hour: "2-digit", hourCycle: "h23" }).format(t)) === h) return t;
    }
    throw new Error("no such hour");
  };
  const noon = at(12);
  const profile = (role, extra = {}) => ({ role, fullName: "N", email: "n@e2e.test", phone: "", createdAtMillis: 1, noticeLevel: 1, ...extra });
  await Promise.all([
    db.doc(`user_profiles/${H}`).set(profile("PRO_HOST", { appLanguage: "ar", ownerPackageId: "admin_forced", city: "Zahle" })),
    db.doc(`user_profiles/${P}`).set(profile("SPECIALIST", { city: "Zahle" })),
    db.doc(`user_profiles/${NEW}`).set(profile("PRO_HOST", { ownerPackageId: "admin_forced" })),
    db.doc(`user_profiles/${OLD}`).set({ ...profile("SPECIALIST"), noticeLevel: 0 }),
    db.doc(`user_profiles/${OFF}`).set(profile("PRO_HOST", { ownerPackageId: "admin_forced", announcementsOff: true })),
    db.doc(`user_profiles/${LEFT}`).set(profile("PRO_HOST", { ownerPackageId: "admin_forced", listingStartedAt: noon - 3 * DAY - HOUR })),
  ]);
  const listing = (ownerId, status, extra = {}) => ({
    ownerId, title: "Notice Clinic", status, city: "Zahle", isOwnerSuspended: false, isOwnerPackageLapsed: false, updatedAt: noon, ...extra,
  });
  await db.doc("workspace_listings/N-DRAFT").set(listing(H, "DRAFT", { updatedAt: noon - 3 * DAY - HOUR }));
  const tomorrow = addDays(new Date(`${iso(new Date(noon))}T00:00:00Z`), 1);
  const put = (id, extra) => db.doc(`booking_requests/${id}`).set({
    id, spaceId: "N-GONE", spaceTitle: "Notice Clinic", ownerId: H, ownerName: "N", practitionerId: P, practitionerName: "Rana", subdivisionId: "R1",
    durationMonths: 1, createdAt: noon - 25 * HOUR, ...extra,
  });
  // Accepted straight away in the store of the emulator: this test is about the notices, not about accepting.
  await put("N-TOMORROW", { status: "ACCEPTED", bookedSlots: [{ date: tomorrow }], selectedCalendarDates: [tomorrow], startDate: tomorrow });
  const mine = async (uid) => (await notifications(uid)).filter((n) => /^(ANNOUNCEMENT|LISTING_REMINDER|NEW_PLACE)$/.test(n.category) || /tomorrow|غدًا|waiting|ينتظر/.test(n.title));
  const config = (on) => db.doc("app_config/notices").set({ on });

  assert.deepEqual(await runNotices(db, noon), {}, "no config: nothing");
  const since = noon - HOUR;
  const ALL = { request_waiting: since, booking_tomorrow: since, lease_ending: since, unfinished_listing: since, new_place: since, incentive_program: since, publish_place: since };
  await config(ALL);
  assert.deepEqual(await runNotices(db, at(3)), {}, "nothing at night");
  const planned = (await dueNotices(db, ALL, noon, true)).map((n) => n.key);
  assert.ok(planned.includes("unfinished_listing_N-DRAFT"));
  assert.equal((await mine(H)).length, 0, "a count sends nothing");

  // Noon: the unfinished places (a draft, and one left before anything was saved) and the booking of tomorrow.
  await runNotices(db, noon);
  const host = await mine(H);
  assert.ok(host.some((n) => n.title === "مكانك لم يُنشر بعد" && n.targetTab === "manage_listings"), "the host's draft, in Arabic");
  assert.ok(host.some((n) => n.title === "حجز يبدأ غدًا"));
  assert.ok((await mine(P)).some((n) => n.title === "Your booking is tomorrow" && n.bookingId === "N-TOMORROW"));
  const left = await mine(LEFT);
  assert.deepEqual(left.map((n) => n.targetTab), ["add_listing"], "left the wizard before a draft existed");
  // Again, and two runs at the same moment: nothing twice.
  await Promise.all([runNotices(db, noon), runNotices(db, noon + 60000)]);
  assert.equal((await mine(H)).length, host.length);
  assert.equal((await mine(LEFT)).length, 1);

  // 11:00: the first look only takes note of the places that are public; one published after it is new, once.
  await runNotices(db, at(11));
  assert.ok(!(await mine(P)).some((n) => n.category === "NEW_PLACE"), "what was public already isn't new");
  await db.doc("workspace_listings/N-NEW").set(listing(H, "ACTIVE", {
    lat: 33.8, lng: 35.9, imageUrls: ["https://x.test/a.jpg"], title: "New Clinic",
    pricing: { strategyType: "MONTHLY", monthly: { rateUsd: 300, isIndefinite: true } },
  }));
  await runNotices(db, at(11, 1));
  await runNotices(db, at(11, 2));
  const fresh = (await mine(P)).filter((n) => n.category === "NEW_PLACE");
  assert.deepEqual(fresh.map((n) => [n.spaceId, n.targetTab]), [["N-NEW", "search_map"]]);
  assert.ok(!(await mine(H)).some((n) => n.category === "NEW_PLACE"), "not its own host");

  // The announcements: who already published isn't told to publish, who already asked isn't told to ask, an older app gets neither.
  await db.doc(`incentive_requests/${P}`).set({ uid: P, status: "pending" });
  await runNotices(db, at(13));
  await runNotices(db, at(17));
  const tabs = async (uid) => (await mine(uid)).filter((n) => n.category === "ANNOUNCEMENT").map((n) => n.targetTab).sort();
  assert.deepEqual(await tabs(NEW), ["add_listing", "incentive_program"]);
  assert.deepEqual(await tabs(H), ["incentive_program"]);
  assert.deepEqual(await tabs(P), []);
  assert.deepEqual(await tabs(OLD), []);
  // Who turned the news off in the app gets none, behind the bell either; what is about their own bookings still arrives.
  assert.deepEqual(await tabs(OFF), []);
  const { sendPushToUser } = require("./lib/lib/push.js");
  await sendPushToUser(OFF, "News", "News", { category: "ANNOUNCEMENT" }, { announcement: true });
  await sendPushToUser(OFF, "Booking", "Booking", { category: "BOOKING_UPDATE" });
  assert.deepEqual((await notifications(OFF)).map((n) => n.title), ["Booking"]);
  assert.ok((await mine(H)).some((n) => n.body === "شارك ProHost مع معارفك بكودك الخاص، واستفد من كل مشترك جديد. قدّم طلبك من التطبيق."));
  await config({});
  assert.deepEqual(await runNotices(db, at(17)), {}, "switched off again");
});

// Owner, 2 Jan 2027: every crash and every malfunction is recorded, technical only.
test("app health: a phone's failures are kept without the person, seen by the admin only, mailed once, and summed up every third day", async () => {
  const { healthRound } = require("./lib/health/appHealth.js");
  const HOUR = 3600000, DAY = 24 * HOUR;
  const report = (batch, extra = {}) => ({
    batch, phone: { platform: "ios", app: "9.9.9", build: "release", os: "18.2", device: "iPhone16,1", lang: "ar", install: "feedfacefeedface" },
    counts: [{ day: iso(new Date()), op: "booking_accept", outcome: "started", n: 3 }, { day: iso(new Date()), op: "booking_accept", outcome: "ok", n: 2 }, { day: iso(new Date()), op: "booking_accept", outcome: "failed", n: 1 }],
    failures: [{ op: "booking_accept", code: "PERMISSION_DENIED", screen: "renting_requests", at: Date.now(), name: "Rima", email: "rima@e2e.test" }], ...extra,
  });
  const send = async (data, token) => (await (await fetch(`${FUNCTIONS}/recordAppHealth`, {
    method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ data }),
  })).json());
  const first = "aaaaaaaaaaaaaaaaaaaaaaaa";
  // Signed out, and signed in: the account is not kept either way. The same batch twice counts once.
  assert.ok((await send(report(first))).result);
  assert.ok((await send(report(first))).result);
  assert.ok((await send(report("bbbbbbbbbbbbbbbbbbbbbbbb"), await idTokenFor("e2e-health-user", "SPECIALIST"))).result);
  assert.ok((await send({ hello: 1 })).error, "anything else is refused");
  const kept = (await db.collection("app_health_failures").where("app", "==", "9.9.9").get()).docs.map((d) => d.data());
  assert.equal(kept.length, 2);
  assert.ok(!/rima|e2e-health-user/i.test(JSON.stringify(kept)), "nothing says who");
  assert.ok(kept[0].expireAt.toMillis() > Date.now() + 29 * DAY);

  // A server function that breaks is kept too, and the phone still gets its error.
  const { noteCaught } = require("./lib/health/serverFailures.js");
  await noteCaught("push", { code: "messaging/internal-error" });

  const pro = await idTokenFor("e2e-health-user", "SPECIALIST"), admin = await idTokenFor("e2e-health-admin", "ADMIN");
  assert.ok((await callable("adminAppHealth", pro, { days: 7 })).error, "admins only");
  const page = (await callable("adminAppHealth", admin, { days: 7 })).result;
  const row = page.functions.find((f) => f.op === "booking_accept");
  assert.deepEqual([row.started, row.ok, row.failed, row.rate], [6, 4, 2, 66.7]);
  const kind = page.issues.find((i) => i.op === "booking_accept" && i.platform === "ios");
  assert.deepEqual([kind.code, kind.total, kind.phones, kind.versions], ["PERMISSION_DENIED", 2, 1, ["9.9.9"]]);
  assert.ok(page.issues.some((i) => i.platform === "server" && i.detail === "push"));

  // The round, at 9 in Beirut: one alert for everything that is new, one summary; an hour later neither again.
  const day = iso(new Date());
  let nine = 0;
  for (let u = 0; u < 24; u++) {
    const t = Date.parse(`${day}T${String(u).padStart(2, "0")}:00:00Z`);
    if (Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Beirut", hour: "2-digit", hourCycle: "h23" }).format(t)) === 9) nine = t;
  }
  nine += DAY; // after everything above, whatever the clock says now
  const mails = async () => (await db.collection("mail").get()).docs.map((d) => d.data()).filter((m) => m.message.subject.startsWith("[ProHost health]"));
  // A live place without a flag that Explore asks for, as in December 2026: published as a host does, then broken by hand.
  const OWNER = "e2e-health-host", broken = db.doc("workspace_listings/E2E-HIDDEN");
  await db.collection("user_profiles").doc(OWNER).set({ role: "SPECIALIST", fullName: "host", email: `${OWNER}@e2e.test`, phone: "" });
  await idTokenFor(OWNER, "SPECIALIST");
  assert.ok((await callable("forceProHostUpgrade", admin, { targetUid: OWNER, tier: "unlimited", sendEmail: false })).result);
  const save = listingSaver(await idTokenFor(OWNER, "PRO_HOST"));
  const place = { ...JSON.parse(readFileSync(new URL("../vectors/listing-owner-write.json", import.meta.url), "utf8")).ownerWrite, id: broken.id, ownerId: OWNER, updatedAt: Date.now() };
  assert.equal(await save(broken.id, place), 200, "draft");
  assert.equal(await save(broken.id, { ...place, status: "ACTIVE", updatedAt: Date.now() }), 200, "Publish");
  await waitFor("the place in Explore", async () => (await exploreAs(pro)).includes(broken.id));
  await new Promise((r) => setTimeout(r, 2000));
  await broken.update({ isOwnerSuspended: require("firebase-admin/firestore").FieldValue.delete() });
  await db.doc("app_config/app_health").set({ mailTo: ["agent@e2e.test"] });
  await healthRound(db, nine);
  let sent = await mails();
  assert.equal(sent.length, 4, "an alert and a summary, to admin@ and to the address in the settings");
  const alert = sent.find((m) => m.message.subject.includes("Alert")), summary = sent.find((m) => m.message.subject.includes("Summary"));
  assert.match(alert.message.text, /Accepting a booking .* iPhone · PERMISSION_DENIED · NEW, 2 times/);
  assert.match(alert.message.text, /A live place shows in Explore .* MISSING_FIELDS/, "a live place that Explore can't return is found by the server itself");
  assert.match(summary.message.text, /- booking_accept \(Accepting a booking\): tries 6, failures 2, worked 66\.7%/);
  await healthRound(db, nine + HOUR);
  assert.equal((await mails()).length, 4, "nothing new, nothing sent");
  await send(report("cccccccccccccccccccccccc"));
  await healthRound(db, nine + 2 * HOUR);
  assert.equal((await mails()).length, 4, "the same failure once more is no new mail");
  await healthRound(db, nine + 3 * DAY);
  sent = await mails();
  assert.equal(sent.filter((m) => m.message.subject.includes("Summary")).length, 4, "three days later, the next summary");
  await broken.delete();
});
