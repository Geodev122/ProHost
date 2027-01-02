package com.example.analytics

import com.example.util.AppHealth
import com.example.util.HealthOp
import com.example.util.AppLock
import com.example.util.Sha256
import com.example.util.nowMillis
import com.example.util.withLock
import kotlin.concurrent.Volatile
import com.example.data.model.AppUser
import com.example.data.model.SpaceListing
import com.example.data.model.Subdivision
import com.example.data.model.UserRole

/**
 * The single entry point for GA4 events. Nothing is sent until [AnalyticsConsent] grants
 * it; parameters are sanitised (PII-looking keys/values dropped, strings trimmed to GA4's
 * 100-char limit). Identity is the server display code (U-XXXXXX), never the Firebase UID,
 * email or phone. Crashlytics stays separate and anonymous.
 */
object AnalyticsTracker {
    @Volatile var sink: AnalyticsSink? = null
    @Volatile var enabled: Boolean = false
    @Volatile private var lastScreen: String? = null
    @Volatile private var lastUserFingerprint: String? = null
    @Volatile var appInstanceId: String? = null
        private set

    private val blockedKey = Regex("(?i)(e?mail|phone|full_?name|first_?name|last_?name|uid|password|token|address)")
    private val emailLike = Regex("[^\\s@]+@[^\\s@]+\\.[^\\s@]+")
    // A phone number: optional +, then 8+ digits with spaces/brackets/dashes between them. Price ranges
    // ("100-2000") and ISO dates ("2026-10-20") are values we want, so a single dash-joined pair isn't one.
    private val phoneLike = Regex("^\\+?[0-9][0-9 ()\\-]{6,}$")
    private val rangeOrDate = Regex("^\\d{1,6}-\\d{1,6}$|^\\d{4}-\\d{2}-\\d{2}$")

    private var buildType: String = "release"

    /** Called by the platform start-up (Android: `AndroidAnalytics.init`, which then installs the Firebase sink and loads the consent). */
    fun init(buildType: String) {
        this.buildType = buildType
    }

    /** Platform-specific machine codes for SDK errors (Android: Firebase Firestore/Functions/Auth codes); null = use the class name. */
    @Volatile
    var platformErrorCode: (Throwable) -> String? = { null }

    fun applyConsent(granted: Boolean, reset: Boolean) {
        enabled = granted
        val s = sink ?: return
        s.setAnalyticsConsent(granted)
        s.setCollectionEnabled(granted)
        if (reset) {
            s.setUserId(null)
            s.resetData()
            lastScreen = null
            overlaysLock.withLock { overlays.clear(); baseScreen = null }
            lastUserFingerprint = null
            appInstanceId = null
        }
        if (granted) {
            s.setUserProperty(UserProp.BUILD_TYPE, buildType)
            s.appInstanceId { appInstanceId = it }
        }
    }

    /** Resolves the GA app-instance id (needed for server-side events); null without consent. */
    fun fetchAppInstanceId(onResult: (String?) -> Unit) {
        val s = sink
        if (!enabled || s == null) { onResult(null); return }
        s.appInstanceId { id -> appInstanceId = id; onResult(id) }
    }

    // ---- core -------------------------------------------------------------------------

    fun log(name: String, params: Map<String, Any?> = emptyMap()) {
        if (!enabled) return
        val s = sink ?: return
        runCatching { s.logEvent(name, sanitize(params)) }
    }

    fun sanitize(params: Map<String, Any?>): Map<String, Any> {
        val out = LinkedHashMap<String, Any>()
        for ((key, raw) in params) {
            if (raw == null || out.size >= 25) continue
            if (key != Param.ITEM_ID && blockedKey.containsMatchIn(key)) continue
            val value: Any = when (raw) {
                is String -> cleanString(raw) ?: continue
                is Boolean -> if (raw) "true" else "false"
                is Int -> raw.toLong()
                is Long, is Double -> raw
                is Float -> raw.toDouble()
                is Enum<*> -> raw.name
                is List<*> -> raw.filterIsInstance<Map<*, *>>().take(10).map { item ->
                    @Suppress("UNCHECKED_CAST")
                    sanitize(item as Map<String, Any?>)
                }
                else -> cleanString(raw.toString()) ?: continue
            }
            out[key.take(40)] = value
        }
        return out
    }

    private fun cleanString(s: String): String? {
        val t = s.trim()
        if (t.isEmpty() || emailLike.containsMatchIn(t)) return null
        if (phoneLike.matches(t) && !rangeOrDate.matches(t) && t.count { it.isDigit() } >= 8) return null
        return t.take(100)
    }

    // ---- identity ---------------------------------------------------------------------

    fun setUser(user: AppUser?) {
        if (!enabled) return
        val s = sink ?: return
        if (user == null) {
            if (lastUserFingerprint != null) s.setUserId(null)
            lastUserFingerprint = null
            return
        }
        val now = nowMillis()
        val planStatus = when {
            user.ownerPackageId == null -> "none"
            (user.ownerPackageExpiryMillis ?: Long.MAX_VALUE) > now -> "active"
            else -> "expired"
        }
        val props = linkedMapOf(
            UserProp.ROLE to user.role.name,
            UserProp.COUNTRY to user.country.ifBlank { null },
            UserProp.GOVERNORATE to user.governorate.ifBlank { null },
            UserProp.SPECIALTY to user.specialty.ifBlank { null }?.take(36),
            // kyc_complete keeps its GA4 name; it now means "can send a booking request".
            UserProp.KYC_COMPLETE to user.canTransact().toString(),
            UserProp.IS_VERIFIED to user.isVerified.toString(),
            UserProp.PLAN_ID to (user.ownerPackageId?.take(36) ?: "none"),
            UserProp.PLAN_STATUS to planStatus,
            UserProp.LISTING_COUNT to bucketCount(user.activeListingCount),
            UserProp.ACCOUNT_AGE to bucketAge(user.createdAtMillis, now),
            UserProp.IS_DEMO to user.isDemo.toString()
        )
        val fingerprint = user.displayCode + props.values.joinToString("|")
        if (fingerprint == lastUserFingerprint) return
        lastUserFingerprint = fingerprint
        // Display code only once the server has assigned it — never the doc id/UID.
        if (user.displayCode.isNotBlank()) s.setUserId(user.displayCode)
        props.forEach { (k, v) -> s.setUserProperty(k, v) }
    }

    fun setSignupMethod(method: String) {
        if (enabled) sink?.setUserProperty(UserProp.SIGNUP_METHOD, method)
    }

    fun bucketCount(n: Int): String = when {
        n <= 0 -> "0"
        n == 1 -> "1"
        n <= 5 -> "2-5"
        else -> "6+"
    }

    fun bucketAge(createdAt: Long?, now: Long): String? {
        createdAt ?: return null
        val days = (now - createdAt) / 86_400_000L
        return when {
            days < 7 -> "<7d"
            days < 30 -> "<30d"
            days < 90 -> "<90d"
            else -> "90d+"
        }
    }

    // ---- navigation & acquisition -----------------------------------------------------

    /** The screen last reported (e.g. read while a page composes = where the person came from). */
    val currentScreen: String? get() = lastScreen

    private data class ScreenEntry(val name: String, val screenClass: String, val params: Map<String, Any?>)

    @Volatile private var baseScreen: ScreenEntry? = null
    private val overlays = ArrayList<ScreenEntry>()
    private val overlaysLock = AppLock()

    /** The page or sheet in front now, by its fixed name ([ScreenNames]), for a failure's record; nothing of it goes to Analytics. */
    val shownScreen: String? get() = overlaysLock.withLock { overlays.lastOrNull() ?: baseScreen }?.name

    /**
     * The page under everything (from the shell's resolver, [ScreenNames]). Logged unless a sheet or dialog
     * is on top; [params] adds context such as the listing and where it was opened from.
     */
    fun screen(name: String, screenClass: String = "ProHostAppRoot", params: Map<String, Any?> = emptyMap()) {
        val entry = ScreenEntry(name, screenClass, params)
        overlaysLock.withLock {
            baseScreen = entry
            if (overlays.isNotEmpty()) return
        }
        emitScreen(entry)
    }

    /** A sheet, dialog or step shown over the page (TrackScreen); logged as its own screen_view. */
    fun pushScreen(name: String, screenClass: String = "Sheet", params: Map<String, Any?> = emptyMap()) {
        val entry = ScreenEntry(name, screenClass, params)
        overlaysLock.withLock { overlays.add(entry) }
        emitScreen(entry)
    }

    /** The overlay [name] closed: the screen now visible is logged again, so time isn't credited to the closed one. */
    fun popScreen(name: String) {
        val visible = overlaysLock.withLock {
            val i = overlays.indexOfLast { it.name == name }
            if (i < 0) return
            val wasTop = i == overlays.lastIndex
            overlays.removeAt(i)
            if (!wasTop) return
            overlays.lastOrNull() ?: baseScreen
        } ?: return
        lastScreen = null
        emitScreen(visible)
    }

    private fun emitScreen(entry: ScreenEntry) {
        if (!enabled || entry.name == lastScreen) return
        lastScreen = entry.name
        log(Event.SCREEN_VIEW, entry.params + mapOf(Param.SCREEN_NAME to entry.name, Param.SCREEN_CLASS to entry.screenClass))
    }

    fun deepLinkOpen(source: String, target: String?) =
        log(Event.DEEP_LINK_OPEN, mapOf(Param.SOURCE to source, Param.TARGET to target))

    fun notificationOpen(type: String?, target: String?) =
        log(Event.NOTIFICATION_OPEN, mapOf(Param.NOTIFICATION_TYPE to (type ?: "unknown"), Param.TARGET to target))

    fun notificationMarkRead(all: Boolean) = log(Event.NOTIFICATION_MARK_READ, mapOf(Param.ACTION to if (all) "all" else "one"))

    fun notificationPermission(granted: Boolean) =
        log(Event.NOTIFICATION_PERMISSION, mapOf(Param.GRANTED to granted))

    // ---- auth -------------------------------------------------------------------------

    fun authStart(method: String) {
        AppHealth.authStarted(method)
        log(Event.AUTH_START, mapOf(Param.METHOD to method))
    }
    fun authFallback(from: String, to: String) = log(Event.AUTH_FALLBACK, mapOf(Param.FROM to from, Param.TO to to))
    /** [error], where there is one, gives the record the server's own code instead of the exception's name. */
    fun authError(method: String, code: String?, error: Throwable? = null) {
        AppHealth.authFailed(method, error?.let(AppHealth::codeOf) ?: code)
        log(Event.AUTH_ERROR, mapOf(Param.METHOD to method, Param.CODE to (code ?: "unknown")))
    }
    fun login(method: String) {
        AppHealth.ok(HealthOp.SIGN_IN)
        log(Event.LOGIN, mapOf(Param.METHOD to method))
    }
    fun signUp(method: String, role: UserRole) {
        setSignupMethod(method)
        AppHealth.ok(HealthOp.SIGN_UP)
        log(Event.SIGN_UP, mapOf(Param.METHOD to method, Param.ROLE to role.name))
    }
    fun logout() {
        log(Event.LOGOUT)
        setUser(null)
    }
    fun accountDeleted() {
        log(Event.ACCOUNT_DELETED)
        setUser(null)
    }
    fun kycStart(source: String) = log(Event.KYC_START, mapOf(Param.SOURCE to source))
    /** [source]: where the WhatsApp-number step was saved (requirements, workspace_gate, registration). */
    fun kycComplete(source: String? = null) = log(Event.KYC_COMPLETE, mapOf(Param.SOURCE to source))
    /** The requirements sheet opened; [missing] lists the steps still to do, e.g. "photo,whatsapp". */
    fun requirementsShown(source: String, missing: String) =
        log(Event.REQUIREMENTS_SHOWN, mapOf(Param.SOURCE to source, Param.MISSING to missing))
    fun registrationStart(method: String) = log(Event.REGISTRATION_START, mapOf(Param.METHOD to method))
    /** Android's phone-number picker: [result] is offered, used or unavailable. */
    fun phoneHint(result: String, source: String) = log(Event.PHONE_HINT, mapOf(Param.RESULT to result, Param.SOURCE to source))
    fun profilePhotoUpload(success: Boolean, source: String) =
        log(Event.PROFILE_PHOTO_UPLOAD, mapOf(Param.RESULT to if (success) "success" else "failure", Param.SOURCE to source))
    fun profileUpdate(fields: String) = log(Event.PROFILE_UPDATE, mapOf(Param.ACTION to fields))
    fun analyticsConsent(granted: Boolean) = log(Event.ANALYTICS_CONSENT, mapOf(Param.GRANTED to granted))
    /** [result]: granted, denied, blocked (Android won't ask again) or location_off. */
    fun locationPermission(result: String, source: String) =
        log(Event.LOCATION_PERMISSION, mapOf(Param.RESULT to result, Param.SOURCE to source))
    /** Launch prompt answered: [permission] notifications | location, [action] allow | settings | turn_on | not_now. */
    fun launchPermissionPrompt(permission: String, action: String) =
        log(Event.LAUNCH_PERMISSION_PROMPT, mapOf(Param.SOURCE to permission, Param.ACTION to action))

    // ---- discovery --------------------------------------------------------------------

    fun search(term: String, resultCount: Int) =
        log(Event.SEARCH, mapOf(Param.SEARCH_TERM to term.lowercase(), Param.RESULT_COUNT to resultCount))

    fun filterApply(type: String, value: String, resultCount: Int? = null) =
        log(Event.FILTER_APPLY, mapOf(Param.FILTER_TYPE to type, Param.VALUE_LABEL to value, Param.RESULT_COUNT to resultCount))

    fun filterReset() = log(Event.FILTER_RESET)
    fun filterSheetOpen(activeFilters: Int) = log(Event.FILTER_SHEET_OPEN, mapOf(Param.RESULT_COUNT to activeFilters))
    fun searchSubmit(term: String, resultCount: Int) =
        log(Event.SEARCH_SUBMIT, mapOf(Param.SEARCH_TERM to term.lowercase(), Param.RESULT_COUNT to resultCount))
    fun searchClear() = log(Event.SEARCH_CLEAR)
    fun mapToggle(isMap: Boolean) = log(Event.MAP_TOGGLE, mapOf(Param.VIEW to if (isMap) "map" else "list"))

    fun viewItemList(listName: String, spaces: List<SpaceListing>) {
        if (!enabled) return
        log(Event.VIEW_ITEM_LIST, mapOf(
            Param.ITEM_LIST_NAME to listName,
            Param.RESULT_COUNT to spaces.size,
            Param.ITEMS to spaces.take(10).mapIndexed { i, sp -> sp.toAnalyticsItem(index = i) }
        ))
    }

    fun selectItem(listName: String, space: SpaceListing, sub: Subdivision?, index: Int?) {
        if (!enabled) return
        log(Event.SELECT_ITEM, mapOf(
            Param.ITEM_LIST_NAME to listName,
            Param.ITEMS to listOf(space.toAnalyticsItem(sub, index))
        ))
    }

    fun viewItem(space: SpaceListing, sub: Subdivision?) {
        if (!enabled) return
        val item = space.toAnalyticsItem(sub)
        log(Event.VIEW_ITEM, mapOf(
            Param.CURRENCY to "USD",
            Param.VALUE to item[Param.PRICE],
            Param.SUBDIVISION_TYPE to sub?.type?.name,
            Param.ITEMS to listOf(item)
        ))
    }

    fun selectRoom(space: SpaceListing, sub: Subdivision) {
        if (!enabled) return
        log(Event.SELECT_ROOM, mapOf(
            Param.ITEM_ID to space.toAnalyticsItem()[Param.ITEM_ID],
            Param.SUBDIVISION_TYPE to sub.type.name,
            Param.STRATEGY to sub.pricing.strategyType.name
        ))
    }

    fun viewAvailability(space: SpaceListing, sub: Subdivision?, openSlotCount: Int) {
        if (!enabled) return
        log(Event.VIEW_AVAILABILITY, mapOf(
            Param.ITEM_ID to space.toAnalyticsItem()[Param.ITEM_ID],
            Param.SUBDIVISION_TYPE to sub?.type?.name,
            Param.OPEN_SLOT_COUNT to openSlotCount
        ))
    }

    fun wishlist(space: SpaceListing, added: Boolean) {
        if (!enabled) return
        val item = space.toAnalyticsItem()
        log(if (added) Event.ADD_TO_WISHLIST else Event.REMOVE_FROM_WISHLIST, mapOf(
            Param.CURRENCY to "USD",
            Param.VALUE to item[Param.PRICE],
            Param.ITEMS to listOf(item)
        ))
    }

    fun share(space: SpaceListing, method: String) {
        if (!enabled) return
        log(Event.SHARE, mapOf(
            Param.METHOD to method,
            Param.CONTENT_TYPE to "listing",
            Param.ITEM_ID to space.toAnalyticsItem()[Param.ITEM_ID]
        ))
    }

    fun generateLead(space: SpaceListing, sub: Subdivision?, channel: String = "whatsapp") {
        if (!enabled) return
        val item = space.toAnalyticsItem(sub)
        log(Event.GENERATE_LEAD, mapOf(
            Param.CHANNEL to channel,
            Param.CURRENCY to "USD",
            Param.VALUE to item[Param.PRICE],
            Param.ITEM_ID to item[Param.ITEM_ID],
            Param.ITEM_CATEGORY to item[Param.ITEM_CATEGORY],
            Param.SUBDIVISION_TYPE to sub?.type?.name,
            Param.ITEMS to listOf(item)
        ))
    }

    fun contactSpecialist(channel: String = "whatsapp") =
        log(Event.CONTACT_SPECIALIST, mapOf(Param.CHANNEL to channel))

    // ---- bookings ---------------------------------------------------------------------

    fun beginBookingCheckout(space: SpaceListing, sub: Subdivision?) {
        if (!enabled) return
        val item = space.toAnalyticsItem(sub)
        log(Event.BEGIN_CHECKOUT, mapOf(
            Param.CONTENT_TYPE to "booking",
            Param.CURRENCY to "USD",
            Param.VALUE to item[Param.PRICE],
            Param.STRATEGY to item[Param.ITEM_CATEGORY3],
            Param.ITEMS to listOf(item)
        ))
    }

    fun bookingSlotSelect(strategy: String?, slotCount: Int) =
        log(Event.BOOKING_SLOT_SELECT, mapOf(Param.STRATEGY to strategy, Param.SLOT_COUNT to slotCount))

    fun bookingRequest(
        space: SpaceListing?,
        sub: Subdivision?,
        valueUsd: Double,
        strategy: String?,
        attendeeCount: Int?,
        isRebook: Boolean,
        isEdit: Boolean = false
    ) {
        if (!enabled) return
        log(Event.BOOKING_REQUEST, mapOf(
            Param.CURRENCY to "USD",
            Param.VALUE to valueUsd,
            Param.STRATEGY to strategy,
            Param.ATTENDEE_COUNT to attendeeCount,
            Param.PRICING_MODE to if (attendeeCount != null && attendeeCount > 0) "per_attendee" else "per_booking",
            Param.IS_REBOOK to isRebook,
            Param.IS_EDIT to isEdit,
            Param.ITEMS to listOfNotNull(space?.toAnalyticsItem(sub))
        ))
    }

    fun bookingRequestFailed(reason: String) = log(Event.BOOKING_REQUEST_FAILED, mapOf(Param.REASON to reason))
    /** [isEdit]: an accepted change to an existing booking (the old one is released, not new revenue). */
    fun bookingAccepted(valueUsd: Double?, strategy: String?, isEdit: Boolean = false) =
        log(Event.BOOKING_ACCEPTED, mapOf(
            Param.CURRENCY to "USD", Param.VALUE to valueUsd, Param.STRATEGY to strategy, Param.IS_EDIT to isEdit
        ))
    fun bookingRejected(strategy: String?) = log(Event.BOOKING_REJECTED, mapOf(Param.STRATEGY to strategy))
    fun bookingCancelled(by: String, reasonCode: String?) =
        log(Event.BOOKING_CANCELLED, mapOf(Param.BY to by, Param.REASON to reasonCode))
    fun paymentAcknowledged(valueUsd: Double?) =
        log(Event.PAYMENT_ACKNOWLEDGED, mapOf(Param.CURRENCY to "USD", Param.VALUE to valueUsd))
    fun paymentReminderSent() = log(Event.PAYMENT_REMINDER_SENT)
    fun calendarReminderAdd() = log(Event.CALENDAR_REMINDER_ADD)

    // ---- host listings ----------------------------------------------------------------

    fun listingCreateStart() = log(Event.LISTING_CREATE_START)

    fun listingDraftSaved(space: SpaceListing) {
        if (!enabled) return
        log(Event.LISTING_DRAFT_SAVED, mapOf(Param.ITEM_CATEGORY to space.spaceType.name, Param.SUBDIVISION_COUNT to space.subdivisions.size))
    }

    fun listingPublish(space: SpaceListing) {
        if (!enabled) return
        val hasAttendee = space.subdivisions.any { com.example.ui.util.AttendeePricing.isPerAttendee(it) }
        log(Event.LISTING_PUBLISH, mapOf(
            Param.ITEM_CATEGORY to space.spaceType.name,
            Param.COUNTRY to space.country,
            Param.SUBDIVISION_COUNT to space.subdivisions.size,
            Param.HAS_ATTENDEE_PRICING to hasAttendee,
            Param.ITEMS to listOf(space.toAnalyticsItem())
        ))
    }

    fun listingPublishBlocked(reason: String) = log(Event.LISTING_PUBLISH_BLOCKED, mapOf(Param.REASON to reason))
    fun listingUpdate(space: SpaceListing) {
        if (!enabled) return
        log(Event.LISTING_UPDATE, mapOf(
            Param.ITEM_ID to space.toAnalyticsItem()[Param.ITEM_ID],
            Param.SUBDIVISION_COUNT to space.subdivisions.size
        ))
    }
    /** Pro Host "Change price": no amounts, just the direction and how the affected bookings were handled. */
    fun listingPriceChange(space: SpaceListing, kind: String, increased: Boolean, affected: Int, now: Int, nextTerm: Int, kept: Int) {
        if (!enabled) return
        log(Event.LISTING_PRICE_CHANGE, mapOf(
            Param.ITEM_ID to space.toAnalyticsItem()[Param.ITEM_ID],
            Param.STRATEGY to kind,
            Param.DIRECTION to if (increased) "up" else "down",
            Param.AFFECTED_COUNT to affected,
            Param.UPDATED_NOW_COUNT to now,
            Param.NEXT_TERM_COUNT to nextTerm,
            Param.KEPT_COUNT to kept
        ))
    }
    fun listingDelete() = log(Event.LISTING_DELETE)
    fun listingStatusChange(from: String?, to: String) = log(Event.LISTING_STATUS_CHANGE, mapOf(Param.FROM to from, Param.TO to to))
    fun listingVerificationRequest() = log(Event.LISTING_VERIFICATION_REQUEST)
    fun subdivisionAdd(sub: Subdivision) = log(Event.SUBDIVISION_ADD, mapOf(
        Param.SUBDIVISION_TYPE to sub.type.name,
        Param.STRATEGY to sub.pricing.strategyType.name,
        Param.PRICING_MODE to if (com.example.ui.util.AttendeePricing.isPerAttendee(sub)) "per_attendee" else "per_booking"
    ))
    fun subdivisionRemove() = log(Event.SUBDIVISION_REMOVE)
    fun blackoutAdd() = log(Event.BLACKOUT_ADD)
    fun blackoutRemove() = log(Event.BLACKOUT_REMOVE)
    fun changePriceOpen(source: String) = log(Event.CHANGE_PRICE_OPEN, mapOf(Param.SOURCE to source))

    // ---- subscriptions / Play Billing -------------------------------------------------

    // ---- ProHost Premium ----------------------------------------------------------------
    // [plan] is "monthly" / "yearly" (PlayCatalog.planInterval). Success, restore, renewal and
    // expiry are logged by the server, which is the only place that knows they happened.

    fun premiumPageViewed(source: String, plansLoaded: Int) =
        log(Event.PREMIUM_PAGE_VIEWED, mapOf(Param.SOURCE to source, Param.PLANS_LOADED to plansLoaded))
    fun premiumPlanViewed(plan: String) = log(Event.PREMIUM_PLAN_VIEWED, mapOf(Param.PLAN to plan))
    /** A plan tile tapped (selection), unlike [premiumPlanViewed] which is an impression. */
    fun premiumPlanSelect(plan: String, hasOffer: Boolean) =
        log(Event.PREMIUM_PLAN_SELECT, mapOf(Param.PLAN to plan, Param.RESULT to if (hasOffer) "offer" else "regular"))
    fun premiumPlansLoadFailed(reason: String) {
        AppHealth.plansFailed(reason)
        log(Event.PREMIUM_PLANS_LOAD_FAILED, mapOf(Param.REASON to reason))
    }

    fun premiumCheckoutStarted(plan: String?, priceMicros: Long?, currency: String?) {
        AppHealth.started(HealthOp.PURCHASE)
        log(Event.PREMIUM_CHECKOUT_STARTED, mapOf(
            Param.PLAN to plan,
            Param.PRODUCT_ID to com.example.data.billing.PlayCatalog.PRODUCT_ID,
            Param.CURRENCY to currency,
            Param.VALUE to priceMicros?.let { it / 1_000_000.0 }
        ))
    }

    /** [reason]: "user_cancelled", "billing_error", "server_activation", … */
    fun premiumPurchaseFailed(plan: String?, reason: String, responseCode: Int? = null) {
        AppHealth.purchaseFailed(reason, responseCode)
        log(Event.PREMIUM_PURCHASE_FAILED, mapOf(Param.PLAN to plan, Param.REASON to reason, Param.RESPONSE_CODE to responseCode))
    }
    fun premiumPurchasePending(plan: String?) {
        AppHealth.queued(HealthOp.PURCHASE)
        log(Event.PREMIUM_PURCHASE_PENDING, mapOf(Param.PLAN to plan))
    }
    /** [trigger]: "user" (Restore button) or "auto" (silent check on app resume). */
    fun premiumRestoreResult(result: String, trigger: String = "user") =
        log(Event.PREMIUM_RESTORE_RESULT, mapOf(Param.RESULT to result, Param.TRIGGER to trigger))

    /** SHA-256 of the Play order id, first 24 hex chars — mirrored by functions/src/lib/ga4.ts. */
    fun transactionId(orderId: String): String =
        Sha256.digest(orderId.encodeToByteArray())
            .joinToString("") { com.example.util.Hex.of(it) }
            .take(24)

    fun manageSubscriptionOpen() = log(Event.MANAGE_SUBSCRIPTION_OPEN)
    fun orderHistoryOpen() = log(Event.ORDER_HISTORY_OPEN)

    // ---- admin & errors ---------------------------------------------------------------

    fun adminAction(action: String, success: Boolean) =
        log(Event.ADMIN_ACTION, mapOf(Param.ACTION to action, Param.RESULT to if (success) "success" else "failure"))

    /** [code] is a short machine code (exception class or Firebase error code) — never a message. */
    fun appError(area: String, code: String) {
        AppHealth.other(area, code)
        log(Event.APP_ERROR, mapOf(Param.AREA to area, Param.CODE to code))
    }

    /**
     * A stable, low-cardinality app_error area from a user-facing fallback message: its first five words,
     * snake_case ("Couldn't change the price — please try again." → "couldnt_change_the_price_please").
     */
    fun areaKey(message: String): String =
        message.lowercase().replace("'", "").split(Regex("[^a-z0-9]+")).filter { it.isNotBlank() }.take(5).joinToString("_")
            .ifBlank { "unknown" }

    fun errorCode(e: Throwable): String =
        platformErrorCode(e) ?: (e::class.simpleName?.ifBlank { null } ?: "Exception")
}
