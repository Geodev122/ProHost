package com.example.ui.screens

import androidx.activity.ComponentActivity
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.performSemanticsAction
import com.example.R
import com.example.data.model.SpaceArchitectureSchema
import com.example.hermeticRepository
import com.example.ui.preview.mockSpace1
import com.example.ui.theme.ProHostTheme
import com.example.ui.util.UiText
import com.example.ui.viewmodel.ProHostViewModel
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** The listing page's room card, bottom bar and confirm window (audit B2, B4, B5, B15, B19). */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "w390dp-h844dp-xxhdpi")
class BookingPageTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private fun count(text: String): Int {
        compose.waitForIdle()
        return compose.onAllNodes(hasText(text), useUnmergedTree = true).fetchSemanticsNodes().size
    }

    private fun text(id: Int, vararg args: Any) = compose.activity.getString(id, *args)

    @OptIn(ExperimentalMaterial3Api::class)
    @Test
    fun whyARequestWasNotSentIsSaidInsideTheConfirmWindow() {
        UiText.init(compose.activity.resources)
        val viewModel = ProHostViewModel(hermeticRepository())
        compose.setContent {
            ProHostTheme {
                AvailabilitySheet(
                    liveSpace = mockSpace1, viewModel = viewModel, acceptedBookings = emptyList(), architectureSchema = SpaceArchitectureSchema(),
                    isSpecialistViewer = true, selectedSubdivisionId = null, availabilitySheetState = rememberModalBottomSheetState(),
                    isSendingSlotRequest = false, sendProblem = "Someone else just booked it",
                    availabilityPanelStateHolder = remember { mutableStateOf("full") },
                    datedSelectionState = remember { mutableStateOf(emptyMap<String, Set<String>>()) },
                    monthlyStartState = remember { mutableStateOf<String?>(null) },
                    monthlyMonthsState = remember { mutableStateOf(1) },
                    showSendConfirmState = remember { mutableStateOf(true) },
                    onSelectRoom = {}, onRequest = {}, onSendRequest = { _, _, _, _ -> }
                )
            }
        }
        assertEquals(1, count("Someone else just booked it"))
    }

    @Test
    fun anOccupiedRoomCanStillBeLookedUpInTheCalendarAndThePriceIsPrintedOnce() {
        UiText.init(compose.activity.resources)
        var opened = 0
        val price = "from $8/person"
        compose.setContent {
            ProHostTheme {
                SubdivisionRentalCard(
                    info = SubdivisionRentalCardInfo(
                        name = "Room A", typeBadge = "Room", imageUrls = emptyList(), amenities = emptyList(), hashtags = emptyList(),
                        priceSummary = price, isOccupied = true, isPerAttendee = true
                    ),
                    onClick = {}, onCheckAvailability = { opened++ }
                )
            }
        }
        assertEquals(1, count(price))
        assertEquals(1, count(text(R.string.currently_occupied)))
        compose.onAllNodes(hasText(text(R.string.check_availability)) and hasClickAction()).onLast().performSemanticsAction(SemanticsActions.OnClick)
        compose.waitForIdle()
        assertEquals(1, opened)
    }

    private fun bar(openSlots: Int, isMonthly: Boolean, price: Double) = compose.setContent {
        ProHostTheme {
            DetailsBookingBar(
                roomName = "Room A", showAvailability = true, hasSchedule = true, openSlotCount = openSlots, priceUsd = price, pricePrefix = "",
                priceUnit = "/hr", formulaName = "Hourly", isPreview = false, isMonthly = isMonthly, onOpenAvailability = {}
            )
        }
    }

    @Test
    fun theBarCountsSlotsAndKeepsTheCents() {
        UiText.init(compose.activity.resources)
        bar(openSlots = 1, isMonthly = false, price = 7.5)
        assertEquals(1, count(compose.activity.resources.getQuantityString(R.plurals.n_slots_open, 1, 1)))
        assertEquals(1, count("$7.50"))
    }

    @Test
    fun aMonthlyRoomIsAvailableNotASlotCount() {
        UiText.init(compose.activity.resources)
        bar(openSlots = 1, isMonthly = true, price = 0.0)
        assertEquals(1, count(text(R.string.available)))
        assertEquals("no price is shown, not $0", 0, count("$0"))
    }
}
