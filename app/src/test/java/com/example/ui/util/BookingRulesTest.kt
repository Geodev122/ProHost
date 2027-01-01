package com.example.ui.util

import com.example.TEST_FORMULA
import com.example.data.gateway.ListingLookup
import com.example.data.model.BookedSlot
import com.example.data.model.BookingRequest
import com.example.data.model.BookingRequestStatus
import com.example.data.model.Level2Type
import com.example.data.model.ListingStatus
import com.example.data.model.RentalFormulaType
import com.example.data.model.Subdivision
import com.example.demoSpaces
import com.example.ui.components.BookingDialogTarget
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** Small rules behind My Rentals, Saved, Re-book / Edit and the payment reminders (audit B7, B9b, B12, B16, F10). */
class BookingRulesTest {
    private val today = "2027-01-04"
    private val place = demoSpaces().first().copy(subdivisions = listOf(
        Subdivision(id = "A", name = "Room A", type = Level2Type.ROOMS), Subdivision(id = "B", name = "Room B", type = Level2Type.ROOMS)
    ))
    private val booking = BookingRequest(
        id = "1", spaceId = place.id, spaceTitle = place.title, ownerId = "H", ownerName = "", practitionerId = "P", practitionerName = "",
        formula = TEST_FORMULA, startDate = "2027-01-05", selectedCalendarDates = listOf("2027-01-05"), status = BookingRequestStatus.ACCEPTED
    )

    @Test
    fun `an accepted booking whose dates are over is in Past`() {
        assertEquals(RentalsTab.ACTIVE, RentalsTab.of(booking, today))
        assertEquals(RentalsTab.PENDING, RentalsTab.of(booking.copy(status = BookingRequestStatus.PENDING), today))
        assertEquals(RentalsTab.PAST, RentalsTab.of(booking, "2027-01-06"))
        assertEquals(RentalsTab.PAST, RentalsTab.of(booking.copy(status = BookingRequestStatus.PENDING), "2027-01-06"))
        assertEquals(RentalsTab.PAST, RentalsTab.of(booking.copy(status = BookingRequestStatus.REJECTED), today))
        assertEquals(listOf(0, 1, 2), listOf(RentalsTab.ACTIVE, RentalsTab.PENDING, RentalsTab.PAST).map { it.ordinal })
    }

    @Test
    fun `Edit and Re-book open on the booked room`() {
        fun room(id: String?) = BookingDialogTarget(place, null, null, initialSubdivisionId = id).startRoom?.id
        assertEquals("B", room("B"))
        assertEquals("A", room(null))
        assertEquals("A", room("deleted"))
        assertEquals(null, BookingDialogTarget(place.copy(subdivisions = emptyList()), null, null, initialSubdivisionId = "B").startRoom)
    }

    @Test
    fun `a saved room is called gone only when the server said so`() {
        val keys = setOf("${place.id}#A", "x#1", "paused", "offline", "later")
        val result = SavedRooms.sort(keys, listOf(place), mapOf(
            "x" to ListingLookup.Found(place.copy(id = "x", subdivisions = listOf(Subdivision(id = "1", name = "One", type = Level2Type.ROOMS)))),
            "paused" to ListingLookup.Gone,
            "offline" to ListingLookup.Unreachable
        ))
        assertEquals(listOf("${place.id}#A", "x#1"), result.entries.map { it.key })
        assertEquals(setOf("paused"), result.gone)
        assertEquals(setOf("offline"), result.unreachable)
        assertEquals(setOf("later"), result.pending)
        assertEquals(setOf("x", "paused", "offline", "later"), SavedRooms.toLookUp(keys, listOf(place)))
    }

    @Test
    fun `a saved room that was removed, or a listing that isn't public, is gone`() {
        assertEquals(setOf("${place.id}#Z"), SavedRooms.sort(setOf("${place.id}#Z"), listOf(place), emptyMap()).gone)
        val draft = mapOf("d" to ListingLookup.Found(place.copy(id = "d", status = ListingStatus.DRAFT)))
        assertEquals(setOf("d"), SavedRooms.sort(setOf("d"), emptyList(), draft).gone)
    }

    private fun rule(start: String, months: Int) = PaymentCalendar.monthlyRule(PaymentCalendar.parseIsoDateUtc(start)!!, months)

    @Test
    fun `rent from the 31st is due on the last day of every month`() {
        assertEquals("FREQ=MONTHLY;COUNT=6;BYMONTHDAY=-1", rule("2027-01-31", 6))
    }

    @Test
    fun `a day every month of the term has keeps the plain rule`() {
        assertEquals("FREQ=MONTHLY;COUNT=6", rule("2027-01-15", 6))
        assertEquals("FREQ=MONTHLY;COUNT=3", rule("2027-03-30", 3))
    }

    @Test
    fun `the 30th and 29th never skip February`() {
        assertEquals("FREQ=MONTHLY;COUNT=3;BYMONTHDAY=-2", rule("2027-01-30", 3))
        assertEquals("FREQ=MONTHLY;COUNT=3;BYMONTHDAY=-3", rule("2027-01-29", 3))
        assertEquals("FREQ=MONTHLY;COUNT=3", rule("2028-01-29", 3)) // a leap year has the 29th
    }

    @Test
    fun `a shift booking reads Morning, not MORNING`() {
        val line = BookingTiming.lines(booking.copy(
            formula = TEST_FORMULA.copy(type = RentalFormulaType.SHIFT), dateModel = 2,
            bookedSlots = listOf(BookedSlot("2027-01-05", "MORNING", 8, 12, shiftName = "MORNING"))
        )).single()
        assertTrue(line, line.contains("Morning (") && !line.contains("MORNING"))
    }
}
