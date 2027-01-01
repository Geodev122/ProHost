package com.example.ui.util

/** A moment as a date with the month's name in the app language, in the device's time zone ("Jan 5, 2027"; Arabic puts the day first). */
object AppDates {
    fun date(millis: Long): String =
        if (AppLanguage.current() == "ar") formatMillisDate(millis, "d MMM yyyy") else formatMillisDate(millis, "MMM d, yyyy", "en-US")

    fun dateTime(millis: Long): String =
        if (AppLanguage.current() == "ar") formatMillisDate(millis, "d MMM yyyy · HH:mm") else IsoDate.usShortDateTime(millis)
}
