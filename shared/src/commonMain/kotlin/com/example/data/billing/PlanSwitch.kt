package com.example.data.billing

/** What switching an existing subscription does to the money, in each store's own way. */
enum class PlanSwitchTiming {
    /** Google Play: the new price is charged in full now and the unused time is added to the new plan. */
    FULL_PRICE_NOW,
    /** Google Play: the new plan starts now and the unused time is turned into time on it. */
    TIME_CREDITED_NOW,
    /** App Store upgrade: the new price is charged now and Apple refunds the unused part. */
    REFUNDED_NOW,
    /** The current plan runs to its renewal date, then the new one starts. */
    AT_RENEWAL
}

/**
 * The one rule for plan switches: Android's checkout picks Google Play's replacement mode from it and the Premium page words the
 * terms from it, so what is written is what is charged. The tier decides first, then the period (docs/claude/billing.md).
 */
object PlanSwitch {
    fun timing(
        fromTier: PlayCatalog.PlanTier,
        fromKind: PlayCatalog.PlanKind?,
        toTier: PlayCatalog.PlanTier,
        toKind: PlayCatalog.PlanKind?,
        store: AppStoreKind = StoreBrand.current
    ): PlanSwitchTiming = when {
        store == AppStoreKind.APP_STORE ->
            // Apple ranks the group's products: a move up applies now, a move down at the renewal date.
            if (appStoreLevel(toTier, toKind) < appStoreLevel(fromTier, fromKind)) PlanSwitchTiming.REFUNDED_NOW else PlanSwitchTiming.AT_RENEWAL
        fromTier == PlayCatalog.PlanTier.UNLIMITED && toTier == PlayCatalog.PlanTier.SINGLE -> PlanSwitchTiming.AT_RENEWAL
        toKind == PlayCatalog.PlanKind.YEARLY -> PlanSwitchTiming.FULL_PRICE_NOW
        fromTier == PlayCatalog.PlanTier.SINGLE && toTier == PlayCatalog.PlanTier.UNLIMITED -> PlanSwitchTiming.TIME_CREDITED_NOW
        else -> PlanSwitchTiming.AT_RENEWAL
    }

    /** The `groupLevel` of each App Store product in `ios/store/metadata.json` (1 = highest). */
    private fun appStoreLevel(tier: PlayCatalog.PlanTier, kind: PlayCatalog.PlanKind?): Int =
        (if (tier == PlayCatalog.PlanTier.UNLIMITED) 1 else 3) + (if (kind == PlayCatalog.PlanKind.YEARLY) 0 else 1)
}
