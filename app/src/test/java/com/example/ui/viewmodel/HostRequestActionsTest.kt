package com.example.ui.viewmodel

import android.app.Activity
import androidx.lifecycle.viewModelScope
import com.example.FakeFunctionsClient
import com.example.R
import com.example.TEST_FORMULA
import com.example.data.firestore.FirestoreService
import com.example.data.gateway.FirestoreGateway
import com.example.data.model.AppUser
import com.example.data.model.BookingRequest
import com.example.data.model.BookingRequestStatus
import com.example.data.model.CancellationReasonCode
import com.example.data.model.ListingStatus
import com.example.data.model.UserRole
import com.example.data.repository.ProHostRepository
import com.example.data.repository.RepositoryDefaults
import com.example.demoSpaces
import com.example.ui.util.UiMessages
import com.example.ui.util.uiText
import com.example.util.WRITE_CONFIRM_MS
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** What the host is told after accept, decline, cancel, mark as paid and pause, with and without internet, and the other store's guard. */
@OptIn(ExperimentalCoroutinesApi::class)
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class HostRequestActionsTest {
    private val dispatcher = UnconfinedTestDispatcher()
    private val functions = FakeFunctionsClient()
    private val functionsBefore = RepositoryDefaults.functions
    private var online = true

    /** Without internet a Firestore write never answers, and the real gateway turns the cancelled wait into `false`. */
    private suspend fun write(): Boolean = if (online) true else try { awaitCancellation() } catch (e: Exception) { false }

    private val gateway = object : FirestoreGateway by FirestoreService.localOnly() {
        override suspend fun updateBookingStatus(
            requestId: String, status: BookingRequestStatus, rejectionReason: String?, extraFields: Map<String, Any?>
        ): Boolean = write()
        override suspend fun updateBookingFields(requestId: String, fields: Map<String, Any?>): Boolean = write()
        override suspend fun updateWorkspaceListingFields(spaceId: String, fields: Map<String, Any?>): Boolean = write()
    }
    private lateinit var repository: ProHostRepository
    private lateinit var vm: ProHostViewModel
    private val messages = mutableListOf<String>()

    private fun booking(id: String, status: BookingRequestStatus) = BookingRequest(
        id = id, spaceId = "SP-001", spaceTitle = "Suite", ownerId = "host", ownerName = "Host", practitionerId = "pro", practitionerName = "Pro",
        formula = TEST_FORMULA, startDate = "2099-01-05", status = status, displayCode = "B-ABC123"
    )

    @Before fun setUp() {
        Dispatchers.setMain(dispatcher)
        RepositoryDefaults.functions = { functions }
        repository = ProHostRepository(gateway, functions)
        repository.replaceSpacesForTest(demoSpaces())
        runBlocking { repository.login(uid = "host", email = "host@example.com", verifiedRole = UserRole.PRO_HOST) }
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

    @Test fun `without internet every action says it is saved and will be sent`() {
        online = false
        val saved = uiText(R.string.saved_will_send_when_online)
        val actions = listOf<Pair<BookingRequestStatus, () -> Unit>>(
            BookingRequestStatus.PENDING to { vm.acceptBookingRequest("R") },
            BookingRequestStatus.PENDING to { vm.rejectBookingRequest("R") },
            BookingRequestStatus.ACCEPTED to { vm.cancelAcceptedBooking("R", CancellationReasonCode.entries.first(), null) },
            BookingRequestStatus.ACCEPTED to { vm.acknowledgePayment("R", asHost = true) },
            BookingRequestStatus.ACCEPTED to { vm.setListingStatus("SP-001", ListingStatus.PAUSED) }
        )
        for ((status, action) in actions) {
            repository._bookingRequests.value = listOf(booking("R", status))
            messages.clear()
            action()
            assertEquals("still waiting for the server", emptyList<String>(), messages)
            dispatcher.scheduler.advanceTimeBy(WRITE_CONFIRM_MS + 1)
            assertEquals(listOf(saved), messages)
        }
    }

    @Test fun `a declined request is named by its code and keeps the English default reason`() {
        repository._bookingRequests.value = listOf(booking("REQ-SECRET", BookingRequestStatus.PENDING))
        vm.rejectBookingRequest("REQ-SECRET")
        assertEquals(listOf(uiText(R.string.booking_request_x_declined_space_hours_rem, "B-ABC123")), messages)
        assertEquals("Declined by space owner", repository.bookingRequests.value.single().rejectionReason)
    }

    @Test fun `a plan billed by the App Store is never sold again by Google Play`() {
        val host = AppUser(
            id = "host", email = "host@example.com", fullName = "Host", role = UserRole.PRO_HOST, specialty = "", phone = "",
            ownerPackageId = "prohost.single.monthly", entitlementSource = "app_store",
            ownerPackageExpiryMillis = System.currentTimeMillis() + 86_400_000L
        )
        val billing = BillingController(vm.viewModelScope, repository, MutableStateFlow(host), MutableStateFlow(null))
        billing.launchGooglePaySubscription(Robolectric.buildActivity(Activity::class.java).get(), "single-yearly")
        assertEquals(uiText(R.string.plan_billed_in_other_store), billing.billingError.value)
        assertNull(billing.billingInfo.value)
    }
}
