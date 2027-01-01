package com.example.ui.screens

import androidx.activity.ComponentActivity
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.performSemanticsAction
import com.example.FakeFunctionsClient
import com.example.data.auth.AuthGateway
import com.example.data.auth.AuthOutcome
import com.example.data.auth.RegistrationDetails
import com.example.data.auth.SessionFinisher
import com.example.data.firestore.FirestoreService
import com.example.data.model.AppUser
import com.example.data.model.UserRole
import com.example.data.repository.RepositoryDefaults
import com.example.hermeticRepository
import com.example.ui.theme.ProHostTheme
import com.example.ui.util.UiText
import com.example.ui.util.sharedText
import com.example.ui.viewmodel.AuthViewModel
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** The sign-in pages pressed one by one: the legal texts, back, the switch, the reset link sent again, and starting over. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "w411dp-h1600dp-xxhdpi")
class SignInPagesTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private class Accounts : AuthGateway {
        override var signedInUid: String? = "uid-1"
        var out = 0
        override suspend fun signInWithPassword(email: String, password: String): AuthOutcome = AuthOutcome.Success(false)
        override suspend fun createAccount(email: String, password: String): AuthOutcome = AuthOutcome.Success(true)
        override suspend fun signInWithGoogle(idToken: String): AuthOutcome = AuthOutcome.Success(false)
        override suspend fun sendPasswordResetEmail(email: String): AuthOutcome = AuthOutcome.Success(false)
        override suspend fun refreshEmailVerified() = false
        override val usesPassword = true
        override fun signOut() { out++; signedInUid = null }
    }

    private class Session : SessionFinisher {
        private val user = AppUser(id = "uid-1", email = "a@b.co", fullName = "Rana", role = UserRole.SPECIALIST, specialty = "", phone = "")
        override suspend fun completeLogin() = user
        override suspend fun completeRegistration(details: RegistrationDetails) = user
        override suspend fun uploadProfilePicture(file: com.example.util.PickedFile): String? = null
        override suspend fun existingProfileComplete() = false
        override suspend fun discardIncompleteSession() {}
        override suspend fun syncEmailVerified() {}
    }

    private class Functions : FakeFunctionsClient() {
        val resets = mutableListOf<String>()
        override suspend fun sendPasswordResetLink(email: String): Result<Unit> { resets += email; return Result.success(Unit) }
    }

    private val accounts = Accounts()
    private val functions = Functions()
    private val saved = RepositoryDefaults.firestore to RepositoryDefaults.functions

    @Before fun setUp() {
        RepositoryDefaults.firestore = { FirestoreService.localOnly() }
        RepositoryDefaults.functions = { functions }
    }
    @After fun tearDown() { RepositoryDefaults.firestore = saved.first; RepositoryDefaults.functions = saved.second }

    private fun show(step: String? = null, intent: String? = null, resume: Boolean = false, onCancel: () -> Unit = {}) {
        UiText.init(compose.activity.resources)
        val vm = AuthViewModel(hermeticRepository(), accounts, functions, Session())
        compose.setContent {
            ProHostTheme {
                LoginAuthScreen(
                    onLoginSuccess = {}, authViewModel = vm, initialStepName = step, initialIntentName = intent, initialEmail = "rana@example.com",
                    resumeAtRegistration = resume, resumePhoneE164 = if (resume) "+96170123456" else null, onCancelResume = onCancel
                )
            }
        }
        compose.waitForIdle()
    }

    private fun words() = compose.onAllNodes(SemanticsMatcher("any") { true }, useUnmergedTree = true).fetchSemanticsNodes().flatMap { n ->
        n.config.getOrNull(SemanticsProperties.Text).orEmpty().map { it.text } + listOfNotNull(n.config.getOrNull(SemanticsProperties.EditableText)?.text)
    }
    private fun sees(key: String) = assertTrue("\"${sharedText(key)}\" is not on ${words()}", words().any { sharedText(key) in it })
    private fun press(key: String) {
        compose.onAllNodes((hasText(sharedText(key)) or hasContentDescription(sharedText(key))) and hasClickAction()).onLast().performSemanticsAction(SemanticsActions.OnClick)
        compose.waitForIdle()
    }
    private fun systemBack() { compose.runOnUiThread { compose.activity.onBackPressedDispatcher.onBackPressed() }; compose.waitForIdle() }

    @Test fun `the terms and the privacy policy open from the first page`() {
        show()
        for (key in listOf("terms_of_use", "privacy_policy")) {
            press(key)
            press("close") // the text's own page is open: only it has a close button
            sees("auth_welcome_title")
        }
    }

    @Test fun `back walks the pages one by one, and the switch changes what the page says`() {
        show()
        press("create_an_account")
        sees("auth_providers_create_title")
        press("sign_in")
        sees("auth_providers_signin_title")
        press("create_an_account")
        sees("auth_providers_create_title")
        press("continue_with_email")
        sees("auth_email_title")
        press("continue_")
        sees("auth_password_create_title")
        systemBack(); sees("auth_email_title")
        press("back"); sees("auth_providers_create_title")
        systemBack(); sees("auth_welcome_title")
    }

    @Test fun `the reset link is sent again once the minute is over`() {
        show(step = "RESET_SENT")
        press("resend_reset_link")
        repeat(5) { Thread.sleep(30); compose.waitForIdle() }
        assertEquals(listOf("rana@example.com"), functions.resets)
        assertTrue("a minute to wait: ${words()}", words().none { it == sharedText("resend_reset_link") })
        compose.mainClock.advanceTimeBy(61_000)
        compose.waitForIdle()
        press("resend_reset_link")
        repeat(5) { Thread.sleep(30); compose.waitForIdle() }
        assertEquals(2, functions.resets.size)
        press("back_to_sign_in")
        sees("auth_password_signin_title")
    }

    @Test fun `an unfinished sign-up shows its number, and starting over forgets it and signs out`() {
        var cancelled = 0
        show(resume = true, onCancel = { cancelled++ })
        sees("reg_profile_title")
        assertTrue(words().joinToString(), words().any { "70123456" in it.replace(" ", "") })
        assertTrue("the phone's back leaves the app, never the account", !compose.activity.onBackPressedDispatcher.hasEnabledCallbacks())
        press("start_over_with_a_different_account")
        sees("auth_welcome_title")
        assertEquals(1, accounts.out)
        assertEquals(1, cancelled)
    }
}
