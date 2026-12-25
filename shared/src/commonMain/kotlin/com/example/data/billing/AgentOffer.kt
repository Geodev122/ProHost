package com.example.data.billing

/**
 * The store's new-customer offer that needs an agent code ([com.example.data.sales.AgentCodes]). On Google Play it is the offer tagged
 * `promo` + `agent-code` (Maintenance `agentoffers`); on the App Store it is the plan's introductory offer, which [AppleCatalog] tags the
 * same way. Without an active code the `promo` tag keeps it off the plan cards (older app versions included); with one, [reveal] lets
 * the plan cards, the terms and the checkout treat it like any other offer. Prices come only from the store.
 */
object AgentOffer {
    const val TAG = "agent-code"
    val TAGS = listOf(PlayPromo.TAG, TAG)

    fun isTagged(tags: List<String>): Boolean = tags.any { it.trim().equals(TAG, ignoreCase = true) }

    /** The products as the Premium page reads them: with [active], the agent offers lose the tag that hides them. */
    fun reveal(products: List<PlayProduct>, active: Boolean): List<PlayProduct> =
        if (!active) products
        else products.map { p ->
            p.copy(offers = p.offers.map { o ->
                if (!isTagged(o.offerTags)) o
                else o.copy(offerTags = o.offerTags.filterNot { it.trim().equals(PlayPromo.TAG, ignoreCase = true) })
            })
        }

    /** The checkout's offer for [basePlanId] in a [reveal]ed product: exactly the one the plan card shows. */
    fun choiceFor(details: PlayProduct?, basePlanId: String): OfferChoice {
        val offer = PlayOfferText.preferredOffer(details, basePlanId)
        val id = offer?.offerId
        return if (id != null && isTagged(offer.offerTags)) OfferChoice.Specific(id) else OfferChoice.Preferred
    }

    /** Whether the store gives this account an agent offer on any plan of [details] (in a [reveal]ed product). */
    fun isOffered(details: PlayProduct?): Boolean =
        PlayOfferText.basePlans(details).any { choiceFor(details, it) is OfferChoice.Specific }
}
