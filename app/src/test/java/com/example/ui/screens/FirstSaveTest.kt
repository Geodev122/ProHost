package com.example.ui.screens

import androidx.activity.ComponentActivity
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.lifecycle.viewModelScope
import com.example.FakeFunctionsClient
import com.example.data.firestore.FirestoreService
import com.example.data.gateway.FirestoreGateway
import com.example.data.model.AppUser
import com.example.data.model.AuditSecurityLog
import com.example.data.model.BookingRequest
import com.example.data.model.FCMAlert
import com.example.data.model.ListingStatus
import com.example.data.model.SpaceArchitectureSchema
import com.example.data.model.SpaceListing
import com.example.data.model.UserRole
import com.example.data.repository.ProHostRepository
import com.example.ui.theme.ProHostTheme
import com.example.ui.util.ListingBuilder
import com.example.ui.util.ListingForm
import com.example.ui.util.UiText
import com.example.ui.viewmodel.ProHostViewModel
import kotlinx.coroutines.cancel
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/**
 * A host's first save of a new place, with My Listings open behind the wizard. Firestore shows a write to its own listeners at once and
 * answers the save only when the server has it, so the place is already in the list when the save returns. It must be there once: a list
 * with the same place twice closes the app ("Key … was already used").
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "w411dp-h2400dp-xxhdpi")
class FirstSaveTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private val saved = linkedMapOf<String, Map<String, Any?>>()

    private val gateway = object : FirestoreGateway by FirestoreService.localOnly() {
        private var listener: ((List<SpaceListing>) -> Unit)? = null
        private fun tell() { listener?.invoke(saved.map { (id, d) -> SpaceListing.fromFirestoreMap(id, d) }) }
        override fun attachLiveListeners(
            currentUid: String?, isAdminCaller: Boolean, onWorkspacesUpdated: (List<SpaceListing>) -> Unit, onUsersUpdated: (List<AppUser>) -> Unit,
            onBookingsUpdated: (List<BookingRequest>) -> Unit, onSchemaUpdated: (SpaceArchitectureSchema) -> Unit,
            onAuditLogsUpdated: (List<AuditSecurityLog>) -> Unit, onWorkspacesError: (Exception) -> Unit, publicListingsLimit: Int,
            onPublicListingsPage: (hasMore: Boolean) -> Unit, onReviewQueueUpdated: (List<SpaceListing>) -> Unit,
            onNotificationsUpdated: (List<FCMAlert>) -> Unit
        ) { listener = onWorkspacesUpdated; tell() }
        override suspend fun getUserProfile(userId: String): Map<String, Any> = mapOf("fullName" to "Host", "email" to "host@example.com", "phone" to "+96170000001")
        override suspend fun updateWorkspaceListingFields(spaceId: String, fields: Map<String, Any?>): Boolean {
            saved[spaceId] = saved[spaceId].orEmpty() + fields
            tell()
            return true
        }
    }

    private var opened: ProHostViewModel? = null

    /** A view model left running would answer for the next test. */
    @After fun close() { opened?.viewModelScope?.cancel() }

    private fun firstSave(save: suspend ProHostRepository.(SpaceListing) -> Boolean) {
        UiText.init(compose.activity.resources)
        val repository = ProHostRepository(gateway, FakeFunctionsClient())
        runBlocking { repository.login(uid = "host", email = "host@example.com", verifiedRole = UserRole.PRO_HOST) }
        val viewModel = ProHostViewModel(repository).also { opened = it }
        compose.setContent { ProHostTheme { OwnerHubScreen(viewModel = viewModel, onSelectSpace = {}) } }
        compose.waitForIdle()
        val place = ListingBuilder.build(
            ListingForm(listingId = "NEW-1", title = "First place", country = "Lebanon", city = "Beirut", ownerPhone = "+96170000001"),
            null, repository.currentUser.value!!, ListingStatus.ACTIVE
        )
        assertTrue(runBlocking { repository.save(place) })
        compose.waitForIdle() // the page draws: with the place twice it throws here
        assertEquals(listOf("NEW-1"), repository.spaces.value.map { it.id })
        assertEquals(1, compose.onAllNodes(hasText("First place", substring = true), useUnmergedTree = true).fetchSemanticsNodes().size)
    }

    @Test fun `the first draft is in My Listings once`() = firstSave { saveListingDraft(it) }
    @Test fun `a place published in one go is in My Listings once`() = firstSave { addSpaceListing(it) }
}
