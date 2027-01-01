package com.example.ui.viewmodel

import androidx.lifecycle.viewModelScope
import com.example.FakeFunctionsClient
import com.example.R
import com.example.data.firestore.FirestoreService
import com.example.data.gateway.FirestoreGateway
import com.example.data.model.ListingStatus
import com.example.data.model.SpaceListing
import com.example.data.model.UserRole
import com.example.data.repository.ProHostRepository
import com.example.data.repository.RepositoryDefaults
import com.example.demoSpaces
import com.example.ui.util.UiMessages
import com.example.ui.util.uiText
import com.example.util.SaveFailures
import com.example.util.WRITE_CONFIRM_MS
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.async
import kotlinx.coroutines.cancel
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** A place the server won't take: the host is told so (not "check your connection"), and it leaves one record. */
@OptIn(ExperimentalCoroutinesApi::class)
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class PublishRefusalTest {
    private val dispatcher = UnconfinedTestDispatcher()
    private val records = java.util.concurrent.CopyOnWriteArrayList<Pair<String, String>>()
    private val functions = object : FakeFunctionsClient() {
        override suspend fun recordAuditLog(actionType: String, details: String, severity: String): Result<Unit> {
            records += actionType to details
            return Result.success(Unit)
        }
    }
    private val functionsBefore = RepositoryDefaults.functions
    private var answer: CompletableDeferred<Boolean> = CompletableDeferred()
    private val gateway = object : FirestoreGateway by FirestoreService.localOnly() {
        override suspend fun updateWorkspaceListingFields(spaceId: String, fields: Map<String, Any?>): Boolean = answer.await()
    }
    private lateinit var repository: ProHostRepository
    private lateinit var vm: ProHostViewModel
    private val messages = mutableListOf<String>()
    private lateinit var place: SpaceListing

    @Before fun setUp() {
        Dispatchers.setMain(dispatcher)
        RepositoryDefaults.functions = { functions }
        repository = ProHostRepository(gateway, functions)
        runBlocking { repository.login(uid = "host", email = "host@example.com", verifiedRole = UserRole.PRO_HOST) }
        place = demoSpaces().first().copy(id = "NEW", ownerId = "host", status = ListingStatus.ACTIVE)
        vm = ProHostViewModel(repository)
        UiMessages.hosts = 0
        UiMessages.setToastFallback { text, _ -> messages += text.toString() }
    }

    @After fun tearDown() {
        vm.viewModelScope.cancel()
        UiMessages.setToastFallback(null)
        RepositoryDefaults.functions = functionsBefore
        Dispatchers.resetMain()
    }

    private fun refuse(message: String) { SaveFailures.note(message); answer.complete(false) }

    /** The record goes out on the repository's own threads: wait for it, then a little longer for one too many. */
    private fun failures(): List<Pair<String, String>> {
        val until = System.currentTimeMillis() + 5_000
        while (System.currentTimeMillis() < until && records.none { it.first == "LISTING_SAVE_FAILED" }) Thread.sleep(20)
        Thread.sleep(200)
        return records.filter { it.first == "LISTING_SAVE_FAILED" }
    }

    @Test fun `a refused draft says so, and is recorded once without the host's words`() {
        val reply = vm.viewModelScope.async { vm.saveDraftConfirmed(place.copy(title = "My private clinic", ownerPhone = "+96170000002")) }
        refuse("PERMISSION_DENIED: Missing or insufficient permissions.")
        assertEquals(false, runBlocking { reply.await() })
        assertEquals("listing_save_refused", vm.listingSaveFailureKey("connection"))
        val second = vm.viewModelScope.async { SaveFailures.note("PERMISSION_DENIED"); vm.saveDraftConfirmed(place) }
        assertEquals(false, runBlocking { second.await() })
        assertEquals("once per place, step and reason", 1, failures().size)
        val details = failures().single().second
        assertTrue(details, "code=PERMISSION_DENIED" in details && "listing=NEW" in details && "step=draft" in details)
        assertTrue(details, "clinic" !in details && "9617" !in details)
    }

    @Test fun `a bad connection keeps its own message`() {
        refuse("UNAVAILABLE: io exception")
        assertEquals(false, runBlocking { vm.viewModelScope.async { vm.saveDraftConfirmed(place) }.await() })
        assertEquals("connection", vm.listingSaveFailureKey("connection"))
    }

    @Test fun `without an answer the save goes on, and a refusal that comes later is said`() {
        val reply = vm.viewModelScope.async { vm.saveDraftConfirmed(place) }
        dispatcher.scheduler.advanceTimeBy(WRITE_CONFIRM_MS + 1)
        assertNull("queued on the phone", runBlocking { reply.await() })
        assertEquals(emptyList<String>(), messages)
        refuse("PERMISSION_DENIED")
        assertEquals(listOf(uiText(R.string.listing_save_refused)), messages)
        assertEquals(1, failures().size)
    }

    @Test fun `each store's wording of a refusal is known`() {
        assertEquals(SaveFailures.REFUSED, SaveFailures.codeOf("PERMISSION_DENIED: Missing or insufficient permissions."))
        assertEquals(SaveFailures.REFUSED, SaveFailures.codeOf("Missing or insufficient permissions."))
        assertEquals("UNAVAILABLE", SaveFailures.codeOf("The client is offline."))
        assertEquals("UNKNOWN", SaveFailures.codeOf(null))
    }
}
