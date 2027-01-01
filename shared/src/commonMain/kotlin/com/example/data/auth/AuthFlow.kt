package com.example.data.auth

import com.example.util.AppLog
import com.example.util.PushTokens
import com.example.data.model.AppUser
import com.example.data.model.UserRole
import com.example.data.repository.ProHostRepository
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

// AccountSuspendedException lives in :shared (data/auth/AccountSuspendedException.kt), shared with the iOS gateway.

/**
 * Resolves the signed-in [firebaseUser]'s server-verified role (assigning the default
 * via Cloud Functions on first sign-in if none exists yet) and completes the local
 * sign-in against [repository]. This is the only path by which the app should ever
 * decide a returning/new user's role after real Firebase Auth succeeds.
 */
suspend fun completeVerifiedLogin(
    repository: ProHostRepository,
    functionsClient: com.example.data.gateway.FunctionsGateway,
    firebaseUser: SignedInUser,
    integrityToken: String? = null
): AppUser {
    val role = resolveVerifiedRole(functionsClient, firebaseUser, integrityToken)
    val user = repository.login(
        uid = firebaseUser.uid,
        email = firebaseUser.email ?: "",
        verifiedRole = role,
        openIncomplete = false
    )
    refreshFcmToken(repository, firebaseUser.uid)
    return user
}

/**
 * Fetches the current FCM token and saves it to the user's profile, in the background: the write is answered only once the server
 * has it, so without internet a sign-in that waited for it ended in "timed out". Silently no-ops on failure.
 */
private fun refreshFcmToken(repository: ProHostRepository, uid: String) {
    repository.coroutineScope.launch {
        try {
            val token = PushTokens.current() ?: return@launch
            repository.registerFcmToken(uid, token)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            AppLog.w("AuthFlow", "FCM token refresh failed: ${e.message}")
        }
    }
}

/**
 * True when the server or Firebase refused the session itself (signed out elsewhere, disabled), as opposed to not being reachable:
 * only then does a failed app start ask the person to sign in again.
 */
fun Throwable.isSessionRefused(): Boolean {
    val code = CallableFailures.describe(this)?.code
    if (code == "UNAUTHENTICATED" || code == "PERMISSION_DENIED") return true
    return when (AuthDefaults.classify(this)) {
        AuthError.USER_DISABLED, AuthError.INVALID_CREDENTIALS -> true
        else -> false
    }
}

/**
 * Same as [completeVerifiedLogin], but for brand-new member registration. Every new
 * account is a SPECIALIST — there is no registration-time way to become a PRO_HOST
 * (that role is granted exclusively, server-side, by a Google Play subscription or
 * an admin grant; see FirebaseFunctionsClient's note on grantEntitlement()), and
 * requesting ADMIN is never honored by any reachable code path.
 *
 * [firebaseUser] here has already been phone-verified (see LoginAuthScreen's OTP flow)
 * — that's what [firebaseUser.uid] and [firebaseUser.phoneNumber] represent. [email]
 * comes from the registration form, not [firebaseUser.email] (a phone-auth FirebaseUser
 * has no email of its own). There is no admin accreditation review anymore: profile
 * picture is simply kept on file (its Storage URL, already uploaded by the caller once
 * [firebaseUser.uid] existed to key the upload path on). Registration never collects a
 * government ID — that only happens later, through the KYC flow (KycScreen.kt /
 * RequirementsSheet.kt) required before a Specialist can book, or before upgrading
 * to Pro Host.
 */
suspend fun completeVerifiedRegistration(
    repository: ProHostRepository,
    functionsClient: com.example.data.gateway.FunctionsGateway,
    firebaseUser: SignedInUser,
    details: RegistrationDetails,
    integrityToken: String? = null
): AppUser {
    functionsClient.ensureInitialRole(
        registrationDraft = mapOf(
            "fullName" to details.fullName,
            "email" to details.email,
            "tosAccepted" to details.tosAccepted
        ),
        integrityToken = integrityToken
    ).getOrThrow()
    // assignInitialRole just ran and set the claim — read it rather than calling it a second time.
    val role = firebaseUser.readRoleClaim(true)
        ?.let { runCatching { UserRole.valueOf(it) }.getOrNull() } ?: UserRole.SPECIALIST
    val user = repository.registerMember(
        uid = firebaseUser.uid,
        verifiedRole = role,
        details = details
    )
    refreshFcmToken(repository, firebaseUser.uid)
    return user
}

/**
 * Registers a brand-new user who signed up via Google Sign-In.
 * The Google account provides email, display name, and photo — the caller
 * should pre-fill the registration form with these values and pass them here
 * after the user completes the remaining required fields (specialty, location).
 */
suspend fun completeGoogleRegistration(
    repository: ProHostRepository,
    functionsClient: com.example.data.gateway.FunctionsGateway,
    firebaseUser: SignedInUser,
    details: RegistrationDetails,
    integrityToken: String? = null
): AppUser = completeVerifiedRegistration(
    repository = repository,
    functionsClient = functionsClient,
    firebaseUser = firebaseUser,
    // firebaseUser.phoneNumber is only set for legacy phone-auth accounts; everyone
    // else keeps the WhatsApp number typed on the registration form (or blank until
    // they add it in the WhatsApp-number step).
    details = details.copy(phone = details.phone.ifBlank { firebaseUser.phoneNumber ?: "" }),
    integrityToken = integrityToken
)

private suspend fun resolveVerifiedRole(
    functionsClient: com.example.data.gateway.FunctionsGateway,
    firebaseUser: SignedInUser,
    integrityToken: String? = null
): UserRole {
    // forceRefresh=true makes this a real network round-trip to Firebase's token
    // endpoint — offline, that throws outright, before this function's own
    // documented "offline but a claim already exists" fallback below ever gets a
    // chance to run (the throw happens on this very first line, well before the
    // exceptionOrNull() tolerance check). A plain, non-forced read serves the ID
    // token's already-cached claims with no network call at all — exactly the
    // "existing claim" this function's fallback logic wants. Wrapped in
    // runCatching as well, purely defensive: even a non-forced read touches the
    // token cache and there's no reason a truly corrupt/missing cache should be
    // allowed to bring down session restoration when the real fallback (network
    // ensureInitialRole call, below) might still succeed.
    val existingClaim = runCatching {
        firebaseUser.readRoleClaim(false)
    }.getOrNull()
    // Always call assignInitialRole, not just when there's no claim yet — it's the only
    // place lastSignInAtMillis (and isVerified) get refreshed, and that needs to happen
    // on every sign-in, not just account creation. Idempotent server-side; a transient
    // failure here shouldn't block sign-in for a returning user who already has a valid
    // claim — EXCEPT an account-suspended rejection, which must always block sign-in
    // regardless of whether a claim already existed (see setAccountSuspended.ts).
    val result = functionsClient.ensureInitialRole(integrityToken = integrityToken)
    result.exceptionOrNull()?.let { error ->
        if (error is AccountSuspendedException || existingClaim == null) throw error
    }
    val claim = existingClaim
        ?: firebaseUser.readRoleClaim(true)
    return claim?.let { runCatching { UserRole.valueOf(it) }.getOrNull() } ?: UserRole.SPECIALIST
}
