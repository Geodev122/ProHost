import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import { BookingDoc, findConflict } from "./bookingConflictGuard";
import { occupancyFields } from "./occupancyProjection";

const slot = (date: string, startHour: number, endHour: number) => ({ date, key: String(startHour), startHour, endHour, priceUsd: 12 });
const dated = (id: string, slots: ReturnType<typeof slot>[], extra: Record<string, unknown> = {}) => ({
  id,
  data: {
    spaceId: "s1", subdivisionId: "r1", status: "ACCEPTED", formula: { type: "HOURLY", startHour: "09:00", endHour: "18:00" },
    bookedSlots: slots, selectedCalendarDates: [...new Set(slots.map((s) => s.date))], startDate: slots[0].date, ...extra,
  } as never,
});
const TODAY = "2026-11-14";

test("dated bookings clash only on the same date and overlapping hours", () => {
  const held = dated("a", [slot("2026-11-17", 10, 11), slot("2026-11-19", 15, 16)]);
  assert.equal(findConflict("b", dated("b", [slot("2026-11-17", 10, 11)]).data, [held], TODAY)?.id, "a");
  assert.equal(findConflict("b", dated("b", [slot("2026-11-17", 11, 12)]).data, [held], TODAY), undefined); // next hour
  assert.equal(findConflict("b", dated("b", [slot("2026-11-24", 10, 11)]).data, [held], TODAY), undefined); // next week
  assert.equal(findConflict("b", dated("b", [slot("2026-11-19", 14, 16)]).data, [held], TODAY)?.id, "a");
  assert.equal(findConflict("b", dated("b", [slot("2026-11-17", 10, 11)], { subdivisionId: "r2" }).data, [held], TODAY), undefined); // other room
});

test("a dated request against older bookings", () => {
  const weekly = { id: "w", data: { spaceId: "s1", subdivisionId: "r1", status: "ACCEPTED", formula: { type: "HOURLY", startHour: "10:00", endHour: "12:00", daysOfWeek: ["Tue"] }, startDate: "2026-11-10", durationMonths: 1 } as never };
  assert.equal(findConflict("b", dated("b", [slot("2026-11-17", 11, 12)]).data, [weekly], TODAY)?.id, "w"); // a Tuesday in its term
  assert.equal(findConflict("b", dated("b", [slot("2026-11-17", 12, 13)]).data, [weekly], TODAY), undefined);
  assert.equal(findConflict("b", dated("b", [slot("2026-11-18", 11, 12)]).data, [weekly], TODAY), undefined); // a Wednesday
  const month = { id: "m", data: { spaceId: "s1", subdivisionId: "r1", status: "ACCEPTED", formula: { type: "FULL_MONTH" }, startDate: "2026-11-10", durationMonths: 1 } as never };
  assert.equal(findConflict("b", dated("b", [slot("2026-11-17", 9, 10)]).data, [month], TODAY)?.id, "m");
  assert.equal(findConflict("b", dated("b", [slot("2026-12-15", 9, 10)]).data, [month], TODAY), undefined);
});

test("the occupancy projection carries the dated slots without person or price", () => {
  const f = occupancyFields({ spaceId: "s1", formula: { type: "HOURLY" }, bookedSlots: [slot("2026-11-17", 10, 11)], practitionerName: "Omar" });
  assert.deepEqual(f.bookedSlots, [{ date: "2026-11-17", key: "10", startHour: 10, endHour: 11 }]);
  assert.equal(JSON.stringify(f).includes("Omar"), false);
  assert.deepEqual(occupancyFields({ spaceId: "s1" }).bookedSlots, []);
});

// The same pairs the app's accept check runs (AcceptConflictVectorsTest.kt): a host must never be refused a booking the server takes,
// nor offered one it refuses. Written here when UPDATE_VECTORS=1, compared otherwise. Far dates: nothing in it has ended.
test("accepting a booking: shared pairs", () => {
  const room = { spaceId: "s1", subdivisionId: "r1", status: "ACCEPTED", ownerId: "h", practitionerId: "p" };
  const hours = (date: string, ...list: number[]) => ({
    ...room, formula: { type: "HOURLY", startHour: `${String(list[0]).padStart(2, "0")}:00`, endHour: `${String(list[list.length - 1] + 1).padStart(2, "0")}:00` },
    bookedSlots: list.map((h) => slot(date, h, h + 1)), selectedCalendarDates: [date], startDate: date, dateModel: 1,
  });
  const days = (...dates: string[]) => ({
    ...room, formula: { type: "HOURLY", startHour: "09:00", endHour: "18:00" }, bookedSlots: dates.map((d) => slot(d, 9, 18)),
    selectedCalendarDates: dates, startDate: dates[0], dateModel: 1,
  });
  const night = (date: string) => ({
    ...room, formula: { type: "SHIFT", startHour: "20:00", endHour: "02:00" }, bookedSlots: [slot(date, 20, 26)],
    selectedCalendarDates: [date], startDate: date, dateModel: 1,
  });
  const month = (start: string, months: number) => ({ ...room, formula: { type: "FULL_MONTH" }, startDate: start, durationMonths: months });
  const pairs: Array<[string, Record<string, unknown>, Record<string, unknown>, boolean]> = [
    ["an hour between two booked hours is free", hours("2096-11-20", 12), hours("2096-11-20", 9, 15), false],
    ["the same hour clashes", hours("2096-11-20", 15), hours("2096-11-20", 9, 15), true],
    ["a month between two booked days is free", month("2096-12-01", 1), days("2096-11-20", "2097-01-10"), false],
    ["a month over a booked day clashes", month("2097-01-01", 1), days("2096-11-20", "2097-01-10"), true],
    ["a day inside a rented month clashes", days("2096-12-10"), month("2096-12-01", 1), true],
    ["a day after a rented month is free", days("2097-01-01"), month("2096-12-01", 1), false],
    ["two months that touch are free", month("2097-01-01", 1), month("2096-12-01", 1), false],
    ["two months that cross clash", month("2096-12-15", 1), month("2096-12-01", 1), true],
    ["a night that ends at 02:00 holds the next morning", hours("2096-11-21", 1), night("2096-11-20"), true],
    ["the hour after that night is free", hours("2096-11-21", 2), night("2096-11-20"), false],
    ["a night before a booked morning clashes", night("2096-11-20"), hours("2096-11-21", 0), true],
    ["a month from the day after clashes", month("2096-11-21", 1), night("2096-11-20"), true],
    ["another room is free", { ...hours("2096-11-20", 9), subdivisionId: "r2" }, hours("2096-11-20", 9), false],
  ];
  const cases = pairs.map(([name, candidate, held, clash]) => {
    assert.equal(findConflict("b", candidate as BookingDoc, [{ id: "a", data: held as BookingDoc }], TODAY)?.id === "a", clash, name);
    return { name, candidate, held, clash };
  });
  const file = path.resolve(__dirname, "../../../tests/vectors/accept-conflicts.json");
  const doc = { description: "Whether accepting `candidate` clashes with the accepted booking `held`. Generated from functions/src/bookings/bookingConflictGuard.ts (UPDATE_VECTORS=1 npm test); SpaceCalculationUtils.findAcceptConflict must say the same.", cases };
  if (process.env.UPDATE_VECTORS === "1" || !fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify(doc, null, 1) + "\n");
  assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), JSON.parse(JSON.stringify(doc)));
});
