import { STALE_REASON } from "../bookings/expireStaleRequests";
import { cancellationReason, systemReason } from "./reasonTexts";
import { logger } from "firebase-functions/v2";
import { onDocumentCreated, onDocumentUpdated } from "firebase-functions/v2/firestore";
import { getFirestore } from "firebase-admin/firestore";
import { sendPushToUser, tr } from "../lib/push";
import { sendEmail } from "../lib/email";
import {
  emailLanguage,
  newBookingRequestTemplate,
  bookingAcceptedTemplate,
  bookingRejectedTemplate,
  UserContext,
  BookingContext,
} from "../lib/emailTemplates";
import {
  isPerAttendee,
  quote,
  describeBooking,
  describeBookingAr,
  AttendeeSubdivisionDoc,
  AttendeeTierDoc,
} from "../lib/attendeePricing";
import "../lib/admin";
import { sendGa4Event } from "../lib/ga4";
import { runAs } from "../lib/runtimeIdentity";
import { blockedBookingProblem } from "../reports/reports";
import { datedBookingProblem } from "../bookings/datedBookingCheck";

/**
 * Server check for per-attendee bookings (the client computes the total, so it must
 * not be trusted): the count must fit the room's limits and tiers, and the stored
 * per-person price and total must match the room's current pricing. Returns a
 * user-facing reason when the request must be rejected, else null.
 */
async function attendeeBookingProblem(booking: FirebaseFirestore.DocumentData): Promise<string | null> {
  const db = getFirestore();
  const count = Number(booking.attendeeCount ?? 0);
  if (!booking.subdivisionId) {
    return count > 0 ? "This space isn't priced per attendee." : null;
  }
  const listingSnap = await db.collection("workspace_listings").doc(String(booking.spaceId)).get();
  const subs = (listingSnap.data()?.subdivisions ?? []) as AttendeeSubdivisionDoc[];
  const sub = subs.find((s) => s.id === booking.subdivisionId);
  if (!isPerAttendee(sub)) {
    return count > 0 ? "This room isn't priced per attendee." : null;
  }
  const schemaSnap = await db.doc("schema_architecture/main").get();
  const fallback = (schemaSnap.data()?.attendeePackages ?? []) as AttendeeTierDoc[];
  const q = sub ? quote(sub, count, fallback) : null;
  if (!q) return "The number of attendees is outside this room's limits.";
  const total = Number(booking.totalAmountUsd ?? 0);
  const perPerson = Number(booking.attendeePackagePriceUsd ?? 0);
  if (Math.abs(total - q.totalUsd) > 0.01 || Math.abs(perPerson - (q.tier.pricePerAttendeeUsd ?? 0)) > 0.01) {
    return "The price no longer matches this room's attendee pricing. Please send a new request.";
  }
  return null;
}

/**
 * Real cross-device push the moment a Specialist fires a booking request — the
 * client-side "FCM Alert" tray (ProSpaceRepository.addFCMAlert) only ever updates
 * the device that called it, so without this the Pro Host's own phone never heard
 * about a new request unless they happened to have the app open with a live
 * Firestore listener. This is the server side that was missing.
 */
export const onBookingRequestCreated = onDocumentCreated(
  { ...runAs("triggers"), document: "booking_requests/{bookingId}" },
  async (event) => {
    const booking = event.data?.data();
    if (!booking) return;

    // Fail closed: a per-attendee booking whose price can't be checked never reaches the
    // host (one retry for a transient read error first).
    let problem: string | null;
    try {
      problem = await attendeeBookingProblem(booking)
        .catch(() => attendeeBookingProblem(booking));
    } catch (e) {
      logger.error("onBookingRequestCreated: couldn't verify the attendee price", e);
      problem = "We couldn't confirm the price for this request. Please send it again.";
    }
    // Report/block: a request between two people where either blocked the other never reaches the host.
    const blocked = problem ? null : await blockedBookingProblem(booking);
    if (blocked) problem = blocked;
    // Booking on real dates: slots, dates, window and total are re-checked against the room (fail closed on a read error).
    let dated: string | null = null;
    if (!problem) {
      try {
        dated = await datedBookingProblem(event.params.bookingId, booking);
      } catch (e) {
        logger.error("onBookingRequestCreated: couldn't verify the dated slots", e);
        dated = "We couldn't confirm these dates. Please send the request again.";
      }
      if (dated) problem = dated;
    }
    if (problem) {
      // Never reaches the host; the status change notifies the specialist with the reason.
      // Only while still PENDING, and never recreating a booking deleted meanwhile.
      const ref = event.data?.ref;
      const rejected = ref ? await getFirestore().runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists || snap.data()?.status !== "PENDING") return false;
        tx.update(ref, { status: "REJECTED", rejectionReason: problem, rejectedBySystem: true, reviewedAt: Date.now() });
        return true;
      }) : false;
      if (!rejected) return;
      if (typeof booking.practitionerId === "string") {
        await sendGa4Event(booking.practitionerId, "booking_auto_rejected", { reason: blocked ? "blocked_pair" : dated ? "dated_slots_invalid" : "attendee_price_mismatch" });
      }
      return;
    }

    const attendeeSummary = describeBooking(booking);
    const attendeeSummaryAr = describeBookingAr(booking);
    // An edit of an existing booking reads as such, so the host knows accepting it replaces the old one.
    const isEdit = typeof booking.replacesBookingId === "string" && booking.replacesBookingId.length > 0;
    await sendPushToUser(
      booking.ownerId,
      isEdit ? tr("Booking Change Request", "طلب تعديل حجز") : tr("New Booking Request", "طلب حجز جديد"),
      isEdit
        ? tr(
          `${booking.practitionerName ?? "A specialist"} wants to change their booking at "${booking.spaceTitle ?? "your workspace"}" to ${booking.selectedDateTimeRange ?? "new times"}. Accepting replaces the current booking.`,
          `يريد ${booking.practitionerName ?? "أخصائي"} تعديل حجزه في «${booking.spaceTitle ?? "مساحتك"}» إلى ${booking.selectedDateTimeRange ?? "مواعيد جديدة"}. قبول الطلب يستبدل الحجز الحالي.`)
        : tr(
          `${booking.practitionerName ?? "A specialist"} requested "${booking.spaceTitle ?? "your workspace"}" — ${booking.selectedDateTimeRange ?? ""}${attendeeSummary ? ` · ${attendeeSummary}` : ""}`.trim(),
          `طلب ${booking.practitionerName ?? "أخصائي"} حجز «${booking.spaceTitle ?? "مساحتك"}» — ${booking.selectedDateTimeRange ?? ""}${attendeeSummaryAr ? ` · ${attendeeSummaryAr}` : ""}`.trim()),
      {
        category: "BOOKING_REQUEST",
        targetTab: "owner_requests",
        bookingId: event.params.bookingId,
      }
    );

    try {
      const db = getFirestore();
      const ownerSnap = await db.collection("user_profiles").doc(booking.ownerId).get();
      const ownerData = ownerSnap.data();
      if (ownerData?.email) {
        const ownerCtx: UserContext = {
          fullName: ownerData.fullName ?? "Host",
          email: ownerData.email,
          role: (ownerData.role ?? "PRO_HOST") as UserContext["role"],
          lang: emailLanguage(ownerData),
        };
        const bookingCtx: BookingContext = {
          bookingId: event.params.bookingId,
          listingTitle: booking.spaceTitle ?? "your workspace",
          specialistName: booking.practitionerName ?? "A specialist",
          ownerName: booking.ownerName ?? ownerData.fullName ?? "Host",
          dateRange: booking.selectedDateTimeRange ?? "",
          totalUsd: Number(booking.totalAmountUsd ?? 0),
          attendeeSummary,
          attendeeSummaryAr,
        };
        const tpl = newBookingRequestTemplate(ownerCtx, bookingCtx);
        await sendEmail({ to: ownerData.email, ...tpl });
      }
    } catch (_) { /* email is best-effort */ }
  }
);

/**
 * Same fix, the other direction: the Specialist's phone should hear about an
 * accept/reject in real time too, not just whenever they next open the app.
 */
export const onBookingRequestStatusChanged = onDocumentUpdated(
  { ...runAs("triggers"), document: "booking_requests/{bookingId}" },
  async (event) => {
    const before = event.data?.before?.data();
    const after = event.data?.after?.data();
    if (!before || !after) return;
    if (before.status === after.status) return;

    if (after.status === "ACCEPTED") {
      await sendPushToUser(
        after.practitionerId,
        tr("Booking Request Accepted", "قُبل طلب الحجز"),
        tr(`${after.ownerName ?? "The host"} accepted your request for "${after.spaceTitle ?? "the workspace"}".`,
          `قبل ${after.ownerName ?? "المضيف"} طلبك لحجز «${after.spaceTitle ?? "المساحة"}».`),
        {
          category: "BOOKING_UPDATE",
          targetTab: "pro_rentals",
          bookingId: event.params.bookingId,
        }
      );
      try {
        const db = getFirestore();
        const practSnap = await db.collection("user_profiles").doc(after.practitionerId).get();
        const practData = practSnap.data();
        if (practData?.email) {
          const specialistCtx: UserContext = {
            fullName: practData.fullName ?? "Specialist",
            email: practData.email,
            role: (practData.role ?? "SPECIALIST") as UserContext["role"],
            lang: emailLanguage(practData),
          };
          const bookingCtx: BookingContext = {
            bookingId: event.params.bookingId,
            listingTitle: after.spaceTitle ?? "the workspace",
            specialistName: practData.fullName ?? after.practitionerName ?? "Specialist",
            ownerName: after.ownerName ?? "Host",
            dateRange: after.selectedDateTimeRange ?? "",
            totalUsd: Number(after.totalAmountUsd ?? 0),
            attendeeSummary: describeBooking(after),
            attendeeSummaryAr: describeBookingAr(after),
            rejectionReason: after.rejectionReason ?? null,
            rejectionReasonAr: systemReason(after.rejectionReason, "ar") ?? after.rejectionReason ?? null,
          };
          const tpl = bookingAcceptedTemplate(specialistCtx, bookingCtx);
          await sendEmail({ to: practData.email, ...tpl });
        }
      } catch (_) { /* email is best-effort */ }
    } else if (after.status === "REJECTED") {
      // Closed by expireStaleRequests: the host did get this request and never answered.
      const stale = after.rejectedBySystem === true && after.rejectionReason === STALE_REASON;
      await sendPushToUser(
        after.practitionerId,
        stale ? tr("Booking Request Expired", "انتهت مهلة طلب الحجز")
          : after.rejectedBySystem ? tr("Booking Request Not Sent", "لم يُرسَل طلب الحجز") : tr("Booking Request Declined", "رُفض طلب الحجز"),
        after.rejectedBySystem
          ? stale
            ? tr(`The dates you asked for at "${after.spaceTitle ?? "the workspace"}" passed without an answer from the host, so the request is closed.`,
              `مضت التواريخ التي طلبتها في «${after.spaceTitle ?? "المساحة"}» من دون ردّ من المضيف، فأُغلق الطلب.`)
            : tr(`Your request for "${after.spaceTitle ?? "the workspace"}" couldn't be sent: ${systemReason(after.rejectionReason, "en") ?? "please try again"}.`,
              `تعذّر إرسال طلبك لحجز «${after.spaceTitle ?? "المساحة"}»: ${systemReason(after.rejectionReason, "ar") ?? "يرجى المحاولة مرة أخرى"}.`)
          : tr(`${after.ownerName ?? "The host"} declined your request for "${after.spaceTitle ?? "the workspace"}"${after.rejectionReason ? `: ${after.rejectionReason}` : "."}`,
            `رفض ${after.ownerName ?? "المضيف"} طلبك لحجز «${after.spaceTitle ?? "المساحة"}»${after.rejectionReason ? `: ${after.rejectionReason}` : "."}`),
        {
          category: "BOOKING_UPDATE",
          targetTab: "pro_rentals",
          bookingId: event.params.bookingId,
        }
      );
      try {
        const db = getFirestore();
        const practSnap = await db.collection("user_profiles").doc(after.practitionerId).get();
        const practData = practSnap.data();
        if (practData?.email) {
          const specialistCtx: UserContext = {
            fullName: practData.fullName ?? "Specialist",
            email: practData.email,
            role: (practData.role ?? "SPECIALIST") as UserContext["role"],
            lang: emailLanguage(practData),
          };
          const bookingCtx: BookingContext = {
            bookingId: event.params.bookingId,
            listingTitle: after.spaceTitle ?? "the workspace",
            specialistName: practData.fullName ?? after.practitionerName ?? "Specialist",
            ownerName: after.ownerName ?? "Host",
            dateRange: after.selectedDateTimeRange ?? "",
            totalUsd: Number(after.totalAmountUsd ?? 0),
            attendeeSummary: describeBooking(after),
            attendeeSummaryAr: describeBookingAr(after),
            rejectionReason: after.rejectionReason ?? null,
            rejectionReasonAr: systemReason(after.rejectionReason, "ar") ?? after.rejectionReason ?? null,
          };
          const tpl = bookingRejectedTemplate(specialistCtx, bookingCtx);
          await sendEmail({ to: practData.email, ...tpl });
        }
      } catch (_) { /* email is best-effort */ }
    } else if (after.status === "CANCELLED" && after.supersededBy) {
      // Replaced by an accepted edit (bookingConflictGuard): the specialist just got the edit
      // confirmed and the host accepted it — nothing to announce.
      return;
    } else if (after.status === "CANCELLED" && after.listingDeleted === true) {
      // The listing is gone (listingDeleteCleanup): that function tells the specialist, once; the host deleted it.
      return;
    } else if (after.status === "CANCELLED" && before.status === "PENDING") {
      // A request withdrawn before the host answered: the host's queue changes, tell them.
      // An admin withdrawal tells both sides.
      const byAdmin = after.cancelledByRole === "ADMIN";
      if (after.ownerId) {
        await sendPushToUser(
          after.ownerId,
          tr("Request withdrawn", "سُحب الطلب"),
          tr(`${byAdmin ? "An administrator" : (after.practitionerName ?? "The specialist")} withdrew the request for "${after.spaceTitle ?? "your workspace"}".`,
            `سحب ${byAdmin ? "أحد المشرفين" : (after.practitionerName ?? "الأخصائي")} طلب حجز «${after.spaceTitle ?? "مساحتك"}».`),
          { category: "BOOKING_UPDATE", targetTab: "owner_requests", bookingId: event.params.bookingId }
        );
      }
      if (byAdmin && after.practitionerId) {
        await sendPushToUser(
          after.practitionerId,
          tr("Request withdrawn", "سُحب الطلب"),
          tr(`An administrator withdrew your request for "${after.spaceTitle ?? "the workspace"}".`,
            `سحب أحد المشرفين طلبك لحجز «${after.spaceTitle ?? "المساحة"}».`),
          { category: "BOOKING_UPDATE", targetTab: "pro_rentals", bookingId: event.params.bookingId }
        );
      }
    } else if (after.status === "CANCELLED" && before.status === "ACCEPTED") {
      // Early termination (ProSpaceRepository.cancelAcceptedBooking) — notify
      // whichever side didn't initiate it. cancelledByRole is stamped by that
      // call, distinguishing this from a superseded-by-edit cancellation
      // (acceptBookingRequest's own CANCELLED write for the replaced booking,
      // which never sets cancelledByRole and isn't a real termination event
      // worth pushing about — the practitioner already knows, they just got
      // their edit accepted).
      if (!after.cancelledByRole) {
        // The rules let only the host (or an admin) cancel an accepted booking without a role,
        // meant for "superseded by an accepted edit". If no accepted edit actually replaces this
        // booking, it was a plain host cancellation: the specialist must hear about it.
        const replacement = await getFirestore().collection("booking_requests")
          .where("replacesBookingId", "==", event.params.bookingId)
          .where("status", "==", "ACCEPTED")
          .limit(1)
          .get();
        if (!replacement.empty) return;
      }
      const cancelledByHost = !after.cancelledByRole || after.cancelledByRole === "PRO_HOST" || after.cancelledByRole === "ADMIN";
      const recipientId = cancelledByHost ? after.practitionerId : after.ownerId;
      const initiatorLabel = cancelledByHost ? (after.ownerName ?? "The host") : (after.practitionerName ?? "The specialist");
      const initiatorLabelAr = cancelledByHost ? (after.ownerName ?? "المضيف") : (after.practitionerName ?? "الأخصائي");
      const targetTab = cancelledByHost ? "pro_rentals" : "owner_progress";
      const reason = cancellationReason(after.cancellationReasonCode, after.cancellationNote, "en");
      const reasonAr = cancellationReason(after.cancellationReasonCode, after.cancellationNote, "ar");
      if (after.cancelledByRole === "ADMIN") {
        // An admin ended it: both sides hear about it.
        for (const [uid, tab] of [[after.practitionerId, "pro_rentals"], [after.ownerId, "owner_progress"]] as const) {
          if (typeof uid === "string" && uid) {
            await sendPushToUser(uid, tr("Booking Cancelled", "أُلغي الحجز"),
              tr(`An administrator ended the accepted booking for "${after.spaceTitle ?? "the workspace"}"${reason}.`,
                `أنهى أحد المشرفين الحجز المقبول لـ«${after.spaceTitle ?? "المساحة"}»${reasonAr}.`),
              { category: "BOOKING_UPDATE", targetTab: tab, bookingId: event.params.bookingId });
          }
        }
        return;
      }
      await sendPushToUser(
        recipientId,
        tr("Booking Cancelled", "أُلغي الحجز"),
        tr(`${initiatorLabel} ended the accepted booking for "${after.spaceTitle ?? "the workspace"}" early${reason}.`,
          `أنهى ${initiatorLabelAr} الحجز المقبول لـ«${after.spaceTitle ?? "المساحة"}» قبل موعده${reasonAr}.`),
        {
          category: "BOOKING_UPDATE",
          targetTab,
          bookingId: event.params.bookingId,
        }
      );
    }
  }
);

/**
 * Notifies both parties when either side marks the lease payment as acknowledged.
 * - Host marks paid → notifies the specialist (pro_rentals tab).
 * - Specialist marks paid → notifies the host (owner_progress tab).
 * - Either side takes its own mark back → the other side, who was told it was paid, is told so too.
 */
export const onBookingPaymentAcknowledged = onDocumentUpdated(
  { document: "booking_requests/{bookingId}", ...runAs("triggers") },
  async (event) => {
    const before = event.data?.before?.data();
    const after = event.data?.after?.data();
    if (!before || !after) return;

    if (!before.paymentAcknowledgedByHost && after.paymentAcknowledgedByHost) {
      await sendPushToUser(
        after.practitionerId,
        tr("Payment Acknowledged", "تأكّد الدفع"),
        tr(`The host (${after.ownerName ?? "Host"}) has marked your lease payment for "${after.spaceTitle ?? "workspace"}" as paid.`,
          `أكّد المضيف (${after.ownerName ?? "المضيف"}) استلام دفعتك لحجز «${after.spaceTitle ?? "المساحة"}».`),
        {
          category: "PAYMENT_REMINDER",
          targetTab: "pro_rentals",
          bookingId: event.params.bookingId,
        }
      );
    }

    if (!before.paymentAcknowledgedBySpecialist && after.paymentAcknowledgedBySpecialist) {
      // Legacy booking docs created before ownerId was a required field may
      // not carry it; skip silently rather than crashing the trigger.
      const ownerId = after.ownerId as string | undefined;
      if (ownerId) {
        await sendPushToUser(
          ownerId,
          tr("Specialist Marked Payment as Paid", "أشار الأخصائي إلى أنه دفع"),
          tr(`${after.practitionerName ?? "The specialist"} has marked their lease payment for "${after.spaceTitle ?? "workspace"}" as paid.`,
            `أشار ${after.practitionerName ?? "الأخصائي"} إلى أنه دفع ثمن حجز «${after.spaceTitle ?? "المساحة"}».`),
          {
            category: "PAYMENT_REMINDER",
            targetTab: "owner_progress",
            bookingId: event.params.bookingId,
          }
        );
      }
    }

    if (before.status !== "ACCEPTED" || after.status !== "ACCEPTED") return;
    const place = after.spaceTitle ?? "workspace";
    const placeAr = after.spaceTitle ?? "المساحة";
    if (before.paymentAcknowledgedByHost === true && after.paymentAcknowledgedByHost === false) {
      await sendPushToUser(
        after.practitionerId,
        tr("Payment mark removed", "أُزيلت علامة الدفع"),
        tr(`The host (${after.ownerName ?? "Host"}) took back the paid mark for "${place}".`,
          `تراجع المضيف (${after.ownerName ?? "المضيف"}) عن تأكيد استلام دفعتك لحجز «${placeAr}».`),
        { category: "PAYMENT_REMINDER", targetTab: "pro_rentals", bookingId: event.params.bookingId }
      );
    }
    if (before.paymentAcknowledgedBySpecialist === true && after.paymentAcknowledgedBySpecialist === false && after.ownerId) {
      await sendPushToUser(
        after.ownerId as string,
        tr("Payment mark removed", "أُزيلت علامة الدفع"),
        tr(`${after.practitionerName ?? "The specialist"} took back the paid mark for "${place}".`,
          `تراجع ${after.practitionerName ?? "الأخصائي"} عن إشارة الدفع لحجز «${placeAr}».`),
        { category: "PAYMENT_REMINDER", targetTab: "owner_progress", bookingId: event.params.bookingId }
      );
    }
  }
);

