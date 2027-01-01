package com.example.data.auth

import com.example.ui.util.AppLanguage
import com.example.ui.util.sharedText

/**
 * The server's own sentences (`HttpsError` messages, stored reasons) are English. In the Arabic app a known one is shown in Arabic
 * through its string resource; an unknown one is not shown at all (null), so the caller falls back to its own translated text.
 */
object ServerTexts {
    private val KEYS: Map<String, String> = mapOf(
        // Why a booking request never reached the host (`rejectionReason` with `rejectedBySystem`, shown in My Rentals).
        "The requested dates have passed." to "srv_dates_passed",
        "This space is no longer available." to "srv_space_unavailable",
        "This listing is no longer available." to "srv_space_unavailable",
        "This room is no longer available." to "srv_room_unavailable",
        "This space isn't available to you." to "srv_space_not_for_you",
        "You blocked this host. Unblock them in Profile › More › Blocked people to send a request." to "srv_you_blocked_host",
        "We couldn't confirm the price for this request. Please send it again." to "srv_price_not_confirmed",
        "We couldn't confirm these dates. Please send the request again." to "srv_dates_not_confirmed",
        "The total doesn't match the chosen times. Please send a new request." to "srv_total_mismatch",
        "The price no longer matches this room's attendee pricing. Please send a new request." to "srv_attendee_price_changed",
        "The number of attendees is outside this room's limits." to "srv_attendees_outside_limits",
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
        "This App Store purchase belongs to another ProHost account." to "srv_purchase_other_account"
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
