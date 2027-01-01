package com.example.data.billing

import com.example.data.billing.PlayCatalog.PlanKind.MONTHLY
import com.example.data.billing.PlayCatalog.PlanKind.YEARLY
import com.example.data.billing.PlayCatalog.PlanTier.SINGLE
import com.example.data.billing.PlayCatalog.PlanTier.UNLIMITED
import com.example.data.billing.PlanSwitchTiming.AT_RENEWAL
import com.example.data.billing.PlanSwitchTiming.FULL_PRICE_NOW
import com.example.data.billing.PlanSwitchTiming.REFUNDED_NOW
import com.example.data.billing.PlanSwitchTiming.TIME_CREDITED_NOW
import org.junit.Assert.assertEquals
import org.junit.Test

/** What a plan switch charges and when: the checkout and the sentence under the button read this one rule. */
class PlanSwitchTest {
    private fun play(fromTier: PlayCatalog.PlanTier, from: PlayCatalog.PlanKind, toTier: PlayCatalog.PlanTier, to: PlayCatalog.PlanKind) =
        PlanSwitch.timing(fromTier, from, toTier, to, AppStoreKind.GOOGLE_PLAY)

    private fun apple(fromTier: PlayCatalog.PlanTier, from: PlayCatalog.PlanKind, toTier: PlayCatalog.PlanTier, to: PlayCatalog.PlanKind) =
        PlanSwitch.timing(fromTier, from, toTier, to, AppStoreKind.APP_STORE)

    @Test
    fun `Google Play - the tier decides before the period`() {
        for (tier in PlayCatalog.PlanTier.entries) {
            assertEquals(FULL_PRICE_NOW, play(tier, MONTHLY, tier, YEARLY))
            assertEquals(AT_RENEWAL, play(tier, YEARLY, tier, MONTHLY))
        }
        // Down to 1 listing always waits, the yearly one too; up to Unlimited never does.
        for (from in PlayCatalog.PlanKind.entries) {
            assertEquals(AT_RENEWAL, play(UNLIMITED, from, SINGLE, MONTHLY))
            assertEquals(AT_RENEWAL, play(UNLIMITED, from, SINGLE, YEARLY))
            assertEquals(TIME_CREDITED_NOW, play(SINGLE, from, UNLIMITED, MONTHLY))
            assertEquals(FULL_PRICE_NOW, play(SINGLE, from, UNLIMITED, YEARLY))
        }
    }

    @Test
    fun `App Store - a move up applies now with a refund, a move down waits`() {
        // ios/store/metadata.json: Unlimited yearly 1, Unlimited monthly 2, 1 listing yearly 3, 1 listing monthly 4.
        val ranked = listOf(UNLIMITED to YEARLY, UNLIMITED to MONTHLY, SINGLE to YEARLY, SINGLE to MONTHLY)
        for ((i, from) in ranked.withIndex()) for ((j, to) in ranked.withIndex()) {
            if (i == j) continue
            assertEquals("$from -> $to", if (j < i) REFUNDED_NOW else AT_RENEWAL, apple(from.first, from.second, to.first, to.second))
        }
    }
}
