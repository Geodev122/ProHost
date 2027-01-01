package com.example.ui.util

import com.example.data.model.BookingRequest
import com.example.data.model.BookingRequestStatus
import com.example.data.model.RentalFormulaType
import com.example.data.model.SpaceOperatingSchedule
import kotlin.math.roundToInt
import kotlinx.datetime.LocalDate

/** The numbers a host's pages show about requests and rentals, as pure functions over the bookings (`HostStatsTest`). */
object HostStats {
    /** Accepted rentals whose term isn't over yet: nothing marks a finished booking, so its dates decide. */
    fun running(bookings: List<BookingRequest>, today: String = IsoDate.todayIso()): List<BookingRequest> =
        bookings.filter { it.status == BookingRequestStatus.ACCEPTED && !BookingTerms.hasEnded(it, today) }

    /** Finished rentals the host hasn't marked as paid: the rent can still be due after the last day. */
    fun endedUnpaid(bookings: List<BookingRequest>, today: String = IsoDate.todayIso()): List<BookingRequest> =
        bookings.filter { it.status == BookingRequestStatus.ACCEPTED && !it.paymentAcknowledgedByHost && BookingTerms.hasEnded(it, today) }

    /** Requests the host's tabs show; a cancelled one is on none of them, so no total counts it. */
    fun shownRequests(requests: List<BookingRequest>): Int = requests.count { it.status != BookingRequestStatus.CANCELLED }

    /** When an accepted booking was confirmed (older ones have no review time: when it was sent). */
    fun confirmedAt(booking: BookingRequest): Long = booking.reviewedAt ?: booking.createdAt

    /** [count] as a share of [total], in whole percent. */
    fun sharePercent(count: Int, total: Int): Int = if (total <= 0) 0 else (count * 100.0 / total).roundToInt()

    /**
     * Hours the [accepted] bookings of one listing really take in the 7 days from [today], from their booked times
     * ([DateSlots.occupiedOn]). A monthly rental takes the opening hours of every operating day of its term.
     */
    fun rentedHoursNextWeek(accepted: List<BookingRequest>, schedule: SpaceOperatingSchedule, today: LocalDate = IsoDate.todayDate()): Int {
        val open = schedule.openingHour.substringBefore(":").toIntOrNull() ?: 8
        val close = schedule.closingHour.substringBefore(":").toIntOrNull() ?: 20
        var hours = 0
        var date = today
        repeat(7) {
            val iso = date.toString()
            val operates = IsoDate.dayAbbreviation(date) in schedule.operatingDays
            for (booking in accepted) {
                for ((from, to) in DateSlots.occupiedOn(booking, iso)) {
                    val taken = if (booking.formula.type != RentalFormulaType.FULL_MONTH) to - from else if (operates) close - open else 0
                    hours += taken.coerceAtLeast(0)
                }
            }
            date = IsoDate.nextDay(date)
        }
        return hours
    }
}
