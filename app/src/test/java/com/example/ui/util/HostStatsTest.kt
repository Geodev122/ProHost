package com.example.ui.util

import com.example.TEST_FORMULA
import com.example.data.model.BookedSlot
import com.example.data.model.BookingRequest
import com.example.data.model.BookingRequestStatus
import com.example.data.model.RentalFormulaType
import com.example.data.model.SpaceOperatingSchedule
import kotlinx.datetime.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Test

/** The host's numbers: running rentals, hours really rented, when a booking was confirmed, shares and totals. */
class HostStatsTest {
    private val monday = LocalDate(2026, 12, 7)
    // 12 hours a day, Monday to Saturday.
    private val schedule = SpaceOperatingSchedule(openingHour = "08:00", closingHour = "20:00")

    private fun booking(
        id: String, type: RentalFormulaType = RentalFormulaType.HOURLY, status: BookingRequestStatus = BookingRequestStatus.ACCEPTED,
        start: String = "2026-12-07", months: Int = 1, slots: List<BookedSlot> = emptyList(), paid: Boolean = false,
        created: Long = 1_000L, reviewed: Long? = null
    ) = BookingRequest(
        id = id, spaceId = "S", spaceTitle = "Space", ownerId = "H", ownerName = "Host", practitionerId = "P", practitionerName = "Pro",
        // 30 hours is what every stored request says, whatever was booked.
        formula = TEST_FORMULA.copy(type = type, totalWeeklyHours = 30, daysOfWeek = emptyList()),
        startDate = start, durationMonths = months, bookedSlots = slots, selectedCalendarDates = slots.map { it.date }.distinct(),
        dateModel = 2, status = status, paymentAcknowledgedByHost = paid, createdAt = created, reviewedAt = reviewed
    )

    private fun slot(date: String, from: Int, to: Int) = BookedSlot(date = date, key = "$from", startHour = from, endHour = to)

    @Test
    fun `rented hours are the hours booked in the coming seven days`() {
        fun hours(vararg b: BookingRequest) = HostStats.rentedHoursNextWeek(b.toList(), schedule, monday)
        assertEquals(1, hours(booking("one", slots = listOf(slot("2026-12-10", 9, 10)))))
        assertEquals(3, hours(booking("two", slots = listOf(slot("2026-12-07", 9, 10), slot("2026-12-13", 9, 11)))))
        // The 14th is outside the seven days, and next month's booking takes nothing this week.
        assertEquals(1, hours(booking("edge", slots = listOf(slot("2026-12-13", 9, 10), slot("2026-12-14", 9, 10)))))
        assertEquals(0, hours(booking("later", slots = listOf(slot("2027-01-11", 9, 10)))))
        assertEquals(0, hours())
    }

    @Test
    fun `a monthly rental takes the opening hours of its own days`() {
        val monthly = booking("m", RentalFormulaType.FULL_MONTH, start = "2026-12-01")
        assertEquals(6 * 12, HostStats.rentedHoursNextWeek(listOf(monthly), schedule, monday))
        // From the 11th: Friday and Saturday only; Sunday is closed.
        val from11th = booking("m2", RentalFormulaType.FULL_MONTH, start = "2026-12-11")
        assertEquals(2 * 12, HostStats.rentedHoursNextWeek(listOf(from11th), schedule, monday))
    }

    @Test
    fun `a finished rental is no longer active, and stays due until it is marked paid`() {
        val past = booking("past", slots = listOf(slot("2026-12-03", 9, 10)), start = "2026-12-03")
        val paid = booking("paid", slots = listOf(slot("2026-12-03", 9, 10)), start = "2026-12-03", paid = true)
        val today = booking("today", slots = listOf(slot("2026-12-07", 9, 10)))
        val pending = booking("pending", status = BookingRequestStatus.PENDING, slots = listOf(slot("2026-12-09", 9, 10)))
        val all = listOf(past, paid, today, pending)
        assertEquals(listOf("today"), HostStats.running(all, "2026-12-07").map { it.id })
        assertEquals(listOf("past"), HostStats.endedUnpaid(all, "2026-12-07").map { it.id })
    }

    @Test
    fun `a booking counts when it was accepted, not when it was sent`() {
        assertEquals(5_000L, HostStats.confirmedAt(booking("b", created = 1_000L, reviewed = 5_000L)))
        assertEquals(1_000L, HostStats.confirmedAt(booking("old", created = 1_000L)))
    }

    @Test
    fun `shares are of all requests`() {
        assertEquals(100, HostStats.sharePercent(1, 1))
        assertEquals(50, HostStats.sharePercent(2, 4))
        assertEquals(33, HostStats.sharePercent(1, 3))
        assertEquals(0, HostStats.sharePercent(0, 0))
    }

    @Test
    fun `cancelled requests are on no tab and in no total`() {
        val all = BookingRequestStatus.entries.map { booking(it.name, status = it) }
        assertEquals(3, HostStats.shownRequests(all))
    }
}
