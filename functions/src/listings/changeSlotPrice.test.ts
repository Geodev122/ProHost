import { test } from "node:test";
import assert from "node:assert/strict";
import { baseMonthlyOf, slotLabel, slotLabelAr } from "./changeSlotPrice";

test("price-change slot labels in English and Arabic (owner, 19 Dec 2026: pushes in the app's language)", () => {
  const tiers = [{ id: "t1", name: "Small group" }] as never;
  const cases: Array<[Parameters<typeof slotLabel>[0], string, string]> = [
    [{ scopeId: "s", kind: "MONTHLY", key: "" }, "Monthly rent", "الإيجار الشهري"],
    [{ scopeId: "s", kind: "SHIFT", key: "MORNING" }, "Morning shift", "المناوبة الصباحية"],
    [{ scopeId: "s", kind: "SHIFT", key: "MID" }, "Mid shift", "مناوبة منتصف اليوم"],
    [{ scopeId: "s", kind: "DAY", key: "Fri" }, "Friday", "الجمعة"],
    [{ scopeId: "s", kind: "HOURLY", key: "Mon|9" }, "Monday 09:00–10:00", "الإثنين \u206609:00–10:00\u2069"],
    [{ scopeId: "s", kind: "TIER", key: "t1" }, "Small group (per person)", "Small group (للشخص)"],
  ];
  for (const [ref, en, ar] of cases) {
    assert.equal(slotLabel(ref, tiers), en);
    assert.equal(slotLabelAr(ref, tiers), ar);
  }
});

test("the figure older screens read as the price follows a price change (ListingBuilder.baseMonthlyOf)", () => {
  // The whole place at $600 a month after a raise from $450.
  assert.equal(baseMonthlyOf({ strategyType: "MONTHLY", monthly: { rateUsd: 600 } }, []), 600);
  assert.equal(baseMonthlyOf({ strategyType: "HOURLY", hourly: { cellPrices: { "Mon|9": 20, "Mon|10": 30 } } }, []), 25 * 8 * 22);
  assert.equal(baseMonthlyOf({ strategyType: "SHIFT_BASED", shiftBased: { shifts: [
    { name: "MORNING", isUnavailable: true, price: 10 }, { name: "MID", price: 50 },
  ] } }, []), 1000);
  assert.equal(baseMonthlyOf({ strategyType: "DAY_BASED", dayBased: { distribution: { Mon: { price: 100 }, Tue: { price: 0 } } } }, []), 200);
  // Divided: the lowest priced room; a per-person room and an unpriced one have no monthly figure.
  const room = (rateUsd: number) => ({ id: "r" + rateUsd, pricing: { strategyType: "MONTHLY", monthly: { rateUsd } } });
  const perPerson = { id: "p", pricingMode: "PER_ATTENDEE", pricing: { strategyType: "HOURLY", hourly: { cellPrices: { "Mon|9": 1 } } } };
  assert.equal(baseMonthlyOf({}, [room(700), room(650), room(0), perPerson]), 650);
  assert.equal(baseMonthlyOf({}, [perPerson]), 0);
});
