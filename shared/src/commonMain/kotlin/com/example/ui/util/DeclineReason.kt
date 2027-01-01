package com.example.ui.util

import com.example.data.auth.ServerTexts
import com.example.data.model.BookingRequest
import com.example.data.model.BookingRequestStatus

/** Why a request ended, as its sender reads it in My Rentals (the push and the e-mail already say it). */
object DeclineReason {
    /**
     * One line, or null when there is nothing to add to the badge. A request the system closed never reached the host: it says so,
     * with the server's reason in the app language ([ServerTexts]), or without it when there is no translation. A host's own words
     * are shown as typed.
     */
    fun line(booking: BookingRequest): String? {
        if (booking.status != BookingRequestStatus.REJECTED) return null
        val reason = booking.rejectionReason?.trim().orEmpty()
        if (booking.rejectedBySystem) {
            return ServerTexts.shown(reason)?.let { sharedText("not_sent_x", it) } ?: sharedText("not_sent_no_reason")
        }
        // "Declined by space owner" is what the app stores when the host gave no reason: the badge already says it.
        val noReason = reason.isEmpty() || reason == sharedEnglish("declined_by_space_owner") || reason == sharedText("declined_by_space_owner")
        return if (noReason) null else sharedText("declined_x", reason)
    }
}
