import { test } from "node:test";
import assert from "node:assert/strict";
import { slotLabel, slotLabelAr } from "./changeSlotPrice";

test("price-change slot labels in English and Arabic (owner, 19 Dec 2026: pushes in the app's language)", () => {
  const tiers = [{ id: "t1", name: "Small group" }] as never;
  const cases: Array<[Parameters<typeof slotLabel>[0], string, string]> = [
    [{ scopeId: "s", kind: "MONTHLY", key: "" }, "Monthly rent", "الإيجار الشهري"],
    [{ scopeId: "s", kind: "SHIFT", key: "MORNING" }, "Morning shift", "المناوبة الصباحية"],
    [{ scopeId: "s", kind: "DAY", key: "Fri" }, "Friday", "الجمعة"],
    [{ scopeId: "s", kind: "HOURLY", key: "Mon|9" }, "Monday 09:00–10:00", "الإثنين \u206609:00–10:00\u2069"],
    [{ scopeId: "s", kind: "TIER", key: "t1" }, "Small group (per person)", "Small group (للشخص)"],
  ];
  for (const [ref, en, ar] of cases) {
    assert.equal(slotLabel(ref, tiers), en);
    assert.equal(slotLabelAr(ref, tiers), ar);
  }
});
