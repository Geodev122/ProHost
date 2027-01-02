package com.example.util

import com.example.ui.components.legalUrlInLanguage
import org.junit.Assert.assertEquals
import org.junit.Test

/** When iPhone's update window shows: only for a version the store really has and this phone can run. */
class UpdateRulesTest {
    @Test fun `newer is counted by number, not by letter`() {
        for ((store, mine, newer) in listOf(
            Triple("1.0.10", "1.0.9", true), Triple("1.1", "1.0.9", true), Triple("2", "1.9.9", true), Triple("1.0.1", "1.0", true),
            Triple("1.0.9", "1.0.10", false), Triple("1.0.7", "1.0.7", false), Triple("1.0", "1.0.0", false),
            Triple(null, "1.0", false), Triple("", "1.0", false), Triple("1.0.8 beta", "1.0", false), Triple("2.0", "", false)
        )) assertEquals("$store over $mine", newer, UpdateRules.isNewer(store, mine))
    }

    @Test fun `a phone too old for the new version is not stopped`() {
        assertEquals(false, UpdateRules.runsHere("17.0", "16.4"))
        assertEquals(true, UpdateRules.runsHere("16.0", "16.4"))
        assertEquals(true, UpdateRules.runsHere(null, "16.4"))
    }

    @Test fun `iPhone waits 24 hours after Apple's release date, and without a date shows nothing`() {
        val released = "2027-01-10T08:00:00Z"
        val at = java.time.Instant.parse(released).toEpochMilli()
        val day = 24 * 60 * 60 * 1000L
        fun means(date: String?, now: Long, store: String? = "1.0.8", system: String? = "16.0") =
            UpdateRules.fromAppStore(store, system, date, installed = "1.0.7", thisSystem = "17.2", nowMillis = now)
        assertEquals(UpdateState.IDLE, means(released, at))
        assertEquals(UpdateState.IDLE, means(released, at + day - 1))
        assertEquals(UpdateState.REQUIRED, means(released, at + day))
        assertEquals(UpdateState.REQUIRED, means(released, at + 30 * day))
        for (date in listOf(null, "", "soon")) assertEquals("date: $date", UpdateState.IDLE, means(date, at + 30 * day))
        assertEquals(UpdateState.UP_TO_DATE, means(released, at + 30 * day, store = "1.0.7"))
        assertEquals(UpdateState.UP_TO_DATE, means(released, at + 30 * day, system = "18.0"))
        assertEquals(UpdateState.FAILED, means(null, at, store = null))
    }

    @Test fun `the app asks again only after a while away`() {
        assertEquals(false, UpdateRules.dueOnReturn(0, 99_999_999))
        assertEquals(false, UpdateRules.dueOnReturn(1_000, 1_000 + UpdateRules.AWAY_MILLIS - 1))
        assertEquals(true, UpdateRules.dueOnReturn(1_000, 1_000 + UpdateRules.AWAY_MILLIS))
    }

    @Test fun `a legal page opens in the app's language`() {
        assertEquals("https://x.test/t.html?alt=media&token=1#arabic", legalUrlInLanguage("https://x.test/t.html?alt=media&token=1", "ar-LB"))
        assertEquals("https://x.test/t.html#english", legalUrlInLanguage("https://x.test/t.html#arabic", "en"))
    }
}
