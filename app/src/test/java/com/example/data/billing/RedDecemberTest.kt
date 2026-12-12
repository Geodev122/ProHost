package com.example.data.billing

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** Red December (owner, 1 Dec 2026): the in-app card and banner show only during December, in Beirut time. */
class RedDecemberTest {
    private fun beirut(y: Int, m: Int, d: Int, h: Int, min: Int = 0): Long =
        java.util.Calendar.getInstance(java.util.TimeZone.getTimeZone("Asia/Beirut")).apply {
            clear(); set(y, m - 1, d, h, min, 0)
        }.timeInMillis

    @Test
    fun liveOnlyThroughDecemberInBeirut() {
        assertFalse(RedDecember.isLive(beirut(2026, 11, 30, 23, 59)))
        assertTrue(RedDecember.isLive(beirut(2026, 12, 1, 0, 0) + 1_000))
        assertTrue(RedDecember.isLive(beirut(2026, 12, 31, 23, 0)))
        assertFalse(RedDecember.isLive(beirut(2027, 1, 1, 0, 1)))
    }

    @Test
    fun codeAndEligibility() {
        assertTrue(RedDecember.isCampaignCode(" reddecember "))
        assertFalse(RedDecember.isCampaignCode("PROHOST2026"))
        assertFalse(RedDecember.isCampaignCode(null))
        assertTrue(RedDecember.isEligible(null, planExpired = false))
        assertTrue(RedDecember.isEligible("single-yearly", planExpired = true))
        assertFalse(RedDecember.isEligible("pro-monthly1", planExpired = false))
        assertEquals("https://apps.apple.com/redeem?ctx=offercodes&id=6831983164&code=REDDECEMBER", RedDecember.APPLE_REDEEM_URL)
    }

    @Test
    fun playPromoParsesTheCampaignOffer() {
        val promo = PlayPromo.parse(
            "red-december", "single-yearly", listOf("promo", "code-reddecember", "ends-20261231"),
            listOf(PlayOfferText.Phase(0L, "USD", "Free", "P1Y", 1), PlayOfferText.Phase(44_990_000L, "USD", "\$44.99", "P1Y", 0))
        )
        assertEquals("REDDECEMBER", promo?.code)
        assertEquals(RedDecember.endsAtMillis, promo?.endsAtMillis)
        assertTrue(RedDecember.isCampaignCode(promo?.code))
    }
}
