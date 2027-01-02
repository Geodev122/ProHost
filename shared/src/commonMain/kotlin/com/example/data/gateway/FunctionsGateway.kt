package com.example.data.gateway

/**
 * The app's Cloud Functions calls (admin calls excluded: those live in the web console). Android implements it with
 * `FirebaseFunctionsClient` (Firebase Android SDK); iOS gets a Swift-backed implementation. Payloads and callable names are the
 * contract with `functions/src/index.ts` and must stay byte-identical across platforms.
 */
interface FunctionsGateway {
    /** assignInitialRole: returns the role the server granted. */
    suspend fun ensureInitialRole(registrationDraft: Map<String, Any?>? = null, integrityToken: String? = null): Result<String>
    suspend fun recordAuditLog(actionType: String, details: String, severity: String = "INFO"): Result<Unit>
    /** Google Play purchase → server verification; returns the plan expiry (millis). */
    suspend fun verifyAndRestorePurchase(purchaseToken: String, productId: String, fromCheckout: Boolean = false): Result<Long>
    suspend fun sendPaymentReminder(bookingId: String): Result<Unit>
    /**
     * App Store (iOS): sends StoreKit 2's signed transaction (+ renewal info) for server verification; true when the
     * account now has Premium access. Only the iOS gateway implements it.
     */
    suspend fun verifyAppleTransaction(signedTransaction: String, signedRenewalInfo: String?): Result<Boolean> =
        Result.failure(UnsupportedOperationException("verifyAppleTransaction is iOS only"))
    suspend fun changeSlotPrice(
        spaceId: String, scopeId: String, kind: String, key: String, newPrice: Double, decisions: Map<String, String>
    ): Result<SlotPriceChangeResult>
    suspend fun requestListingVerification(spaceId: String): Result<Unit>
    /** Admin-only (rules + callables enforce it); kept here only while the repositories still carry the Android admin tools (removed at the P1.F cutover). */
    suspend fun updatePricing(fields: Map<String, Any>): Result<Unit>
    /** Admin-only, see [updatePricing]. */
    suspend fun setListingVerification(spaceId: String, verified: Boolean): Result<Unit>
    /** Admin-only, see [updatePricing]. */
    suspend fun setListingSubscriptionActive(spaceId: String, active: Boolean): Result<Unit>
    suspend fun reportContent(payload: Map<String, Any?>): Result<Unit>
    /** A host's own amenity / facility / room type for the taxonomy, reviewed by admins (`suggestSchemaItem`). */
    suspend fun suggestSchemaItem(category: String, name: String, scopedToIds: List<String>, amenityGroup: String): Result<Unit>
    suspend fun blockUser(targetUid: String?, listingId: String?): Result<Unit>
    suspend fun unblockUser(targetUid: String): Result<Unit>
    suspend fun deleteOwnAccount(): Result<Unit>
    /** "Download my data" (`exportMyData`): the caller's own data as a ready JSON file. */
    suspend fun exportMyData(): Result<DataExportFile>
    suspend fun sendPasswordResetLink(email: String): Result<Unit>
    suspend fun sendVerificationEmailLink(): Result<Unit>
    /**
     * A sales agent's WhatsApp join link, handed over once the person is registered (`claimJoinLink`, docs/SALES_API.md B3).
     * The outcome: `linked`, `already_linked`, `expired` or `invalid`; a failure means "try again later".
     */
    suspend fun claimJoinLink(token: String): Result<String>
    /**
     * A sales agent's personal code (`claimAgentCode`, docs/SALES_API.md "Agent codes"): claims [code], or only reads what the Premium
     * page shows when it is null. [source]: `link` (the agent's link or an install through it) or `typed`.
     */
    suspend fun claimAgentCode(code: String?, source: String): Result<com.example.data.sales.AgentCodeReply>
    /**
     * The incentive program card on the Profile page (`incentiveProgram`, docs/SALES_API.md "Requests to join"): reads where this
     * account's request stands, and with [start] also brings the address of the page that takes the request.
     */
    suspend fun incentiveProgram(start: Boolean): Result<com.example.data.sales.IncentiveProgramState>
    /** App Store (iOS): Apple's signed answer whether this account may take [productId]'s introductory offer (`appleOfferEligibility`). */
    suspend fun appleOfferEligibility(productId: String, transactionId: String): Result<AppleOfferEligibility> =
        Result.failure(UnsupportedOperationException("appleOfferEligibility is iOS only"))
    /** The phone's own record of what worked and what failed (`AppHealth`, server `recordAppHealth`): technical values only, no account. */
    suspend fun recordAppHealth(report: Map<String, Any?>): Result<Unit> = Result.failure(UnsupportedOperationException("recordAppHealth"))
}

/** [jws] is handed to StoreKit as it is; [eligible] says what it holds. */
data class AppleOfferEligibility(val eligible: Boolean, val jws: String)

/** What changeSlotPrice did. */
data class SlotPriceChangeResult(val affected: Int, val now: Int, val nextTerm: Int, val keep: Int)

/** A person's copy of their own data (E13): suggested file name and the JSON text to save. */
data class DataExportFile(val fileName: String, val json: String)
