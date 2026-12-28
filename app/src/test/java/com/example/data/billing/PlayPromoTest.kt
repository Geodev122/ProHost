package com.example.data.billing

import com.example.data.billing.PlayOfferText.Phase
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PlayPromoTest {
    @Test
    fun `only the promo tag marks an offer`() {
        assertTrue(PlayPromo.isPromoTagged(listOf("x", " Promo ")))
        assertFalse(PlayPromo.isPromoTagged(listOf("promotion")))
    }

    /** Red December's Play offer stays ACTIVE until someone switches it off: the app must neither show nor charge it. */
    @Test
    fun `a promo offer left on in Play changes neither the price shown nor the checkout`() {
        val year = Phase(89_990_000L, "USD", "$89.99", "P1Y", 0)
        val product = PlayProduct(
            PlayCatalog.SINGLE_PRODUCT_ID, "", listOf(
                PlayOffer("single-yearly", null, emptyList(), "base", listOf(year)),
                PlayOffer("single-yearly", "red-december", listOf("promo", "code-reddecember", "ends-20261231"), "rd", listOf(Phase(0L, "USD", "Free", "P1Y", 1), year))
            )
        )
        for (codeActive in listOf(false, true)) {
            val shown = AgentOffer.reveal(listOf(product), codeActive).single()
            assertEquals("base", PlayOfferText.preferredOffer(shown, "single-yearly")?.offerToken)
            assertNull(PlayOfferText.trialLabel(shown, "single-yearly"))
            assertEquals(OfferChoice.Preferred, AgentOffer.choiceFor(shown, "single-yearly"))
        }
    }
}
