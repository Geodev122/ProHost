package com.example.ui.util

import com.example.data.model.BookingRequest
import com.example.data.model.BookingRequestStatus
import com.example.data.model.RentalPricingConfig
import com.example.data.model.RentalStrategyType
import com.example.data.model.SpaceListing
import com.example.data.model.SpaceOperatingSchedule

/**
 * What the listing page says about a place's availability (the "Smart Availability" card, the room badges and the bottom bar).
 * It reads dates with [DateSlots], the same rules as the calendar people book from, so the page never contradicts it. Pure.
 */
object ListingAvailability {
    /** How many months ahead a monthly room still counts as offered when it isn't rented this month. */
    private const val MONTHS_AHEAD = 24

    /** The next 7 dates of a whole place: every room's offered slots and hours, and how many of them accepted bookings hold. */
    data class Week(val totalSlots: Int, val rentedSlots: Int, val totalHours: Int, val rentedHours: Int) {
        val rentedPercent: Int get() = if (totalHours > 0) rentedHours * 100 / totalHours else 0
    }

    private class Scope(val subdivisionId: String?, val pricing: RentalPricingConfig, val schedule: SpaceOperatingSchedule, val closedDates: List<String>)

    private fun hour(value: String): Int? = value.substringBefore(':').trim().toIntOrNull()?.takeIf { it in 0..24 }

    /** Whether [booking] holds the room [subdivisionId] (null = the undivided place). */
    fun holds(booking: BookingRequest, spaceId: String, subdivisionId: String?): Boolean =
        booking.status == BookingRequestStatus.ACCEPTED && booking.spaceId == spaceId &&
            booking.subdivisionId?.takeIf { it.isNotBlank() } == subdivisionId

    fun week(space: SpaceListing, acceptedBookings: List<BookingRequest>, today: String = IsoDate.todayIso()): Week {
        val scopes = if (space.subdivisions.isEmpty()) {
            listOf(Scope(null, space.pricing, space.schedule, space.schedule.closedDates))
        } else {
            space.subdivisions.map { sub ->
                Scope(sub.id, sub.pricing, sub.scheduleOverride ?: space.schedule, space.schedule.closedDates + sub.scheduleOverride?.closedDates.orEmpty())
            }
        }
        var totalSlots = 0
        var rentedSlots = 0
        var totalHours = 0
        var rentedHours = 0
        for (scope in scopes) {
            val bookings = acceptedBookings.filter { holds(it, space.id, scope.subdivisionId) }
            for (offset in 0 until 7) {
                val date = IsoDate.addDays(today, offset) ?: continue
                val slots = if (scope.pricing.strategyType == RentalStrategyType.MONTHLY) {
                    listOfNotNull(monthlyDay(scope.pricing, scope.schedule, date, bookings))
                } else {
                    DateSlots.dayView(date, today, scope.pricing, scope.schedule, scope.closedDates, bookings).slots
                }
                for (slot in slots) {
                    val hours = (slot.endHour - slot.startHour).coerceAtLeast(0)
                    totalSlots++
                    totalHours += hours
                    if (slot.taken) {
                        rentedSlots++
                        rentedHours += hours
                    }
                }
            }
        }
        return Week(totalSlots, rentedSlots, totalHours, rentedHours)
    }

    /** One opening day of a monthly room: a single slot over its opening hours, taken while someone rents the room. */
    private fun monthlyDay(pricing: RentalPricingConfig, schedule: SpaceOperatingSchedule, date: String, bookings: List<BookingRequest>): DateSlots.Slot? {
        val config = pricing.monthly?.takeIf { it.rateUsd > 0.0 } ?: return null
        val day = IsoDate.parse(date) ?: return null
        val weekday = DateSlots.weekdayOf(date)
        val opens = weekday in schedule.operatingDays || (weekday == "Sun" && schedule.isSundayOperating)
        if (!opens || !DateSlots.monthOffered(config, day.year, day.monthNumber)) return null
        return DateSlots.Slot(
            key = "MONTH", startHour = hour(schedule.openingHour) ?: 0, endHour = hour(schedule.closingHour) ?: 24, shiftName = null,
            priceUsd = config.rateUsd, taken = bookings.any { DateSlots.occupiedOn(it, date).isNotEmpty() }
        )
    }

    /** The bookings whose term covers [today]: only they can make a room read "occupied" or "full" now. A later rental doesn't. */
    fun holdingToday(bookings: List<BookingRequest>, today: String = IsoDate.todayIso()): List<BookingRequest> =
        bookings.filter { BookingTerms.bookingCoversDate(it, today) }

    /** Whether a monthly room is rented out in this month or a coming one (a room that starts in March has a schedule in January). */
    fun monthlyOffered(pricing: RentalPricingConfig, today: String = IsoDate.todayIso()): Boolean {
        val config = pricing.monthly?.takeIf { pricing.strategyType == RentalStrategyType.MONTHLY && it.rateUsd > 0.0 } ?: return false
        val first = IsoDate.firstOfMonth(IsoDate.parse(today) ?: return false)
        return (0..MONTHS_AHEAD).any { ahead ->
            val month = IsoDate.plusMonths(first, ahead)
            DateSlots.monthOffered(config, month.year, month.monthNumber)
        }
    }
}
