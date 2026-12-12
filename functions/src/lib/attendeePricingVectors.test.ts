import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "fs";
import * as path from "path";
import { AttendeeSubdivisionDoc, isPerAttendee, maxAttendees, minAttendees, quote, tiersFor } from "./attendeePricing";

/** Shared cases with the Kotlin AttendeePricing (tests/vectors/attendee-pricing.json; UPDATE_VECTORS=1 regenerates). */
const T = (id: string, price: number, min: number, max: number | null, extra: Record<string, unknown> = {}) =>
  ({ id, name: id, pricePerAttendeeUsd: price, minAttendees: min, maxAttendees: max, isEnabled: true, ...extra });
const room = (extra: Partial<AttendeeSubdivisionDoc>): AttendeeSubdivisionDoc =>
  ({ id: "R1", pricingMode: "PER_ATTENDEE", pricing: { strategyType: "HOURLY" }, ...extra });

const CASES: { name: string; sub: AttendeeSubdivisionDoc; counts: number[] }[] = [
  { name: "two tiers, room min and capacity", sub: room({ capacity: 50, minAttendees: 5, attendeeTiers: [T("L", 6, 21, 60), T("S", 8, 1, 20)] }), counts: [4, 5, 20, 21, 50, 51] },
  { name: "open-ended top tier, no capacity", sub: room({ attendeeTiers: [T("A", 10, 1, 9), T("B", 7.5, 10, null)] }), counts: [1, 9, 10, 500] },
  { name: "gap between tiers", sub: room({ attendeeTiers: [T("A", 10, 1, 5), T("B", 8, 10, 20)] }), counts: [5, 6, 9, 10] },
  { name: "disabled and free tiers ignored", sub: room({ attendeeTiers: [T("OFF", 5, 1, 50, { isEnabled: false }), T("FREE", 0, 1, 50), T("ON", 9, 2, 30)] }), counts: [1, 2, 30, 31] },
  { name: "monthly room is not per-attendee", sub: room({ pricing: { strategyType: "MONTHLY" }, attendeeTiers: [T("A", 10, 1, 9)] }), counts: [3] },
  { name: "strategy-priced room", sub: room({ pricingMode: "STRATEGY_BASED", attendeeTiers: [T("A", 10, 1, 9)] }), counts: [3] },
  { name: "no tiers", sub: room({ capacity: 12 }), counts: [1, 12] },
];

function run(c: (typeof CASES)[number]) {
  const tiers = tiersFor(c.sub);
  return {
    perAttendee: isPerAttendee(c.sub),
    tierOrder: tiers.map((t) => t.id ?? ""),
    min: minAttendees(c.sub, tiers),
    max: maxAttendees(c.sub, tiers),
    quotes: c.counts.map((n) => { const q = quote(c.sub, n); return { count: n, tier: q?.tier.id ?? null, totalUsd: q?.totalUsd ?? null }; }),
  };
}

test("attendee pricing shared vectors", () => {
  const file = path.resolve(__dirname, "../../../tests/vectors/attendee-pricing.json");
  const doc = {
    description: "Per-attendee pricing (tiers, limits, quotes). Generated from functions/src/lib/attendeePricing.ts (UPDATE_VECTORS=1 npm test); com.example.ui.util.AttendeePricing must produce the same.",
    cases: CASES.map((c) => ({ name: c.name, subdivision: c.sub, counts: c.counts, expected: run(c) })),
  };
  if (process.env.UPDATE_VECTORS === "1" || !fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify(doc, null, 1) + "\n");
  assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), JSON.parse(JSON.stringify(doc)));
});
