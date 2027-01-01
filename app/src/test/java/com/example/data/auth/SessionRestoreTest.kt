package com.example.data.auth

import androidx.lifecycle.viewModelScope
import com.example.FakeFunctionsClient
import com.example.data.firestore.FirestoreService
import com.example.data.gateway.CallableException
import com.example.data.gateway.FirestoreGateway
import com.example.data.model.AppUser
import com.example.data.model.UserRole
import com.example.data.model.isProfileComplete
import com.example.data.repository.ProHostRepository
import com.example.data.repository.RepositoryDefaults
import com.example.data.repository.registrationFields
import com.example.ui.util.sharedText
import com.example.ui.viewmodel.ProHostViewModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.cancel
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** Signing in, opening the app and signing out when the server doesn't answer, or the sign-up was never finished. */
@OptIn(ExperimentalCoroutinesApi::class)
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class SessionRestoreTest {
    private class Functions : FakeFunctionsClient() {
        var roleResult: Result<String> = Result.success("SPECIALIST")
        override suspend fun ensureInitialRole(registrationDraft: Map<String, Any?>?, integrityToken: String?) = roleResult
    }

    private class Gateway : FirestoreGateway by FirestoreService.localOnly() {
        var profile: Map<String, Any>? = null
        var readError: Exception? = null
        var written: Map<String, Any?>? = null
        var neverAnswers = false
        override suspend fun getUserProfile(userId: String): Map<String, Any>? { readError?.let { throw it }; return profile }
        override suspend fun updateUserProfileFields(uid: String, fields: Map<String, Any?>): Boolean { written = fields; return true }
        override suspend fun removeFcmToken(uid: String, token: String?, clearLatest: Boolean): Boolean {
            if (neverAnswers) awaitCancellation()
            return true
        }
    }

    private val dispatcher = UnconfinedTestDispatcher()
    private val functions = Functions()
    private val gateway = Gateway()
    private lateinit var repository: ProHostRepository
    private val functionsBefore = RepositoryDefaults.functions
    private val userBefore = SessionAuth.currentUser
    private val refreshBefore = SessionAuth.refreshIdToken
    private val signOutBefore = SessionAuth.signOut
    private val clearBefore = SessionAuth.clearCredentials
    private var signedOut = false
    private var claim: String? = "SPECIALIST"
    private var vm: ProHostViewModel? = null
    private val member = SignedInUser("uid-1", "rana@example.com", null, null) { claim }
    private val storedProfile = mapOf("fullName" to "Rana Haddad", "role" to "SPECIALIST", "phone" to "+96170123456", "email" to "rana@example.com")

    @Before fun setUp() {
        Dispatchers.setMain(dispatcher)
        RepositoryDefaults.functions = { functions }
        repository = ProHostRepository(gateway, functions)
        SessionAuth.currentUser = { if (signedOut) null else member }
        SessionAuth.refreshIdToken = {}
        SessionAuth.signOut = { signedOut = true }
        SessionAuth.clearCredentials = {}
    }

    @After fun tearDown() {
        vm?.viewModelScope?.cancel()
        RepositoryDefaults.functions = functionsBefore
        SessionAuth.currentUser = userBefore
        SessionAuth.refreshIdToken = refreshBefore
        SessionAuth.signOut = signOutBefore
        SessionAuth.clearCredentials = clearBefore
        Dispatchers.resetMain()
    }

    /** Opens the app; the token refresh runs on a real background thread, so this waits for the start to end. */
    private fun openApp(): ProHostViewModel {
        val opened = ProHostViewModel(repository)
        vm = opened
        val end = System.currentTimeMillis() + 5_000
        while (opened.isRestoringSession.value && System.currentTimeMillis() < end) Thread.sleep(10)
        assertFalse("the start ends", opened.isRestoringSession.value)
        return opened
    }

    @Test fun `a sign-in without a finished sign-up never opens the app`() = runBlocking {
        val user = completeVerifiedLogin(repository, functions, member)
        assertFalse(user.isProfileComplete())
        assertNull("the form opens, not the app", repository.currentUser.value)
    }

    @Test fun `a member with a profile is signed in`() = runBlocking {
        gateway.profile = storedProfile
        completeVerifiedLogin(repository, functions, member)
        assertEquals("Rana Haddad", repository.currentUser.value?.fullName)
    }

    @Test fun `a profile that couldn't be read is an error, not a new member`() {
        gateway.readError = IllegalStateException("client is offline")
        val failed = runCatching { runBlocking { completeVerifiedLogin(repository, functions, member) } }
        assertTrue(failed.isFailure)
        assertNull(repository.currentUser.value)
    }

    @Test fun `finishing a sign-up keeps what the profile already has`() = runBlocking {
        gateway.profile = mapOf(
            "email" to "rana@example.com", "specialty" to "Physiotherapy", "city" to "Beirut", "country" to "Jordan",
            "profilePictureUrl" to "https://x/p.jpg", "savedSpaceIds" to listOf("SP-1")
        )
        val user = repository.registerMember("uid-1", UserRole.SPECIALIST, details())
        val written = gateway.written.orEmpty()
        assertEquals("Rana Haddad", written["fullName"])
        assertEquals("+96170123456", written["phone"])
        listOf("specialty", "city", "country", "profilePictureUrl", "savedSpaceIds").forEach { assertFalse("$it is left alone", it in written) }
        assertEquals(listOf("SP-1"), user.savedSpaceIds)
        assertEquals("https://x/p.jpg", user.profilePictureUrl)
    }

    @Test fun `a new profile gets every start value`() {
        val all = AppUser(id = "u", email = "a@b.co", fullName = "Rana", role = UserRole.SPECIALIST, specialty = "", phone = "+96170123456", country = "").toFirestoreMap()
        assertEquals(all.keys, registrationFields(all, emptyMap()).keys)
    }

    @Test fun `without internet a member opens the app with the phone's copy`() {
        claim = null // the one-hour token is over
        functions.roleResult = Result.failure(CallableException("UNAVAILABLE", "UNAVAILABLE"))
        gateway.profile = storedProfile
        val vm = openApp()
        assertEquals("Rana Haddad", vm.currentUser.value?.fullName)
        assertNull(vm.sessionRestoreError.value)
    }

    @Test fun `without internet and without a copy the page says so and offers Retry`() {
        claim = null
        functions.roleResult = Result.failure(CallableException("UNAVAILABLE", "UNAVAILABLE"))
        gateway.readError = IllegalStateException("client is offline")
        val vm = openApp()
        assertNull(vm.currentUser.value)
        assertEquals(sharedText("no_internet_try_again"), vm.sessionRestoreError.value)
        assertTrue(vm.canRetrySessionRestore.value)
    }

    @Test fun `the message of a failed start ends when someone signs in`() {
        claim = null
        functions.roleResult = Result.failure(CallableException("UNAVAILABLE", "UNAVAILABLE"))
        val vm = openApp()
        assertTrue(vm.sessionRestoreError.value != null)
        runBlocking { repository.login("uid-2", "host@example.com", UserRole.ADMIN) }
        assertNull(vm.sessionRestoreError.value)
        assertFalse(vm.canRetrySessionRestore.value)
    }

    @Test fun `a refused session stays on the sign-in page with the reason`() {
        claim = null
        functions.roleResult = Result.failure(CallableException("UNAUTHENTICATED", "Sign in required."))
        gateway.profile = storedProfile
        val vm = openApp()
        assertNull(vm.currentUser.value)
        assertEquals(sharedText("err_session_unverified"), vm.sessionRestoreError.value)
        assertFalse(vm.canRetrySessionRestore.value)
    }

    @Test fun `a suspended member is told why at the start`() {
        functions.roleResult = Result.failure(AccountSuspendedException("This account has been suspended. Contact support for help."))
        gateway.profile = storedProfile
        val vm = openApp()
        assertTrue(signedOut)
        assertNull(vm.currentUser.value)
        assertEquals(sharedText("srv_suspended"), vm.sessionRestoreError.value)
    }

    @Test fun `sign out works without internet after a short wait`() {
        gateway.profile = storedProfile
        val vm = openApp()
        gateway.neverAnswers = true
        vm.logout()
        assertFalse("still waiting for the server", signedOut)
        dispatcher.scheduler.advanceTimeBy(4_001)
        dispatcher.scheduler.runCurrent()
        assertTrue(signedOut)
        assertNull(vm.currentUser.value)
    }

    private fun details() = RegistrationDetails(
        fullName = "Rana Haddad", email = "rana@example.com", phone = "+96170123456", specialty = "",
        profilePictureUrl = null, country = "", governorate = "", city = "", tosAccepted = true
    )
}
