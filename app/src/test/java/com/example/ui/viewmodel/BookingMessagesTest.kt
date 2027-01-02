package com.example.ui.viewmodel

import android.app.Activity
import android.content.Intent
import android.os.Looper
import androidx.activity.ComponentActivity
import androidx.lifecycle.viewModelScope
import com.example.FakeFunctionsClient
import com.example.R
import com.example.data.auth.ServerTexts
import com.example.data.firestore.FirestoreService
import com.example.data.gateway.FirestoreGateway
import com.example.data.model.AppUser
import com.example.data.model.BookingRequest
import com.example.data.model.BookingRequestStatus
import com.example.data.model.UserRole
import com.example.data.repository.ProHostRepository
import com.example.ui.preview.mockBooking1
import com.example.ui.preview.mockFormula1
import com.example.ui.preview.mockSpace1
import com.example.ui.util.AndroidPlatformActions
import com.example.ui.util.DeclineReason
import com.example.ui.util.UiMessages
import com.example.ui.util.UiText
import java.time.Duration
import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.cancel
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/** What a professional is told about their bookings: WhatsApp to the host, sending and withdrawing without internet, why it was declined. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class BookingMessagesTest {
    private lateinit var activity: Activity
    private val shown = mutableListOf<String>()

    /** No internet: a Firestore write never answers. */
    private val offline = object : FirestoreGateway by FirestoreService.localOnly() {
        override suspend fun saveBookingRequest(booking: BookingRequest): Boolean = awaitCancellation()
        override suspend fun updateBookingStatus(
            requestId: String, status: BookingRequestStatus, rejectionReason: String?, extraFields: Map<String, Any?>
        ): Boolean = awaitCancellation()
        override suspend fun updateBookingFields(requestId: String, fields: Map<String, Any?>): Boolean = awaitCancellation()
    }
    private val professional = AppUser(
        id = "DR-001", email = "dr.layla@medical.lb", fullName = "Layla Karam", role = UserRole.SPECIALIST, specialty = "Dermatologist",
        phone = "+96170112233", profilePictureUrl = "https://example.com/p.jpg"
    )

    @Before
    fun setUp() {
        activity = Robolectric.buildActivity(ComponentActivity::class.java).setup().get()
        UiText.init(activity.resources, activity.resources)
        AndroidPlatformActions.init(activity.applicationContext)
        AndroidPlatformActions.attach(activity)
        UiMessages.hosts = 0
        UiMessages.setToastFallback { text, _ -> shown += text.toString() }
    }

    private val opened = mutableListOf<ProHostViewModel>()

    @After
    fun tearDown() {
        // A view model left running would answer for the next test (PendingAgentCode is one per process).
        opened.forEach { it.viewModelScope.cancel() }
        UiMessages.setToastFallback(null)
        AndroidPlatformActions.detach(activity)
    }

    private fun viewModel(gateway: FirestoreGateway, vararg bookings: BookingRequest): ProHostViewModel {
        val repository = ProHostRepository(gateway, FakeFunctionsClient())
        repository._currentUser.value = professional
        repository._bookingRequests.value = bookings.toList()
        return ProHostViewModel(repository).also { opened += it }
    }

    private fun timesShown(id: Int, vararg args: Any): Int = activity.getString(id, *args).let { text -> shown.count { it == text } }

    private fun waitForTheLimit() = shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(13))

    private fun whatsAppText(): String {
        val intent = shadowOf(activity).nextStartedActivity
        assertEquals(Intent.ACTION_VIEW, intent.action)
        return intent.data!!.getQueryParameter("text").orEmpty()
    }

    @Test
    fun whatsAppAboutABookingNamesTheRoomAndKeepsTheCents() {
        val booking = mockBooking1.copy(
            subdivisionName = "Room B", totalAmountUsd = 22.5,
            formula = mockFormula1.copy(rateUsd = 7.5, scheduleDescription = "2027-01-05 10:00-12:00")
        )
        viewModel(FirestoreService.localOnly()).launchWhatsAppInquiry(mockSpace1, booking.formula, booking)
        val text = whatsAppText()
        assertTrue(text, text.contains(activity.getString(R.string.room_area_x, "Room B")))
        assertTrue(text, text.contains("$7.50/shift") && text.contains("$22.50"))
        assertFalse("the dates are not a room", text.contains(activity.getString(R.string.room_area_x, "2027-01-05 10:00-12:00")))
    }

    @Test
    fun aBookingWithoutARoomNamesNone() {
        viewModel(FirestoreService.localOnly()).launchWhatsAppInquiry(mockSpace1, mockFormula1, mockBooking1)
        assertFalse(whatsAppText().contains("*Room / Area:*"))
    }

    @Test
    fun theHostOfAPausedListingIsReachedThroughTheBooking() {
        viewModel(FirestoreService.localOnly()).launchWhatsAppAboutBooking(mockBooking1)
        val intent = shadowOf(activity).nextStartedActivity
        assertEquals("/9613123456", intent.data!!.path)
        val text = intent.data!!.getQueryParameter("text").orEmpty()
        assertTrue(text, text.contains(mockBooking1.spaceTitle) && text.contains(activity.getString(R.string.whatsapp_about_my_booking)))
    }

    @Test
    fun withdrawingShowsTheCodePeopleSee() {
        val pending = mockBooking1.copy(status = BookingRequestStatus.PENDING, displayCode = "B-ABC123")
        viewModel(FirestoreService.localOnly(), pending).cancelBookingRequest(pending.id)
        shadowOf(Looper.getMainLooper()).idle()
        assertEquals(1, timesShown(R.string.booking_request_x_cancelled, "B-ABC123"))
    }

    @Test
    fun withdrawingCancellingAndMarkingPaidWithoutInternetSayItGoesOutLater() {
        val accepted = mockBooking1.copy(startDate = "2099-01-01")
        val vm = viewModel(offline, accepted)
        vm.cancelBookingRequest(accepted.id)
        vm.cancelAcceptedBooking(accepted.id, com.example.data.model.CancellationReasonCode.values().first(), null)
        vm.acknowledgePayment(accepted.id, asHost = false)
        waitForTheLimit()
        assertEquals(3, timesShown(R.string.saved_will_send_when_online))
    }

    @Test
    fun aRequestWithoutInternetIsNotCalledSentAndOpensNoWhatsApp() {
        val vm = viewModel(offline)
        vm.submitBookingRequest(mockSpace1, ProHostViewModel.BookingSubmissionRequest(
            formula = mockFormula1, startDate = "2099-01-01", durationMonths = 1, notes = "", alsoOpenWhatsApp = true
        ))
        waitForTheLimit()
        assertEquals(1, timesShown(R.string.saved_will_send_when_online))
        assertEquals("never told it was sent", 0, timesShown(R.string.rental_request_sent_space_hours_remain_ope))
        assertNull(shadowOf(activity).nextStartedActivity)
    }

    @Test
    fun aSecondPendingRequestInTheSamePlaceIsRefusedWithAReason() {
        val pending = mockBooking1.copy(status = BookingRequestStatus.PENDING)
        viewModel(FirestoreService.localOnly(), pending).submitBookingRequest(mockSpace1, ProHostViewModel.BookingSubmissionRequest(
            formula = mockFormula1, startDate = "2099-01-01", durationMonths = 1, notes = ""
        ))
        shadowOf(Looper.getMainLooper()).idle()
        assertEquals(1, timesShown(R.string.pending_request_here_already))
    }

    @Test
    fun aSecondRoomOfTheSamePlaceIsItsOwnRequest() {
        val pending = mockBooking1.copy(status = BookingRequestStatus.PENDING, subdivisionId = "room-1")
        val vm = viewModel(FirestoreService.localOnly(), pending)
        fun ask(room: String) = vm.submitBookingRequest(mockSpace1, ProHostViewModel.BookingSubmissionRequest(
            formula = mockFormula1, startDate = "2099-01-01", durationMonths = 1, notes = "", subdivisionId = room
        ))
        ask("room-2")
        shadowOf(Looper.getMainLooper()).idle()
        assertEquals(0, timesShown(R.string.pending_request_here_already))
        ask("room-1")
        shadowOf(Looper.getMainLooper()).idle()
        assertEquals(1, timesShown(R.string.pending_request_here_already))
    }

    @Test
    fun theReasonOfADeclinedOrUnsentRequestIsSaid() {
        val declined = mockBooking1.copy(status = BookingRequestStatus.REJECTED, rejectionReason = "We are full that week")
        assertEquals(activity.getString(R.string.declined_x, "We are full that week"), DeclineReason.line(declined))
        assertNull("the badge already says it", DeclineReason.line(declined.copy(rejectionReason = "Declined by space owner")))
        assertNull(DeclineReason.line(mockBooking1))
        val unsent = declined.copy(rejectedBySystem = true, rejectionReason = "The requested dates have passed.")
        // That one did reach the host, who never answered; any other never did.
        assertEquals(activity.getString(R.string.srv_dates_passed), DeclineReason.line(unsent))
        val gone = "This room is no longer available."
        assertEquals(activity.getString(R.string.not_sent_x, gone), DeclineReason.line(unsent.copy(rejectionReason = gone)))
        val removed = declined.copy(status = BookingRequestStatus.CANCELLED, rejectionReason = "The listing this request was for has been deleted.")
        assertEquals(activity.getString(R.string.srv_booking_listing_deleted), DeclineReason.line(removed))
        // An accepted booking the host ended: their reason and their own words; nothing for one the person ended.
        val ended = mockBooking1.copy(status = BookingRequestStatus.CANCELLED, cancelledByRole = "PRO_HOST", cancellationReasonCode = "PROPERTY_CONDITION_ISSUE", cancellationNote = "No water")
        assertEquals(activity.getString(R.string.cancelled_by_host_x, "Property Condition Issue: No water"), DeclineReason.line(ended))
        assertEquals(activity.getString(R.string.cancelled_by_host_x, "No water"), DeclineReason.line(ended.copy(cancellationReasonCode = "OTHER")))
        assertNull(DeclineReason.line(ended.copy(cancellationReasonCode = "OTHER", cancellationNote = null)))
        assertNull(DeclineReason.line(ended.copy(cancelledByRole = "SPECIALIST")))
        assertEquals(activity.getString(R.string.not_sent_no_reason), DeclineReason.line(unsent.copy(rejectionReason = null)))
    }

    @Test
    @Config(sdk = [34], qualifiers = "ar")
    fun inArabicTheServersReasonIsArabicAndAnUnknownOneIsNotShownInEnglish() {
        val unsent = mockBooking1.copy(status = BookingRequestStatus.REJECTED, rejectedBySystem = true, rejectionReason = "The requested dates have passed.")
        assertEquals(activity.getString(R.string.srv_dates_passed), DeclineReason.line(unsent))
        assertEquals(activity.getString(R.string.not_sent_no_reason), DeclineReason.line(unsent.copy(rejectionReason = "Something new from the server.")))
        assertNotEquals("The requested dates have passed.", ServerTexts.shown("The requested dates have passed."))
    }
}
