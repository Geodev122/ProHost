package com.example.ui.util

import com.example.TEST_FORMULA
import com.example.data.model.BookedSlot
import com.example.data.model.BookingRequest
import com.example.data.model.BookingRequestStatus
import com.example.data.model.HourlyConfig
import com.example.data.model.Level2Type
import com.example.data.model.MonthlyConfig
import com.example.data.model.RentalFormulaType
import com.example.data.model.RentalPricingConfig
import com.example.data.model.RentalStrategyType
import com.example.data.model.SpaceOperatingSchedule
import com.example.data.model.Subdivision
import com.example.demoSpaces
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** What the listing page says is open, rented or occupied (audit B1, B4, B5). */
class ListingAvailabilityTest {
    private val today = "2027-01-04" // a Monday
    private val days = listOf("Mon", "Tue", "Wed", "Thu", "Fri", "Sat")
    private val hourly = RentalPricingConfig(
        RentalStrategyType.HOURLY, hourly = HourlyConfig(days.flatMap { d -> (8 until 20).map { "$d|$it" to 10.0 } }.toMap())
    )
    private val monthly = RentalPricingConfig(RentalStrategyType.MONTHLY, monthly = MonthlyConfig(rateUsd = 400.0, fromMonth = 1, fromYear = 2026))
    private val place = demoSpaces().first().copy(pricing = hourly, schedule = SpaceOperatingSchedule("08:00", "20:00", days))

    private fun hourBooking(id: String, date: String, room: String? = null) = BookingRequest(
        id = id, spaceId = place.id, spaceTitle = place.title, ownerId = place.ownerId, ownerName = "", practitionerId = "", practitionerName = "",
        formula = TEST_FORMULA.copy(type = RentalFormulaType.HOURLY, totalWeeklyHours = 30), startDate = date, selectedCalendarDates = listOf(date),
        bookedSlots = listOf(BookedSlot(date, "9", 9, 10)), dateModel = 2, subdivisionId = room, status = BookingRequestStatus.ACCEPTED
    )

    private fun monthBooking(start: String, months: Int, room: String? = null) =
        hourBooking("M", start, room).copy(
            formula = TEST_FORMULA.copy(type = RentalFormulaType.FULL_MONTH), selectedCalendarDates = emptyList(), bookedSlots = emptyList(),
            durationMonths = months
        )

    @Test
    fun `one booked hour is one hour of the week, not thirty`() {
        val week = ListingAvailability.week(place, listOf(hourBooking("A", "2027-01-05")), today)
        assertEquals(ListingAvailability.Week(totalSlots = 72, rentedSlots = 1, totalHours = 72, rentedHours = 1), week)
        assertEquals(1, week.rentedPercent)
    }

    @Test
    fun `bookings that are over, or later than this week, leave the place open`() {
        val old = (1..5).map { hourBooking("O$it", "2026-03-0$it") }
        assertEquals(0, ListingAvailability.week(place, old + hourBooking("L", "2027-02-01"), today).rentedHours)
    }

    @Test
    fun `closed dates are not offered`() {
        val closed = place.copy(schedule = place.schedule.copy(closedDates = listOf("2027-01-05")))
        assertEquals(60, ListingAvailability.week(closed, emptyList(), today).totalHours)
    }

    @Test
    fun `every room counts with its own bookings`() {
        val divided = place.copy(subdivisions = listOf(
            Subdivision(id = "A", name = "A", type = Level2Type.ROOMS, pricing = hourly),
            Subdivision(id = "B", name = "B", type = Level2Type.ROOMS, pricing = monthly)
        ))
        val week = ListingAvailability.week(divided, listOf(hourBooking("1", "2027-01-05", "A"), monthBooking("2027-01-01", 1, "B")), today)
        assertEquals(72 + 72, week.totalHours)
        assertEquals(1 + 72, week.rentedHours)
    }

    @Test
    fun `only a rental that covers today makes a room occupied`() {
        val june = monthBooking("2027-06-01", 1)
        val now = monthBooking("2026-12-15", 2)
        assertEquals(listOf(now), ListingAvailability.holdingToday(listOf(june, now, monthBooking("2026-01-01", 1)), today))
    }

    @Test
    fun `a monthly room that starts in March has a schedule in January`() {
        assertTrue(ListingAvailability.monthlyOffered(monthly.copy(monthly = MonthlyConfig(rateUsd = 400.0, fromMonth = 3, fromYear = 2027)), today))
        assertFalse(ListingAvailability.monthlyOffered(
            monthly.copy(monthly = MonthlyConfig(rateUsd = 400.0, fromMonth = 1, fromYear = 2026, isIndefinite = false, toMonth = 12, toYear = 2026)), today
        ))
        assertFalse(ListingAvailability.monthlyOffered(monthly.copy(monthly = MonthlyConfig(rateUsd = 0.0)), today))
    }
}
