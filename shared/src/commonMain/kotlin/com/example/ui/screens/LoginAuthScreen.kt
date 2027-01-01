package com.example.ui.screens

import com.example.ui.util.localizedLabel
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.*
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.Saver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.data.model.findCountryByName
import com.example.ui.components.*
import com.example.ui.components.OutlinedButton
import com.example.ui.theme.*
import com.example.ui.viewmodel.AuthViewModel
import kotlinx.coroutines.launch

import com.example.shared.resources.Res
import com.example.shared.resources.e_g_maya_haddad
import com.example.shared.resources.full_name
import com.example.shared.resources.reg_profile_title
import com.example.shared.resources.start_over_with_a_different_account
import com.example.shared.resources.use_this_phone_s_number
import com.example.shared.resources.whatsapp_number_2
import com.example.ui.util.appString
import com.example.ui.util.sharedText
import com.example.shared.resources.creating_account
import com.example.shared.resources.finish
import com.example.shared.resources.reg_about_you_subtitle
import com.example.shared.resources.reg_finish_terms_note
import com.example.ui.util.RegistrationRules
/**
 * Sign in or create an account (1.0.45: staged, "intent first"):
 *  WELCOME (Create an account · I already have one) → PROVIDERS (Google · [Apple] · Email) → EMAIL → PASSWORD,
 *  FORGOT_PASSWORD → RESET_SENT, and after a new sign-up one registration screen, REG_PROFILE "About you": full name and
 *  WhatsApp number, Finish (10 Dec 2026, owner: name + WhatsApp only; photo, country and city are asked when first needed,
 *  RequirementsSheet). Every step is one short screen (auth/AuthSteps.kt); this composable keeps the state and the actions.
 * Email enumeration protection: Forgot password never says whether the address has an account.
 * There is no emailed code, magic link or SMS sign-in.
 */
enum class AuthStep { WELCOME, PROVIDERS, EMAIL, PASSWORD, FORGOT_PASSWORD, RESET_SENT, REG_PROFILE }

/** What the person chose on the welcome screen. */
enum class AuthIntent { SIGN_IN, CREATE }

/** "Send again" cooldown for the reset email (the server also limits 5 per hour per address). */
private const val EMAIL_RESEND_COOLDOWN_SECONDS = 60

// Savers for rememberSaveable — process death would otherwise lose all in-progress state.
private val AuthStepSaver = Saver<AuthStep, String>(save = { it.name }, restore = ::authStepFromSaved)

/**
 * The step saved across process death (and the screenshot tests' step names). A sign-up saved by an older version on its
 * removed place / WhatsApp steps resumes on the one registration screen; anything unknown starts at Welcome.
 */
fun authStepFromSaved(name: String): AuthStep =
    if (name == "REG_PLACE" || name == "REG_WHATSAPP") AuthStep.REG_PROFILE
    else AuthStep.entries.firstOrNull { it.name == name } ?: AuthStep.WELCOME

private val CountrySaver = Saver<com.example.data.model.Country, String>(
    save = { it.name },
    restore = { findCountryByName(it) }
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LoginAuthScreen(
    onLoginSuccess: () -> Unit,
    resumeAtRegistration: Boolean = false,
    resumePhoneE164: String? = null,
    onCancelResume: (() -> Unit)? = null,
    authViewModel: AuthViewModel = viewModel { AuthViewModel() },
    /** Screenshot tests only: open on a given step (AuthStep name) and intent (AuthIntent name) with an email filled in. */
    initialStepName: String? = null,
    initialEmail: String? = null,
    initialIntentName: String? = null,
    /** Screenshot tests only: the registration screen filled in (name, local WhatsApp digits) and showing the number error. */
    initialFullName: String? = null,
    initialPhone: String? = null,
    initialPhoneError: Boolean = false
) {
    val coroutineScope = rememberCoroutineScope()
    var step by rememberSaveable(stateSaver = AuthStepSaver) {
        mutableStateOf(
            when {
                resumeAtRegistration -> AuthStep.REG_PROFILE
                else -> AuthStep.entries.firstOrNull { it.name == initialStepName } ?: AuthStep.WELCOME
            }
        )
    }

    var intent by rememberSaveable { mutableStateOf(AuthIntent.entries.firstOrNull { it.name == initialIntentName } ?: AuthIntent.SIGN_IN) }
    val creating = intent == AuthIntent.CREATE
    // Each step is its own GA4 screen (auth_welcome, auth_providers, auth_email, auth_password, …, registration_profile).
    if (!LocalInspectionMode.current) com.example.ui.components.TrackScreen(com.example.analytics.ScreenNames.forAuthStep(step.name), "LoginAuthScreen")

    // --- Email + password state (the password is never saved across process death) ---
    var emailInput by rememberSaveable { mutableStateOf(initialEmail.orEmpty()) }
    var passwordInput by remember { mutableStateOf("") }
    var showPassword by rememberSaveable { mutableStateOf(false) }
    var emailResendCountdownSeconds by rememberSaveable { mutableStateOf(0) }
    LaunchedEffect(emailResendCountdownSeconds) {
        if (emailResendCountdownSeconds > 0) {
            kotlinx.coroutines.delay(1000)
            emailResendCountdownSeconds -= 1
        }
    }

    val isPreview = LocalInspectionMode.current

    // Credential Manager (Android) / platform sign-in for Google One Tap and saved passwords
    val authCredentials = rememberAuthCredentials()

    // The name from the Google / Apple credential — applied to the registration form via LaunchedEffect(step) below.
    var prefillGoogleName by rememberSaveable { mutableStateOf("") }

    // Errors of this page itself (the view model has its own): shown in the step's error line, since no message bar is on screen here.
    var localErrorMessage by rememberSaveable {
        mutableStateOf<String?>(if (initialPhoneError) sharedText("please_enter_your_whatsapp_number_with_its") else null)
    }
    /** Why the Google or Apple sheet failed: no connection, else [fallback]. */
    fun credentialErrorText(fallback: String): String =
        sharedText(if (com.example.util.Connectivity.offline.value) "no_internet_try_again" else fallback)

    // Launches Google sign-in. Tries One Tap (GetGoogleIdOption) first; if that
    // produces NoCredentialException (can happen on fresh devices or after the user
    // previously dismissed One Tap too many times), falls back to the standard
    // Sign In With Google bottom-sheet (GetSignInWithGoogleOption), which is always
    // available when Play Services is present.
    fun launchAppleSignIn() {
        localErrorMessage = null
        coroutineScope.launch {
            val creds = authCredentials ?: return@launch
            val rawNonce = com.example.data.auth.GoogleNonce.newNonce()
            when (val result = creds.requestApple(rawNonce)) {
                is com.example.ui.components.AppleCredentialResult.Token -> {
                    val appleName = "${result.givenName.orEmpty()} ${result.familyName.orEmpty()}".trim()
                    authViewModel.startAppleSignIn(result.idToken, rawNonce, result.givenName, result.familyName) { needsRegistration ->
                        if (needsRegistration) {
                            if (appleName.isNotEmpty()) prefillGoogleName = appleName
                            step = AuthStep.REG_PROFILE
                        } else {
                            onLoginSuccess()
                        }
                    }
                }
                com.example.ui.components.AppleCredentialResult.Cancelled ->
                    com.example.analytics.AnalyticsTracker.authError("apple", "cancelled")
                com.example.ui.components.AppleCredentialResult.Error -> {
                    com.example.analytics.AnalyticsTracker.authError("apple", "credential_error")
                    localErrorMessage = credentialErrorText("an_error_occurred_please_try_again")
                }
            }
        }
    }

    fun launchGoogleSignIn() {
        localErrorMessage = null
        coroutineScope.launch {
            val creds = authCredentials ?: return@launch
            // One nonce per attempt, in every request below; the ID token must carry it back (see GoogleNonce).
            val nonce = com.example.data.auth.GoogleNonce.newNonce()
            when (val result = creds.requestGoogle(nonce)) {
                is GoogleCredentialResult.Token -> {
                    if (!com.example.data.auth.GoogleNonce.idTokenMatchesNonce(result.idToken, nonce)) {
                        com.example.analytics.AnalyticsTracker.authError("google", "nonce_mismatch")
                        localErrorMessage = credentialErrorText("google_sign_in_isn_t_available_right_now_p")
                        return@launch
                    }
                    val googleName = result.displayName
                        ?: "${result.givenName.orEmpty()} ${result.familyName.orEmpty()}".trim()
                    authViewModel.startGoogleSignIn(googleIdToken = result.idToken) { needsRegistration ->
                        if (needsRegistration) {
                            prefillGoogleName = googleName
                            step = AuthStep.REG_PROFILE
                        } else {
                            onLoginSuccess()
                        }
                    }
                }
                GoogleCredentialResult.Cancelled -> com.example.analytics.AnalyticsTracker.authError("google", "cancelled")
                GoogleCredentialResult.Unavailable -> {
                    com.example.analytics.AnalyticsTracker.authError("google", "unavailable")
                    localErrorMessage = sharedText("google_sign_in_isn_t_available_on_this_dev")
                }
                GoogleCredentialResult.Error -> {
                    com.example.analytics.AnalyticsTracker.authError("google", "credential_error")
                    localErrorMessage = credentialErrorText("google_sign_in_isn_t_available_right_now_p")
                }
                GoogleCredentialResult.NotGoogle -> Unit
            }
        }
    }

    var regWhatsAppCountry by rememberSaveable(stateSaver = CountrySaver) { mutableStateOf(findCountryByName("Lebanon")) }

    // --- Registration form state (one screen: full name + WhatsApp) ---
    var regFullName by rememberSaveable { mutableStateOf(initialFullName.orEmpty()) }
    var regPhoneNumber by rememberSaveable { mutableStateOf(initialPhone.orEmpty()) }

    LaunchedEffect(Unit) {
        if (isPreview) return@LaunchedEffect
        authViewModel.clearStaleAuthMessages()
        // MainActivity already requests all permissions; detect country using available signals
        // (SIM/locale — no duplicate permission request here).
        // The lookup can take seconds: a number picked meanwhile (the SIM picker opens at once) keeps its own country.
        com.example.util.CountryLookup.device()?.let { if (regPhoneNumber.isBlank()) regWhatsAppCountry = it }
        // Resuming an unfinished sign-up with a number already on the profile: show it, editable.
        resumePhoneE164?.takeIf { it.isNotBlank() && regPhoneNumber.isBlank() }?.let { e164 ->
            val (country, local) = com.example.data.model.splitE164(e164, regWhatsAppCountry)
            regWhatsAppCountry = country
            regPhoneNumber = local
        }
    }

    // Loading state: isAuthenticating drives each step's CircularProgressIndicator (AuthStepScaffold) and disables its actions.
    val isAuthenticating by authViewModel.isAuthenticating.collectAsState()
    val authErrorMessage by authViewModel.authErrorMessage.collectAsState()

    var showLegalDocument by remember { mutableStateOf<com.example.legal.LegalDocument?>(null) }

    // The WhatsApp number from Android's own number picker (Phone Number Hint): the person picks
    // their SIM number in a system sheet or dismisses it and types. Offered once when the form opens.
    val pickDeviceNumber = rememberPhoneNumberHint(onNumber = { e164 ->
        com.example.analytics.AnalyticsTracker.phoneHint("used", "registration")
        val (country, local) = com.example.data.model.splitE164(e164, regWhatsAppCountry)
        regWhatsAppCountry = country
        regPhoneNumber = local
        localErrorMessage = null
    }, onUnavailable = {
        // No SIM number to offer (or Play services can't show the sheet): say so instead of doing nothing.
        com.example.analytics.AnalyticsTracker.phoneHint("unavailable", "registration")
        com.example.ui.util.UiMessages.show(sharedText("phone_hint_unavailable"))
    })
    var phoneHintOffered by rememberSaveable { mutableStateOf(false) }

    // Google / Apple pre-fill the name (also when an unfinished sign-up resumes: the account's display name); the
    // SIM-number picker opens once when the screen opens.
    LaunchedEffect(step) {
        if (step != AuthStep.REG_PROFILE) return@LaunchedEffect
        if (regFullName.isBlank()) {
            val accountName = if (isPreview) null else runCatching { com.example.data.auth.SessionAuth.currentUser()?.displayName }.getOrNull()
            prefillGoogleName.ifBlank { accountName.orEmpty() }.trim().takeIf { it.isNotEmpty() }?.let { regFullName = it }
        }
        // Only where the system picker exists (Android): on iPhone it would only say "no number to share".
        if (!isPreview && com.example.ui.components.phoneNumberHintAvailable && !phoneHintOffered && regPhoneNumber.isBlank() && resumePhoneE164.isNullOrBlank()) {
            phoneHintOffered = true
            com.example.analytics.AnalyticsTracker.phoneHint("offered", "registration")
            pickDeviceNumber()
        }
    }

    fun goToRegistrationForm() {
        localErrorMessage = null
        authViewModel.clearAuthMessages()
        step = AuthStep.REG_PROFILE
    }

    // Offers the password manager to save what the person just signed in / signed up with
    // (Credential Manager; they can dismiss it). Never blocks the sign-in.
    // Offers to save the password (Credential Manager), then continues. The offer is awaited first:
    // leaving the screen cancels this composable's scope, which would close the prompt.
    fun afterPasswordAuth(email: String, password: String): (Boolean) -> Unit = { needsRegistration ->
        passwordInput = ""
        coroutineScope.launch {
            authCredentials?.savePassword(email, password)
            if (needsRegistration) goToRegistrationForm() else onLoginSuccess()
        }
    }

    // Returning people: offer a saved password or an already-used Google account once when they pick
    // "I already have an account" (Credential Manager). Nothing saved → nothing shows.
    var savedCredentialOffered by rememberSaveable { mutableStateOf(false) }
    LaunchedEffect(step, intent) {
        if (isPreview || savedCredentialOffered || step != AuthStep.PROVIDERS || creating) return@LaunchedEffect
        savedCredentialOffered = true
        val creds = authCredentials ?: return@LaunchedEffect
        val returningNonce = com.example.data.auth.GoogleNonce.newNonce()
        when (val credential = creds.offerSaved(returningNonce) ?: return@LaunchedEffect) {
            is SavedCredential.Password -> {
                emailInput = credential.id
                authViewModel.signIn(credential.id, credential.password) { needsRegistration ->
                    if (needsRegistration) goToRegistrationForm() else onLoginSuccess()
                }
            }
            is SavedCredential.Google -> {
                if (!com.example.data.auth.GoogleNonce.idTokenMatchesNonce(credential.idToken, returningNonce)) {
                    com.example.analytics.AnalyticsTracker.authError("google", "nonce_mismatch")
                    return@LaunchedEffect
                }
                authViewModel.startGoogleSignIn(credential.idToken) { needsRegistration ->
                    if (needsRegistration) {
                        prefillGoogleName = credential.displayName.orEmpty()
                        step = AuthStep.REG_PROFILE
                    } else onLoginSuccess()
                }
            }
        }
    }

    fun goTo(next: AuthStep) {
        localErrorMessage = null
        authViewModel.clearAuthMessages()
        if (next != AuthStep.PASSWORD) passwordInput = ""
        showPassword = false
        step = next
    }

    fun startOver() {
        authViewModel.signOut()
        emailInput = ""
        // A different account must not inherit the first one's name or number.
        regFullName = ""
        regPhoneNumber = ""
        prefillGoogleName = ""
        phoneHintOffered = false
        intent = AuthIntent.SIGN_IN
        goTo(AuthStep.WELCOME)
        onCancelResume?.invoke()
    }

    // System Back walks the path backwards; on the welcome screen it leaves the app as usual.
    val previous: AuthStep? = when (step) {
        AuthStep.WELCOME -> null
        AuthStep.PROVIDERS -> AuthStep.WELCOME
        AuthStep.EMAIL -> AuthStep.PROVIDERS
        AuthStep.PASSWORD -> AuthStep.EMAIL
        AuthStep.FORGOT_PASSWORD -> AuthStep.PASSWORD
        AuthStep.RESET_SENT -> AuthStep.PASSWORD
        AuthStep.REG_PROFILE -> null
    }
    PlatformBackHandler(enabled = previous != null && !isAuthenticating) { previous?.let { goTo(it) } }

    val error = localErrorMessage ?: authErrorMessage
    val showTerms = { showLegalDocument = com.example.legal.LegalContent.termsOfUse }
    val showPrivacy = { showLegalDocument = com.example.legal.LegalContent.privacyPolicy }

    fun submitPassword() {
        localErrorMessage = null
        val email = emailInput.trim().lowercase()
        val password = passwordInput
        if (creating) authViewModel.createAccount(email, password, afterPasswordAuth(email, password))
        else authViewModel.signIn(email, password, afterPasswordAuth(email, password))
    }

    fun sendReset(next: Boolean) {
        localErrorMessage = null
        authViewModel.requestPasswordReset(emailInput) {
            emailResendCountdownSeconds = EMAIL_RESEND_COOLDOWN_SECONDS
            if (next) step = AuthStep.RESET_SENT
        }
    }

    // Email comes from Firebase Auth (email or Google sign-in); a legacy phone-auth account may have none.
    val firebaseUser = if (isPreview) null else runCatching { com.example.data.auth.SessionAuth.currentUser() }.getOrNull()
    val firebaseEmail = firebaseUser?.email ?: ""

    fun finishRegistration() {
        val registrationPhoneE164 = com.example.data.model.formatToE164(regWhatsAppCountry, regPhoneNumber)
        if (!RegistrationRules.isValidFullName(regFullName)) return // Finish is off until the name is valid
        if (regPhoneNumber.filter { it.isDigit() }.length < 6 || !com.example.data.model.isPlausibleE164(registrationPhoneE164)) {
            localErrorMessage = sharedText("please_enter_your_whatsapp_number_with_its")
            return
        }
        authViewModel.completePendingRegistration(
            registration = AuthViewModel.PendingRegistration(
                fullName = RegistrationRules.trimLikeServer(regFullName),
                email = firebaseEmail,
                phoneE164 = registrationPhoneE164,
                // Asked when first needed (RequirementsSheet): the photo before a first booking, country and city before hosting.
                specialty = "",
                country = "",
                governorate = "",
                city = "",
                profilePicture = null,
                // "By tapping Finish you agree to the Terms of Use and Privacy Policy" is shown under the button.
                tosAccepted = true
            ),
            onSuccess = onLoginSuccess
        )
    }

    when (step) {
        AuthStep.WELCOME -> WelcomeStep(
            onCreate = { intent = AuthIntent.CREATE; goTo(AuthStep.PROVIDERS) },
            onSignIn = { intent = AuthIntent.SIGN_IN; goTo(AuthStep.PROVIDERS) },
            onTerms = showTerms,
            onPrivacy = showPrivacy
        )

        AuthStep.PROVIDERS -> ProvidersStep(
            creating = creating,
            isBusy = isAuthenticating,
            error = error,
            onBack = { goTo(AuthStep.WELCOME) },
            onProvider = { provider ->
                when (provider) {
                    AuthProvider.GOOGLE -> launchGoogleSignIn()
                    AuthProvider.APPLE -> launchAppleSignIn()
                    AuthProvider.EMAIL -> goTo(AuthStep.EMAIL)
                }
            },
            onSwitchIntent = { intent = if (creating) AuthIntent.SIGN_IN else AuthIntent.CREATE; goTo(AuthStep.PROVIDERS) },
            appleSupported = authCredentials?.supportsApple == true
        )

        AuthStep.EMAIL -> EmailStep(
            email = emailInput,
            onEmailChange = { emailInput = it; localErrorMessage = null },
            error = error,
            onBack = { goTo(AuthStep.PROVIDERS) },
            onContinue = { goTo(AuthStep.PASSWORD) }
        )

        AuthStep.PASSWORD -> PasswordStep(
            creating = creating,
            email = emailInput,
            password = passwordInput,
            onPasswordChange = { passwordInput = it; localErrorMessage = null },
            showPassword = showPassword,
            onToggleShow = { showPassword = !showPassword },
            isBusy = isAuthenticating,
            error = error,
            onBack = { goTo(AuthStep.EMAIL) },
            onChangeEmail = { goTo(AuthStep.EMAIL) },
            onForgot = { goTo(AuthStep.FORGOT_PASSWORD) },
            onSubmit = { submitPassword() }
        )

        AuthStep.FORGOT_PASSWORD -> ForgotStep(
            email = emailInput,
            onEmailChange = { emailInput = it; localErrorMessage = null },
            isBusy = isAuthenticating,
            error = error,
            onBack = { goTo(AuthStep.PASSWORD) },
            onSend = { sendReset(next = true) }
        )

        AuthStep.RESET_SENT -> ResetSentStep(
            email = emailInput,
            countdownSeconds = emailResendCountdownSeconds,
            isBusy = isAuthenticating,
            error = error,
            onResend = { sendReset(next = false) },
            onBackToSignIn = { intent = AuthIntent.SIGN_IN; goTo(AuthStep.PASSWORD) }
        )

        AuthStep.REG_PROFILE -> RegistrationStepScaffold(
            step = 1,
            title = appString(Res.string.reg_profile_title),
            subtitle = appString(Res.string.reg_about_you_subtitle),
            isBusy = isAuthenticating,
            error = error,
            primaryText = appString(if (isAuthenticating) Res.string.creating_account else Res.string.finish),
            primaryEnabled = RegistrationRules.isValidFullName(regFullName) && regPhoneNumber.isNotBlank(),
            onPrimary = { finishRegistration() },
            onBack = { startOver() },
            secondary = {
                AuthTermsNote(onTerms = showTerms, onPrivacy = showPrivacy, text = appString(Res.string.reg_finish_terms_note))
                TextButton(onClick = { startOver() }, enabled = !isAuthenticating) {
                    Text(appString(Res.string.start_over_with_a_different_account), style = MaterialTheme.typography.labelLarge)
                }
            }
        ) {
            if (firebaseEmail.isNotBlank()) AuthInfoLine(
                Icons.Default.VerifiedUser,
                // Apple's Hide My Email relay address means nothing to the person: say it is hidden instead.
                if (firebaseEmail.endsWith("@privaterelay.appleid.com", ignoreCase = true)) sharedText("signed_in_with_apple_hidden_email")
                else sharedText("signed_in_as_x", firebaseEmail)
            )
            InputField(
                value = regFullName,
                onValueChange = { regFullName = it; localErrorMessage = null },
                label = appString(Res.string.full_name),
                placeholder = appString(Res.string.e_g_maya_haddad),
                leadingIcon = Icons.Default.Person,
                modifier = Modifier.fillMaxWidth().testTag("registration_full_name"),
                singleLine = true
            )
            PhoneNumberField(
                country = regWhatsAppCountry,
                onCountryChange = { regWhatsAppCountry = it },
                number = regPhoneNumber,
                onNumberChange = { regPhoneNumber = it; localErrorMessage = null },
                label = appString(Res.string.whatsapp_number_2),
                placeholder = "71 234 567",
                modifier = Modifier.fillMaxWidth().testTag("registration_whatsapp")
            )
            // iOS gives apps no access to the SIM number: there the keyboard's AutoFill offers the person's own number
            // (PhoneNumberField's phone content type), so the button is shown only where the system picker exists.
            if (com.example.ui.components.phoneNumberHintAvailable) TextButton(onClick = pickDeviceNumber) {
                Icon(Icons.Default.SimCard, contentDescription = null, modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(Spacing.sm))
                Text(appString(Res.string.use_this_phone_s_number), style = MaterialTheme.typography.labelLarge)
            }
        }
    }

    showLegalDocument?.let { doc ->
        com.example.ui.components.LegalDocumentDialog(document = doc, onDismiss = { showLegalDocument = null })
    }
}
