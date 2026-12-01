package com.example.data.billing

/**
 * "Red December" (owner, 1 Dec 2026), the only promotion: the first year of ProHost Premium · 1 listing (yearly plan) free
 * with code REDDECEMBER, for new subscribers, joining until 31 December 2026. Mirrors functions/src/billing/offerClaims.ts
 * RED_DECEMBER; change both together.
 *
 * The offer itself lives only in the stores: on Android it is the Play offer `red-december` tagged `promo` /
 * `code-reddecember` / `ends-20261231` (read through [PlayPromo], checkout on that offer); on iPhone it is the App Store
 * offer code REDDECEMBER (StoreKit can't read offer codes, so this object is what tells the app the campaign is on, and the
 * App Store shows the real terms before the person confirms).
 */
object RedDecember {
    const val CODE = "REDDECEMBER"
    /** First and last day (Beirut) people can join; the in-app card and banner show only in between. */
    const val STARTS = "20261201"
    const val ENDS = "20261231"
    const val APPLE_REDEEM_URL = "https://apps.apple.com/redeem?ctx=offercodes&id=6831983164&code=$CODE"
    const val LINK = "https://pro-host.tech/reddecember"

    /** Start of [STARTS] in Beirut (end of the day before). */
    val startsAtMillis: Long? by lazy { endOfDayMillis("Asia/Beirut", 2026, 11, 30)?.let { it + 1_000L } }
    val endsAtMillis: Long? by lazy { PlayPromo.endOfDayBeirut(ENDS) }

    fun isLive(nowMillis: Long): Boolean {
        val start = startsAtMillis ?: return false
        val end = endsAtMillis ?: return false
        return nowMillis in start until end
    }

    fun isCampaignCode(code: String?): Boolean = code?.trim()?.equals(CODE, ignoreCase = true) == true

    /** Shown to people without a ProHost Premium plan (a lapsed plan counts as none). */
    fun isEligible(ownerPackageId: String?, planExpired: Boolean): Boolean = ownerPackageId == null || planExpired
}
