package com.example.ui.util

import com.example.data.model.BookingRequest
import com.example.data.model.BookingRequestStatus

/**
 * My Rentals' three tabs, in screen order. The one rule for which tab a booking is in: a push, a link and the listing page's
 * "Your requests here" line must agree with the lists.
 */
enum class RentalsTab {
    ACTIVE, PENDING, PAST;

    companion object {
        /** An accepted or pending booking whose dates are over is history ([PAST]), whatever its status says. */
        fun of(booking: BookingRequest, today: String = IsoDate.todayIso()): RentalsTab = when {
            BookingTerms.hasEnded(booking, today) -> PAST
            booking.status == BookingRequestStatus.ACCEPTED -> ACTIVE
            booking.status == BookingRequestStatus.PENDING -> RentalsTab.PENDING
            else -> PAST
        }
    }
}
