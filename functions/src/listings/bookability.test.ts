import { test } from "node:test";
import assert from "node:assert/strict";
import { canBeBooked, NOT_BOOKABLE_REASON } from "./bookability";
import { backToDraftText, PLAN_LIMIT_REASON, problemsBeforePublish, WorkspaceListingDoc } from "./publishValidation";

// The cases of the app's own check (BookabilityTest.kt).
const TODAY = "2027-01-01"; // a Friday
const week = { openingHour: "08:00", closingHour: "20:00", operatingDays: ["Mon", "Tue", "Wed", "Thu", "Fri"] };
const hourly = { strategyType: "HOURLY", hourly: { cellPrices: { "Mon|9": 20 } } };
const month = (m: Record<string, unknown>) => ({ strategyType: "MONTHLY", monthly: { rateUsd: 300, fromMonth: 1, fromYear: 2026, isIndefinite: true, ...m } });

test("hours, shifts and days", () => {
  assert.equal(canBeBooked(hourly, week, [], TODAY), true);
  assert.equal(canBeBooked(hourly, { ...week, operatingDays: [] }, [], TODAY), false);
  assert.equal(canBeBooked(hourly, { ...week, operatingDays: ["Tue"] }, [], TODAY), false); // priced on Monday only
  assert.equal(canBeBooked(hourly, { ...week, openingHour: "12:00" }, [], TODAY), false); // priced before it opens
  assert.equal(canBeBooked(hourly, { ...week, openingHour: "20:00", closingHour: "08:00" }, [], TODAY), false);
  const shift = (startHour: number, endHour: number) => ({ strategyType: "SHIFT_BASED", shiftBased: { shifts: [{ name: "NIGHT", startHour, endHour, price: 30 }], distribution: { Mon: ["NIGHT"] } } });
  assert.equal(canBeBooked(shift(20, 24), week, [], TODAY), true);
  assert.equal(canBeBooked(shift(20, 2), week, [], TODAY), true); // past midnight (owner, 2 Jan 2027)
  assert.equal(canBeBooked(shift(8, 8), week, [], TODAY), false); // no hours in it
  const day = { strategyType: "DAY_BASED", dayBased: { useFacilityHours: true, distribution: { Mon: { price: 80 } } } };
  assert.equal(canBeBooked(day, week, [], TODAY), true);
  const mondays = ["2027-01-04", "2027-01-11", "2027-01-18", "2027-01-25", "2027-02-01", "2027-02-08", "2027-02-15", "2027-02-22", "2027-03-01", "2027-03-08", "2027-03-15", "2027-03-22", "2027-03-29"];
  assert.equal(canBeBooked(day, week, mondays, TODAY), false);
  assert.equal(canBeBooked(day, week, mondays.slice(1), TODAY), true);
});

test("months", () => {
  assert.equal(canBeBooked(month({}), week, [], TODAY), true);
  assert.equal(canBeBooked({ strategyType: "MONTHLY", monthly: { rateUsd: 300 } }, week, [], TODAY), true); // an old document without dates
  assert.equal(canBeBooked(month({ isIndefinite: false, toMonth: 12, toYear: 2026 }), week, [], TODAY), false); // over
  assert.equal(canBeBooked(month({ isIndefinite: false, toMonth: 1, toYear: 2027 }), week, [], TODAY), true);
  assert.equal(canBeBooked(month({ isIndefinite: false, toMonth: 3, toYear: 2027, excludedRanges: [{ fromMonth: 1, fromYear: 2027, toMonth: 3, toYear: 2027 }] }), week, [], TODAY), false);
});

const base = { lat: 33.9, lng: 35.5, imageUrls: ["https://x/a.jpg"], subdivisions: [], pricing: hourly, schedule: week } as unknown as WorkspaceListingDoc;
const say = (l: unknown) => problemsBeforePublish(l as WorkspaceListingDoc, TODAY);

test("what keeps a place from going live", () => {
  assert.deepEqual(say(base), []);
  assert.deepEqual(say({ ...base, schedule: { ...week, operatingDays: [] } }), [NOT_BOOKABLE_REASON]);
  assert.deepEqual(say({ ...base, imageUrls: [] }), ["Missing at least one listing photo."]);
  // One bookable room is enough; a room's own hours replace the place's.
  const dead = { id: "a", pricing: hourly, scheduleOverride: { ...week, operatingDays: ["Tue"] } };
  assert.deepEqual(say({ ...base, subdivisions: [dead] }), [NOT_BOOKABLE_REASON]);
  assert.deepEqual(say({ ...base, subdivisions: [dead, { id: "b", pricing: hourly }] }), []);
  // A listing from before the price model is judged by its price only.
  assert.deepEqual(say({ ...base, pricing: undefined, rentalFormulas: [{ type: "FULL_MONTH", rateUsd: 300 }] }), []);
});

test("the host is told why, in both languages", () => {
  const t = backToDraftText("My clinic", [NOT_BOOKABLE_REASON]);
  assert.equal(t.en, '"My clinic" went back to Drafts: no time can be booked. Open it, complete it and publish again.');
  assert.match(t.ar, /لا وقت متاح للحجز/);
  for (const r of ["Missing pinned map location.", "Missing at least one listing photo.", "No priced availability configured.", "No division has priced availability configured.", PLAN_LIMIT_REASON]) {
    assert.match(backToDraftText("", [r]).en, /Drafts: /, r);
    assert.match(backToDraftText("", [r]).ar, /المسودّات: /, r);
  }
});
