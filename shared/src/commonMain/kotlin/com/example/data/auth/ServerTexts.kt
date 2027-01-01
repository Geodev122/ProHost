package com.example.data.auth

import com.example.ui.util.AppLanguage
import com.example.ui.util.DateLabels
import com.example.ui.util.IsoDate
import com.example.ui.util.sharedText

/**
 * The server's own sentences (`HttpsError` messages, stored reasons) are English. In the Arabic app a known one is shown in Arabic
 * through its string resource; an unknown one is not shown at all (null), so the caller falls back to its own translated text.
 */
object ServerTexts {
    private const val ISO = "\\d{4}-\\d{2}-\\d{2}"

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
        "The price changed. Please send a new request." to "srv_price_changed_resend",
        "The number of attendees is outside this room's limits." to "srv_attendees_outside_limits",
        "Too many emails requested for this address. Please wait a while and try again." to "srv_email_rate",
        "We couldn't send the email right now. Please try again in a minute." to "srv_email_not_sent",
        "Max 3 verification emails per day. Please check your spam folder." to "srv_verification_limit",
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
        // functions/src/billing: verifyAndRestorePurchase.ts and appleEndpoints.ts (ServerBillingTextsTest compares them with the source).
        "Your payment is safe. We couldn't confirm it with Google Play just now — your Pro Host plan " +
            "will activate automatically within a few minutes. You don't need to pay again." to "srv_payment_safe",
        "Google Play doesn't recognise this purchase. If you were charged, contact admin@pro-host.tech with your " +
            "Google Play order number." to "srv_play_unknown_purchase",
        "This subscription is on hold or paused in Google Play. Fix the payment method or resume it in " +
            "Google Play › Payments & subscriptions." to "srv_subscription_on_hold",
        "This Google Play purchase is for an older ProHost plan that is no longer offered. Subscribe to ProHost Premium instead, " +
            "or cancel the old plan in Google Play › Payments & subscriptions." to "srv_old_plan",
        "This Google Play purchase was made while a different ProHost account was signed in on this device. " +
            "We've alerted our team to move it to this account — no need to pay again." to "srv_purchase_other_account_device",
        "This Google Play purchase is linked to a different ProHost account. " +
            "We've alerted our team to review it — no need to pay again." to "srv_purchase_linked_elsewhere",
        "This App Store purchase couldn't be verified." to "srv_app_store_unverified",
        "This purchase isn't ProHost Premium." to "srv_not_premium",
        // Why the server moved a listing back to Draft (`publishBlockedReasons`, functions/src/listings/publishValidation.ts).
        "Missing pinned map location." to "draft_reason_pin",
        "Missing at least one listing photo." to "draft_reason_photo",
        "No priced availability configured." to "draft_reason_price",
        "No division has priced availability configured." to "draft_reason_division_price",
        "Your plan publishes 1 listing. Upgrade to ProHost Premium (unlimited) to publish more." to "draft_reason_plan_limit",
        "No time can be booked. Check the open days, hours and months." to "publish_nothing_offered",
        "The listing this request was for has been deleted." to "srv_booking_listing_deleted",
        // Why chosen times can't be booked: DateSlots says it on the phone, functions/src/bookings/dateSlots.ts on the server.
        "Choose at least one date." to "slot_choose_a_date",
        "The same slot was chosen twice." to "slot_twice",
        "Choose a start date from today onward." to "slot_start_from_today",
        "This room isn't rented by the month." to "slot_not_monthly",
        "The host doesn't rent this room for part of that period." to "slot_month_not_offered",
        "Part of that period is already booked." to "slot_period_booked"
    )

    /** The sentences that carry a date or a number: [Regex] with one group, and the string that takes it. */
    private val PATTERNS: List<Pair<Regex, String>> = listOf(
        Regex("^Choose at most (\\d+) dates in one request\\.$") to "slot_too_many_dates",
        Regex("^Choose between 1 and (\\d+) months\\.$") to "slot_months_range",
        Regex("^($ISO) has already passed\\.$") to "slot_date_passed",
        Regex("^($ISO) is too far ahead for this room\\.$") to "slot_date_too_far",
        Regex("^The host is closed on ($ISO)\\.$") to "slot_host_closed",
        Regex("^That time is no longer offered on ($ISO)\\.$") to "slot_time_gone",
        Regex("^That time on ($ISO) was just booked by someone else\\.$") to "slot_time_taken"
    )

    /** Every string resource this map points to (a test checks that each exists in both languages). */
    val resourceNames: Set<String> get() = KEYS.values.toSet() + PATTERNS.map { it.second }

    /** The English sentences this map knows, exactly as the server writes them. */
    val sentences: Set<String> get() = KEYS.keys

    /** [message] as it may be shown: unchanged in English; in Arabic its translation, or null when there is none. */
    fun shown(message: String?): String? {
        if (message.isNullOrBlank()) return null
        val dated = PATTERNS.firstNotNullOfOrNull { (pattern, key) -> pattern.find(message.trim())?.let { key to it.groupValues[1] } }
        if (dated != null) {
            // The date in the reader's words ("Tue 5 Jan"), in both languages.
            val value = IsoDate.parse(dated.second)?.let { DateLabels.dayLabel(it) } ?: dated.second
            return sharedText(dated.first, value)
        }
        if (AppLanguage.current() != "ar") return message
        return KEYS[message.trim()]?.let { sharedText(it) }?.takeIf { it.isNotBlank() }
    }
}
