package com.example.sales

import com.example.data.billing.AgentOffer
import com.example.data.billing.OfferChoice
import com.example.data.billing.PlayOffer
import com.example.data.billing.PlayOfferText
import com.example.data.billing.PlayProduct
import com.example.data.billing.PlayPromo
import com.example.data.sales.AgentCodeReply
import com.example.data.sales.AgentCodeState
import com.example.data.sales.AgentCodes
import com.example.data.sales.PendingAgentCode
import com.example.util.InMemoryKeyValueStore
import com.example.util.KeyValueStores
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

/** A sales agent's code in the app: one form however it arrives, kept until it is claimed, and the store offer it opens. */
class AgentCodesTest {
    private val store = InMemoryKeyValueStore()
    private val openBefore = KeyValueStores.open

    @Before fun setUp() { KeyValueStores.open = { store }; PendingAgentCode.clear() }
    @After fun tearDown() { PendingAgentCode.clear(); KeyValueStores.open = openBefore }

    @Test
    fun `typed, pasted or from the link is one form, as on the server`() {
        for (v in listOf("MAYA27", " maya 27 ", "Maya-27", "https://pro-host.tech/c/MAYA27", "pro-host.tech/c/maya27?x=1", "join me: https://pro-host.tech/c/MAYA27 now", "/c/MAYA27/")) {
            assertEquals(v, "MAYA27", AgentCodes.normalize(v))
        }
        for (v in listOf("", "MAYA", "27", "MAYA2", "REDDECEMBER", "a/b", "MAYA27<script>", null)) assertNull(v, AgentCodes.normalize(v))
    }

    @Test
    fun `Google Play's install referrer carries only an agent link's code`() {
        assertEquals("MAYA27", AgentCodes.fromInstallReferrer("utm_source=agent&utm_medium=referral&utm_campaign=MAYA27"))
        assertNull(AgentCodes.fromInstallReferrer("utm_source=google-play&utm_medium=organic"))
        assertNull(AgentCodes.fromInstallReferrer("utm_source=instagram&utm_campaign=LAUNCH2026"))
        assertNull(AgentCodes.fromInstallReferrer("utm_source=agent&utm_campaign=hello"))
        assertNull(AgentCodes.fromInstallReferrer(null))
    }

    @Test
    fun `a link's code is kept over a restart, then forgotten`() {
        PendingAgentCode.offer("not a code", 1_000L)
        assertNull(PendingAgentCode.code.value)
        PendingAgentCode.offer("maya27", 1_000L)
        assertEquals("MAYA27", store.getString("agent_code"))
        PendingAgentCode.restore(2_000L)
        assertEquals("MAYA27", PendingAgentCode.code.value)
        PendingAgentCode.restore(1_000L + 31L * 24 * 3600 * 1000)
        assertNull(PendingAgentCode.code.value)
    }

    private fun phase(micros: Long, text: String) = PlayOfferText.Phase(micros, "USD", text, "P1M", 1)
    private val product = PlayProduct("package_single_mrr", "", listOf(
        PlayOffer("single-monthly", null, emptyList(), "t0", listOf(phase(9_990_000, "$9.99"))),
        PlayOffer("single-monthly", "agent-first-month", listOf("promo", "agent-code"), "t1", listOf(phase(6_990_000, "$6.99"), phase(9_990_000, "$9.99"))),
    ))

    @Test
    fun `without a code the regular price shows and is charged`() {
        val shown = AgentOffer.reveal(listOf(product), active = false).single()
        assertFalse(PlayOfferText.summary(shown, "single-monthly")!!.hasOffer)
        assertEquals("$9.99", PlayOfferText.summary(shown, "single-monthly")!!.headline)
        assertEquals(OfferChoice.Preferred, AgentOffer.choiceFor(shown, "single-monthly"))
        assertFalse(AgentOffer.isOffered(shown))
        assertNull("never the promo card", PlayPromo.find(shown))
    }

    @Test
    fun `with a code the store's cheaper first period shows beside the struck-through price, and checkout uses that offer`() {
        val shown = AgentOffer.reveal(listOf(product), active = true).single()
        val s = PlayOfferText.summary(shown, "single-monthly")!!
        assertEquals("$6.99", s.headline)
        assertEquals("$9.99", s.original)
        assertEquals(30, s.discountPercent)
        assertEquals("first month", s.introSpan)
        assertEquals(OfferChoice.Specific("agent-first-month"), AgentOffer.choiceFor(shown, "single-monthly"))
        assertTrue(AgentOffer.isOffered(shown))
        assertNull(PlayPromo.find(shown))
        assertEquals("$9.99", PlayOfferText.regularPrice(shown, "single-monthly"))
    }

    @Test
    fun `an account the store refuses the offer keeps the regular price`() {
        val refused = AgentOffer.reveal(listOf(product.copy(offers = product.offers.take(1))), active = true).single()
        assertFalse(AgentOffer.isOffered(refused))
        assertEquals(OfferChoice.Preferred, AgentOffer.choiceFor(refused, "single-monthly"))
    }

    @Test
    fun `the server's answer, and the text for each outcome`() {
        val r = AgentCodeReply.from(mapOf("outcome" to "linked", "code" to "MAYA27", "label" to "Maya", "eligible" to true, "locked" to true))
        assertTrue(r.state.isActive)
        assertEquals(AgentCodeState.NONE, AgentCodeReply.from(null).state)
        assertNull(AgentCodeReply.errorText("linked"))
        assertNull(AgentCodeReply.errorText("already_linked"))
        assertEquals("agent_code_not_new", AgentCodeReply.errorText("not_new"))
        assertEquals("agent_code_locked", AgentCodeReply.errorText("locked"))
        assertEquals("agent_code_invalid", AgentCodeReply.errorText("invalid"))
        assertEquals("agent_code_try_again", AgentCodeReply.errorText(null))
    }
}
