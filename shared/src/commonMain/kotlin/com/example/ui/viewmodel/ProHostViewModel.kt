package com.example.ui.viewmodel

import com.example.ui.util.localizedLabel
import com.example.ui.util.locationLine
import com.example.ui.util.UiMessages
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.auth.isSessionRefused
import com.example.data.auth.toUserMessage
import com.example.data.model.*
import com.example.data.repository.ProHostRepository
import com.example.util.AppHealth
import com.example.util.HealthOp
import com.example.util.confirmedOrNull
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import com.example.ui.util.sharedText

/**
 * Distinguishes *why* a listing-create attempt failed, so the caller can show a
 * specific toast instead of one generic "check your connection or your package
 * limit" sentence that reads the same for both causes.
 */
sealed class ListingCreateResult {
    object Success : ListingCreateResult()
    // Publishing needs an active (non-expired) subscription; there is no listing limit.
    object NoActivePackage : ListingCreateResult()
    // The 1 listing plan already has a published listing (ownerListingLimit on the profile, set by the server).
    object PlanLimitReached : ListingCreateResult()
    object Failed : ListingCreateResult()
    /** The server refused the write (not the connection): recorded, and said as such. */
    object Refused : ListingCreateResult()
}

/**
 * Why [listingId] can't go live for [user] now, or null (an admin never has a plan). Resume asks what Publish asks: the server moves
 * a second listing of the 1 listing plan back to Draft by itself, so without this a Resume said "live again" and was undone.
 */
fun publishRefusal(user: AppUser?, own: List<SpaceListing>, listingId: String, nowMillis: Long): ListingCreateResult? {
    if (user == null) return ListingCreateResult.NoActivePackage
    if (user.role == UserRole.ADMIN) return null
    val expiry = user.ownerPackageExpiryMillis
    if (user.ownerPackageId == null || (expiry != null && expiry <= nowMillis)) return ListingCreateResult.NoActivePackage
    val limit = user.ownerListingLimit ?: return null
    return if (own.count { it.id != listingId && it.status == ListingStatus.ACTIVE } >= limit) ListingCreateResult.PlanLimitReached else null
}

/**
 * Bounds cold-start session restoration (see ProHostViewModel's init block) so a
 * slow — not fully offline — connection can't leave the splash screen up for
 * however long the underlying network call takes (the Firebase Functions SDK's
 * own default timeout is up to 70s, which reads as "hung" on a splash screen).
 */
private const val SESSION_RESTORE_TIMEOUT_MS = 15_000L

/** How long the space rules picked at Accept may take to upload before the host is told there is no connection. */
private const val AGREEMENT_UPLOAD_MS = 60_000L

/** How long the phone's own copy of the profile may still take once the server didn't answer (Firestore gives up on the server first). */
private const val STORED_PROFILE_TIMEOUT_MS = 5_000L

/** Opened without internet: how often the server is asked again to confirm the session. */
private const val SESSION_CONFIRM_RETRY_MS = 30_000L

/** Sign out waits this long for the server to forget this phone's push address; without internet it would wait for ever. */
private const val LOGOUT_WAIT_MS = 4_000L

class ProHostViewModel(
    val repository: ProHostRepository = ProHostRepository.getInstance()
) : ViewModel() {

    // Cross-cutting callables (e.g. sendPaymentReminder) used from several screens.
    private val functionsClient: com.example.data.gateway.FunctionsGateway = com.example.data.repository.RepositoryDefaults.functions()

    // Cold-start session restoration — the actual fix for "signed out whenever the app
    // is closed." repository.currentUser previously started (and, on a fresh process,
    // always stayed) null until the explicit phone-OTP flow set it; nothing anywhere
    // ever checked whether a Firebase Auth session already existed on disk and
    // rehydrated it. Firebase's own token persistence was never the problem — this
    // ViewModel's cold-start behavior simply never looked at it. Reuses
    // completeVerifiedLogin exactly as a fresh sign-in already does (resolve role via
    // the custom claim, then repository.login) rather than inventing a second way to
    // build an AppUser.
    private val _isRestoringSession = MutableStateFlow(
        runCatching { com.example.data.auth.SessionAuth.currentUser() != null }.getOrDefault(false)
    )
    val isRestoringSession: StateFlow<Boolean> = _isRestoringSession.asStateFlow()
    private val _sessionRestoreError = MutableStateFlow<String?>(null)
    val sessionRestoreError: StateFlow<String?> = _sessionRestoreError.asStateFlow()

    // Non-null when cold-start restoration finds a verified Firebase session (any
    // provider — email, Google or phone) whose registration was never completed.
    // ProHostAppRoot then opens LoginAuthScreen directly on the registration form.
    // The value is the verified phone for a phone sign-in, or "" for email/Google.
    private val _pendingRegistrationPhone = MutableStateFlow<String?>(null)
    val pendingRegistrationPhone: StateFlow<String?> = _pendingRegistrationPhone.asStateFlow()

    fun clearPendingRegistrationPhone() {
        _pendingRegistrationPhone.value = null
    }

    private val _canRetrySessionRestore = MutableStateFlow(false)
    /** True when the session couldn't be opened for lack of internet: the sign-in page then offers Retry. */
    val canRetrySessionRestore: StateFlow<Boolean> = _canRetrySessionRestore.asStateFlow()

    private var sessionRestoreJob: kotlinx.coroutines.Job? = null

    init {
        // A message about the last start ends with the sign-in: it used to stay and cover Requests and Saved.
        viewModelScope.launch {
            repository.currentUser.collect { if (it != null) showSessionRestoreError(null) }
        }
        com.example.data.auth.SessionAuth.currentUser()?.let { restoreSession(it) }
    }

    fun retrySessionRestore() {
        com.example.data.auth.SessionAuth.currentUser()?.let { restoreSession(it) }
    }

    private fun showSessionRestoreError(text: String?, canRetry: Boolean = false) {
        _sessionRestoreError.value = text
        _canRetrySessionRestore.value = canRetry
    }

    private fun restoreSession(firebaseUser: com.example.data.auth.SignedInUser) {
        showSessionRestoreError(null)
        _isRestoringSession.value = true
        sessionRestoreJob = viewModelScope.launch {
            // Read beside the server's answer: without internet this is the copy kept on the phone.
            val stored = async {
                try {
                    repository.getUserProfile(firebaseUser.uid)
                } catch (e: kotlinx.coroutines.CancellationException) {
                    throw e
                } catch (e: Exception) {
                    null
                }
            }
            AppHealth.started(HealthOp.SESSION_RESTORE)
            val openedOffline = try {
                completeStoredLogin(firebaseUser)
                AppHealth.ok(HealthOp.SESSION_RESTORE)
                false
            } catch (e: com.example.data.auth.AccountSuspendedException) {
                AppHealth.user(HealthOp.SESSION_RESTORE)
                endSuspendedSession()
                false
            } catch (e: kotlinx.coroutines.TimeoutCancellationException) {
                AppHealth.failed(HealthOp.SESSION_RESTORE, "TIMEOUT")
                openWithoutServer(firebaseUser, e, stored)
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                AppHealth.failed(HealthOp.SESSION_RESTORE, e)
                openWithoutServer(firebaseUser, e, stored)
            } finally {
                stored.cancel()
                _isRestoringSession.value = false
            }
            // Signed in with the phone's copy: the server still has to confirm the role and refresh the push token.
            while (openedOffline) {
                kotlinx.coroutines.delay(SESSION_CONFIRM_RETRY_MS)
                if (repository.currentUser.value?.id != firebaseUser.uid) break
                try {
                    completeStoredLogin(firebaseUser)
                    break
                } catch (e: com.example.data.auth.AccountSuspendedException) {
                    endSuspendedSession()
                    break
                } catch (e: kotlinx.coroutines.TimeoutCancellationException) {
                    continue
                } catch (e: kotlinx.coroutines.CancellationException) {
                    throw e
                } catch (e: Exception) {
                    continue
                }
            }
        }
    }

    /** The full sign-in of the session kept on the phone, as after a fresh sign-in; at most [SESSION_RESTORE_TIMEOUT_MS]. */
    private suspend fun completeStoredLogin(firebaseUser: com.example.data.auth.SignedInUser) {
        val user = kotlinx.coroutines.withTimeout(SESSION_RESTORE_TIMEOUT_MS) {
            // Force refresh ID token to instantly pick up any server-side custom claim changes (e.g. ADMIN role promotion)
            kotlinx.coroutines.withContext(com.example.util.ioDispatcher) {
                try {
                    com.example.data.auth.SessionAuth.refreshIdToken()
                } catch (e: kotlinx.coroutines.CancellationException) {
                    throw e
                } catch (e: Exception) {
                    // Non-fatal if offline
                }
            }
            com.example.data.auth.completeVerifiedLogin(repository, functionsClient, firebaseUser)
        }
        // Same completeness rule every sign-in path uses. Email/Google users have
        // no phone until KYC, so a phone check here used to sign them out on
        // every cold start.
        if (!user.isProfileComplete()) {
            repository.discardIncompleteSession()
            _pendingRegistrationPhone.value = firebaseUser.phoneNumber.orEmpty()
        }
    }

    /**
     * The server couldn't confirm the session ([cause]). A member whose profile is kept on the phone goes into the app, as without
     * internet any day; only a refused session, or none kept here, leaves the sign-in page, with the reason. True when it opened.
     */
    private suspend fun openWithoutServer(
        firebaseUser: com.example.data.auth.SignedInUser,
        cause: Exception,
        stored: kotlinx.coroutines.Deferred<AppUser?>
    ): Boolean {
        if (repository.currentUser.value != null) return false // the sign-in itself got through before the limit
        val stillSignedIn = runCatching { com.example.data.auth.SessionAuth.currentUser()?.uid == firebaseUser.uid }.getOrDefault(false)
        if (!stillSignedIn || cause.isSessionRefused()) {
            showSessionRestoreError(sharedText("err_session_unverified"))
            return false
        }
        val profile = kotlinx.coroutines.withTimeoutOrNull(STORED_PROFILE_TIMEOUT_MS) { stored.await() }
        if (profile != null && profile.isProfileComplete()) {
            repository.openStoredSession(profile)
            return true
        }
        showSessionRestoreError(sharedText("no_internet_try_again"), canRetry = true)
        return false
    }

    /** The server said the account is suspended: no session stays on the phone, and the sign-in page says why. */
    private suspend fun endSuspendedSession() {
        if (repository.currentUser.value != null) repository.logout(clearRemotePushToken = false)
        com.example.data.auth.SessionAuth.signOut()
        showSessionRestoreError(sharedText("srv_suspended"))
    }

    val pricingState: StateFlow<AdminPricingState> = repository.pricingState
    val spaces: StateFlow<List<SpaceListing>> = repository.spaces
    val isCloudConnected: StateFlow<Boolean> = repository.isCloudConnected
    // Admin-managed facility/category catalog — previously read only by AdminConsoleScreen
    // itself, so an admin's additions in "Schema Architecture" never reached the
    // create-listing wizard or Discovery's filter sheet, both of which used a
    // hardcoded FacilityCatalog.standard object instead. Exposed here so both can
    // read the same live, admin-editable list.
    val spaceArchitectureSchema: StateFlow<SpaceArchitectureSchema> = repository.spaceArchitectureSchema
    val users: StateFlow<List<AppUser>> = repository.users
    val currentUser: StateFlow<AppUser?> = repository.currentUser
    val auditLogs: StateFlow<List<AuditSecurityLog>> = repository.auditLogs
    val bookingRequests: StateFlow<List<RentalBookingRequest>> = repository.bookingRequests
    val hasLoadedBookingsOnce: StateFlow<Boolean> = repository.hasLoadedBookingsOnce
    val fcmAlerts: StateFlow<List<FCMAlert>> = repository.fcmAlerts
    val isOfflineMode: StateFlow<Boolean> = repository.isOfflineMode
    val syncStatusMessage: StateFlow<String?> = repository.syncStatusMessage

    fun markAllAlertsRead() {
        com.example.analytics.AnalyticsTracker.notificationMarkRead(all = true)
        repository.markAllAlertsRead()
    }

    fun markAlertAsRead(alertId: String) {
        repository.markAlertAsRead(alertId)
    }

    // Owner spaces — ownerId is the real, authoritative identity match (stamped at
    // create time and rules-enforced to equal the creating uid). This used to also
    // match on "ownerName contains fullName" as a fallback, which is a genuine
    // cross-tenant privacy bug: any host whose name is a substring of another
    // host's listed owner name (e.g. "Sara" inside "Sara Khalil Clinic") would see
    // that other host's real listings merged into their own dashboard.
    private val _pendingDeletionIds = mutableSetOf<String>()

    val ownerSpaces: StateFlow<List<SpaceListing>> = combine(spaces, currentUser) { list, user ->
        if (user == null) emptyList()
        else if (user.role == UserRole.ADMIN) list.filter { it.id !in _pendingDeletionIds }
        else list.filter { it.ownerId == user.id && it.id !in _pendingDeletionIds }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // Practitioner active & past bookings
    val practitionerBookings: StateFlow<List<RentalBookingRequest>> = combine(bookingRequests, currentUser) { list, user ->
        if (user == null) emptyList()
        else list.filter { it.practitionerId == user.id || it.practitionerEmail.equals(user.email, ignoreCase = true) }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // Owner incoming booking requests — same ownerId-only fix as ownerSpaces above;
    // mySpaceIds no longer needs the substring/phone fallback since it now only
    // ever contains listings this exact user genuinely owns.
    val ownerIncomingRequests: StateFlow<List<RentalBookingRequest>> = combine(bookingRequests, currentUser, spaces) { requests, user, allSpaces ->
        if (user == null) emptyList()
        else if (user.role == UserRole.ADMIN) requests
        else {
            val mySpaceIds = allSpaces.filter { it.ownerId == user.id }.map { it.id }.toSet()
            requests.filter { it.ownerId == user.id || mySpaceIds.contains(it.spaceId) }
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // Search/filter state (query, governorate, space type, formula, price, etc.) and
    // the resulting filtered-spaces list used to be duplicated here — an independently
    // maintained copy of exactly what DiscoveryViewModel already did, since
    // DiscoveryScreen (this block's only real caller) was never actually wired onto
    // DiscoveryViewModel. It now is (see DiscoveryScreen.kt) — this whole block is
    // gone, not just left dead, per the ViewModel-split effort.

    // Admin pricing/listing governance (setSubscriptionFee, resetSubscriptionFeeBaseline,
    // toggleListingVerification, toggleListingActive) used to be duplicated here — dead
    // leftovers from before AdminViewModel existed, still called from the "admin_forecast"
    // drawer dialog (a fully unreachable duplicate of AdminConsoleScreen's own Revenue &
    // Run-Rate tab), silently discarding the Boolean result with no success/failure
    // feedback of any kind. Both the dialog and these wrappers are removed; use
    // AdminViewModel's checked equivalents instead.

    // Mirrors the device's analytics choice onto the profile: server-side Measurement
    // Protocol events (functions/src/lib/ga4.ts) only send for GRANTED, and need the
    // app-instance id to join the same GA4 user.
    init {
        viewModelScope.launch {
          try {
            var lastWritten: String? = null
            combine(
                currentUser.map { it?.id }.distinctUntilChanged(),
                com.example.analytics.AnalyticsConsent.state
            ) { uid, consent -> uid to consent }.collectLatest { (uid, consent) ->
                if (uid == null || consent == com.example.analytics.ConsentState.UNKNOWN) return@collectLatest
                val instanceId = if (consent == com.example.analytics.ConsentState.GRANTED) {
                    kotlinx.coroutines.suspendCancellableCoroutine<String?> { cont ->
                        com.example.analytics.AnalyticsTracker.fetchAppInstanceId { id -> if (cont.isActive) cont.resumeWith(Result.success(id)) }
                    }
                } else null
                val key = "$uid|$consent|$instanceId"
                if (key == lastWritten) return@collectLatest
                try {
                    repository.firestoreService.updateUserProfileDocument(
                        uid,
                        mapOf(
                            "analyticsConsent" to consent.name,
                            "analyticsConsentAtMillis" to com.example.analytics.AnalyticsConsent.decidedAtMillis,
                            "gaAppInstanceId" to instanceId
                        )
                    )
                    lastWritten = key
                } catch (e: kotlinx.coroutines.CancellationException) {
                    throw e
                } catch (e: Exception) {
                    com.example.util.AppLog.w("ProHostVM", "Analytics consent mirror failed", e)
                }
            }
          } catch (e: kotlinx.coroutines.CancellationException) {
            throw e
          } catch (e: Exception) {
            com.example.util.AppLog.w("ProHostVM", "Analytics consent observer stopped", e)
          }
        }
    }

    // currentUser.role follows user_profiles live, but firestore.rules checks that read
    // the token's role claim only see an admin grant/revocation after a token refresh.
    init {
        viewModelScope.launch {
            var lastRole: UserRole? = null
            currentUser.collectLatest { user ->
                val role = user?.role
                if (role != null && lastRole != null && role != lastRole) {
                    try {
                        com.example.data.auth.SessionAuth.refreshIdToken()
                    } catch (e: kotlinx.coroutines.CancellationException) {
                        throw e
                    } catch (e: Exception) {
                        com.example.util.AppLog.w("ProHostVM", "Token refresh after role change failed: ${e.message}")
                    }
                }
                lastRole = role
            }
        }
    }

    // A sales agent's WhatsApp join link (pro-host.tech/join/{token}, PendingJoinLink): handed to claimJoinLink once the person
    // is signed in with a complete profile, then forgotten. Nothing is shown; a failure keeps it for the next start.
    init {
        com.example.data.sales.PendingJoinLink.restore(com.example.util.nowMillis())
        viewModelScope.launch {
            kotlinx.coroutines.flow.combine(currentUser, com.example.data.sales.PendingJoinLink.token) { user, token ->
                if (user != null && user.isProfileComplete()) token else null
            }.distinctUntilChanged().collect { token ->
                if (token == null) return@collect
                functionsClient.claimJoinLink(token).onSuccess { outcome ->
                    com.example.data.sales.PendingJoinLink.clear()
                    com.example.util.AppLog.i("ProHostVM", "Join link: $outcome")
                }
            }
        }
    }

    // A sales agent's personal code (docs/SALES_API.md "Agent codes"): one that came by link or install is handed to the server once the
    // person is signed in with a complete profile; the Premium page reads the state and lets them type one. The server decides.
    private val _agentCode = MutableStateFlow(com.example.data.sales.AgentCodeState.NONE)
    val agentCode: StateFlow<com.example.data.sales.AgentCodeState> = _agentCode.asStateFlow()

    init {
        com.example.data.sales.PendingAgentCode.restore(com.example.util.nowMillis())
        viewModelScope.launch {
            combine(currentUser, com.example.data.sales.PendingAgentCode.code) { user, code ->
                user?.id to (if (user != null && user.isProfileComplete()) code else null)
            }.distinctUntilChanged().collect { (uid, code) ->
                if (uid == null) _agentCode.value = com.example.data.sales.AgentCodeState.NONE
                if (uid == null || code == null) return@collect
                functionsClient.claimAgentCode(code, "link").onSuccess { reply ->
                    com.example.data.sales.PendingAgentCode.clear()
                    if (currentUser.value?.id == uid) _agentCode.value = reply.state
                    com.example.util.AppLog.i("ProHostVM", "Agent code link: ${reply.outcome}")
                    com.example.data.sales.AgentCodeReply.errorText(reply.outcome)?.let { com.example.ui.util.UiMessages.show(sharedText(it), long = true) }
                }
            }
        }
    }

    /** Reads the account's code state for the Premium page (nothing is shown when it can't be read). */
    fun refreshAgentCode() {
        val uid = currentUser.value?.id ?: return
        viewModelScope.launch {
            functionsClient.claimAgentCode(null, "typed").onSuccess { if (currentUser.value?.id == uid) _agentCode.value = it.state }
        }
    }

    /** A typed or pasted code; [done] gets the server's outcome, or null when it couldn't be asked. */
    fun claimAgentCode(code: String, done: (outcome: String?) -> Unit) {
        val uid = currentUser.value?.id
        viewModelScope.launch {
            val reply = functionsClient.claimAgentCode(code, "typed").getOrNull()
            if (reply != null && currentUser.value?.id == uid) _agentCode.value = reply.state
            done(reply?.outcome)
        }
    }

    // The incentive program card on the Profile page (owner, 1 Jan 2027): null (no card) until the server answered for this account.
    private val _incentiveProgram = MutableStateFlow<com.example.data.sales.IncentiveProgramState?>(null)
    val incentiveProgram: StateFlow<com.example.data.sales.IncentiveProgramState?> = _incentiveProgram.asStateFlow()

    init {
        viewModelScope.launch {
            currentUser.map { it?.id }.distinctUntilChanged().collect { _incentiveProgram.value = null }
        }
    }

    /** Reads where the account's request stands; the card stays as it was when it can't be read. */
    fun refreshIncentiveProgram() {
        val uid = currentUser.value?.id ?: return
        viewModelScope.launch {
            functionsClient.incentiveProgram(start = false).onSuccess { if (currentUser.value?.id == uid) _incentiveProgram.value = it }
        }
    }

    /**
     * The request is one page for everybody, from the app, the website or a shared link: [done] gets its address, with this account's
     * details filled in. Null when it couldn't be asked; an account whose request is already with ProHost gets the card's new state instead.
     */
    fun startIncentiveRequest(done: (url: String?) -> Unit) {
        val uid = currentUser.value?.id
        viewModelScope.launch {
            val reply = functionsClient.incentiveProgram(start = true).getOrNull()?.takeIf { currentUser.value?.id == uid }
            if (reply != null) _incentiveProgram.value = reply.copy(url = null)
            done(reply?.url)
        }
    }

    // Pushes come in each person's app language (owner, 19 Dec 2026). The shell reports the language ([appLanguageChanged]); it is
    // saved as `appLanguage` on a signed-in, complete profile: once per run, and again when the person changes it. Nothing is shown.
    private val appLanguage = MutableStateFlow<String?>(null)

    /** The app's language tag ("ar", "ar-LB", "en-US"…), from the shell. */
    fun appLanguageChanged(languageTag: String) {
        appLanguage.value = if (languageTag.substringBefore('-').lowercase() == "ar") "ar" else "en"
    }

    /** A host opened the wizard for a new place. Nothing is shown, and a failure changes nothing for the host. */
    fun noteListingStarted() {
        val user = currentUser.value?.takeIf { it.role == UserRole.PRO_HOST } ?: return
        viewModelScope.launch { runCatching { repository.noteListingStarted(user.id) } }
    }

    init {
        viewModelScope.launch {
            combine(currentUser, appLanguage) { user, language ->
                if (user != null && user.isProfileComplete() && language != null) user.id to language else null
            }.distinctUntilChanged().collect { saved ->
                if (saved != null) repository.saveAppLanguage(saved.first, saved.second)
            }
        }
    }

    // Email + password accounts whose address isn't confirmed yet (Profile shows a reminder).
    private val _needsEmailVerification = MutableStateFlow(false)
    val needsEmailVerification: StateFlow<Boolean> = _needsEmailVerification.asStateFlow()

    /** Screenshot tests only: show Profile's "Verify your email" reminder. */
    fun showEmailVerificationReminderForTest() { _needsEmailVerification.value = true }

    /**
     * On app resume: reloads the Firebase user; once the person tapped the verification link, the
     * refreshed token carries email_verified and assignInitialRole mirrors it onto the profile.
     * Never blocks anything — email is not a requirement.
     */
    fun refreshEmailVerification() {
        viewModelScope.launch {
            try {
                val auth = com.example.data.auth.AuthDefaults.gateway()
                if (!auth.usesPassword || currentUser.value?.emailVerified == true) {
                    _needsEmailVerification.value = false
                    return@launch
                }
                val verified = auth.refreshEmailVerified()
                if (verified) functionsClient.ensureInitialRole()
                _needsEmailVerification.value = !verified
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                com.example.util.AppLog.w("ProHostViewModel", "email verification refresh failed: ${e.message}")
            }
        }
    }

    fun resendEmailVerification() {
        viewModelScope.launch {
            try {
                val result = functionsClient.sendVerificationEmailLink()
                val msg = if (result.isSuccess) {
                    sharedText("verification_email_sent_check_your_inbox")
                } else {
                    result.exceptionOrNull()?.toUserMessage(sharedText("couldn_t_send_the_verification_email_pleas"))
                        ?: sharedText("couldn_t_send_the_verification_email_pleas")
                }
                UiMessages.show(msg, long = true)
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                reportFailure(e, "couldn_t_send_the_verification_email_pleas")
            }
        }
    }

    // Set by OwnerHubScreen right before redirecting to Subscriptions after a
    // NoActivePackage Publish rejection — the id of
    // the Draft that was just saved in place of the blocked Publish attempt.
    // OwnerSubscriptionsScreen reads this (same shared ViewModel instance across
    // both screens) to surface a banner and thread the id into whichever purchase
    // the host makes next, so it auto-publishes without a second trip through the
    // wizard. Purely a client-side UX convenience — the real correlation once a
    // payment is launched is pendingPlayPublishDraftId, read by playBillingRtdn.
    private val _pendingAutoPublishDraftId = MutableStateFlow<String?>(null)
    val pendingAutoPublishDraftId: StateFlow<String?> = _pendingAutoPublishDraftId.asStateFlow()

    fun setPendingAutoPublishDraft(draftId: String?) {
        _pendingAutoPublishDraftId.value = draftId
    }

    /** Google Play Billing (Premium screen, Profile link, app-resume hooks). */
    /** Android: BillingController (the app reads it as `viewModel.billing`). */
    val platformBilling: AppBilling = BillingDefaults.create(viewModelScope, repository, currentUser, pendingAutoPublishDraftId)

    // "A saved draft is waiting on a subscription" is over once the plan is active: the server publishes that draft.
    init {
        viewModelScope.launch { platformBilling.billingSuccess.collect { if (it != null) _pendingAutoPublishDraftId.value = null } }
    }

    // payBookingViaWhish (booking rent settlement inside the app) is gone —
    // Specialist and Pro Host settle rent entirely outside the app now. Host
    // acceptance (see acceptBookingRequest below) records the deal instead: a
    // signed leasing agreement uploaded to Storage, not a payment flag.

    private val _topHashtags = MutableStateFlow<List<String>>(emptyList())
    val topHashtags: StateFlow<List<String>> = _topHashtags.asStateFlow()

    /** Called once by OwnerHubScreen right before opening CreateListingDialog — a
     *  fixed snapshot for that session of the wizard, not a live subscription. */
    fun refreshTopHashtags() {
        viewModelScope.launch {
            try {
                _topHashtags.value = repository.fetchTopHashtags()
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                com.example.util.AppLog.e("ProHostVM", "Operation failed", e)
            }
        }
    }

    fun addUserSuggestedSchemaItem(
        category: String,
        name: String,
        scopedToIds: List<String> = emptyList(),
        amenityGroup: String = ""
    ) {
        val trimmed = name.trim()
        if (trimmed.isBlank()) return
        val item = SchemaItem(
            id = "USR-" + category.take(3) + "-" + com.example.util.nowMillis().toString().takeLast(6),
            name = trimmed,
            category = category,
            isSystemDefault = false,
            isEnabled = true,
            scopedToIds = scopedToIds,
            amenityGroup = amenityGroup
        )
        viewModelScope.launch {
            try {
                repository.addUserSuggestedSchemaItem(item)
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                com.example.util.AppLog.e("ProHostVM", "Operation failed", e)
            }
        }
    }

    // --- Space Owner Listing Creation ---
    suspend fun createNewSpaceListing(listing: SpaceListing): ListingCreateResult {
        val user = currentUser.value
        // ADMIN never purchases/holds a real package at all (grantAdminRole/
        // bootstrapSuperAdmin only ever set role) — matching OwnerHubScreen's own
        // unconditional "unlimited access" treatment for Admin rather than the gate
        // below, which exists to meter a real host's purchased package, not to block
        // an account that never has one.
        val isAdmin = user?.role == UserRole.ADMIN

        // Publishing straight to ACTIVE requires an active, non-expired subscription
        // (firestore.rules' hasActivePackage() enforces the same rule); Drafts are exempt.
        if (!isAdmin && listing.status == ListingStatus.ACTIVE && !hasActivePackage(user)) {
            repository.addAuditLog(
                actionType = "LISTING_BLOCKED_NO_PACKAGE",
                details = "Owner attempted to publish without an active subscription.",
                severity = "WARN"
            )
            com.example.analytics.AnalyticsTracker.listingPublishBlocked("no_active_package")
            return ListingCreateResult.NoActivePackage
        }

        // The 1 listing plan: checked before publishing (the server would move a second one back to Draft anyway).
        val limit = user?.ownerListingLimit
        if (!isAdmin && listing.status == ListingStatus.ACTIVE && limit != null &&
            myOwnSpaces().count { it.id != listing.id && it.status == ListingStatus.ACTIVE } >= limit
        ) {
            com.example.analytics.AnalyticsTracker.listingPublishBlocked("plan_limit")
            return ListingCreateResult.PlanLimitReached
        }

        // Reports the real Firestore result now — this used to return an
        // unconditional true for a listing that was never actually persisted.
        val saved = repository.addSpaceListing(listing)
        if (saved) {
            if (listing.status == ListingStatus.ACTIVE) com.example.analytics.AnalyticsTracker.listingPublish(listing)
            else com.example.analytics.AnalyticsTracker.listingDraftSaved(listing)
        } else {
            com.example.analytics.AnalyticsTracker.appError("listing_publish", "write_failed")
        }
        return when {
            saved -> ListingCreateResult.Success
            repository.lastListingSaveFailure == com.example.util.SaveFailures.REFUSED -> ListingCreateResult.Refused
            else -> ListingCreateResult.Failed
        }
    }

    /**
     * [createNewSpaceListing], waiting at most WRITE_CONFIRM_MS: null = no answer yet, the write is queued on the phone. The write
     * itself goes on, so one that the server refuses later (the phone back online) is still recorded and said, never lost in silence.
     */
    suspend fun createListingConfirmed(listing: SpaceListing): ListingCreateResult? = confirmedOrLater(
        write = { createNewSpaceListing(listing) },
        onLate = { if (it == ListingCreateResult.Refused || it == ListingCreateResult.Failed) UiMessages.show(sharedText("listing_save_refused"), long = true) }
    )

    /** [saveListingDraft] and [updateOwnerListing] the same way: null = not confirmed yet, and a later refusal is said. */
    suspend fun saveDraftConfirmed(listing: SpaceListing, autosave: Boolean = false): Boolean? = confirmedOrLater(
        write = { saveListingDraft(listing, autosave) },
        onLate = { ok -> if (!ok && !autosave) UiMessages.show(sharedText("listing_save_refused"), long = true) }
    )

    suspend fun updateListingConfirmed(updated: SpaceListing): Boolean? = confirmedOrLater(
        write = { updateOwnerListing(updated) },
        onLate = { ok -> if (!ok) UiMessages.show(sharedText("listing_save_refused"), long = true) }
    )

    /** The string that says why the last listing save failed: the server refused it, or the connection. */
    fun listingSaveFailureKey(connectionKey: String): String =
        if (repository.lastListingSaveFailure == com.example.util.SaveFailures.REFUSED) "listing_save_refused" else connectionKey

    private suspend fun <T : Any> confirmedOrLater(write: suspend () -> T, onLate: (T) -> Unit): T? {
        val job = viewModelScope.async { write() }
        confirmedOrNull { job.await() }?.let { return it }
        viewModelScope.launch {
            try {
                onLate(job.await())
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                com.example.util.AppLog.e("ProHostVM", "A queued listing save failed", e)
            }
        }
        return null
    }

    /** The person's own listings read from the live list: `ownerSpaces.value` stays empty while no screen collects it. */
    private fun myOwnSpaces(): List<SpaceListing> = spaces.value.filter { it.ownerId == currentUser.value?.id }

    private fun hasActivePackage(user: AppUser?): Boolean {
        if (user?.ownerPackageId == null) return false
        val expiry = user.ownerPackageExpiryMillis
        return expiry == null || expiry > com.example.util.nowMillis()
    }

    // An owner had no in-app way to correct a mistake in, or take down, their own
    // published listing — updateSpaceListing/deleteSpaceListing were only ever called
    // from the Admin Console. Firestore rules already permit the owning user to update/
    // delete their own workspace_listings document directly, so this just exposes the
    // existing repository methods (which already safely preserve isVerified/
    // isActiveSubscription/subscriptionExpiryMillis/ownerId regardless of caller).
    suspend fun updateOwnerListing(updated: SpaceListing): Boolean {
        return repository.updateSpaceListing(updated).also { ok ->
            if (ok) com.example.analytics.AnalyticsTracker.listingUpdate(updated)
        }
    }

    /**
     * Pro Host "Change price" (ChangePriceSheet): one slot's new price plus, per affected booking,
     * whether it keeps its price, updates now or from the next term. [onDone] gets true on success.
     */
    fun changeSlotPrice(
        space: SpaceListing,
        slot: com.example.ui.util.PriceChange.PriceSlot,
        newPrice: Double,
        decisions: Map<String, PriceChangeMode>,
        onDone: (Boolean) -> Unit
    ) {
        viewModelScope.launch {
            try {
                val result = repository.changeSlotPrice(space.id, slot.ref, newPrice, decisions).getOrThrow()
                com.example.analytics.AnalyticsTracker.listingPriceChange(
                    space, slot.ref.kind.name, newPrice > slot.price,
                    result.affected, result.now, result.nextTerm, result.keep
                )
                val note = when {
                    result.affected == 0 -> sharedText("price_updated")
                    result.affected == 1 -> sharedText("price_updated_the_tenant_requester_was_not")
                    else -> sharedText("price_updated_x_tenants_requesters_were_no", result.affected)
                }
                UiMessages.show(note, long = true)
                onDone(true)
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                reportFailure(e, "couldn_t_change_the_price_please_try_again")
                onDone(false)
            }
        }
    }

    suspend fun deleteOwnerListing(spaceId: String): Boolean {
        _pendingDeletionIds.add(spaceId)
        val result = repository.deleteSpaceListing(spaceId)
        if (!result) _pendingDeletionIds.remove(spaceId) else com.example.analytics.AnalyticsTracker.listingDelete()
        return result
    }

    // Sign-in/registration (phone OTP + Google Sign-In) moved to AuthViewModel —
    // see its doc comment. Every method/state field there had exactly one caller
    // (LoginAuthScreen) before this move.

    // registerMember(...)/login(...) synchronous wrappers were removed here — both let a
    // caller hand in an arbitrary role with zero server verification (the exact bug this
    // whole auth rewrite exists to close). Registration/sign-in now only ever happens
    // through the phone-verification flow above (or Google Sign-In, itself gated on
    // completing that same phone verification), which resolve role via Firebase Auth +
    // Cloud Functions custom claims.
    //
    // switchUserRole(...) was also removed — it let any already-logged-in user instantly
    // become ADMIN locally with no server check. A real role change now only happens via
    // grantAdminRole() (Admin-to-Admin grants) or grantEntitlement() promoting a SPECIALIST
    // to PRO_HOST the moment their Google Play subscription activates — never a free,
    // client-invocable "upgrade" call.

    // Accepted-booking occupancy per listing (public projection), watched while a listing is open.
    private val _occupancy = MutableStateFlow<Map<String, List<RentalBookingRequest>>>(emptyMap())
    val occupancy: StateFlow<Map<String, List<RentalBookingRequest>>> = _occupancy.asStateFlow()
    private val occupancyListeners = mutableMapOf<String, com.example.data.gateway.ListenerHandle>()
    private val occupancyWatchers = mutableMapOf<String, Int>()

    /** Starts (or shares) the live occupancy feed for [spaceId]; pair with [unwatchOccupancy]. */
    fun watchOccupancy(spaceId: String) {
        occupancyWatchers[spaceId] = (occupancyWatchers[spaceId] ?: 0) + 1
        if (spaceId in occupancyListeners) return
        repository.firestoreService.listenOccupancy(spaceId) { list ->
            _occupancy.update { it + (spaceId to list) }
        }?.let { occupancyListeners[spaceId] = it }
    }

    fun unwatchOccupancy(spaceId: String) {
        val left = (occupancyWatchers[spaceId] ?: 1) - 1
        if (left > 0) { occupancyWatchers[spaceId] = left; return }
        occupancyWatchers.remove(spaceId)
        occupancyListeners.remove(spaceId)?.remove()
        _occupancy.update { it - spaceId }
    }

    override fun onCleared() {
        occupancyListeners.values.forEach { it.remove() }
        occupancyListeners.clear()
        super.onCleared()
        platformBilling.endConnection()
    }

    fun logout() {
        com.example.analytics.AnalyticsTracker.logout()
        // Run in viewModelScope so repository.logout() (suspend) completes the
        // FCM-token-clear write *before* signOut() invalidates the auth context —
        // previously repository.logout() launched a fire-and-forget coroutine that
        // raced against signOut() and the write often arrived with no auth.
        sessionRestoreJob?.cancel()
        viewModelScope.launch {
            try {
                confirmedOrNull(LOGOUT_WAIT_MS) { repository.logout() }
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                com.example.util.AppLog.w("ProHostViewModel", "logout error: ${e.message}")
            }
            // No answer in time (no internet): signed out here all the same, never left in the account.
            if (repository.currentUser.value != null) repository.logout(clearRemotePushToken = false)
            com.example.data.auth.SessionAuth.signOut()
            com.example.data.auth.SessionAuth.clearCredentials()
        }
    }

    /**
     * Permanently deletes the signed-in user's own account (functions/src/roles/
     * deleteOwnAccount.ts) — their owned listings, uploaded documents, Firestore
     * profile, and Firebase Auth account itself. Only signs the client out
     * locally once the server confirms the account is actually gone; on failure
     * the caller is still signed in and nothing has changed, so it's safe to
     * show an error and let the user retry.
     */
    suspend fun deleteAccount(): Result<Unit> {
        if (com.example.data.auth.AccountDeletion.prepare?.invoke() == false) {
            return Result.failure(com.example.data.auth.AccountDeletionCancelled())
        }
        val result = functionsClient.deleteOwnAccount()
        if (result.isSuccess) {
            com.example.analytics.AnalyticsTracker.accountDeleted()
            com.example.data.auth.SessionAuth.signOut()
            com.example.data.auth.SessionAuth.clearCredentials()
            // The profile doc (and its fcmToken field) is already gone server-side —
            // skip the token-clear write here, since it would otherwise just
            // resurrect a stub user_profiles/{uid} doc post-deletion.
            repository.logout(clearRemotePushToken = false)
        }
        return result
    }

    /**
     * "Download my data" (E13, owner OK 3 Dec 2026): the signed-in person's own data as a JSON file, or null when it failed
     * (the message is already shown). The server allows one download an hour.
     */
    suspend fun exportMyData(): com.example.data.gateway.DataExportFile? {
        val result = functionsClient.exportMyData()
        val error = result.exceptionOrNull() ?: return result.getOrNull()
        if (error is kotlinx.coroutines.CancellationException) throw error
        if (com.example.data.auth.CallableFailures.describe(error)?.code == "RESOURCE_EXHAUSTED") {
            UiMessages.show(sharedText("download_my_data_once_an_hour"), long = true)
        } else {
            reportFailure(error as? Exception ?: Exception(error), "download_my_data_failed")
        }
        return null
    }

    /**
     * Uploads [uri] as the signed-in user's profile photo and saves it. Returns null on success,
     * else a message to show (RequirementsSheet keeps the booking selection either way).
     */
    /** Saves the WhatsApp number (the phone step of RequirementsSheet / KycScreen); null on success, else a message. */
    suspend fun saveWhatsAppNumber(e164Phone: String, source: String = "requirements"): String? = try {
        if (savedOrQueued { repository.saveWhatsAppNumber(e164Phone) }) {
            com.example.analytics.AnalyticsTracker.kycComplete(source)
            null
        } else sharedText("the_number_couldn_t_be_saved_check_your_co")
    } catch (e: kotlinx.coroutines.CancellationException) {
        throw e
    } catch (e: Exception) {
        com.example.util.AppLog.e("ProHostVM", "saveWhatsAppNumber failed", e)
        com.example.analytics.AnalyticsTracker.appError("whatsapp_number_save", com.example.analytics.AnalyticsTracker.errorCode(e))
        e.toUserMessage(sharedText("the_number_couldn_t_be_saved_please_try_ag"))
    }

    /**
     * A profile write: false when the server refused it. Without internet it stays queued on the phone and goes out later: the screen
     * goes on (the live profile already shows it) and the person is told.
     */
    private suspend fun savedOrQueued(write: suspend () -> Boolean): Boolean {
        val saved = confirmedOrNull { write() }
        if (saved == null) UiMessages.show(sharedText("saved_will_send_when_online"), long = true)
        return saved != false
    }

    suspend fun updateProfilePhoto(file: com.example.util.PickedFile): String? {
        val uid = currentUser.value?.id ?: return sharedText("your_session_expired_please_sign_in_again_2")
        return try {
            val url = com.example.util.uploadOrNull { repository.storage.uploadProfilePicture(uid, file) }
                ?: return sharedText("the_photo_couldn_t_be_uploaded_check_your")
            val saved = savedOrQueued { repository.updateProfilePicture(url) }
            com.example.analytics.AnalyticsTracker.profilePhotoUpload(saved, "requirements")
            if (saved) null else sharedText("the_photo_couldn_t_be_saved_please_try_aga")
        } catch (e: kotlinx.coroutines.CancellationException) {
            throw e
        } catch (e: Exception) {
            com.example.analytics.AnalyticsTracker.profilePhotoUpload(false, "requirements")
            reportFailure(e, "the_photo_couldn_t_be_uploaded_please_try")
            sharedText("the_photo_couldn_t_be_uploaded_please_try")
        }
    }

    /** Profile > Notifications: news about ProHost on or off. */
    fun setAnnouncements(on: Boolean) {
        viewModelScope.launch {
            val saved = try {
                savedOrQueued { repository.setAnnouncements(on) }
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                reportFailure(e, "couldn_t_save_that_please_try_again")
                false
            }
            if (!saved) UiMessages.show(sharedText("couldn_t_save_that_please_try_again"))
        }
    }

    /** Saves country + city (RequirementsSheet hosting step); returns an error message or null. */
    suspend fun updateAddress(country: String, city: String): String? = try {
        if (savedOrQueued { repository.updateAddress(country, city) }) {
            com.example.analytics.AnalyticsTracker.profileUpdate("address")
            null
        } else sharedText("your_address_couldn_t_be_saved_please_try")
    } catch (e: kotlinx.coroutines.CancellationException) {
        throw e
    } catch (e: Exception) {
        reportFailure(e, "your_address_couldn_t_be_saved_please_try")
        sharedText("your_address_couldn_t_be_saved_please_try")
    }

    /** Saves Profile details: false when refused, null when there is no internet (it stays queued on the phone and goes out later). */
    suspend fun updateProfile(
        name: String,
        specialty: String,
        phone: String,
        country: String,
        governorate: String,
        city: String,
        profilePictureUrl: String? = null
    ): Boolean? {
        return confirmedOrNull { repository.updateCurrentUserProfile(name, specialty, phone, country, governorate, city, profilePictureUrl) }
            .also { if (it != false) com.example.analytics.AnalyticsTracker.profileUpdate("profile") }
    }

    // Fires exactly once per space-detail view (call from a LaunchedEffect(space.id),
    // not on every recomposition) — real engagement data replacing the old fixed 850
    // placeholder.
    fun registerSpaceView(space: SpaceListing, subdivisionId: String? = null) {
        repository.incrementSpaceViewCount(space.id)
        // The opened listing itself (also when it isn't in the loaded Explore page: deep link, paging),
        // with the room the person tapped.
        com.example.analytics.AnalyticsTracker.viewItem(space, space.subdivisions.firstOrNull { it.id == subdivisionId })
    }

    // --- WhatsApp Direct Connection ---
    fun launchWhatsAppInquiry(
        space: SpaceListing,
        selectedFormula: RentalFormula? = null,
        request: RentalBookingRequest? = null,
        subdivision: Subdivision? = null
    ) = openHostWhatsApp(space, selectedFormula, request, subdivision, listingKnown = true)

    /**
     * WhatsApp to the host of [request] when its listing can't be read any more (the host paused it after renting, or it was
     * removed): the booking itself holds the host's name and number, so the person can always reach their host.
     */
    fun launchWhatsAppAboutBooking(request: RentalBookingRequest) = openHostWhatsApp(
        space = SpaceListing(
            id = request.spaceId, title = request.spaceTitle, spaceType = SpaceType.PRIVATE_OFFICE,
            governorate = request.governorate, district = request.spaceDistrict, streetAddress = "", floorInfo = "",
            lat = 0.0, lng = 0.0, isShared = false, complementarySpecialties = emptyList(), residentPractitioners = emptyList(),
            essentialFacilities = emptyList(), equipment = emptyList(), rules = PremisesRules(),
            ownerId = request.ownerId, ownerName = request.ownerName, ownerPhone = request.ownerPhone, ownerEmail = ""
        ),
        selectedFormula = request.formula, request = request, subdivision = null, listingKnown = false
    )

    /** [listingKnown] false: [space] holds only what the booking knew, so its place, code and statistics are left out. */
    private fun openHostWhatsApp(
        space: SpaceListing,
        selectedFormula: RentalFormula?,
        request: RentalBookingRequest?,
        subdivision: Subdivision?,
        listingKnown: Boolean
    ) {
        val user = currentUser.value
        val professionalName = user?.fullName?.takeIf { it.isNotBlank() } ?: sharedText("a_prohost_specialist")
        val specialty = user?.specialty?.takeIf { it.isNotBlank() } ?: sharedText("independent_specialist")
        val cleanPhone = formatWhatsAppNumber(space.ownerPhone)
        if (cleanPhone.isBlank()) {
            UiMessages.show(sharedText("this_host_hasn_t_added_a_whatsapp_number_y"))
            return
        }

        val attendeeLine = request?.let { com.example.ui.util.AttendeePricing.bookingSummary(it) }
        fun fromPrice(price: com.example.ui.util.SpaceCalculationUtils.PriceDisplay) =
            sharedText("from_xx", com.example.ui.util.ListingPrice.amountText(price.amount), price.unitLabel)
        val priceLabel = when {
            attendeeLine != null -> sharedText("per_attendee_x", attendeeLine)
            subdivision != null -> {
                val price = com.example.ui.util.SpaceCalculationUtils.findLowestPriceForSubdivision(subdivision)
                if (price.amount > 0.0) fromPrice(price) else localizedLabel(subdivision.pricing.strategyType.displayName)
            }
            selectedFormula != null -> {
                val unit = com.example.ui.util.SpaceCalculationUtils.rateUnitLabel(selectedFormula.type)
                com.example.util.NumberFormats.usdAuto(selectedFormula.rateUsd) + unit
            }
            else -> {
                fromPrice(com.example.ui.util.SpaceCalculationUtils.findLowestConfiguredPrice(space))
            }
        }
        // The booked room by its name. (The formula's description is the dates and times: they are in the booking details.)
        val roomLabel = subdivision?.name
            ?: if (request != null) request.subdivisionName?.takeIf { it.isNotBlank() }
            else selectedFormula?.scheduleDescription?.takeIf { it.isNotBlank() }

        val bookingDetails = if (request != null) {
            val daysStr = request.selectedDays.ifEmpty { request.formula.daysOfWeek }.joinToString { localizedLabel(it) }
            val timesStr = if (request.selectedStartHour.isNotBlank() && request.selectedEndHour.isNotBlank())
                "${request.selectedStartHour}–${request.selectedEndHour}"
            else "${request.formula.startHour}–${request.formula.endHour}"
            val shiftStr = request.selectedShift.takeIf { it.isNotBlank() }?.let { " · ${localizedLabel(it)}" } ?: ""
            buildString {
                appendLine()
                appendLine()
                appendLine(sharedText("booking_details"))
                if (request.displayCode.isNotBlank()) appendLine(sharedText("request_x_2", request.displayCode))
                // Dated requests carry their real dates and times; older ones weekdays and hours.
                val dated = request.selectedDateTimeRange.takeIf { request.dateModel == 2 && it.isNotBlank() }
                if (dated != null) {
                    appendLine(sharedText("schedule") + ":")
                    com.example.ui.util.BookingTiming.lines(request).forEach { appendLine("• $it") }
                } else appendLine(sharedText("schedule_x_xx", daysStr, timesStr, shiftStr))
                // Duration in the booking's own unit (hours / shifts / days, months only for monthly).
                appendLine(sharedText("start_xx", com.example.ui.util.BookingTiming.start(request), " · " + com.example.ui.util.BookingTiming.duration(request)))
                if (attendeeLine != null) appendLine(sharedText("attendees_x", attendeeLine))
                appendLine(sharedText("total_x_usd_2", com.example.ui.util.ListingPrice.amountText(request.totalAmountUsd)))
                if (request.clinicalNotes.isNotBlank()) appendLine(sharedText("notes_x", request.clinicalNotes))
            }.trimEnd()
        } else ""

        val rawMessage = buildString {
            appendLine(sharedText("hi_x", space.ownerName))
            appendLine()
            appendLine(sharedText("i_m_x_x_and_i_found_your_space_on_prohost", professionalName, specialty))
            appendLine()
            appendLine(sharedText("whatsapp_space_line", space.title))
            if (listingKnown) appendLine(sharedText("location_x", space.locationLine()))
            if (roomLabel != null) appendLine(sharedText("room_area_x", roomLabel))
            appendLine(sharedText("whatsapp_price_line", priceLabel))
            append(bookingDetails)
            appendLine()
            appendLine()
            append(if (listingKnown) sharedText("i_d_love_to_discuss_availability_and_next", space.publicCode) else sharedText("whatsapp_about_my_booking"))
        }

        try {
            val encoded = com.example.util.formUrlEncode(rawMessage)
            val url = "https://wa.me/$cleanPhone?text=$encoded"
            com.example.ui.util.PlatformActions.require().openUrl(url)
            if (listingKnown) {
                com.example.analytics.AnalyticsTracker.generateLead(space, subdivision)
                repository.incrementSpaceInquiryCount(space.id)
            }
            repository.addAuditLog(
                actionType = "WHATSAPP_INQUIRY_SPECIALIST_TO_HOST",
                details = "${professionalName} contacted host ${space.ownerName} via WhatsApp about listing '${space.title}' (${space.id})" +
                    (request?.let { " regarding booking #${it.id}" } ?: ""),
                severity = "INFO"
            )
        } catch (e: Exception) {
            UiMessages.show(sharedText("could_not_launch_whatsapp_showing_copied_m"))
        }
    }

    fun launchWhatsAppToPractitioner(request: RentalBookingRequest) {
        val user = currentUser.value
        val ownerName = user?.fullName ?: sharedText("workspace_host")
        val daysStr = if (request.selectedDays.isNotEmpty()) request.selectedDays.joinToString() else request.formula.daysOfWeek.joinToString()
        val timesStr = if (request.selectedStartHour.isNotBlank() && request.selectedEndHour.isNotBlank()) {
            "${request.selectedStartHour} - ${request.selectedEndHour}"
        } else {
            "${request.formula.startHour} - ${request.formula.endHour}"
        }

        val rawMessage = sharedText("hello_x", request.practitionerName) +
                sharedText("i_am_x_regarding_your_booking_request_x_fo", ownerName, request.publicCode, request.spaceTitle) +
                (request.selectedDateTimeRange.takeIf { request.dateModel == 2 && it.isNotBlank() }
                    ?.let { sharedText("schedule") + ":\n" + com.example.ui.util.BookingTiming.lines(request).joinToString("") { line -> "• $line\n" } }
                    ?: sharedText("requested_schedule_x_x_x", daysStr, timesStr, localizedLabel(request.formula.type.displayName))) +
                sharedText("status_x", localizedLabel(request.status.displayName)) +
                sharedText("let_s_discuss_onboarding_and_walk_through")

        val cleanPhone = formatWhatsAppNumber(request.practitionerPhone)
        if (cleanPhone.isBlank()) {
            UiMessages.show(sharedText("this_professional_hasn_t_added_a_whatsapp"))
            return
        }
        try {
            val encoded = com.example.util.formUrlEncode(rawMessage)
            val url = "https://wa.me/$cleanPhone?text=$encoded"
            com.example.ui.util.PlatformActions.require().openUrl(url)
            com.example.analytics.AnalyticsTracker.contactSpecialist()
            repository.addAuditLog(
                actionType = "WHATSAPP_INQUIRY_HOST_TO_SPECIALIST",
                details = "$ownerName contacted specialist ${request.practitionerName} via WhatsApp about booking #${request.id} ('${request.spaceTitle}')",
                severity = "INFO"
            )
        } catch (e: Exception) {
            UiMessages.show(sharedText("could_not_launch_whatsapp"))
        }
    }

    /** Digits for a wa.me link, or "" when there is no usable number. */
    fun formatWhatsAppNumber(raw: String): String {
        val digits = raw.filter { it.isDigit() }
        if (digits.length < 7) return ""
        // Already international (E.164 "+…" or "00…" prefix) — use as-is.
        if (raw.trim().startsWith("+")) return digits
        if (digits.startsWith("00")) return digits.removePrefix("00")
        if (digits.startsWith("961") && digits.length >= 11) {
            return digits
        }
        if (digits.startsWith("00961") && digits.length >= 13) {
            return digits.removePrefix("00")
        }
        if (digits.startsWith("0") && digits.length > 1) {
            val trimmed = digits.dropWhile { it == '0' }
            return "961$trimmed"
        }
        if (digits.length in 7..8) {
            return "961$digits"
        }
        return digits
    }

    // --- In-App Rental Request Engine ---
    /**
     * Fire-and-forget from the caller's point of view (RentalBookingDialog calls this
     * from a plain onClick and dismisses immediately), but the actual Firestore write
     * is now awaited internally rather than launched fire-and-forget — this used to
     * show "Rental Request Sent!" unconditionally the instant the local, in-memory
     * copy was created, whatever the real sync outcome. A specialist on a bad
     * connection saw confirmed success for a request that never reached Firestore —
     * and therefore never reached the host — with no indication anything was wrong.
     * Now the toast reflects the real result: a synced request says so plainly; an
     * unsynced one is flagged as still pending and not yet visible to the host.
     */
    data class BookingSubmissionRequest(
        val formula: RentalFormula,
        val startDate: String,
        val durationMonths: Int,
        val notes: String,
        val alsoOpenWhatsApp: Boolean = false,
        val selectedDays: List<String> = emptyList(),
        val selectedCalendarDates: List<String> = emptyList(),
        val selectedStartHour: String = "",
        val selectedEndHour: String = "",
        val selectedShift: String = "",
        val calculatedTotalUsd: Double = 0.0,
        val subdivisionId: String? = null,
        val subdivisionName: String? = null,
        val replacesBookingId: String? = null,
        val attendeeCount: Int = 0,
        val selectedAttendeePackageId: String? = null,
        val attendeePackageName: String? = null,
        val attendeePackagePriceUsd: Double = 0.0,
        /** Dated booking (`dateModel` 2): the exact date + time slots asked for. Empty for a monthly term. */
        val bookedSlots: List<com.example.data.model.BookedSlot> = emptyList(),
        val dateModel: Int = 0
    )

    fun submitBookingRequest(
        space: SpaceListing,
        submission: BookingSubmissionRequest
    ) {
        val formula = submission.formula
        val startDate = submission.startDate
        val durationMonths = submission.durationMonths
        val notes = submission.notes
        val alsoOpenWhatsApp = submission.alsoOpenWhatsApp
        val selectedDays = submission.selectedDays
        val selectedCalendarDates = submission.selectedCalendarDates
        val selectedStartHour = submission.selectedStartHour
        val selectedEndHour = submission.selectedEndHour
        val selectedShift = submission.selectedShift
        val calculatedTotalUsd = submission.calculatedTotalUsd
        val subdivisionId = submission.subdivisionId
        val subdivisionName = submission.subdivisionName
        val replacesBookingId = submission.replacesBookingId
        val attendeeCount = submission.attendeeCount
        val selectedAttendeePackageId = submission.selectedAttendeePackageId
        val attendeePackageName = submission.attendeePackageName
        val attendeePackagePriceUsd = submission.attendeePackagePriceUsd
        val user = currentUser.value
        if (user == null) {
            UiMessages.show(sharedText("please_log_in_to_submit_a_rental_request"))
            return
        }
        // The one transact rule (CLAUDE.md): profile photo + phone verified in Firebase Auth.
        if (!user.canTransact()) {
            UiMessages.show(sharedText("add_a_profile_photo_and_your_whatsapp_numb"),
                long = true)
            return
        }

        viewModelScope.launch {
            try {
                val result = confirmedOrNull {
                    repository.createBookingRequest(
                        space = space,
                        formula = formula,
                        practitioner = user,
                        startDate = startDate,
                        durationMonths = durationMonths,
                        notes = notes,
                        selectedDays = selectedDays,
                        selectedCalendarDates = selectedCalendarDates,
                        selectedStartHour = selectedStartHour,
                        selectedEndHour = selectedEndHour,
                        selectedShift = selectedShift,
                        calculatedTotalUsd = calculatedTotalUsd,
                        subdivisionId = subdivisionId,
                        subdivisionName = subdivisionName,
                        replacesBookingId = replacesBookingId,
                        attendeeCount = attendeeCount,
                        selectedAttendeePackageId = selectedAttendeePackageId,
                        attendeePackageName = attendeePackageName,
                        attendeePackagePriceUsd = attendeePackagePriceUsd,
                        bookedSlots = submission.bookedSlots,
                        dateModel = submission.dateModel
                    )
                }
                if (result == null) {
                    // No answer (no internet): the request is queued on the phone and goes out by itself. Not "try again": that would be a second one.
                    com.example.analytics.AnalyticsTracker.bookingRequestFailed("not_confirmed")
                    UiMessages.show(sharedText("saved_will_send_when_online"), long = true)
                    return@launch
                }
                val (request, synced) = result
                if (synced) {
                    com.example.analytics.AnalyticsTracker.bookingRequest(
                        space = space,
                        sub = space.subdivisions.firstOrNull { it.id == subdivisionId },
                        // The total actually stored on the request (the repository fills a 0 estimate).
                        valueUsd = request.totalAmountUsd,
                        strategy = formula.type.name,
                        attendeeCount = attendeeCount.takeIf { it > 0 },
                        // This path serves the Rebook and Edit dialogs: no replaced booking = rebook.
                        isRebook = replacesBookingId == null,
                        isEdit = replacesBookingId != null
                    )
                } else {
                    // The write didn't reach Firestore: offline, or refused (e.g. the listing stopped
                    // taking bookings). Not necessarily a connection problem.
                    com.example.analytics.AnalyticsTracker.bookingRequestFailed("not_synced")
                }

                UiMessages.show(if (synced) {
                        if (replacesBookingId != null) {
                            sharedText("edit_request_sent_your_current_booking_sta")
                        } else {
                            sharedText("rental_request_sent_space_hours_remain_ope")
                        }
                    } else {
                        sharedText("couldn_t_reach_the_server_to_send_your_req")
                    },
                    long = true)

                // Only about a request the host really has.
                if (alsoOpenWhatsApp && synced) {
                    launchWhatsAppInquiry(space, formula, request)
                }
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                com.example.analytics.AnalyticsTracker.bookingRequestFailed(com.example.analytics.AnalyticsTracker.errorCode(e))
                // "You already have a pending booking request for this space." is meant for the user.
                if ((e is IllegalStateException || e is IllegalArgumentException) && !e.message.isNullOrBlank()) {
                    UiMessages.show(e.message, long = true)
                } else {
                    reportFailure(e, "failed_to_send_request_please_check_your_c")
                }
            }
        }
    }

    /**
     * Finalizes host acceptance: uploads the signed agreement the host just picked
     * ([agreement]) to Storage, then accepts the request with that URL attached
     * (see ProHostRepository.acceptBookingRequest — this is also what releases a
     * previously accepted booking this request replaces, if any). The practitioner
     * hears about it via a real server-sent push (see
     * functions/src/notifications/bookingNotifications.ts), not a local alert on
     * this device, so nothing needs to be posted here.
     */
    fun acceptBookingRequest(requestId: String, agreement: com.example.util.PickedFile? = null) {
        viewModelScope.launch {
            try {
                // Refuse before the upload: accepting this would double-book a slot an
                // ACCEPTED booking already holds. Named so the host knows which one.
                val requestCode = bookingRequests.value.firstOrNull { it.id == requestId }?.publicCode
                    ?: publicCode("", requestId)
                repository.findAcceptConflict(requestId)?.let { clash ->
                    UiMessages.show(sharedText("can_t_accept_x_it_overlaps_accepted_bookin", requestCode, clash.publicCode) +
                            "(${clash.practitionerName}, ${clash.selectedDateTimeRange}).",
                        long = true)
                    return@launch
                }
                val agreementUrl = if (agreement != null) {
                    val storageService = repository.storage
                    val ext = com.example.util.FileAccess.require().extension(agreement, "pdf")
                    // An upload is not queued on the phone: without internet it would go on trying for minutes.
                    val uploaded = confirmedOrNull(AGREEMENT_UPLOAD_MS) { storageService.uploadBookingAgreement(requestId, agreement, ext).orEmpty() }
                    if (uploaded.isNullOrBlank()) {
                        UiMessages.show(sharedText(if (uploaded == null) "no_internet_try_again" else "could_not_upload_space_rules_please_try_ag"), long = true)
                        return@launch
                    }
                    uploaded
                } else null
                val success = confirmedOrNull { repository.acceptBookingRequest(requestId, agreementUrl) }
                if (success == null) {
                    UiMessages.show(sharedText("saved_will_send_when_online"), long = true)
                } else if (success) {
                    bookingRequests.value.firstOrNull { it.id == requestId }.let { b ->
                        com.example.analytics.AnalyticsTracker.bookingAccepted(
                            b?.totalAmountUsd, b?.formula?.type?.name, isEdit = !b?.replacesBookingId.isNullOrBlank()
                        )
                    }
                    val msg = if (agreementUrl != null) sharedText("booking_accepted_space_rules_shared") else sharedText("booking_accepted")
                    UiMessages.show("$requestCode — $msg", long = true)
                } else {
                    UiMessages.show(sharedText("could_not_finalize_acceptance_please_try_a"), long = true)
                }
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                com.example.util.AppLog.e("ProHostVM", "acceptBookingRequest error", e)
                UiMessages.show(sharedText("failed_to_accept_booking_please_check_your"), long = true)
            }
        }
    }

    /**
     * Real cross-device push reminder (functions/src/notifications/sendPaymentReminder.ts)
     * — this used to just call [postNotificationAlert], which only ever updated the
     * host's own device's alert tray and never reached the specialist at all.
     */
    fun sendPaymentReminder(bookingId: String, practitionerName: String) {
        viewModelScope.launch {
            try {
                val result = functionsClient.sendPaymentReminder(bookingId)
                if (result.isSuccess) {
                    com.example.analytics.AnalyticsTracker.paymentReminderSent()
                    UiMessages.show(sharedText("payment_reminder_sent_to_x", practitionerName), long = true)
                } else {
                    UiMessages.show(sharedText("could_not_send_the_reminder_please_try_aga"), long = true)
                }
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                com.example.util.AppLog.e("ProHostVM", "sendPaymentReminder error", e)
                UiMessages.show(sharedText("failed_to_send_reminder_please_check_your"), long = true)
            }
        }
    }

    fun rejectBookingRequest(requestId: String, note: String? = null) {
        viewModelScope.launch {
            try {
                val request = bookingRequests.value.firstOrNull { it.id == requestId }
                val success = confirmedOrNull { repository.rejectBookingRequest(requestId, note) }
                if (success == null) {
                    UiMessages.show(sharedText("saved_will_send_when_online"), long = true)
                } else if (success) {
                    com.example.analytics.AnalyticsTracker.bookingRejected(request?.formula?.type?.name)
                    UiMessages.show(sharedText("booking_request_x_declined_space_hours_rem", request?.publicCode ?: publicCode("", requestId)))
                } else {
                    UiMessages.show(sharedText("could_not_decline_the_request_check_your_c"), long = true)
                }
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                com.example.util.AppLog.e("ProHostVM", "rejectBookingRequest error", e)
                UiMessages.show(sharedText("failed_to_decline_request_please_check_you"), long = true)
            }
        }
    }

    fun cancelBookingRequest(requestId: String) {
        // The code people see (B-…), read before the request leaves the list.
        val code = bookingRequests.value.firstOrNull { it.id == requestId }?.publicCode ?: publicCode("", requestId)
        viewModelScope.launch {
            try {
                val success = confirmedOrNull { repository.cancelBookingRequest(requestId) }
                if (success == null) {
                    UiMessages.show(sharedText("saved_will_send_when_online"), long = true)
                } else if (success) {
                    com.example.analytics.AnalyticsTracker.bookingCancelled(by = "specialist", reasonCode = "pending_withdrawn")
                    UiMessages.show(sharedText("booking_request_x_cancelled", code))
                } else {
                    UiMessages.show(sharedText("could_not_cancel_the_request_check_your_co"), long = true)
                }
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                com.example.util.AppLog.e("ProHostVM", "cancelBookingRequest error", e)
                UiMessages.show(sharedText("failed_to_cancel_request_please_check_your"), long = true)
            }
        }
    }

    /**
     * Early termination of an already-ACCEPTED booking — see
     * ProHostRepository.cancelAcceptedBooking's doc comment. Callable from either
     * side (My Bookings for the practitioner, Renting Progress for the host); the
     * caller only needs to be signed in as one of the booking's two parties, or Admin.
     */
    fun cancelAcceptedBooking(
        requestId: String,
        reasonCode: CancellationReasonCode,
        note: String?
    ) {
        val user = currentUser.value ?: return
        viewModelScope.launch {
            try {
                val success = confirmedOrNull {
                    repository.cancelAcceptedBooking(
                        requestId = requestId,
                        reasonCode = reasonCode,
                        note = note,
                        cancelledByUid = user.id,
                        cancelledByRole = user.role.name
                    )
                }
                if (success == null) {
                    UiMessages.show(sharedText("saved_will_send_when_online"), long = true)
                    return@launch
                }
                // Which side of THIS booking cancelled (a Pro Host can be the renter of an old booking).
                val cancelled = bookingRequests.value.firstOrNull { it.id == requestId }
                if (success) com.example.analytics.AnalyticsTracker.bookingCancelled(
                    by = when {
                        user.role == UserRole.ADMIN -> "admin"
                        cancelled?.practitionerId == user.id -> "specialist"
                        else -> "host"
                    },
                    reasonCode = reasonCode.name
                )
                UiMessages.show(if (success) sharedText("booking_cancelled_the_other_party_has_been") else sharedText("could_not_cancel_this_booking_please_try_a"),
                    long = true)
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                com.example.util.AppLog.e("ProHostVM", "cancelAcceptedBooking error", e)
                UiMessages.show(sharedText("failed_to_cancel_booking_please_check_your"), long = true)
            }
        }
    }

    /** sharedText("mark_as_paid") — record-keeping only; asHost decides which side's own flag gets set. [paid] false takes the mark back (owner, 2 Jan 2027). */
    fun acknowledgePayment(requestId: String, asHost: Boolean, paid: Boolean = true) {
        viewModelScope.launch {
            try {
                val success = confirmedOrNull { repository.acknowledgePayment(requestId, asHost, paid) }
                if (success == null) {
                    UiMessages.show(sharedText("saved_will_send_when_online"), long = true)
                    return@launch
                }
                if (success && paid) {
                    val amount = bookingRequests.value.firstOrNull { it.id == requestId }?.totalAmountUsd
                    com.example.analytics.AnalyticsTracker.paymentAcknowledged(amount)
                }
                if (!success) {
                    UiMessages.show(sharedText("couldn_t_save_that_please_try_again"))
                }
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                reportFailure(e, "couldn_t_save_that_please_try_again")
            }
        }
    }

    /**
     * Saves whichever verification document the host just uploaded and requests
     * the Listing Verified badge. Returns true on success; the caller is responsible
     * for dismissing the dialog (on success) or showing an inline retry error (on failure).
     */
    suspend fun requestListingVerification(
        spaceId: String,
        docUrl: String,
        docType: ListingVerificationDocType
    ): Boolean = repository.requestOwnListingVerification(spaceId, docUrl, docType).also { ok ->
        if (ok) com.example.analytics.AnalyticsTracker.listingVerificationRequest()
    }

    /** Toggles [spaceId] in the current user's personal saved/favorites list. With [context], a removal offers Undo. */
    /** [announce]: show the failure / "Removed from saved" + Undo messages (the Favorites list does; the heart elsewhere stays silent). */
    fun toggleSavedSpace(spaceId: String, announce: Boolean = false) {
        val wasSaved = currentUser.value?.savedSpaceIds?.contains(spaceId) == true
        viewModelScope.launch {
            try {
                // Analytics and Undo only for a write that landed (the repository reverts the heart otherwise).
                if (!repository.toggleSavedSpace(spaceId)) {
                    if (announce) UiMessages.show(sharedText("saved_update_failed"))
                    return@launch
                }
                spaces.value.firstOrNull { it.id == com.example.data.model.SavedKeys.listingOf(spaceId) }?.let { com.example.analytics.AnalyticsTracker.wishlist(it, added = !wasSaved) }
                if (wasSaved && announce) {
                    UiMessages.show(sharedText("removed_from_saved"), actionLabel = sharedText("undo"), onAction = { toggleSavedSpace(spaceId) })
                }
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                com.example.util.AppLog.e("ProHostVM", "Operation failed", e)
            }
        }
    }

    /** Saves (or re-saves) a Draft listing — never blocked by the package listing limit. */
    /** [autosave]: the wizard's debounced background save — not a user action, so not logged. */
    suspend fun saveListingDraft(listing: SpaceListing, autosave: Boolean = false): Boolean {
        return repository.saveListingDraft(listing).also { ok ->
            if (ok && !autosave) com.example.analytics.AnalyticsTracker.listingDraftSaved(listing)
        }
    }

    /** Pause/Resume a published listing, or publish a Draft — see setListingStatus's doc comment. */
    fun setListingStatus(spaceId: String, status: ListingStatus) {
        val target = spaces.value.firstOrNull { it.id == spaceId }
        val previous = target?.status
        if (status == ListingStatus.ACTIVE) {
            // Say why it can't go live instead of "please try again" (or "live again" for a listing the server then takes back).
            val refusal = if (target?.isHiddenByAdmin == true && currentUser.value?.role != UserRole.ADMIN) "listing_hidden_by_prohost"
            else when (publishRefusal(currentUser.value, myOwnSpaces(), spaceId, com.example.util.nowMillis())) {
                ListingCreateResult.NoActivePackage -> "resume_needs_plan"
                ListingCreateResult.PlanLimitReached -> "resume_plan_limit"
                else -> null
            }
            if (refusal != null) {
                UiMessages.show(sharedText(refusal), long = true)
                return
            }
        }
        viewModelScope.launch {
            try {
                val success = confirmedOrNull { repository.setListingStatus(spaceId, status) }
                if (success == null) {
                    UiMessages.show(sharedText("saved_will_send_when_online"), long = true)
                    return@launch
                }
                if (success) com.example.analytics.AnalyticsTracker.listingStatusChange(previous?.name, status.name)
                // Pause and resume are reversible: say what happened and offer the way back.
                if (success && previous != null && previous != ListingStatus.DRAFT && previous != status) {
                    UiMessages.show(if (status == ListingStatus.PAUSED) sharedText("listing_paused") else sharedText("listing_is_live_again"),
                        actionLabel = sharedText("undo"),
                        onAction = { setListingStatus(spaceId, previous) }
                    )
                }
                if (!success) {
                    UiMessages.show(sharedText("couldn_t_update_this_listing_please_try_ag"))
                }
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                reportFailure(e, "couldn_t_update_this_listing_please_try_ag")
            }
        }
    }

    // --- Schedule & Blackout Management ---
    fun addBlackoutSlot(spaceId: String, dayOfWeek: String, startTime: String, endTime: String, reason: String) {
        // Id left to BlackoutSlot's own UUID default: the availability editor can
        // now create one slot per hour, and a 3-digit random id would collide.
        val slot = BlackoutSlot(
            dayOfWeek = dayOfWeek,
            startTime = startTime,
            endTime = endTime,
            reason = reason
        )
        viewModelScope.launch {
            try {
                val success = repository.addBlackoutSlot(spaceId, slot)
                if (success) {
                    com.example.analytics.AnalyticsTracker.blackoutAdd()
                    UiMessages.show(sharedText("x_x_x_is_no_longer_offered", dayOfWeek, startTime, endTime),
                        actionLabel = sharedText("undo"), onAction = { removeBlackoutSlot(spaceId, slot.id) })
                } else {
                    UiMessages.show(sharedText("couldn_t_switch_that_slot_off_please_try_a"))
                }
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                reportFailure(e, "couldn_t_switch_that_slot_off_please_try_a_2")
            }
        }
    }

    fun removeBlackoutSlot(spaceId: String, slotId: String) {
        val removed = spaces.value.firstOrNull { it.id == spaceId }?.schedule?.blackoutSlots?.firstOrNull { it.id == slotId }
        viewModelScope.launch {
            try {
                val success = repository.removeBlackoutSlot(spaceId, slotId)
                if (success) {
                    com.example.analytics.AnalyticsTracker.blackoutRemove()
                    UiMessages.show(sharedText("slot_is_back_on_offer"), actionLabel = removed?.let { sharedText("undo") }, onAction = removed?.let { slot ->
                        { addBlackoutSlot(spaceId, slot.dayOfWeek, slot.startTime, slot.endTime, slot.reason) }
                    })
                } else {
                    UiMessages.show(sharedText("couldn_t_switch_that_slot_on_please_try_ag"))
                }
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                reportFailure(e, "couldn_t_switch_that_slot_on_please_try_ag_2")
            }
        }
    }

    data class CustomFormulaSpec(
        val type: RentalFormulaType,
        val rateUsd: Double,
        val description: String,
        val daysOfWeek: List<String>,
        val startHour: String,
        val endHour: String,
        val weeklyHours: Int,
        val daysCountRequired: Int = 1,
        val minHours: Int = 2,
        val shiftName: String = "Shift"
    )

    /** Adds one room/desk to an already-published listing — see SubdivisionForm. */
    fun addSubdivision(spaceId: String, subdivision: Subdivision) {
        viewModelScope.launch {
            try {
                val success = repository.addSubdivision(spaceId, subdivision)
                if (success) com.example.analytics.AnalyticsTracker.subdivisionAdd(subdivision)
                if (!success) {
                    UiMessages.show(sharedText("couldn_t_add_this_room_please_try_again"))
                }
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                reportFailure(e, "couldn_t_add_this_room_please_try_again_2")
            }
        }
    }

    fun removeSubdivision(spaceId: String, subdivisionId: String) {
        viewModelScope.launch {
            try {
                val success = repository.removeSubdivision(spaceId, subdivisionId)
                if (success) com.example.analytics.AnalyticsTracker.subdivisionRemove()
                if (!success) {
                    UiMessages.show(sharedText("couldn_t_remove_this_room_please_try_again"))
                }
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                reportFailure(e, "couldn_t_remove_this_room_please_try_again_2")
            }
        }
    }

    fun shareExportData(format: String, content: String) {
        com.example.ui.util.PlatformActions.require().shareText(sharedText("export_prohost_data"), "ProHost - $format Export", content)
    }

    /**
     * Opens the system share sheet for a listing — [content] carries the real
     * public link (see com.example.util.ShareLinks) so a link-preview-capable
     * destination (WhatsApp, Telegram, iMessage, etc.) renders a real
     * thumbnail/title/description card, sourced from
     * functions/src/listings/shareLanding.ts, not just plain text. A separate
     * function from shareExportData above — that one is for data exports and
     * uses an export-specific subject/chooser title that would read oddly
     * here.
     */
    fun shareListing(title: String, content: String, space: SpaceListing? = null) {
        space?.let { com.example.analytics.AnalyticsTracker.share(it, "share_sheet") }
        com.example.ui.util.PlatformActions.require().shareText(sharedText("share_listing"), title, content)
    }

    /** Copies a listing's public share link (com.example.util.ShareLinks) to the clipboard. */
    fun copyListingLink(url: String, space: SpaceListing? = null) {
        space?.let { com.example.analytics.AnalyticsTracker.share(it, "copy_link") }
        com.example.ui.util.PlatformActions.require().copyText("ProHost Listing Link", url)
        UiMessages.show(sharedText("link_copied_to_clipboard"))
    }

    /** [fallback] is a string resource: shown in the app language, while app_error's area comes from its English text. */
    // ---- report / block (App Review 1.2) ----

    /** What a report or a block is about: a listing (its owner is resolved by the server) or a person. */
    data class ReportTarget(val listingId: String? = null, val targetUid: String? = null, val bookingId: String? = null, val name: String = "")

    data class BlockedPerson(val uid: String, val name: String)

    /** [onDone] gets null when the report was sent, else the message to show. */
    fun sendReport(target: ReportTarget, reason: String, details: String, alsoBlock: Boolean, onDone: (error: String?) -> Unit) {
        viewModelScope.launch {
            val payload = mapOf(
                "targetType" to if (target.listingId != null) "listing" else "user",
                "listingId" to target.listingId, "targetUid" to target.targetUid, "bookingId" to target.bookingId,
                "reason" to reason, "details" to details.trim(), "alsoBlock" to alsoBlock
            ).filterValues { it != null }
            val result = functionsClient.reportContent(payload)
            // Shown inside the sheet: the message bar is behind it.
            onDone(result.exceptionOrNull()?.let { failureText((it as? Exception) ?: Exception(it), "couldn_t_send_report") })
        }
    }

    fun blockPerson(target: ReportTarget, onDone: (Boolean) -> Unit = {}) {
        viewModelScope.launch {
            val result = functionsClient.blockUser(target.targetUid, target.listingId.takeIf { target.targetUid == null })
            result.exceptionOrNull()?.let { reportFailure((it as? Exception) ?: Exception(it), "couldn_t_block") }
            if (result.isSuccess) UiMessages.show(sharedText("blocked_confirmation"))
            onDone(result.isSuccess)
        }
    }

    fun unblockPerson(uid: String, onDone: (error: String?) -> Unit) {
        viewModelScope.launch {
            val result = functionsClient.unblockUser(uid)
            onDone(result.exceptionOrNull()?.let { failureText((it as? Exception) ?: Exception(it), "couldn_t_unblock") })
        }
    }

    /**
     * The signed-in user's blocked list with names (owner-readable subcollection written by the server); null when it couldn't be
     * read. Without internet Firestore answers with what the phone has, which may be nothing: the profile says whether that is true.
     */
    suspend fun loadBlockedPeople(): List<BlockedPerson>? {
        val user = currentUser.value ?: return emptyList()
        return try {
            repository.firestoreService.listBlockedPeople(user.id).map { (id, name) -> BlockedPerson(id, name) }
                .takeUnless { it.isEmpty() && user.blockedUserIds.isNotEmpty() }
        } catch (e: kotlinx.coroutines.CancellationException) {
            throw e
        } catch (e: Exception) {
            failureText(e, "couldn_t_load_blocked")
            null
        }
    }

    private fun reportFailure(e: Exception, fallback: String) = UiMessages.show(failureText(e, fallback), long = true)

    /** Logs the failure and gives its message, for a sheet or page that shows it itself. */
    private fun failureText(e: Exception, fallback: String): String {
        val english = com.example.ui.util.sharedEnglish(fallback)
        com.example.analytics.AnalyticsTracker.appError(com.example.analytics.AnalyticsTracker.areaKey(english), com.example.analytics.AnalyticsTracker.errorCode(e))
        com.example.util.AppLog.e("ProHostVM", english, e)
        return e.toUserMessage(com.example.ui.util.sharedText(fallback))
    }
}
