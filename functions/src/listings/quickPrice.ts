/**
 * Server mirror of ListingDefaults.forStrategy + QuickPrice.apply (shared/src/commonMain/kotlin/com/example/ui/util/
 * ListingDefaults.kt): "one price for everything" applied to a fresh price set. Used by the sales API's agent drafts
 * (sales/salesDrafts.ts) so a draft's pricing is exactly what the app's wizard would build from the same price. Keep both
 * identical: tests/vectors/quick-price.json (scripts/migration/export_vectors.js) runs on both sides.
 * The result has RentalPricingConfig.toFirestoreMap's shape.
 */
export type StrategyType = "MONTHLY" | "HOURLY" | "SHIFT_BASED" | "DAY_BASED";
export const STRATEGY_TYPES: StrategyType[] = ["MONTHLY", "HOURLY", "SHIFT_BASED", "DAY_BASED"];

export interface Shift { name: string; startHour: number; endHour: number; isUnavailable: boolean; price: number }
export interface MonthlyMap {
  rateUsd: number; fromMonth: number; fromYear: number; isIndefinite: boolean; toMonth: number | null; toYear: number | null;
  excludedRanges: Array<{ fromMonth: number; fromYear: number; toMonth: number; toYear: number }>;
}
export interface PricingMap {
  strategyType: StrategyType;
  monthly: MonthlyMap | null;
  hourly: { cellPrices: Record<string, number> } | null;
  shiftBased: { shifts: Shift[]; distribution: Record<string, string[]> } | null;
  dayBased: { useFacilityHours: boolean; customStartHour: number | null; customEndHour: number | null; distribution: Record<string, { price: number }> } | null;
}
export interface Today { year: number; month: number }

/** Morning 08–12, mid-day 12–16, evening 16–20, night 20–24. */
export function defaultShifts(price = 0): Shift[] {
  return [["MORNING", 8, 12], ["MID", 12, 16], ["EVENING", 16, 20], ["NIGHT", 20, 24]]
    .map(([name, startHour, endHour]) => ({ name: name as string, startHour: startHour as number, endHour: endHour as number, isUnavailable: false, price }));
}

/** Monthly from the current month, with no end. */
export function defaultMonthly(today: Today, rateUsd = 0): MonthlyMap {
  return { rateUsd, fromMonth: today.month, fromYear: today.year, isIndefinite: true, toMonth: null, toYear: null, excludedRanges: [] };
}

/** A fresh price set for [type]: nothing offered yet, except the standard shifts and the current month. */
export function forStrategy(type: StrategyType, today: Today): PricingMap {
  return {
    strategyType: type,
    monthly: type === "MONTHLY" ? defaultMonthly(today) : null,
    hourly: type === "HOURLY" ? { cellPrices: {} } : null,
    shiftBased: type === "SHIFT_BASED" ? { shifts: defaultShifts(), distribution: {} } : null,
    dayBased: type === "DAY_BASED" ? { useFacilityHours: true, customStartHour: null, customEndHour: null, distribution: {} } : null,
  };
}

/** Kotlin's `substringBefore(':').trim().toIntOrNull() ?: 0`. */
function hourOf(value: string): number {
  const head = value.split(":")[0].trim();
  return /^[+-]?\d+$/.test(head) ? parseInt(head, 10) : 0;
}

/** The open hours as the hourly table shows them (closing at or before opening still offers one hour). */
export function openHours(openingHour: string, closingHour: string): number[] {
  const open = hourOf(openingHour);
  const c = hourOf(closingHour);
  const close = c <= open ? open + 1 : c;
  const out: number[] = [];
  for (let h = open; h < close; h++) out.push(h);
  return out;
}

/** [config] with [price] on every open slot of its rental type; the days come from [operatingDays]. */
export function applyQuickPrice(config: PricingMap, price: number, operatingDays: string[], openingHour: string, closingHour: string, today: Today): PricingMap {
  switch (config.strategyType) {
    case "MONTHLY":
      return { ...config, monthly: { ...(config.monthly ?? defaultMonthly(today)), rateUsd: price } };
    case "HOURLY": {
      const hours = openHours(openingHour, closingHour);
      const cellPrices: Record<string, number> = {};
      for (const day of operatingDays) for (const h of hours) cellPrices[`${day}|${h}`] = price;
      return { ...config, hourly: { cellPrices } };
    }
    case "SHIFT_BASED": {
      const open = hourOf(openingHour);
      const c = hourOf(closingHour);
      const close = c <= open ? 24 : c;
      const shifts = (config.shiftBased?.shifts ?? defaultShifts()).map((s) => (s.isUnavailable ? s : { ...s, price }));
      // Shifts that overlap the opening hours are offered every open day; none overlapping offers them all.
      let fitting = shifts.filter((s) => !s.isUnavailable && s.startHour < close && (s.endHour < s.startHour ? s.endHour + 24 : s.endHour) > open);
      if (!fitting.length) fitting = shifts.filter((s) => !s.isUnavailable);
      const names = fitting.map((s) => s.name);
      return { ...config, shiftBased: { shifts, distribution: Object.fromEntries(operatingDays.map((d) => [d, names])) } };
    }
    case "DAY_BASED": {
      const base = config.dayBased ?? { useFacilityHours: true, customStartHour: null, customEndHour: null, distribution: {} };
      return { ...config, dayBased: { ...base, distribution: Object.fromEntries(operatingDays.map((d) => [d, { price }])) } };
    }
  }
}
