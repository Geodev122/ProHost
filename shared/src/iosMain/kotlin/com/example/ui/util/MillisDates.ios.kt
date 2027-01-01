package com.example.ui.util

import kotlinx.datetime.TimeZone
import kotlinx.datetime.atStartOfDayIn

actual fun formatMillisDate(millis: Long, pattern: String, languageTag: String?): String =
    IosDateFormats.instantText(millis, pattern, languageTag)

actual fun parseMillisDate(text: String, pattern: String, languageTag: String?): Long? =
    IsoDate.parse(text.take(10))?.atStartOfDayIn(TimeZone.currentSystemDefault())?.toEpochMilliseconds()
