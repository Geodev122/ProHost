package com.example.ui.util

import com.example.data.model.BookedSlot
import com.example.data.model.BookingRequest
import com.example.data.model.BookingRequestStatus
import com.example.ui.preview.mockBooking1
import org.junit.Assert.assertEquals
import org.junit.Test

/** The host's Past list: what is in it, its filters, its order and its months. */
class PastBookingsTest {
    private val today = "2026-11-08"
    private fun booking(
        id: String, date: String, status: BookingRequestStatus = BookingRequestStatus.ACCEPTED, paid: Boolean = false,
        space: String = "A", replaces: String? = null
    ): BookingRequest = mockBooking1.copy(
        id = id, spaceId = space, spaceTitle = "Place $space", status = status, paymentAcknowledgedByHost = paid, replacesBookingId = replaces,
        dateModel = 2, bookedSlots = listOf(BookedSlot(date, "9", 9, 10, null, 20.0)), selectedCalendarDates = listOf(date), startDate = date
    )
    private val all = listOf(
        booking("old-paid", "2026-10-20", paid = true),
        booking("unpaid", "2026-11-04", space = "B"),
        booking("running", "2026-11-20"),
        booking("waiting", "2026-11-04", BookingRequestStatus.PENDING),
        booking("declined", "2026-11-04", BookingRequestStatus.REJECTED),
        booking("cancelled", "2026-11-02", BookingRequestStatus.CANCELLED),
        booking("replaced", "2026-11-12", BookingRequestStatus.CANCELLED),
        booking("its-change", "2026-11-14", replaces = "replaced")
    )
    private fun ids(filter: PastBookings.Filter = PastBookings.Filter.ALL, place: String? = null) = PastBookings.list(all, filter, place, today).map { it.id }

    @Test
    fun finishedAndCancelledOnesNewestFirst() {
        assertEquals(listOf("unpaid", "cancelled", "old-paid"), ids())
        assertEquals("a booking changed by an accepted edit is not history", false, "replaced" in ids())
    }

    @Test
    fun theFilters() {
        assertEquals(listOf("unpaid", "old-paid"), ids(PastBookings.Filter.FINISHED))
        assertEquals(listOf("unpaid"), ids(PastBookings.Filter.UNPAID))
        assertEquals(listOf("cancelled"), ids(PastBookings.Filter.CANCELLED))
        assertEquals(listOf("cancelled", "old-paid"), ids(place = "A"))
        assertEquals(listOf("A" to "Place A", "B" to "Place B"), PastBookings.places(all, today))
    }

    @Test
    fun underTheirMonths() {
        val months = PastBookings.byMonth(PastBookings.list(all, today = today))
        assertEquals(listOf(11 to 2, 10 to 1), months.map { it.month to it.bookings.size })
        assertEquals(2026, months.first().year)
    }
}
