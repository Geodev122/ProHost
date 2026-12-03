package com.example.ui.util

import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone
import org.junit.Assert.assertEquals
import org.junit.Test

/** The shared PaymentCalendar date reading equals the strict SimpleDateFormat("yyyy-MM-dd", UTC) it replaced (3 Dec 2026). */
class PaymentCalendarDateTest {

    private fun legacy(date: String): Long? {
        if (date.isBlank()) return null
        return runCatching {
            SimpleDateFormat("yyyy-MM-dd", Locale.US).apply {
                timeZone = TimeZone.getTimeZone("UTC")
                isLenient = false
            }.parse(date)?.time
        }.getOrNull()
    }

    @Test
    fun sameAsTheOldParser() {
        val cases = listOf(
            "2026-12-03", "2026-01-31", "2028-02-29", "2026-02-29", "2026-13-01", "2026-00-10", "2026-04-31",
            "2026-1-5", "2026-12-03T10:00:00Z", "2026-12-03 extra", "", " ", "03/12/2026", "abc", "2026-12",
        )
        for (c in cases) assertEquals(c, legacy(c), PaymentCalendar.parseIsoDateUtc(c))
    }

    @Test
    fun usdTextIsTheUsCurrencyFormat() {
        for (v in listOf(0.0, 1.5, 1234.5, 99.999, 1_000_000.0)) {
            assertEquals(java.text.NumberFormat.getCurrencyInstance(Locale.US).format(v), com.example.util.formatUsdCurrency(v))
        }
    }
}
