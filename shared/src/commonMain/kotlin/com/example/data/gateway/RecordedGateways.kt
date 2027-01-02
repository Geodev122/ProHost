package com.example.data.gateway

import com.example.util.AppHealth
import com.example.util.HealthOp
import com.example.util.PickedFile

/**
 * The server calls of both phones, each recorded as worked or failed ([AppHealth]) without changing what the caller gets. Installed once around
 * the platform's own client (Android `ProHostApplication`, iPhone `IosPlatform`). `recordAppHealth` itself is never recorded.
 */
class RecordedFunctions(private val inner: FunctionsGateway) : FunctionsGateway by inner {
    private suspend fun <T> plain(name: String, call: suspend () -> Result<T>) = AppHealth.watchCall(HealthOp.SERVER_CALL, name, call = call)

    override suspend fun ensureInitialRole(registrationDraft: Map<String, Any?>?, integrityToken: String?) =
        plain("assignInitialRole") { inner.ensureInitialRole(registrationDraft, integrityToken) }
    override suspend fun recordAuditLog(actionType: String, details: String, severity: String) =
        plain("recordClientAuditLog") { inner.recordAuditLog(actionType, details, severity) }
    override suspend fun verifyAndRestorePurchase(purchaseToken: String, productId: String, fromCheckout: Boolean) =
        AppHealth.watchCall(if (fromCheckout) HealthOp.PLAN_ACTIVATION else HealthOp.RESTORE_PURCHASE, "verifyAndRestorePurchase", everyNo = true) {
            inner.verifyAndRestorePurchase(purchaseToken, productId, fromCheckout)
        }
    override suspend fun verifyAppleTransaction(signedTransaction: String, signedRenewalInfo: String?) =
        AppHealth.watchCall(HealthOp.PLAN_ACTIVATION, "verifyAppleTransaction", everyNo = true) {
            inner.verifyAppleTransaction(signedTransaction, signedRenewalInfo)
        }
    override suspend fun sendPaymentReminder(bookingId: String) =
        AppHealth.watchCall(HealthOp.PAYMENT_REMINDER, "sendPaymentReminder") { inner.sendPaymentReminder(bookingId) }
    override suspend fun changeSlotPrice(
        spaceId: String, scopeId: String, kind: String, key: String, newPrice: Double, decisions: Map<String, String>
    ) = AppHealth.watchCall(HealthOp.PRICE_CHANGE, "changeSlotPrice") { inner.changeSlotPrice(spaceId, scopeId, kind, key, newPrice, decisions) }
    override suspend fun requestListingVerification(spaceId: String) =
        AppHealth.watchCall(HealthOp.VERIFICATION_REQUEST, "requestListingVerification") { inner.requestListingVerification(spaceId) }
    override suspend fun reportContent(payload: Map<String, Any?>) =
        AppHealth.watchCall(HealthOp.REPORT_BLOCK, "reportContent") { inner.reportContent(payload) }
    override suspend fun blockUser(targetUid: String?, listingId: String?) =
        AppHealth.watchCall(HealthOp.REPORT_BLOCK, "blockUser") { inner.blockUser(targetUid, listingId) }
    override suspend fun unblockUser(targetUid: String) =
        AppHealth.watchCall(HealthOp.REPORT_BLOCK, "unblockUser") { inner.unblockUser(targetUid) }
    override suspend fun suggestSchemaItem(category: String, name: String, scopedToIds: List<String>, amenityGroup: String) =
        plain("suggestSchemaItem") { inner.suggestSchemaItem(category, name, scopedToIds, amenityGroup) }
    override suspend fun deleteOwnAccount() = AppHealth.watchCall(HealthOp.ACCOUNT_DELETE, "deleteOwnAccount") { inner.deleteOwnAccount() }
    override suspend fun exportMyData() = AppHealth.watchCall(HealthOp.DATA_EXPORT, "exportMyData") { inner.exportMyData() }
    override suspend fun sendPasswordResetLink(email: String) =
        AppHealth.watchCall(HealthOp.PASSWORD_RESET, "sendPasswordResetLink") { inner.sendPasswordResetLink(email) }
    override suspend fun sendVerificationEmailLink() = plain("sendVerificationEmailLink") { inner.sendVerificationEmailLink() }
    override suspend fun claimJoinLink(token: String) = plain("claimJoinLink") { inner.claimJoinLink(token) }
    override suspend fun claimAgentCode(code: String?, source: String) = plain("claimAgentCode") { inner.claimAgentCode(code, source) }
    override suspend fun incentiveProgram(start: Boolean) = plain("incentiveProgram") { inner.incentiveProgram(start) }
    override suspend fun appleOfferEligibility(productId: String, transactionId: String) =
        plain("appleOfferEligibility") { inner.appleOfferEligibility(productId, transactionId) }
}

/** The uploads of both phones, recorded the same way. */
class RecordedStorage(private val inner: StorageGateway) : StorageGateway by inner {
    override suspend fun uploadProfilePicture(uid: String, file: PickedFile, onProgress: (Float) -> Unit) =
        AppHealth.watchUpload("profile_photo") { inner.uploadProfilePicture(uid, file, onProgress) }
    override suspend fun uploadListingVerificationDocument(spaceId: String, file: PickedFile, fileExtension: String, onProgress: (Float) -> Unit) =
        AppHealth.watchUpload("verification_document") { inner.uploadListingVerificationDocument(spaceId, file, fileExtension, onProgress) }
    override suspend fun uploadBookingAgreement(bookingId: String, file: PickedFile, fileExtension: String, onProgress: (Float) -> Unit) =
        AppHealth.watchUpload("booking_agreement") { inner.uploadBookingAgreement(bookingId, file, fileExtension, onProgress) }
    override suspend fun uploadListingImageBytes(
        spaceId: String, imageId: String, rawBytes: ByteArray, fileExtension: String, onProgress: (Float) -> Unit
    ) = AppHealth.watchUpload("place_photo") { inner.uploadListingImageBytes(spaceId, imageId, rawBytes, fileExtension, onProgress) }
    override suspend fun uploadSubdivisionImageBytes(
        spaceId: String, subdivisionId: String, imageId: String, rawBytes: ByteArray, fileExtension: String, onProgress: (Float) -> Unit
    ) = AppHealth.watchUpload("room_photo") { inner.uploadSubdivisionImageBytes(spaceId, subdivisionId, imageId, rawBytes, fileExtension, onProgress) }
}
