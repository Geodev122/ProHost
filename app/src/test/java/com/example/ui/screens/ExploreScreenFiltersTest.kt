package com.example.ui.screens

import android.content.res.Configuration
import androidx.activity.ComponentActivity
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.performSemanticsAction
import com.example.FakeFunctionsClient
import com.example.data.firestore.FirestoreService
import com.example.data.gateway.FirestoreGateway
import com.example.data.gateway.ListenerHandle
import com.example.data.model.BookingRequest
import com.example.data.model.Level2Type
import com.example.data.model.ListingStatus
import com.example.data.model.ShiftName
import com.example.data.repository.ProHostRepository
import com.example.ui.state.PricingFormulaFilter
import com.example.ui.theme.ProHostTheme
import com.example.ui.util.ExploreFilterCatalogTest
import com.example.ui.util.IsoDate
import com.example.ui.util.UiText
import com.example.ui.viewmodel.DiscoveryViewModel
import com.example.ui.viewmodel.ProHostViewModel
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.util.Locale

/**
 * Explore as a person uses it: the real page over the catalogue of [ExploreFilterCatalogTest] (6 rooms in 4 places), tapping the
 * filter window's own controls, in English and in Arabic. What each mix of filters must bring is ExploreFilterCatalogTest's job;
 * here the taps, the view model, the "Show N results" count and the cards must agree with it.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "w390dp-h844dp-xxhdpi")
class ExploreScreenFiltersTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private val catalog = ExploreFilterCatalogTest()
    private val nextMonday: String = generateSequence(IsoDate.nextDay(IsoDate.todayDate())) { IsoDate.nextDay(it) }
        .first { IsoDate.dayAbbreviation(it) == "Mon" }.toString()

    private val gateway = object : FirestoreGateway by FirestoreService.localOnly() {
        override fun listenOccupancy(spaceId: String, onUpdate: (List<BookingRequest>) -> Unit): ListenerHandle {
            onUpdate(catalog.bookingsOn(nextMonday)[spaceId].orEmpty())
            return ListenerHandle {}
        }
    }
    private val repository = ProHostRepository(gateway, FakeFunctionsClient())
    private lateinit var explore: DiscoveryViewModel

    private fun open(language: String) {
        if (language == "ar") compose.runOnUiThread {
            val res = compose.activity.resources
            val config = Configuration(res.configuration).apply { setLocale(Locale("ar")); setLayoutDirection(Locale("ar")) }
            @Suppress("DEPRECATION")
            res.updateConfiguration(config, res.displayMetrics)
            UiText.init(res, res)
        } else UiText.init(compose.activity.resources)
        // A suspended host's listing and a draft never show, whatever the filters.
        repository.replaceSpacesForTest(
            catalog.catalogue + catalog.catalogue[0].copy(id = "suspended", isOwnerSuspended = true) +
                catalog.catalogue[0].copy(id = "draft", status = ListingStatus.DRAFT)
        )
        repository._hasLoadedSpacesOnce.value = true
        explore = DiscoveryViewModel(repository)
        compose.setContent {
            ProHostTheme { DiscoveryScreen(viewModel = ProHostViewModel(repository), onSelectSpace = { _, _ -> }, discoveryViewModel = explore) }
        }
        compose.waitForIdle()
    }

    /**
     * Presses a control by its own click action: Robolectric doesn't deliver touches to a bottom sheet's window. The last match:
     * the filter window sits over the list, whose cards print the same words ("Per-Hour", "Office").
     */
    private fun press(control: SemanticsMatcher) {
        compose.onAllNodes(control and hasClickAction()).onLast().performSemanticsAction(SemanticsActions.OnClick)
        compose.waitForIdle()
    }

    private fun tap(text: String) = press(hasText(text))
    private fun tapIcon(description: String) = press(hasContentDescription(description))

    /** The country field: a clear layer over a read-only text field takes the tap, so press what lies over the field. */
    private fun openMenu(label: String) {
        val field = compose.onAllNodes(hasText(label)).onLast().fetchSemanticsNode()
        val x = field.positionInRoot.x + field.size.width / 2
        val y = field.positionInRoot.y + field.size.height / 2
        press(!hasText(label) and SemanticsMatcher("lies over $label") { n ->
            n.id != field.id && x >= n.positionInRoot.x && x <= n.positionInRoot.x + n.size.width &&
                y >= n.positionInRoot.y && y <= n.positionInRoot.y + n.size.height && n.size.height <= field.size.height * 2
        })
    }

    private fun isShown(text: String): Boolean {
        compose.waitForIdle()
        return compose.onAllNodes(hasText(text, substring = true), useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty()
    }

    private fun rooms(): Set<String> {
        compose.waitForIdle()
        val s = explore.uiState.value; println("STATE " + explore.filterState.value)
        return s.filteredSpaces.flatMap { space ->
            if (space.subdivisions.isEmpty()) listOf(space.id)
            else space.subdivisions.filter { s.matchingSubdivisionIds[space.id]?.contains(it.id) ?: true }.map { "${space.id}/${it.id}" }
        }.toSet()
    }

    private val all = setOf("clinic/office", "clinic/room", "old", "hall/talks", "hall/gym", "amman/desk")

    @Test
    fun `taps on the filters change the results`() {
        open("en")
        assertEquals(all, rooms())
        tapIcon("Filters")
        assertEquals(true, isShown("Show 6 results"))

        tap("Per-Hour")
        assertEquals(setOf("clinic/room", "amman/desk"), rooms())
        assertEquals(true, isShown("Show 2 results"))

        // The price: hourly prices run from $6 to $25. A stop at 14.6 reads $15 and keeps the $15 room.
        val thumbs = compose.onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsActions.SetProgress))
        val range = thumbs.fetchSemanticsNodes().first().config[SemanticsProperties.ProgressBarRangeInfo]
        assertEquals(ProgressBarRangeInfo(6f, 6f..25f), range)
        thumbs.onFirst().performSemanticsAction(SemanticsActions.SetProgress) { it(14.6f) }
        assertEquals(setOf("clinic/room"), rooms())
        assertEquals(15f..Float.MAX_VALUE, explore.filterState.value.priceRange)
        assertEquals(true, isShown("$15 – $25"))
        assertEquals(true, isShown("Show 1 result"))

        // The cards on the list are the same room.
        tap("Show 1 result")
        assertEquals(true, isShown("B · Place clinic"))
        assertEquals(false, isShown("E · Place amman"))

        // Clear: everything is back.
        tapIcon("Filters, 2 active")
        tap("Clear all")
        assertEquals(all, rooms())
        assertEquals(true, isShown("Show 6 results"))

        // Country: one entry for Lebanon, and it brings the place typed "لبنان" and the one with no country.
        openMenu("Country")
        tap("Lebanon")
        assertEquals(all - "amman/desk", rooms())
    }

    @Test
    fun `people, type and verified together, down to no result`() {
        open("en")
        tapIcon("Filters")
        repeat(3) { tapIcon("More people") }
        assertEquals(setOf("clinic/office", "hall/talks", "hall/gym"), rooms())
        tap("Office")
        assertEquals(setOf("clinic/office"), rooms())
        tap("Verified only")
        assertEquals(setOf("clinic/office"), rooms())
        repeat(2) { tapIcon("More people") } // five people: the office takes four
        assertEquals(emptySet<String>(), rooms())
        assertEquals(true, isShown("No Workspaces Found"))
    }

    @Test
    fun `a date reads the bookings`() {
        open("en")
        explore.setDate(nextMonday)
        assertEquals(all, rooms())
        explore.setTime(ShiftName.MORNING, null, null)
        assertEquals(setOf("old", "hall/talks", "hall/gym", "amman/desk"), rooms()) // the office's morning is booked
        explore.setTime(ShiftName.EVENING, null, null)
        explore.setPriceUnit(PricingFormulaFilter.SHIFT_BASED)
        explore.setPriceRange(0f..45f)
        assertEquals(emptySet<String>(), rooms()) // the office's evening is $55
        explore.setPriceRange(50f..60f)
        assertEquals(setOf("clinic/office"), rooms())
        explore.setDate(null)
        explore.setPriceUnit(null)
        explore.setDivisionTypeFilter(setOf(Level2Type.GYM))
        assertEquals(setOf("hall/gym"), rooms())
    }

    @Test
    fun `the same taps in Arabic`() {
        open("ar")
        tapIcon("الفلاتر")
        tap("بالساعة")
        assertEquals(setOf("clinic/room", "amman/desk"), rooms())
        assertEquals(true, isShown("عرض نتيجتين"))
        tap("بالساعة")
        assertEquals(all, rooms())
        openMenu("البلد")
        tap("الأردن")
        assertEquals(setOf("amman/desk"), rooms())
        assertEquals(true, isShown("عرض نتيجة واحدة"))
    }
}
