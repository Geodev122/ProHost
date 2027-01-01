package com.example.ui.util

import kotlinx.datetime.DateTimeUnit
import kotlinx.datetime.DayOfWeek
import kotlinx.datetime.Instant
import kotlinx.datetime.LocalDate
import kotlinx.datetime.LocalDateTime
import kotlinx.datetime.TimeZone
import kotlinx.datetime.daysUntil
import kotlinx.datetime.isoDayNumber
import kotlinx.datetime.offsetAt
import kotlinx.datetime.plus
import kotlinx.datetime.atStartOfDayIn
import kotlinx.datetime.atTime
import kotlinx.datetime.toInstant
import kotlinx.datetime.toLocalDateTime
import kotlin.time.Duration.Companion.hours

/**
 * Calendar-date arithmetic on ISO `yyyy-MM-dd` strings with no `java.util.Calendar` / `SimpleDateFormat`, so it can live in shared (commonMain)
 * code. Same rules the app always used: adding months clamps to the last day of the target month (2026-01-31 + 1 month = 2026-02-28, like
 * `Calendar.add(MONTH)` and, since 8 Nov 2026, `functions/src/bookings/bookingTerms.ts`); "today" is the device's local date.
 * Malformed input returns null (the old lenient `SimpleDateFormat` would roll `2026-02-30` into March; the app only ever stores valid ISO dates).
 * `IsoDateEquivalenceTest` proves equality with the old Calendar code for every day of 2024-2031.
 */
object IsoDate {
    private val US_SHORT_MONTHS = listOf("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")

    /** What SimpleDateFormat("MMM d, yyyy", Locale.US) printed for [millis] in the device time zone ("Nov 21, 2026"). */
    fun usShortDate(millis: Long): String {
        val d = Instant.fromEpochMilliseconds(millis).toLocalDateTime(TimeZone.currentSystemDefault()).date
        return "${US_SHORT_MONTHS[d.monthNumber - 1]} ${d.dayOfMonth}, ${d.year}"
    }

    /** What SimpleDateFormat("MMM d, yyyy · HH:mm", Locale.US) printed for [millis] in the device time zone ("Nov 21, 2026 · 09:05"). */
    fun usShortDateTime(millis: Long): String {
        val t = Instant.fromEpochMilliseconds(millis).toLocalDateTime(TimeZone.currentSystemDefault())
        val hh = t.hour.toString().padStart(2, '0')
        val mm = t.minute.toString().padStart(2, '0')
        return "${US_SHORT_MONTHS[t.monthNumber - 1]} ${t.dayOfMonth}, ${t.year} · $hh:$mm"
    }

    fun parse(iso: String): LocalDate? = try {
        LocalDate.parse(iso)
    } catch (e: IllegalArgumentException) {
        null
    }

    val WEEKDAY_ABBREVIATIONS: Set<String> = setOf("Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat")

    fun plusMonths(date: LocalDate, months: Int): LocalDate = date.plus(months, DateTimeUnit.MONTH)

    fun nextDay(date: LocalDate): LocalDate = date.plus(1, DateTimeUnit.DAY)

    fun addDays(iso: String, days: Int): String? = parse(iso)?.plus(days, DateTimeUnit.DAY)?.toString()

    fun addMonths(iso: String, months: Int): String? = parse(iso)?.plus(months, DateTimeUnit.MONTH)?.toString()

    /** Calendar days from [today] to [iso] (0 = today, 1 = tomorrow, negative = past); null when it isn't a date. */
    fun daysFromToday(iso: String, today: LocalDate = todayDate()): Int? = parse(iso.take(10))?.let { today.daysUntil(it) }

    /** The device's local date today, as `yyyy-MM-dd`. */
    fun todayIso(): String = todayDate().toString()

    fun todayDate(): LocalDate = Instant.fromEpochMilliseconds(com.example.util.nowMillis()).toLocalDateTime(TimeZone.currentSystemDefault()).date

    /** `Mon`, `Tue`, ... (English, as stored in slot day keys), the same text `SimpleDateFormat("EEE", Locale.US)` printed. */
    fun dayAbbreviation(date: LocalDate): String = when (date.dayOfWeek) {
        DayOfWeek.MONDAY -> "Mon"
        DayOfWeek.TUESDAY -> "Tue"
        DayOfWeek.WEDNESDAY -> "Wed"
        DayOfWeek.THURSDAY -> "Thu"
        DayOfWeek.FRIDAY -> "Fri"
        DayOfWeek.SATURDAY -> "Sat"
        DayOfWeek.SUNDAY -> "Sun"
    }

    // --- UTC helpers (server-style dates: price changes, save statistics) ---

    /** Today's date in UTC, `yyyy-MM-dd`. */
    fun todayUtcIso(): String = Instant.fromEpochMilliseconds(com.example.util.nowMillis()).toLocalDateTime(TimeZone.UTC).date.toString()

    /** 0 = Sunday ... 6 = Saturday. */
    fun weekdaySunday0(date: LocalDate): Int = date.dayOfWeek.isoDayNumber % 7

    fun plusDays(date: LocalDate, days: Int): LocalDate = date.plus(days, DateTimeUnit.DAY)

    /** The 1st of the month after [date]'s month. */
    fun firstOfNextMonth(date: LocalDate): LocalDate = LocalDate(date.year, date.monthNumber, 1).plus(1, DateTimeUnit.MONTH)

    /** `yyyyMM` of [ms] in UTC, [monthsBack] whole months earlier (the server's `favoritesByMonth` key). */
    fun monthKeyUtc(ms: Long, monthsBack: Int = 0): String {
        val d = Instant.fromEpochMilliseconds(ms).toLocalDateTime(TimeZone.UTC).date
        val index = d.year * 12 + (d.monthNumber - 1) - monthsBack
        return index.floorDiv(12).toString().padStart(4, '0') + (index.mod(12) + 1).toString().padStart(2, '0')
    }

    /** The UTC date of [utcMillis] (what the Material date picker's UTC-midnight millis stand for). */
    fun dateFromUtcMillis(utcMillis: Long): LocalDate = Instant.fromEpochMilliseconds(utcMillis).toLocalDateTime(TimeZone.UTC).date

    /** Today's date in UTC. */
    fun todayUtcDate(): LocalDate = Instant.fromEpochMilliseconds(com.example.util.nowMillis()).toLocalDateTime(TimeZone.UTC).date

    /** Midnight UTC at the start of [date], in epoch millis (the date picker's value for that day). */
    fun startOfDayUtcMillis(date: LocalDate): Long = date.atStartOfDayIn(TimeZone.UTC).toEpochMilliseconds()

    /** The date for year/month/day, or null when it does not exist (month 13, Feb 30 ...). */
    fun dateOrNull(year: Int, month: Int, day: Int): LocalDate? = try {
        LocalDate(year, month, day)
    } catch (e: IllegalArgumentException) {
        null
    }

    // --- local wall-clock time -> instant, resolved exactly like java.util.Calendar did (see MonthBoundariesEquivalenceTest) ---

    /**
     * Epoch millis of [dateTime] in [zone]. A wall-clock time inside a clock-change GAP moves forward by the gap, and a REPEATED time (clocks going
     * back) takes the LATER occurrence: both exactly what `java.util.Calendar` has always done, whereas plain java.time / kotlinx-datetime take the
     * EARLIER occurrence (the billing dates were not ported for that reason; here the rule is reproduced explicitly and proven in every JDK zone).
     */
    fun localMillis(dateTime: LocalDateTime, zone: TimeZone = TimeZone.currentSystemDefault()): Long {
        val first = dateTime.toInstant(zone)
        val laterOffset = zone.offsetAt(first + 2.hours)
        val later = dateTime.toInstant(laterOffset)
        val repeated = later > first && later.toLocalDateTime(zone) == dateTime
        return (if (repeated) later else first).toEpochMilliseconds()
    }

    /** Epoch millis of local midnight at the start of [date] in [zone] (Calendar rules, see [localMillis]). */
    fun startOfLocalDayMillis(date: LocalDate, zone: TimeZone = TimeZone.currentSystemDefault()): Long = localMillis(date.atTime(0, 0), zone)

    /** The local date of [epochMillis] in [zone]. */
    fun localDateOf(epochMillis: Long, zone: TimeZone = TimeZone.currentSystemDefault()): LocalDate =
        Instant.fromEpochMilliseconds(epochMillis).toLocalDateTime(zone).date

    /** "yyyy-MM-dd HH:mm:ss" of [epochMillis] in [zone], exactly like `SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US)` (CSV exports). */
    fun localDateTimeText(epochMillis: Long, zone: TimeZone = TimeZone.currentSystemDefault()): String {
        val t = Instant.fromEpochMilliseconds(epochMillis).toLocalDateTime(zone)
        fun two(n: Int) = n.toString().padStart(2, '0')
        return "${t.year.toString().padStart(4, '0')}-${two(t.monthNumber)}-${two(t.dayOfMonth)} ${two(t.hour)}:${two(t.minute)}:${two(t.second)}"
    }

    fun firstOfMonth(date: LocalDate): LocalDate = LocalDate(date.year, date.monthNumber, 1)

    /** Number of days in [date]'s month (java.time `lengthOfMonth()`). */
    fun daysInMonth(date: LocalDate): Int = firstOfNextMonth(date).plus(-1, DateTimeUnit.DAY).dayOfMonth

    /** The hour of the local clock now (java.time `LocalTime.now().hour`). */
    fun nowHour(): Int = Instant.fromEpochMilliseconds(com.example.util.nowMillis()).toLocalDateTime(TimeZone.currentSystemDefault()).hour
}
