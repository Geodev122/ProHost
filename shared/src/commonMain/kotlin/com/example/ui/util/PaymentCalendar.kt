package com.example.ui.util

import com.example.data.model.BookingRequest
import com.example.data.model.RentalFormulaType
import com.example.util.formatUsdCurrency
import kotlin.concurrent.Volatile

/**
 * Hands a booking's payment due dates to the user's own calendar (Android: the calendar app's insert screen; iPhone: Apple's
 * new-event sheet). The calendar's own reminders give localized, offline alerts — no calendar permission needed.
 * One copy for every platform since 3 Dec 2026 (was `app/.../PaymentCalendar.kt` + iOS `IosPaymentReminders`).
 */
object PaymentCalendar {

    /** When rent is due: one event, repeated monthly for multi-month leases. */
    data class PaymentSchedule(
        val firstDueUtcMillis: Long,
        val occurrences: Int,
        val amountPerPaymentUsd: Double,
        val isMonthly: Boolean
    )

    /**
     * Which failure means "no calendar app" (shown as a message); anything else is rethrown. Android sets
     * `ActivityNotFoundException` in ProHostApplication; iOS keeps the default (every failure).
     */
    @Volatile
    var isNoCalendarApp: (Throwable) -> Boolean = { true }

    fun scheduleFor(booking: BookingRequest): PaymentSchedule? {
        val start = parseIsoDateUtc(booking.startDate) ?: return null
        val months = booking.durationMonths.coerceAtLeast(1)
        val isMonthly = booking.formula.type == RentalFormulaType.FULL_MONTH && months > 1
        return if (isMonthly) {
            PaymentSchedule(start, months, booking.totalAmountUsd / months, isMonthly = true)
        } else {
            PaymentSchedule(start, 1, booking.totalAmountUsd, isMonthly = false)
        }
    }

    fun addPaymentReminders(booking: BookingRequest, bookingRef: String) {
        val schedule = scheduleFor(booking)
        if (schedule == null) {
            UiMessages.show(sharedText("calendar_no_start_date"), long = true)
            return
        }
        val money = formatUsdCurrency(schedule.amountPerPaymentUsd)
        val description = buildString {
            appendLine(sharedText("calendar_booking_line", bookingRef, booking.spaceTitle))
            if (schedule.isMonthly) {
                appendLine(sharedText("calendar_monthly_rent", money, schedule.occurrences))
            } else {
                appendLine(sharedText("calendar_payment_due", money))
            }
            booking.lastPriceChange?.takeIf { it.changedTotal }?.let { change ->
                appendLine(
                    if (change.effectiveFrom.isNotBlank()) {
                        sharedText("calendar_price_updated_from", formatUsdCurrency(change.oldTotal), formatUsdCurrency(change.newTotal), change.effectiveFrom)
                    } else {
                        sharedText("calendar_price_updated", formatUsdCurrency(change.oldTotal), formatUsdCurrency(change.newTotal))
                    }
                )
            }
            append(sharedText("calendar_pay_directly"))
        }
        try {
            // All-day events start at UTC midnight (Android CalendarContract requirement); a chooser lets people with several calendar apps pick theirs.
            PlatformActions.require().addCalendarEvent(
                chooserTitle = sharedText("calendar_add_reminders_to"),
                title = sharedText("calendar_rent_due_x", booking.spaceTitle),
                description = description,
                allDayStartUtcMillis = schedule.firstDueUtcMillis,
                allDayEndUtcMillis = schedule.firstDueUtcMillis + DAY_MILLIS,
                rrule = if (schedule.isMonthly) monthlyRule(schedule.firstDueUtcMillis, schedule.occurrences) else null
            )
        } catch (e: Exception) {
            if (!isNoCalendarApp(e)) throw e
            UiMessages.show(sharedText("calendar_no_app"), long = true)
        }
    }

    /**
     * "Every month, [occurrences] times" from the first due day. Calendars skip a month that doesn't have that day, so a rent from the
     * 31st had no reminder in February or April, and extra ones after it ended. When a month of the term is too short the day is
     * counted from the month's end: the 31st is the last day of every month; the 30th and 29th come on their day in 31-day months and
     * a day or two before it in shorter ones, never late and never skipped. (BYSETPOS would say it exactly, but Android's calendar
     * ignores it beside BYMONTHDAY and would show four reminders a month; the iPhone builds its own exact rule.)
     */
    fun monthlyRule(firstDueUtcMillis: Long, occurrences: Int): String {
        val first = IsoDate.dateFromUtcMillis(firstDueUtcMillis)
        val rule = "FREQ=MONTHLY;COUNT=$occurrences"
        val someMonthIsShorter = (1 until occurrences).any { IsoDate.plusMonths(first, it).dayOfMonth != first.dayOfMonth }
        return if (someMonthIsShorter) "$rule;BYMONTHDAY=${first.dayOfMonth - 32}" else rule
    }

    /**
     * UTC midnight of the date at the start of [date], like the strict `SimpleDateFormat("yyyy-MM-dd")` it replaces: the
     * leading `y-M-d` is read (text after it is ignored), an impossible date (month 13, 30 Feb) gives null.
     */
    fun parseIsoDateUtc(date: String): Long? {
        if (date.isBlank()) return null
        val m = LEADING_DATE.find(date) ?: return null
        val (y, mo, d) = m.destructured
        val day = IsoDate.dateOrNull(y.toInt(), mo.toInt(), d.toInt()) ?: return null
        return IsoDate.startOfDayUtcMillis(day)
    }

    private val LEADING_DATE = Regex("^(\\d{1,4})-(\\d{1,2})-(\\d{1,2})")
    private const val DAY_MILLIS = 24L * 60 * 60 * 1000
}
