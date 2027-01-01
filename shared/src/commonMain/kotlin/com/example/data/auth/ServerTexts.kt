package com.example.data.auth

import com.example.ui.util.AppLanguage
import com.example.ui.util.sharedText

/**
 * The server's own sentences (`HttpsError` messages, stored reasons) are English. In the Arabic app a known one is shown in Arabic
 * through its string resource; an unknown one is not shown at all (null), so the caller falls back to its own translated text.
 */
object ServerTexts {
    private val KEYS: Map<String, String> = mapOf(
        "Too many emails requested for this address. Please wait a while and try again." to "srv_email_rate",
        "We couldn't send the email right now. Please try again in a minute." to "srv_email_not_sent",
        "This account has been suspended. Contact support for help." to "srv_suspended",
        "You've sent several reports today. Please try again tomorrow." to "srv_reports_limit",
        "This listing no longer exists." to "srv_listing_gone",
        "Listing not found." to "srv_listing_gone",
        "This account no longer exists." to "srv_account_gone",
        "Your blocked list is full. Unblock someone first." to "srv_block_list_full",
        "App integrity check failed. Please install ProHost from the Google Play Store." to "srv_integrity",
        "Enter a price above 0." to "srv_price_above_zero",
        "This slot's pricing changed meanwhile. Reopen Change price." to "srv_price_changed",
        "That slot is no longer offered." to "srv_slot_gone",
        "That room no longer exists." to "srv_room_gone",
        "That is already the current price." to "srv_same_price",
        "Your payment is still being processed by Google Play. Your plan activates as soon as it completes." to "srv_payment_processing",
        "This subscription has already expired." to "srv_subscription_expired",
        "This App Store purchase belongs to another ProHost account." to "srv_purchase_other_account",
        // Why the server moved a listing back to Draft (`publishBlockedReasons`, functions/src/listings/publishValidation.ts).
        "Missing pinned map location." to "draft_reason_pin",
        "Missing at least one listing photo." to "draft_reason_photo",
        "No priced availability configured." to "draft_reason_price",
        "No division has priced availability configured." to "draft_reason_division_price",
        "Your plan publishes 1 listing. Upgrade to ProHost Premium (unlimited) to publish more." to "draft_reason_plan_limit",
        "No time can be booked. Check the open days, hours and months." to "publish_nothing_offered"
    )

    /** Every string resource this map points to (a test checks that each exists in both languages). */
    val resourceNames: Set<String> get() = KEYS.values.toSet()

    /** [message] as it may be shown: unchanged in English; in Arabic its translation, or null when there is none. */
    fun shown(message: String?): String? {
        if (message.isNullOrBlank()) return null
        if (AppLanguage.current() != "ar") return message
        return KEYS[message.trim()]?.let { sharedText(it) }?.takeIf { it.isNotBlank() }
    }
}
