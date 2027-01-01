/**
 * Whether anyone could book a priced place at all: mirror of the app's `com.example.ui.util.Bookability` (shared Kotlin), whose
 * wizard refuses to publish such a place and says why. Here it stops the same place from going live by another way (an older app,
 * a draft published by itself when a plan starts). Pure: callers pass `today`.
 */
import { addDays } from "../bookings/bookingTerms";
import { horizonEnd, monthOffered, offeredSlots } from "../bookings/dateSlots";

type Data = Record<string, unknown>;
const obj = (v: unknown): Data => (v && typeof v === "object" && !Array.isArray(v) ? (v as Data) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const num = (v: unknown, otherwise: number): number => (typeof v === "number" && Number.isFinite(v) ? v : otherwise);

/** The app shows this sentence in the reader's language (ServerTexts.kt): keep both the same. */
export const NOT_BOOKABLE_REASON = "No time can be booked. Check the open days, hours and months.";

function monthlyBookable(monthly: Data, today: string): boolean {
  const config = { ...monthly, isIndefinite: monthly.isIndefinite !== false };
  const index = (y: number, m: number) => y * 12 + m - 1;
  const now = index(Number(today.slice(0, 4)), Number(today.slice(5, 7)));
  const first = Math.max(now, index(num(monthly.fromYear, 0), num(monthly.fromMonth, 1)));
  const last = config.isIndefinite ? first + 120 : index(num(monthly.toYear, 0), num(monthly.toMonth, 1));
  for (let i = first; i <= last; i++) if (monthOffered(config, Math.floor(i / 12), (i % 12) + 1)) return true;
  return false;
}

/** At least one slot or month of [pricing] can be booked from [today] on. */
export function canBeBooked(pricing: unknown, schedule: unknown, closedDates: unknown[], today: string): boolean {
  const p = obj(pricing);
  if (p.strategyType === "MONTHLY") return monthlyBookable(obj(p.monthly), today);
  const end = horizonEnd(today, p);
  const open = new Set<string>();
  for (let i = 0; i < 7; i++) {
    const d = addDays(today, i);
    if (offeredSlots(p, schedule, d).length) open.add(String(i));
  }
  if (!open.size) return false;
  const closed = new Set(closedDates);
  for (let i = 0, d = today; d <= end; i++, d = addDays(d, 1)) if (open.has(String(i % 7)) && !closed.has(d)) return true;
  return false;
}

/** Nobody can book any of the listing's priced divisions (or the whole place). Only for a listing that has a real price. */
export function nothingBookable(listing: unknown, hasPrice: (config: unknown) => boolean, today: string): boolean {
  const l = obj(listing);
  const schedule = obj(l.schedule);
  const placeClosed = arr(schedule.closedDates);
  const spaces = arr(l.subdivisions).length ? arr(l.subdivisions).map(obj) : [{ pricing: l.pricing } as Data];
  // A listing from before RentalPricingConfig has no such prices: nothing to judge here.
  const priced = spaces.filter((s) => s.pricing !== undefined && hasPrice(s.pricing));
  return priced.length > 0 && priced.every((s) => {
    const own = s.scheduleOverride ? obj(s.scheduleOverride) : null;
    return !canBeBooked(s.pricing, own ?? schedule, [...placeClosed, ...arr(own?.closedDates)], today);
  });
}
