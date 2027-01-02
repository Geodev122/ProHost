package com.example.ui.util

import com.example.data.model.BookingRequest
import com.example.data.model.BookingRequestStatus

/**
 * A host's finished and cancelled bookings (owner, 2 Jan 2027: "concise, with filters, tidy, not cluttered"), as pure functions over the
 * bookings (PastBookingsTest). A booking replaced by an accepted change of itself is not one of them: the change is the booking.
 */
object PastBookings {
    enum class Filter(val textKey: String) {
        ALL("past_filter_all"), FINISHED("past_filter_finished"), UNPAID("past_filter_unpaid"), CANCELLED("past_filter_cancelled")
    }

    /** One month of the list, newest first. [month] is 1..12; 0 when the bookings carry no date at all. */
    data class Month(val year: Int, val month: Int, val bookings: List<BookingRequest>)

    fun isPast(b: BookingRequest, today: String = IsoDate.todayIso()): Boolean = when (b.status) {
        BookingRequestStatus.ACCEPTED -> BookingTerms.hasEnded(b, today)
        BookingRequestStatus.CANCELLED -> true
        else -> false
    }

    private fun past(all: List<BookingRequest>, today: String): List<BookingRequest> {
        val replaced = all.filter { it.status == BookingRequestStatus.ACCEPTED || it.status == BookingRequestStatus.CANCELLED }.mapNotNull { it.replacesBookingId }.toSet()
        return all.filter { isPast(it, today) && !(it.status == BookingRequestStatus.CANCELLED && it.id in replaced) }
    }

    private fun lastDay(b: BookingRequest): String = BookingTerms.bookingTerm(b)?.second?.let { IsoDate.addDays(it, -1) }.orEmpty()

    fun matches(b: BookingRequest, filter: Filter): Boolean = when (filter) {
        Filter.ALL -> true
        Filter.FINISHED -> b.status == BookingRequestStatus.ACCEPTED
        Filter.UNPAID -> b.status == BookingRequestStatus.ACCEPTED && !b.paymentAcknowledgedByHost
        Filter.CANCELLED -> b.status == BookingRequestStatus.CANCELLED
    }

    /** The past bookings that pass [filter] and belong to [spaceId] (null = every place), latest day first. */
    fun list(all: List<BookingRequest>, filter: Filter = Filter.ALL, spaceId: String? = null, today: String = IsoDate.todayIso()): List<BookingRequest> =
        past(all, today).filter { matches(it, filter) && (spaceId == null || it.spaceId == spaceId) }
            .sortedWith(compareByDescending<BookingRequest> { lastDay(it) }.thenByDescending { it.createdAt })

    /** [bookings] (already in order) under their months. */
    fun byMonth(bookings: List<BookingRequest>): List<Month> = bookings
        .groupBy { lastDay(it).take(7) }
        .map { (key, list) -> Month(key.take(4).toIntOrNull() ?: 0, key.drop(5).toIntOrNull() ?: 0, list) }

    /** The places these bookings belong to, by id, as the filter lists them. */
    fun places(all: List<BookingRequest>, today: String = IsoDate.todayIso()): List<Pair<String, String>> =
        past(all, today).distinctBy { it.spaceId }.map { it.spaceId to it.spaceTitle }.sortedBy { it.second }
}
