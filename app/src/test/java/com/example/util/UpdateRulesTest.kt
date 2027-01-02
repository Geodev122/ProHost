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
