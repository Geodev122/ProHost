package com.example.ui.util

import com.example.data.auth.ServerTexts
import com.example.data.model.BookingRequest
import com.example.data.model.BookingRequestStatus
import com.example.data.model.CancellationReasonCode

/** Why a request ended, as its sender reads it in My Rentals (the push and the e-mail already say it). */
object DeclineReason {
    /** As listingDeleteCleanup.ts and expireStaleRequests.ts store them. */
    private const val LISTING_DELETED = "The listing this request was for has been deleted."
    private const val DATES_PASSED = "The requested dates have passed."

    /** What `rejectBookingRequest` stores when the host gave no reason, in either app language. */
    const val NONE_GIVEN = "Declined by space owner"

    /** The host got this request and never answered before its dates: it expired, which is neither "declined" nor "not sent". */
    fun expired(booking: BookingRequest): Boolean =
        booking.status == BookingRequestStatus.REJECTED && booking.rejectedBySystem && booking.rejectionReason?.trim() == DATES_PASSED

    /**
     * One line, or null when there is nothing to add to the badge. A request the system closed never reached the host: it says so,
     * with the server's reason in the app language ([ServerTexts]), or without it when there is no translation. A host's own words
     * are shown as typed.
     */
    fun line(booking: BookingRequest): String? {
        val reason = booking.rejectionReason?.trim().orEmpty()
        // The host deleted the place: the badge alone ("Cancelled") doesn't say so.
        if (booking.status == BookingRequestStatus.CANCELLED && reason == LISTING_DELETED) return sharedText("srv_booking_listing_deleted")
        if (booking.status == BookingRequestStatus.CANCELLED) return cancelled(booking)
        if (booking.status != BookingRequestStatus.REJECTED) return null
        // Closed by the 6-hourly job: this request did reach the host, who never answered.
        if (expired(booking)) return ServerTexts.shown(reason)
        if (booking.rejectedBySystem) {
            return ServerTexts.shown(reason)?.let { sharedText("not_sent_x", it) } ?: sharedText("not_sent_no_reason")
        }
        // "Declined by space owner" is what the app stores when the host gave no reason: the badge already says it.
        val noReason = reason.isEmpty() || reason == NONE_GIVEN || reason == sharedText("declined_by_space_owner")
        return if (noReason) null else sharedText("declined_x", reason)
    }

    /** What the host (or ProHost) wrote when ending an accepted booking; null for one that the person cancelled. */
    private fun cancelled(booking: BookingRequest): String? {
        val who = when (booking.cancelledByRole) {
            "PRO_HOST" -> "cancelled_by_host_x"
            "ADMIN" -> "cancelled_by_prohost_x"
            else -> return null
        }
        val code = CancellationReasonCode.entries.firstOrNull { it.name == booking.cancellationReasonCode && it != CancellationReasonCode.OTHER }
        val words = listOfNotNull(code?.let { localizedLabel(it.displayName) }, booking.cancellationNote?.trim()?.ifEmpty { null })
        return if (words.isEmpty()) null else sharedText(who, words.joinToString(": "))
    }
}
