package com.example.ui.util

import kotlinx.datetime.LocalDate
import platform.Foundation.*
import kotlin.concurrent.Volatile

/**
 * Dates with month and day names on iPhone, with the patterns Android uses ("EEE d MMM", "LLLL yyyy"): always the Gregorian
 * calendar (whatever the phone's own one is) and the digits the rest of the app shows.
 */
internal object IosDateFormats {
    /** Creating an NSDateFormatter is slow and the booking calendar asks for dozens; a formatter itself is safe from any thread. */
    @Volatile
    private var formatters: Map<String, NSDateFormatter> = emptyMap()

    fun install() {
        LocaleDates.format = ::dateText
        LocaleDates.weekdayShort = { isoDay, tag -> dateText(LocalDate(2024, 1, isoDay), "EEE", tag) } // 1 January 2024 was a Monday
        DateLabels.format = { date -> dateText(date, "EEE d MMM", AppLanguage.current()) }
    }

    /** [date] written at noon UTC and read in UTC, so no clock change can move it to another day. */
    private fun dateText(date: LocalDate, pattern: String, languageTag: String): String {
        val noon = date.toEpochDays() * 86_400.0 + 43_200.0
        return formatter(pattern, languageTag, utc = true).stringFromDate(NSDate.dateWithTimeIntervalSince1970(noon))
    }

    /** The instant [millis] in the phone's time zone. */
    fun instantText(millis: Long, pattern: String, languageTag: String?): String =
        formatter(pattern, languageTag ?: AppLanguage.current(), utc = false)
            .stringFromDate(NSDate.dateWithTimeIntervalSince1970(millis / 1000.0))

    private fun formatter(pattern: String, languageTag: String, utc: Boolean): NSDateFormatter {
        val zone = if (utc) NSTimeZone.timeZoneForSecondsFromGMT(0) else NSTimeZone.localTimeZone
        val key = "$pattern|$languageTag|${zone.name}"
        formatters[key]?.let { return it }
        val made = NSDateFormatter()
        made.locale = NSLocale(localeIdentifier = localeId(languageTag))
        made.calendar = NSCalendar.calendarWithIdentifier(NSCalendarIdentifierGregorian) ?: NSCalendar.currentCalendar
        made.timeZone = zone
        made.dateFormat = pattern
        formatters = formatters + (key to made)
        return made
    }

    /** The phone's own variant of the language when it is the app's (ar-LB has its own month names, as on Android). */
    private fun localeId(languageTag: String): String {
        val preferred = NSLocale.preferredLanguages.firstOrNull() as? String
        val tag = if (preferred != null && preferred.substringBefore('-') == languageTag) preferred else languageTag.ifBlank { "en" }
        return tag.replace('-', '_') + "@numbers=latn"
    }
}
