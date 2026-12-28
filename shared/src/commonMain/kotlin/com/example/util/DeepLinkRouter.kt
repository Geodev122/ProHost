package com.example.util

/**
 * Where an incoming link sends the app. Pure (no Android `Uri`, no iOS `URL`): each platform splits the link into its
 * parts and applies the [Route]. The cases live in tests/vectors/deep-links.json so Android and iOS route identically.
 *
 *  - https://pro-host.tech/listing/{spaceId}?room={roomId}  → listing page ([ListingDeepLink])
 *  - https://pro-host.tech/join/{token}                      → a sales agent's WhatsApp join link: the token waits in
 *                                                               [com.example.data.sales.PendingJoinLink] until the person is registered
 *  - https://pro-host.tech/c/{CODE}                          → Premium with a sales agent's code
 *                                                               ([com.example.data.sales.PendingAgentCode])
 *  - prohost://c/{CODE}                                     → the same, from the link page's "Open ProHost" button: a link opened inside
 *                                                               Instagram, Facebook or TikTok shows the page and never opens the app itself
 *  - prohost://verify-email/success                         → "email verified" return
 *  - prohost://redeem?code=XXXX                             → Premium (old promo links; the app has no code sheet)
 *  - prohost://{owner_subscriptions|profile|owner_hub|my_bookings|discovery} → that tab
 */
object DeepLinkRouter {
    data class Link(val scheme: String?, val host: String?, val path: String?, val room: String? = null, val code: String? = null)

    data class Route(
        /** Analytics `deep_link_open` source; never contains ids or tokens. */
        val source: String,
        /** Analytics target: "space_details" for a share link, otherwise the link's host. */
        val analyticsTarget: String?,
        /** Tab to open, or null to leave the current target alone. */
        val tab: String? = null,
        val listing: ListingDeepLink.Target? = null,
        val emailVerified: Boolean = false,
        /** True for an old promo link; nothing reads [promoCode] since the redeem sheet went with Red December. */
        val isRedeem: Boolean = false,
        val promoCode: String? = null,
        /** A sales agent's join token (pro-host.tech/join/{token}); null when absent or malformed. Never logged. */
        val joinToken: String? = null,
        /** A sales agent's personal code (pro-host.tech/c/{CODE} or prohost://c/{CODE}); null when absent or malformed. */
        val agentCode: String? = null,
    )

    fun route(link: Link): Route {
        val isProhost = link.scheme == "prohost"
        val isShare = link.host == "pro-host.tech" && link.path?.startsWith("/listing/") == true
        val isJoin = link.scheme == "https" && link.host == "pro-host.tech" && link.path?.startsWith("/join/") == true
        val isAgentPage = link.scheme == "https" && link.host == "pro-host.tech" && link.path?.startsWith("/c/") == true
        val isAgentCode = isAgentPage || (isProhost && link.host == "c")
        val agentCode = if (isAgentCode) com.example.data.sales.AgentCodes.normalize(if (isAgentPage) link.path else link.path?.trim('/')) else null
        val source = when {
            isShare -> "share_link"
            isJoin -> "join_link"
            isAgentCode -> "agent_code_link"
            isProhost && link.host == "verify-email" -> "email"
            isProhost && link.host == "redeem" -> "promo_link"
            isProhost -> "prohost_scheme"
            else -> "web_link"
        }
        val emailVerified = isProhost && link.host == "verify-email" && link.path?.startsWith("/success") == true
        val isRedeem = isProhost && link.host == "redeem"
        // A tab link wins over the redeem default; neither applies to the email-verified return.
        val tabFromHost = if (isProhost && !emailVerified) TAB_BY_HOST[link.host] else null
        return Route(
            source = source,
            analyticsTarget = if (isShare) "space_details" else if (isJoin) "join" else if (isAgentCode) "agent_code" else link.host,
            tab = tabFromHost ?: if (isRedeem || agentCode != null) "owner_subscriptions" else null,
            listing = ListingDeepLink.parse(link.scheme, link.host, link.path, link.room),
            emailVerified = emailVerified,
            isRedeem = isRedeem,
            promoCode = if (isRedeem) link.code else null,
            joinToken = if (isJoin) link.path?.removePrefix("/join/")?.trim('/')?.takeIf { JOIN_TOKEN.matches(it) } else null,
            agentCode = agentCode,
        )
    }

    /** Same shape the server checks (functions/src/sales/salesInvites.ts isJoinToken). */
    private val JOIN_TOKEN = Regex("^[A-Za-z0-9_-]{20,64}$")

    private val TAB_BY_HOST = mapOf(
        "owner_subscriptions" to "owner_subscriptions",
        "profile" to "pro_profile",
        "owner_hub" to "manage_listings",
        "my_bookings" to "pro_rentals",
        "discovery" to "search_map",
    )
}
