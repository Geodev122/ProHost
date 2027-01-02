import { bookedSlotsOf, heldAround } from "./dateSlots";
import { onDocumentWritten } from "firebase-functions/v2/firestore";
import { getFirestore } from "firebase-admin/firestore";
import { recordAuditLog } from "../lib/auditLog";
import { sendPushToUser, tr } from "../lib/push";
import { hasEnded, termsOverlap, todayIso } from "./bookingTerms";
import { runAs } from "../lib/runtimeIdentity";

/**
 * Mirrors SpaceCalculationUtils.hoursOverlap/bookingScope/bookingDays/
 * findAcceptConflict (Kotlin, app/src/main/java/com/example/ui/util/
 * SpaceCalculationUtils.kt) — the same conflict rule, ported so it can be
 * enforced server-side too. That Kotlin version is real, but it only runs
 * inside ProHostRepository.acceptBookingRequest — a client-writable code
 * path. firestore.rules' booking_requests update rule now blocks a
 * practitioner from self-accepting, but nothing there stops the OWNER's own
 * account (or a raw Firestore SDK write, or a modified client) from writing
 * status: ACCEPTED on a request that overlaps one they already accepted —
 * checking "does any other document conflict" needs a collection query,
 * which security rules can't express. This trigger is the real backstop.
 */

interface BookingFormula {
  type?: string;
  startHour?: string;
  endHour?: string;
  daysOfWeek?: string[];
}

export interface BookingDoc {
  id?: string;
  spaceId?: string;
  subdivisionId?: string;
  status?: string;
  replacesBookingId?: string;
  selectedDays?: string[];
  // Real ISO calendar dates a Shift-Based booking committed to (item 7b) — when
  // both bookings being compared have these, findConflict compares the exact
  // dates instead of weekday overlap, so two Shift-Based bookings on the same
  // weekday but disjoint dates are not a conflict. See findConflict below.
  selectedCalendarDates?: string[];
  startDate?: string;
  durationMonths?: number;
  displayCode?: string;
  formula?: BookingFormula;
  ownerId?: string;
  ownerName?: string;
  practitionerId?: string;
  practitionerName?: string;
  spaceTitle?: string;
}

function parseHour(value: string | undefined): number | null {
  if (!value) return null;
  const n = Number(value.split(":")[0]);
  return Number.isFinite(n) ? n : null;
}

function hoursOverlap(aStart?: string, aEnd?: string, bStart?: string, bEnd?: string): boolean {
  const s1 = parseHour(aStart);
  const e1 = parseHour(aEnd);
  const s2 = parseHour(bStart);
  const e2 = parseHour(bEnd);
  if (s1 === null || e1 === null || s2 === null || e2 === null) return false;
  return s1 < e2 && s2 < e1;
}

/** Exact clash test when at least one booking has dated slots; null when neither has (legacy comparison applies). */
function datedClash(a: BookingDoc, b: BookingDoc): boolean | null {
  const sa = bookedSlotsOf(a);
  const sb = bookedSlotsOf(b);
  if (!sa.length && !sb.length) return null;
  const [withSlots, other] = sa.length ? [sa, b] : [sb, a];
  return withSlots.some((s) => heldAround(other, s.date).some(([start, end]) => start < s.endHour && s.startHour < end));
}

function bookingScope(booking: BookingDoc): string | undefined {
  return booking.subdivisionId ?? booking.spaceId;
}

function bookingDays(booking: BookingDoc): string[] {
  if (booking.selectedDays && booking.selectedDays.length > 0) return booking.selectedDays;
  return booking.formula?.daysOfWeek ?? [];
}

/**
 * The already-ACCEPTED booking [candidateId]/[candidate] conflicts with, or
 * undefined when clear — same scoping/overlap rule as the Kotlin original,
 * including the item 7b per-date comparison: when both bookings carry real
 * selectedCalendarDates, their exact dates are compared instead of weekday
 * overlap; otherwise (legacy bookings, non-Shift strategies) falls back to
 * the original weekday check.
 */
export function findConflict(
  candidateId: string,
  candidate: BookingDoc,
  others: Array<{ id: string; data: BookingDoc }>,
  today: string = todayIso()
): { id: string; data: BookingDoc } | undefined {
  return others.find(({ id, data: other }) => {
    if (id === candidateId) return false;
    if (id === candidate.replacesBookingId) return false;
    if (other.status !== "ACCEPTED") return false;
    if (other.spaceId !== candidate.spaceId) return false;
    if (bookingScope(other) !== bookingScope(candidate)) return false;
    // Terms: a finished booking never blocks, and bookings on different dates never clash.
    if (hasEnded(other, today)) return false;
    // Booking on real dates: when either side carries dated slots, compare the exact date and hours. Before the monthly rule: a
    // month that lies between two booked days is free (a monthly booking holds the whole day, on the days of its term only).
    // Before the terms too: a shift that ends after midnight holds the next morning, a day its term doesn't name.
    const dated = datedClash(candidate, other);
    if (dated !== null) return dated;
    if (!termsOverlap(other, candidate)) return false;
    if (other.formula?.type === "FULL_MONTH" || candidate.formula?.type === "FULL_MONTH") return true;
    if (!hoursOverlap(other.formula?.startHour, other.formula?.endHour, candidate.formula?.startHour, candidate.formula?.endHour)) {
      return false;
    }
    const otherDates = other.selectedCalendarDates ?? [];
    const candidateDates = candidate.selectedCalendarDates ?? [];
    if (otherDates.length > 0 && candidateDates.length > 0) {
      return otherDates.some((d) => candidateDates.includes(d));
    }
    return bookingDays(other).some((d) => bookingDays(candidate).includes(d));
  });
}

/**
 * Fires on every booking_requests write; only acts on a transition INTO
 * ACCEPTED (before.status !== "ACCEPTED" && after.status === "ACCEPTED") —
 * this both scopes the collection query to just the moment it matters and
 * prevents a loop: the revert below writes status back to PENDING, which
 * fails that same guard on the write it just made.
 */
export const onBookingAcceptConflictGuard = onDocumentWritten(
  { document: "booking_requests/{bookingId}", ...runAs("triggers") },
  async (event) => {
    const after = event.data?.after;
    if (!after?.exists) return;
    const data = after.data() as BookingDoc;
    if (data.status !== "ACCEPTED") return;
    const before = event.data?.before?.data() as BookingDoc | undefined;
    if (before?.status === "ACCEPTED") return;

    const spaceId = data.spaceId;
    if (!spaceId) return;

    const db = getFirestore();
    const conflictQuery = db
      .collection("booking_requests")
      .where("spaceId", "==", spaceId)
      .where("status", "==", "ACCEPTED");

    // A plain query-then-write here raced: two overlapping bookings accepted
    // at nearly the same moment could each run their query snapshot before
    // the other's ACCEPTED write had landed, so neither ever saw the other as
    // a conflict and both stayed ACCEPTED — the exact double-booking this
    // trigger exists to catch, just delayed past the query instead of
    // prevented. Wrapping the read and the conditional revert in one Firestore
    // transaction closes that: if this booking and a concurrently-accepted
    // one both read the same query, Firestore serializes their commits and
    // retries the loser with a fresh read, so the second one to actually
    // commit always sees the first's ACCEPTED status. Side effects (audit
    // log, push) run once after the transaction settles, not inside it —
    // Firestore can retry a transaction's callback on contention, and neither
    // of those is safe to fire more than once for the same revert.
    const conflict = await db.runTransaction(async (tx) => {
      // Reads first (transactions require it): this booking must still be ACCEPTED — a
      // cancellation or deletion meanwhile must not be resurrected as PENDING.
      const self = await tx.get(after.ref);
      if (!self.exists || self.data()?.status !== "ACCEPTED") return undefined;
      // An accepted edit releases the booking it replaces in this same transaction, so there
      // is never a moment with two accepted versions (or none, if the accept is reverted).
      const replacedRef = data.replacesBookingId ?
        db.collection("booking_requests").doc(data.replacesBookingId) : null;
      const replaced = replacedRef ? await tx.get(replacedRef) : null;
      const snap = await tx.get(conflictQuery);
      const others = snap.docs
        .filter((d) => d.id !== event.params.bookingId)
        .map((d) => ({ id: d.id, data: d.data() as BookingDoc }));

      const found = findConflict(event.params.bookingId, data, others);
      if (!found) {
        const old = replaced?.data() as BookingDoc | undefined;
        if (replacedRef && old && old.practitionerId === data.practitionerId &&
          (old.status === "ACCEPTED" || old.status === "PENDING")) {
          tx.update(replacedRef, {
            status: "CANCELLED",
            rejectionReason: `Superseded by an accepted edit (${data.displayCode ?? event.params.bookingId})`,
            supersededBy: event.params.bookingId,
          });
        }
        return undefined;
      }

      // Reverted to PENDING, not REJECTED — this wasn't a real decision the
      // host made about the request itself, just an accept that can't stand;
      // PENDING puts it back in the host's queue needing a real decision.
      tx.update(after.ref, { status: "PENDING", rejectionReason: `Auto-reverted: overlaps accepted booking ${found.id}.` });
      return found;
    });
    if (!conflict) return;

    await recordAuditLog({
      actionType: "BOOKING_ACCEPT_REVERTED_CONFLICT",
      details:
        `Booking ${event.params.bookingId} (${data.practitionerName ?? "specialist"}) was accepted but overlaps ` +
        `already-accepted booking ${conflict.id} (${conflict.data.practitionerName ?? "specialist"}) for space ` +
        `${spaceId} — reverted to PENDING server-side.`,
      actorEmail: "system@prohost.app",
      severity: "SECURE",
    });

    if (data.ownerId) {
      await sendPushToUser(
        data.ownerId,
        tr("Accept Reverted — Booking Conflict", "أُلغي القبول — تعارض في الحجوزات"),
        tr(`Accepting "${data.spaceTitle ?? "this booking"}" for ${data.practitionerName ?? "a specialist"} overlapped an already-accepted booking, so it's back to Pending. Please review.`,
          `تعارض قبول «${data.spaceTitle ?? "هذا الحجز"}» لـ${data.practitionerName ?? "أخصائي"} مع حجز مقبول سابقًا، فعاد إلى «قيد الانتظار». يرجى مراجعته.`),
        {
          category: "BOOKING_REQUEST",
          targetTab: "owner_requests",
          bookingId: event.params.bookingId,
        }
      );
    }
    // onBookingRequestStatusChanged already told the specialist "Accepted" — correct it.
    if (data.practitionerId) {
      await sendPushToUser(
        data.practitionerId,
        tr("Booking back to pending", "عاد الحجز إلى قيد الانتظار"),
        tr(`Sorry — "${data.spaceTitle ?? "your booking"}" overlapped another confirmed booking, so it isn't confirmed after all. The host will review it again.`,
          `نعتذر — تعارض «${data.spaceTitle ?? "حجزك"}» مع حجز مؤكَّد آخر، لذا لم يعد مؤكَّدًا. سيراجعه المضيف مجددًا.`),
        {
          category: "BOOKING_UPDATE",
          targetTab: "pro_rentals",
          bookingId: event.params.bookingId,
        }
      );
    }
  }
);
