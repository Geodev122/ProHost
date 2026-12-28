package com.example.data.billing

/**
 * Play offers tagged `promo` never show on the plan cards. The app has no promo card since Red December ended (31 Dec 2026):
 * the only tagged offers it uses are the sales agents' ones, shown once the account has an agent's code ([AgentOffer]).
 */
object PlayPromo {
    const val TAG = "promo"

    fun isPromoTagged(tags: List<String>): Boolean = tags.any { it.trim().equals(TAG, ignoreCase = true) }
}
