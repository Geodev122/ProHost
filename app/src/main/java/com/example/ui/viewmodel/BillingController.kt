package com.example.ui.viewmodel

import com.example.ui.util.uiText
import com.example.R
import com.example.ui.util.UiMessages
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.Toast
import com.example.data.auth.toUserMessage
import com.example.data.model.*
import com.example.data.billing.toPlayProduct
import com.example.data.repository.ProHostRepository
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await

/**
 * Google Play Billing for ProHost Premium, owned by [ProHostViewModel] (`viewModel.billing`):
 * connection, products, checkout, plan switches, restore, the activation banner and every
 * billing message. Google Play is the only billing authority — this never grants anything;
 * purchases go to the server (verifyAndRestorePurchase) and the role follows the profile.
 */
class BillingController(
    private val scope: CoroutineScope,
    private val repository: ProHostRepository,
    private val currentUser: StateFlow<AppUser?>,
    private val pendingAutoPublishDraftId: StateFlow<String?>
) : AppBilling {

    // --- Google Play Billing & Google Pay Integration ---
    private var playBillingManager: com.example.data.billing.PlayBillingManager? = null

    val playBillingProducts = MutableStateFlow<List<com.android.billingclient.api.ProductDetails>>(emptyList())
    /** The same products as the shared [com.example.data.billing.PlayProduct] model the screens and offer texts read. */
    override val playProducts = MutableStateFlow<List<com.example.data.billing.PlayProduct>>(emptyList())
    override val playBillingConnected = MutableStateFlow(false)
    val playActivePurchases = MutableStateFlow<List<com.android.billingclient.api.Purchase>>(emptyList())

    // Holds a deferred launch when billing was not yet connected at the time the user tapped
    // "Subscribe via Google Play". Cleared and retried once products arrive from Play.
    // The base plan ("pro-montly"/"pro-yearly") the user tapped before products loaded.
    private var _pendingRetryBasePlanId: String? = null
    private var _pendingRetryActivity: java.lang.ref.WeakReference<android.app.Activity>? = null
    // A deferred launch is only honoured shortly after the tap; a later products load (e.g. the
    // next Premium visit after a failed connection) must never open Play's sheet by itself.
    private var _pendingRetryAtMillis = 0L

    fun initPlayBilling(context: Context) {
        lastContext = context.applicationContext
        if (playBillingManager == null) {
            val manager = com.example.data.billing.PlayBillingManager(context.applicationContext, scope)
            playBillingManager = manager
            scope.launch {
                try {
                    manager.isConnected.collect { connected ->
                        playBillingConnected.value = connected
                    }
                } catch (e: kotlinx.coroutines.CancellationException) {
                    throw e
                } catch (e: Exception) {
                    android.util.Log.e("ProHostVM", "Operation failed", e)
                }
            }
            scope.launch {
                try {
                    manager.productDetailsList.collect { products ->
                        playBillingProducts.value = products
                        playProducts.value = products.map { it.toPlayProduct() }
                        // The plans are here: "couldn't be loaded" is no longer true.
                        if (products.isNotEmpty() && plansLoadError != null) {
                            if (_billingError.value == plansLoadError) _billingError.value = null
                            plansLoadError = null
                        }
                        // Retry a deferred billing launch once the target product is available
                        val retryPlan = _pendingRetryBasePlanId
                        val retryActivity = _pendingRetryActivity?.get()
                        val retryFresh = System.currentTimeMillis() - _pendingRetryAtMillis < PENDING_RETRY_WINDOW_MS
                        if (retryPlan != null && (retryActivity == null || !retryFresh)) {
                            _pendingRetryBasePlanId = null
                            _pendingRetryActivity = null
                        } else if (retryPlan != null && retryActivity != null &&
                            products.any { it.productId == com.example.data.billing.PlayCatalog.productOf(com.example.data.billing.PlayCatalog.tierOf(retryPlan)) }) {
                            _pendingRetryBasePlanId = null
                            _pendingRetryActivity = null
                            launchGooglePaySubscription(retryActivity, retryPlan)
                        }
                    }
                } catch (e: kotlinx.coroutines.CancellationException) {
                    throw e
                } catch (e: Exception) {
                    android.util.Log.e("ProHostVM", "Product details collection failed", e)
                    _billingError.value = uiText(R.string.couldn_t_load_google_play_plans_please_clo)
                }
            }
            // Every billing outcome (no offer, launch failure, cancel, success) reaches
            // the Subscriptions screen banners; before, nothing collected these, so a
            // failed tap on a plan looked like nothing happened.
            scope.launch {
                try {
                    manager.billingMessages.collect { message ->
                        if (message.isPlansLoad) {
                            // The app reads the plans at start: a failed read matters only once the Premium page asked for
                            // them, and only while none of them are there.
                            if (premiumOpened && manager.productDetailsList.value.isEmpty()) {
                                plansLoadError = message.text
                                _billingError.value = message.text
                            }
                            return@collect
                        }
                        // Cancel, pending payment, already owned and errors all mean no paid
                        // purchase is being activated: never leave the "Activating" banner up.
                        dismissBillingActivationPending()
                        _billingSuccess.value = null
                        _billingError.value = message.text.takeIf { message.isError }
                        _billingInfo.value = message.text.takeIf { !message.isError }
                    }
                } catch (e: kotlinx.coroutines.CancellationException) {
                    throw e
                } catch (e: Exception) {
                    android.util.Log.e("ProHostVM", "Billing message collection failed", e)
                }
            }
            scope.launch {
                try {
                    manager.activePurchases.collect { playActivePurchases.value = it }
                } catch (e: kotlinx.coroutines.CancellationException) {
                    throw e
                } catch (e: Exception) {
                    android.util.Log.e("ProHostVM", "Operation failed", e)
                }
            }
            scope.launch {
                try {
                    // Play's "verify on your backend, grant, then acknowledge": the server
                    // (verifyAndRestorePurchase) checks the token with Google, grants the plan
                    // and acknowledges it. One attempt per token per session.
                    manager.purchaseEvents.collect { event ->
                        val purchase = event.purchase
                        val productId = purchase.products
                            .firstOrNull(com.example.data.billing.PlayCatalog::isSupportedProduct) ?: return@collect
                        // A purchase this device's Play account made for ANOTHER ProHost account is
                        // never sent from here (it would only alert admins); its owner restores it.
                        if (!event.fromCheckout && purchase.isTaggedForAnotherUser(currentUser.value?.id)) return@collect
                        if (!processedPurchaseTokens.add(purchase.purchaseToken)) return@collect
                        // Play confirmed payment: only now is there something to activate.
                        if (event.fromCheckout) {
                            com.example.util.AppHealth.ok(com.example.util.HealthOp.PURCHASE)
                            showBillingActivationPending()
                        }
                        val result = try {
                            repository.verifyAndRestorePlayPurchase(purchase.purchaseToken, productId, fromCheckout = event.fromCheckout)
                        } catch (e: kotlinx.coroutines.CancellationException) {
                            throw e
                        } catch (e: Exception) {
                            Result.failure(e)
                        }
                        result.onSuccess {
                            onPlanActivated(uiText(R.string.your_pro_host_plan_is_active))
                        }.onFailure { e ->
                            dismissBillingActivationPending()
                            // The server parks a paid purchase it couldn't confirm and retries it;
                            // the profile listener below finishes the upgrade when that lands.
                            awaitingServerActivation = true
                            // Let a later resume retry it; RTDN also processes it server-side.
                            processedPurchaseTokens.remove(purchase.purchaseToken)
                            android.util.Log.w("ProHostVM", "Server activation failed: ${e.message}")
                            if (event.fromCheckout) {
                                com.example.analytics.AnalyticsTracker.premiumPurchaseFailed(null, "server_activation")
                            }
                            if (event.fromCheckout) {
                                _billingError.value = e.toUserMessage(
                                    uiText(R.string.your_payment_went_through_but_we_couldn_t) +
                                        uiText(R.string.reopen_subscriptions_in_a_moment_or_tap_re)
                                )
                            }
                        }
                    }
                } catch (e: kotlinx.coroutines.CancellationException) {
                    throw e
                } catch (e: Exception) {
                    android.util.Log.e("ProHostVM", "Operation failed", e)
                }
            }
            manager.startConnection()
        }
    }

    private val _billingError = MutableStateFlow<String?>(null)
    override val billingError: StateFlow<String?> = _billingError.asStateFlow()

    private val _billingSuccess = MutableStateFlow<String?>(null)
    override val billingSuccess: StateFlow<String?> = _billingSuccess.asStateFlow()

    private val _billingInfo = MutableStateFlow<String?>(null)
    override val billingInfo: StateFlow<String?> = _billingInfo.asStateFlow()

    // The Premium page was opened (it re-reads the plans each time), and the plans error it is showing, if any.
    private var premiumOpened = false
    private var plansLoadError: String? = null

    private val _billingActivationPending = MutableStateFlow(false)
    override val billingActivationPending: StateFlow<Boolean> = _billingActivationPending.asStateFlow()
    private var billingActivationTimeoutJob: kotlinx.coroutines.Job? = null

    // Tracks the expiry the user had BEFORE launching a Play billing flow so the
    // collectLatest observer can distinguish "RTDN updated the expiry" from
    // "profile updated for some other reason (existing subscriber)".
    private val _billingPriorExpiryMillis = MutableStateFlow<Long?>(null)

    override fun clearBillingMessages() {
        _billingError.value = null
        _billingSuccess.value = null
        _billingInfo.value = null
    }

    override fun dismissBillingActivationPending() {
        billingActivationTimeoutJob?.cancel()
        _billingActivationPending.value = false
    }

    // Shown only between Play's PURCHASED result and the server's answer — never while the
    // Play sheet is open, so backing out of checkout can't leave it spinning.
    private fun showBillingActivationPending() {
        _billingActivationPending.value = true
        billingActivationTimeoutJob?.cancel()
        billingActivationTimeoutJob = scope.launch {
            runCatching { kotlinx.coroutines.delay(2 * 60 * 1000L) }
                .onFailure { if (it is kotlinx.coroutines.CancellationException) throw it }
            _billingActivationPending.value = false
        }
    }

    // A checkout whose server activation failed (it is parked and retried server-side):
    // the profile listener completes the role upgrade when the grant arrives.
    private var awaitingServerActivation = false

    private val _kycPromptAfterActivation = MutableStateFlow(false)
    /** True once a plan activates for someone who can't host yet (e.g. a promo redemption). */
    override val kycPromptAfterActivation: StateFlow<Boolean> = _kycPromptAfterActivation.asStateFlow()
    override fun consumeKycPromptAfterActivation() { _kycPromptAfterActivation.value = false }

    private suspend fun onPlanActivated(message: String) {
        awaitingServerActivation = false
        dismissBillingActivationPending()
        _billingError.value = null
        _billingInfo.value = null
        _billingSuccess.value = message
        // Force-refresh the ID token so the new PRO_HOST claim takes effect immediately. A
        // failure here (offline) must not end the purchase/profile collectors that called us:
        // the profile listener and the next foreground pick the role up anyway.
        try {
            refreshCurrentUserRoleAfterEntitlement()
        } catch (e: kotlinx.coroutines.CancellationException) {
            throw e
        } catch (e: Exception) {
            android.util.Log.w("BillingController", "Role refresh after activation failed; will catch up on the next sync", e)
        }
        if (currentUser.value?.canHost() == false) {
            _kycPromptAfterActivation.value = true
        }
    }

    /**
     * Opens Google Play's purchase sheet for ProHost Premium's [basePlanId]
     * (its monthly or yearly base plan id as Play returned it). The app never
     * grants anything itself: the result goes to the server (purchaseEvents →
     * verifyAndRestorePurchase), which verifies with Google and assigns the role.
     */
    fun launchGooglePaySubscription(
        activity: android.app.Activity,
        basePlanId: String,
        offerChoice: com.example.data.billing.OfferChoice = com.example.data.billing.OfferChoice.Preferred
    ) {
        val uid = currentUser.value?.id ?: run {
            _billingError.value = uiText(R.string.your_session_expired_please_sign_in_again)
            return
        }
        clearBillingMessages()
        // A plan the App Store already bills: Google would sell a second subscription next to it (two payments).
        if (currentUser.value.isBilledElsewhere()) {
            _billingError.value = uiText(R.string.plan_billed_in_other_store)
            return
        }
        // On hold or paused: still open in the store, so a new plan would be a second payment once the first is paid or resumed.
        currentUser.value?.let { user ->
            if (com.example.data.billing.StoreBrand.waitsInStore(user.ownerPackageId, user.entitlementSource, user.billingStatus)) {
                _billingError.value = uiText(R.string.plan_waits_in_store)
                return
            }
        }
        // Persist the pending draft ID before the billing sheet opens so the server can
        // auto-publish it when the subscription is confirmed.
        val draftId = pendingAutoPublishDraftId.value
        if (draftId != null) {
            scope.launch {
                try {
                    com.google.firebase.firestore.FirebaseFirestore.getInstance()
                        .collection("user_profiles").document(uid)
                        .update("pendingPlayPublishDraftId", draftId).await()
                } catch (_: Exception) { /* non-fatal; the server will skip auto-publish */ }
            }
        }

        val manager = playBillingManager ?: run {
            initPlayBilling(activity)
            playBillingManager
        }
        // Base plan ids are unique across the two products; the tier tells which product sells this one.
        val targetTier = com.example.data.billing.PlayCatalog.tierOf(basePlanId)
        val productId = com.example.data.billing.PlayCatalog.productOf(targetTier)
        val product = manager?.productDetailsList?.value?.find { it.productId == productId }
        if (product != null) {
            // Monthly ↔ yearly is a replacement of the same subscription: pass the current
            // purchase token so Play switches plans instead of selling a second subscription.
            val currentPlan = currentUser.value?.activePlanId()
            // Any live Play subscription (whatever its base plan id is called in Play Console).
            val switching = currentPlan != null && currentPlan != basePlanId &&
                currentUser.value?.entitlementSource == "google_play"
            val oldPurchaseToken = if (switching) {
                // The live subscription of either tier: Play replaces it (no second subscription).
                manager.activePurchases.value.firstOrNull { p -> p.products.any(com.example.data.billing.PlayCatalog::isSupportedProduct) }?.purchaseToken
            } else null
            // Switching plans without the current purchase token would sell a SECOND
            // subscription (double charge). That happens when this device's Play account
            // isn't the one that subscribed, or Play hasn't returned purchases yet.
            if (switching && oldPurchaseToken == null) {
                scope.launch { runCatching { manager.fetchActivePurchases() } }
                _billingError.value = uiText(R.string.to_switch_plans_open_the_play_store_with_t) +
                    uiText(R.string.or_use_manage_subscription_we_couldn_t_fin)
                return
            }

            _billingPriorExpiryMillis.value = currentUser.value?.ownerPackageExpiryMillis
            // The "Activating" banner waits for Play's PURCHASED result (purchaseEvents).
            // Monthly → yearly: CHARGE_FULL_PRICE — the yearly price is charged now and the yearly
            // plan starts now; Google Play converts the unused part of the paid month into extra
            // time on it (renews ≈ one year + the remaining days). CHARGE_PRORATED_PRICE would only
            // charge a top-up and keep the MONTHLY renewal date, billing the full year there.
            // Yearly → monthly: DEFERRED — the switch happens at the yearly renewal date.
            // Between tiers: Unlimited → 1 listing waits for the renewal date (DEFERRED, nothing is lost mid-term);
            // 1 listing → Unlimited of the same period starts now with the unused time credited (WITH_TIME_PRORATION).
            val currentTier = com.example.data.billing.PlayCatalog.tierOf(currentPlan)
            val targetKind = com.example.data.billing.PlayOfferText.kindOf(product.toPlayProduct(), basePlanId)
            // PlanSwitch holds these rules, because the Premium page words the terms from the same ones.
            val replacementMode = when (
                com.example.data.billing.PlanSwitch.timing(
                    currentTier, com.example.data.billing.PlayCatalog.kindOf(currentPlan), targetTier, targetKind,
                    com.example.data.billing.AppStoreKind.GOOGLE_PLAY
                )
            ) {
                com.example.data.billing.PlanSwitchTiming.FULL_PRICE_NOW -> com.android.billingclient.api.BillingFlowParams.SubscriptionUpdateParams.ReplacementMode.CHARGE_FULL_PRICE
                com.example.data.billing.PlanSwitchTiming.TIME_CREDITED_NOW -> com.android.billingclient.api.BillingFlowParams.SubscriptionUpdateParams.ReplacementMode.WITH_TIME_PRORATION
                com.example.data.billing.PlanSwitchTiming.AT_RENEWAL, com.example.data.billing.PlanSwitchTiming.REFUNDED_NOW ->
                    com.android.billingclient.api.BillingFlowParams.SubscriptionUpdateParams.ReplacementMode.DEFERRED
            }
            manager.launchSubscriptionPurchase(
                activity, product, userId = uid, basePlanId = basePlanId,
                oldPurchaseToken = oldPurchaseToken, replacementMode = replacementMode,
                // A plan switch shows regular prices, so it is charged the plain base plan.
                offerChoice = if (oldPurchaseToken != null) com.example.data.billing.OfferChoice.BasePlanOnly else offerChoice
            )
        } else {
            // Store the intent and retry automatically once products load from Play
            _pendingRetryBasePlanId = basePlanId
            _pendingRetryActivity = java.lang.ref.WeakReference(activity)
            _pendingRetryAtMillis = System.currentTimeMillis()
            UiMessages.show(uiText(R.string.connecting_to_google_play_store))
            // Merges into productDetailsList, whose collector above retries this launch.
            manager?.queryProductDetailsForId(productId) { found ->
                if (found == null) {
                    _pendingRetryBasePlanId = null
                    _pendingRetryActivity = null
                    // Billing callbacks may arrive off the main thread: use state, not a Toast.
                    _billingError.value = uiText(R.string.prohost_premium_isn_t_available_in_google)
                }
            }
        }
    }

    fun openManageSubscriptions(activity: android.app.Activity, productId: String? = null) {
        com.example.analytics.AnalyticsTracker.manageSubscriptionOpen()
        // An App Store plan seen on Android: Apple's subscriptions page, never Play's (24 Nov 2026).
        if (com.example.data.billing.StoreBrand.manageRoute(currentUser.value?.entitlementSource, com.example.data.billing.AppStoreKind.GOOGLE_PLAY) ==
            com.example.data.billing.ManageRoute.APP_STORE_WEB
        ) {
            openUriOrToast(activity, com.example.data.billing.StoreBrand.APP_STORE_SUBSCRIPTIONS_URL)
            return
        }
        playBillingManager?.openManageSubscriptions(activity, productId) ?: run {
            val uri = if (!productId.isNullOrBlank()) {
                "https://play.google.com/store/account/subscriptions?sku=$productId&package=${activity.packageName}"
            } else {
                "https://play.google.com/store/account/subscriptions?package=${activity.packageName}"
            }
            openUriOrToast(activity, uri)
        }
    }

    fun showBillingInAppMessages(activity: android.app.Activity) {
        val manager = playBillingManager ?: run { initPlayBilling(activity); playBillingManager } ?: return
        manager.showInAppMessages(activity) {
            // The person fixed their payment in Play's message: re-sync with the server now
            // rather than waiting for the notification.
            refreshPlayPurchases(activity, forceServerSync = true)
        }
    }

    private fun openUriOrToast(activity: android.app.Activity, uri: String) {
        try {
            activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(uri)))
        } catch (e: android.content.ActivityNotFoundException) {
            UiMessages.show(uiText(R.string.no_app_available_to_open_this_link))
        }
    }

    private var restoreCheckJob: kotlinx.coroutines.Job? = null
    // Purchase tokens already sent for server activation this session.
    private val processedPurchaseTokens = java.util.Collections.synchronizedSet(mutableSetOf<String>())

    /** [userInitiated] (the Restore button) reports every outcome; the silent on-open check only reports a restore. */
    fun refreshPlayPurchases(context: Context, userInitiated: Boolean = false, forceServerSync: Boolean = false) {
        val manager = playBillingManager ?: run { initPlayBilling(context); playBillingManager } ?: return
        // If the user already has a Firestore entitlement, just refresh the local
        // purchases cache — no server call needed (unless Play just told us the status changed).
        if (currentUser.value?.activePlanId() != null && !forceServerSync) {
            manager.queryActivePurchases()
            if (userInitiated) {
                com.example.analytics.AnalyticsTracker.premiumRestoreResult("already_active")
                _billingInfo.value = uiText(R.string.your_plan_is_already_active_on_this_accoun)
            }
            return
        }
        // No entitlement yet — query Play and, if an active purchase is found,
        // verify it server-side to restore the entitlement (handles dropped RTDNs and
        // promo codes redeemed in the Play Store). One silent check at a time: the app
        // root and the Subscriptions screen both trigger it on resume.
        if (!userInitiated && restoreCheckJob?.isActive == true) return
        restoreCheckJob = scope.launch {
            runCatching {
                // A fresh query result, not the next StateFlow emission: an unchanged
                // purchase list never re-emits, which left Restore waiting forever.
                val purchases = manager.fetchActivePurchases() ?: run {
                    if (userInitiated) _billingError.value = uiText(R.string.couldn_t_reach_google_play_please_try_agai)
                    return@runCatching
                }
                val uid = currentUser.value?.id
                val activePurchase = purchases.firstOrNull {
                    it.purchaseState == com.android.billingclient.api.Purchase.PurchaseState.PURCHASED && !it.isSuspended &&
                        it.products.any(com.example.data.billing.PlayCatalog::isSupportedProduct) &&
                        !it.isTaggedForAnotherUser(uid)
                }
                val productId = activePurchase?.products?.firstOrNull(com.example.data.billing.PlayCatalog::isSupportedProduct)
                if (activePurchase == null || productId == null) {
                    if (userInitiated) {
                        com.example.analytics.AnalyticsTracker.premiumRestoreResult("none_found")
                        _billingError.value = uiText(R.string.no_active_google_play_subscription_was_fou)
                    }
                    return@runCatching
                }
                // Unprocessed purchases are already on their way through purchaseEvents;
                // don't send the same token twice (the Restore button always retries).
                // A purchase Play still holds as unacknowledged (e.g. a checkout that just
                // finished) belongs to the purchaseEvents path, which carries fromCheckout and
                // shows the "Activating" banner and its errors — the silent check must not
                // claim it first.
                if (!userInitiated && !forceServerSync && !activePurchase.isAcknowledged) return@runCatching
                if (!processedPurchaseTokens.add(activePurchase.purchaseToken) && !userInitiated && !forceServerSync) return@runCatching
                repository.verifyAndRestorePlayPurchase(activePurchase.purchaseToken, productId)
                    .onSuccess {
                        com.example.analytics.AnalyticsTracker.premiumRestoreResult("restored", if (userInitiated) "user" else "auto")
                        onPlanActivated(uiText(R.string.purchase_restored_your_pro_host_plan_is_ac))
                    }
                    .onFailure {
                        processedPurchaseTokens.remove(activePurchase.purchaseToken)
                        awaitingServerActivation = true
                        android.util.Log.w("ProHostViewModel", "verifyAndRestorePurchase failed: ${it.message}")
                        com.example.analytics.AnalyticsTracker.premiumRestoreResult("failed", if (userInitiated) "user" else "auto")
                        // The silent on-open check stays quiet; the Restore button reports why.
                        if (userInitiated) {
                            _billingError.value = it.toUserMessage(uiText(R.string.couldn_t_restore_your_purchase_please_try))
                        }
                    }
            }.onFailure { e ->
                android.util.Log.e("ProHostViewModel", "restorePlayPurchases error: ${e.message}")
                if (userInitiated) _billingError.value = uiText(R.string.couldn_t_check_google_play_for_purchases_p)
            }
        }
    }

    fun openPlayOrderHistory(activity: android.app.Activity) {
        com.example.analytics.AnalyticsTracker.orderHistoryOpen()
        if (com.example.data.billing.StoreBrand.manageRoute(currentUser.value?.entitlementSource, com.example.data.billing.AppStoreKind.GOOGLE_PLAY) ==
            com.example.data.billing.ManageRoute.APP_STORE_WEB
        ) return openUriOrToast(activity, com.example.data.billing.StoreBrand.APPLE_ORDER_HISTORY_URL)
        playBillingManager?.openOrderHistory(activity)
            ?: openUriOrToast(activity, com.example.data.billing.PlayBillingManager.ORDER_HISTORY_URL)
    }

    fun retryBillingQuery(context: android.content.Context) {
        premiumOpened = true
        val manager = playBillingManager ?: run { initPlayBilling(context); playBillingManager } ?: return
        manager.querySubscriptionProducts()
    }


    /**
     * Re-reads the signed-in user's role from a force-refreshed Firebase Auth ID
     * token and reflects it into currentUser — the client-side counterpart of
     * grantEntitlement()'s grantProHostRoleIfNeeded() (see entitlements.ts). Called
     * once a package payment is confirmed settled, so a SPECIALIST who
     * just got promoted to PRO_HOST sees Pro Host navigation immediately, without
     * needing to sign out and back in. Mirrors how AuthFlow.resolveVerifiedRole()
     * already resolves role at sign-in — role always comes from the custom claim,
     * never trusted from Firestore's user_profiles.role mirror field alone.
     */
    private suspend fun refreshCurrentUserRoleAfterEntitlement() {
        val firebaseUser = com.google.firebase.auth.FirebaseAuth.getInstance().currentUser ?: return
        val claim = com.example.data.auth.FirebaseFunctionsClient.readRoleClaim(firebaseUser, forceRefresh = true) ?: return
        val role = runCatching { UserRole.valueOf(claim) }.getOrNull() ?: return
        repository.login(uid = firebaseUser.uid, email = firebaseUser.email ?: "", verifiedRole = role)
    }

    // Clears billingActivationPending once the Firestore listener reflects the RTDN
    // grant — i.e. ownerPackageExpiryMillis changed from what it was at launch time.
    init {
        scope.launch {
            try {
                // collect, not collectLatest: a profile emission mid-activation must not cancel
                // onPlanActivated (token refresh, role reload, KYC prompt) halfway.
                currentUser.collect { user ->
                    if (user?.ownerPackageExpiryMillis != null &&
                        user.ownerPackageExpiryMillis != _billingPriorExpiryMillis.value &&
                        (_billingActivationPending.value || awaitingServerActivation)
                    ) {
                        // The grant arrived by RTDN or the server retry job.
                        onPlanActivated(uiText(R.string.your_pro_host_plan_is_active))
                    }
                }
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                android.util.Log.e("ProHostVM", "Operation failed", e)
            }
        }
    }

    // ---- AppBilling over a PurchaseHost (the Activity): the same calls the screens made with their Activity/Context.
    private var lastContext: Context? = null

    override val activePurchases: StateFlow<List<com.example.ui.viewmodel.ActivePurchase>> =
        playActivePurchases.map { list -> list.map { com.example.ui.viewmodel.ActivePurchase(it.products, it.isAutoRenewing) } }
            .stateIn(scope, SharingStarted.Eagerly, emptyList())

    private fun PurchaseHost.activity(): android.app.Activity? = platform as? android.app.Activity

    override fun launchSubscription(host: PurchaseHost, basePlanId: String, offerChoice: com.example.data.billing.OfferChoice) {
        host.activity()?.let { launchGooglePaySubscription(it, basePlanId, offerChoice) }
    }
    override fun openManageSubscriptions(host: PurchaseHost, productId: String?) {
        host.activity()?.let { openManageSubscriptions(it, productId) }
    }
    override fun openPlayOrderHistory(host: PurchaseHost) { host.activity()?.let { openPlayOrderHistory(it) } }
    override fun showBillingInAppMessages(host: PurchaseHost) { host.activity()?.let { showBillingInAppMessages(it) } }
    override fun refreshPurchases(host: PurchaseHost?, userInitiated: Boolean, forceServerSync: Boolean) {
        val ctx = (host?.platform as? Context) ?: lastContext ?: return
        refreshPlayPurchases(ctx, userInitiated, forceServerSync)
    }
    override fun retryBillingQuery(host: PurchaseHost?) {
        val ctx = (host?.platform as? Context) ?: lastContext ?: return
        retryBillingQuery(ctx)
    }

    override fun endConnection() {
        playBillingManager?.endConnection()
    }
}

private const val PENDING_RETRY_WINDOW_MS = 30_000L

/** Tagged at checkout (obfuscatedAccountId = uid) for a different ProHost account than [uid]. */
private fun com.android.billingclient.api.Purchase.isTaggedForAnotherUser(uid: String?): Boolean {
    val tagged = accountIdentifiers?.obfuscatedAccountId
    return !tagged.isNullOrBlank() && uid != null && tagged != uid
}

/** See [com.example.data.billing.StoreBrand.billedElsewhere]: this account's live plan is the App Store's. */
private fun AppUser?.isBilledElsewhere(): Boolean = this != null && com.example.data.billing.StoreBrand.billedElsewhere(
    ownerPackageId, entitlementSource, ownerPackageExpiryMillis, System.currentTimeMillis(), com.example.data.billing.AppStoreKind.GOOGLE_PLAY
)

/** The plan that still grants today: an expired one (before the hourly sweep clears it) is no plan. */
private fun AppUser.activePlanId(): String? {
    val plan = ownerPackageId ?: return null
    val expiry = ownerPackageExpiryMillis
    return plan.takeIf { expiry == null || expiry == 0L || expiry > System.currentTimeMillis() }
}
