package com.example.ui.util

import kotlinx.datetime.TimeZone
import kotlinx.datetime.atStartOfDayIn
import platform.Foundation.*

/** Seconds between 1 January 1970 and 1 January 2001, NSDate's reference date. */
private const val REFERENCE_DATE_SECONDS = 978_307_200.0

/** NSDateFormatter reads the same patterns; null = the phone's locale, which carries the app's language (month names in Arabic). */
actual fun formatMillisDate(millis: Long, pattern: String, languageTag: String?): String {
    val formatter = NSDateFormatter()
    formatter.locale = if (languageTag == null) NSLocale.currentLocale else NSLocale(localeIdentifier = languageTag)
    // A phone set to another calendar must still show the year the store bills in.
    NSCalendar.calendarWithIdentifier(NSCalendarIdentifierGregorian)?.let { formatter.calendar = it }
    formatter.dateFormat = pattern
    return formatter.stringFromDate(NSDate(timeIntervalSinceReferenceDate = millis / 1000.0 - REFERENCE_DATE_SECONDS))
}

actual fun parseMillisDate(text: String, pattern: String, languageTag: String?): Long? =
    IsoDate.parse(text.take(10))?.atStartOfDayIn(TimeZone.currentSystemDefault())?.toEpochMilliseconds()
