package com.example.ui.util

private val MONTHS = listOf("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")

/** Short month name in the app's language, for a month number 1..12 as the monthly prices store it ("" for anything else). */
fun monthName(month: Int): String = MONTHS.getOrNull(month - 1)?.let { localizedLabel(it) }.orEmpty()

/** "Jan 2027" in the app's language. */
fun monthYear(month: Int, year: Int): String = "${monthName(month)} $year"
