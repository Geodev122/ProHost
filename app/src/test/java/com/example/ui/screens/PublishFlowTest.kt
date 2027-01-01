package com.example.ui.screens

import android.content.res.Configuration
import androidx.activity.ComponentActivity
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.isToggleable
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTextReplacement
import com.example.data.model.AppUser
import com.example.data.model.AttendeePackage
import com.example.data.model.Governorate
import com.example.data.model.Level2Type
import com.example.data.model.ListingStatus
import com.example.data.model.RentalStrategyType
import com.example.data.model.SpaceListing
import com.example.data.model.Subdivision
import com.example.data.model.SubdivisionPricingMode
import com.example.data.model.UserRole
import com.example.ui.components.CreateListingDialog
import com.example.ui.theme.ProHostTheme
import com.example.ui.util.ListingBuilder
import com.example.ui.util.ListingDivisions
import com.example.ui.util.ListingForm
import com.example.ui.util.QuickPrice
import com.example.ui.util.IsoDate
import com.example.ui.util.RentMode
import com.example.ui.util.UiText
import com.example.ui.util.ListingDefaults
import com.example.ui.util.sharedText
import com.example.util.GeoPoint
import java.io.File
import java.util.Locale
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/**
 * Publishing a place as a host does it: the real wizard, its own fields and buttons, for each way to rent, in English and Arabic.
 * What Publish sends is written to build/publish-payloads, and tests/e2e replays it through the database rules with a host's own
 * sign-in (publish-payloads.test.js). The map and the photo picker are the phone's own windows, so a draft brings the pin and photo.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "w411dp-h2400dp-xxhdpi")
class PublishFlowTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private val host = AppUser(
        id = "e2e-publish-host", email = "publish@e2e.test", fullName = "Publish Host", role = UserRole.PRO_HOST, specialty = "", phone = "+96170000002"
    )
    private val photo = "https://example.com/a.jpg"
    private var published: SpaceListing? = null
    private var savedDraft: SpaceListing? = null

    private fun language(tag: String) {
        compose.runOnUiThread {
            val res = compose.activity.resources
            val config = Configuration(res.configuration).apply { setLocale(Locale(tag)); setLayoutDirection(Locale(tag)) }
            @Suppress("DEPRECATION")
            res.updateConfiguration(config, res.displayMetrics)
            UiText.init(res, res)
        }
    }

    private var shownDraft by mutableStateOf<SpaceListing?>(null)
    private var open by mutableStateOf(true)

    private fun wizard(draft: SpaceListing?) {
        shownDraft = draft
        compose.setContent {
            ProHostTheme {
                if (open) CreateListingDialog(
                    currentUser = host, existingDraft = shownDraft, onDismiss = { open = false },
                    onListingCreated = { published = it }, onSaveDraft = { savedDraft = it }
                )
            }
        }
        compose.waitForIdle()
    }

    private fun press(text: String) {
        compose.onAllNodes(hasText(text) and hasClickAction()).onLast().performSemanticsAction(SemanticsActions.OnClick)
        compose.waitForIdle()
    }

    private fun button(text: String) = compose.onAllNodes(hasText(text) and hasClickAction()).onLast()

    private fun type(label: String, value: String) {
        compose.onAllNodes(hasText(label, substring = true) and hasSetTextAction()).onLast().performTextReplacement(value)
        compose.waitForIdle()
    }

    private fun shown(text: String) = compose.onAllNodes(hasText(text, substring = true), useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty()

    /** A draft with what only the phone's map and photo picker can give. */
    private fun draft(divisions: List<Subdivision>, mode: RentMode = RentMode.WHOLE) = ListingBuilder.build(
        ListingForm(
            listingId = "LP-${mode.name}", title = "Flow office", country = "Lebanon", city = "Beirut", cityEn = "Beirut",
            streetAddress = "Main street", pin = GeoPoint(33.8938, 35.5018), ownerPhone = "+96170000002", governorate = Governorate.BEIRUT,
            mode = mode, divisions = divisions
        ), null, host, ListingStatus.DRAFT
    )

    private fun json(value: Any?): JsonElement = when (value) {
        null -> JsonNull
        is String -> JsonPrimitive(value)
        is Boolean -> JsonPrimitive(value)
        is Int, is Long -> JsonPrimitive((value as Number).toLong())
        is Number -> JsonPrimitive(value.toDouble())
        is Map<*, *> -> JsonObject(value.entries.associate { (k, v) -> k.toString() to json(v) })
        is List<*> -> JsonArray(value.map(::json))
        else -> error("unexpected ${value::class}")
    }

    private fun keep(name: String, listing: SpaceListing) {
        File("build/publish-payloads").mkdirs()
        File("build/publish-payloads/$name.json").writeText(json(listing.toOwnerWriteMap()).toString())
    }

    private fun choice(strategy: RentalStrategyType) = when (strategy) {
        RentalStrategyType.MONTHLY -> "strategy_monthly"
        RentalStrategyType.HOURLY -> "strategy_hourly"
        RentalStrategyType.SHIFT_BASED -> "strategy_shift"
        RentalStrategyType.DAY_BASED -> "strategy_day"
    }

    private fun publishWhole(strategy: RentalStrategyType, tag: String) {
        language(tag)
        wizard(draft(listOf(ListingDivisions.wholePlace("Flow office", Level2Type.OFFICE).copy(imageUrls = listOf(photo)))))
        press(sharedText("next"))
        assertTrue("step 2", shown(sharedText("max_capacity")))
        press(sharedText(choice(strategy)))
        button(sharedText("publish_listing")).assertIsNotEnabled()
        assertTrue("says a price is missing", shown(sharedText("publish_needs_price")))
        type(sharedText(if (strategy == RentalStrategyType.MONTHLY) "rate_usd_mo" else "same_price_everywhere"), "25")
        type(sharedText("max_capacity"), "4")
        button(sharedText("publish_listing")).assertIsEnabled()
        press(sharedText("publish_listing"))
        val sent = published
        assertNotNull("Publish answered", sent)
        assertEquals(ListingStatus.ACTIVE, sent!!.status)
        assertEquals(strategy, (sent.subdivisions.firstOrNull()?.pricing ?: sent.pricing).strategyType)
        assertTrue(sent.imageUrls.contains(photo))
        keep("$tag-${strategy.name}", sent)
    }

    @Test fun `monthly, English`() = publishWhole(RentalStrategyType.MONTHLY, "en")
    @Test fun `hourly, English`() = publishWhole(RentalStrategyType.HOURLY, "en")
    @Test fun `shifts, English`() = publishWhole(RentalStrategyType.SHIFT_BASED, "en")
    @Test fun `days, English`() = publishWhole(RentalStrategyType.DAY_BASED, "en")
    @Test fun `monthly, Arabic`() = publishWhole(RentalStrategyType.MONTHLY, "ar")
    @Test fun `hourly, Arabic`() = publishWhole(RentalStrategyType.HOURLY, "ar")
    @Test fun `shifts, Arabic`() = publishWhole(RentalStrategyType.SHIFT_BASED, "ar")
    @Test fun `days, Arabic`() = publishWhole(RentalStrategyType.DAY_BASED, "ar")

    private fun priced(strategy: RentalStrategyType) = QuickPrice.apply(
        ListingDefaults.forStrategy(strategy, IsoDate.todayDate()), 30.0, listOf("Mon", "Tue", "Wed", "Thu", "Fri", "Sat"), "08:00", "20:00", IsoDate.todayDate()
    )

    @Test fun `a place in divisions, with a room per person`() {
        language("en")
        val rooms = RentalStrategyType.entries.mapIndexed { i, s ->
            Subdivision(id = "SUB-$i", name = "Room $i", type = Level2Type.ROOMS, capacity = 2, imageUrls = listOf(photo), pricing = priced(s))
        } + Subdivision(
            id = "SUB-HALL", name = "Hall", type = Level2Type.CONFERENCE_ROOM, imageUrls = listOf(photo), pricing = priced(RentalStrategyType.HOURLY),
            pricingMode = SubdivisionPricingMode.PER_ATTENDEE,
            attendeeTiers = listOf(AttendeePackage(id = "T1", name = "Group", minAttendees = 1, maxAttendees = 20, pricePerAttendeeUsd = 8.0))
        )
        wizard(draft(rooms, RentMode.DIVIDED))
        press(sharedText("next"))
        press(sharedText("publish_listing"))
        val sent = published
        assertNotNull("Publish answered", sent)
        assertEquals(5, sent!!.subdivisions.size)
        keep("en-DIVIDED", sent)
    }

    @Test fun `what is missing is said, one thing at a time`() {
        language("en")
        wizard(null)
        button(sharedText("next")).assertIsNotEnabled()
        assertTrue(shown(sharedText("step1_needs_name")))
        type(sharedText("space_name"), "My clinic")
        assertTrue(shown(sharedText("step1_needs_pin")))
        button(sharedText("next")).assertIsNotEnabled()
        press(sharedText("save_draft_short"))
        assertEquals("My clinic", savedDraft?.title)
        assertEquals(ListingStatus.DRAFT, savedDraft?.status)
        keep("en-HALF-DRAFT", savedDraft!!)
    }

    @Test fun `left halfway and opened again, nothing is lost`() {
        language("en")
        wizard(draft(listOf(ListingDivisions.wholePlace("Flow office", Level2Type.OFFICE).copy(imageUrls = listOf(photo)))))
        press(sharedText("next"))
        press(sharedText("strategy_hourly"))
        type(sharedText("same_price_everywhere"), "12.5")
        type(sharedText("max_capacity"), "3")
        press(sharedText("save_draft_short"))
        val kept = savedDraft
        assertNotNull("saved", kept)
        open = false
        compose.waitForIdle()
        shownDraft = SpaceListing.fromFirestoreMap(kept!!.id, kept.toFirestoreMap())
        open = true
        compose.waitForIdle()
        press(sharedText("next"))
        assertTrue("the price is there", shown("12.5"))
        press(sharedText("publish_listing"))
        assertNotNull("Publish answered", published)
        assertEquals(kept.id, published!!.id)
        keep("en-REOPENED", published!!)
    }

    private fun tapIcon(label: String) {
        compose.onAllNodes(hasContentDescription(label) and hasClickAction()).onLast().performSemanticsAction(SemanticsActions.OnClick)
        compose.waitForIdle()
    }

    @Test fun `the folded details are saved, number, rules, floor, description and disciplines`() {
        language("en")
        wizard(draft(listOf(ListingDivisions.wholePlace("Flow office", Level2Type.OFFICE).copy(imageUrls = listOf(photo)))))
        press(sharedText("more_details"))
        press(sharedText("change"))
        type(sharedText("whatsapp_number_for_booking_requests"), "71555444")
        compose.onAllNodes(hasText(sharedText("smoking_allowed"))).onLast() // the label stands beside its switch
        compose.onAllNodes(isToggleable()).fetchSemanticsNodes().also { assertTrue("the rules' switches: ${it.size}", it.size >= 4) }
        val switches = compose.onAllNodes(isToggleable())
        val n = switches.fetchSemanticsNodes().size
        switches[n - 4].performSemanticsAction(SemanticsActions.OnClick) // smoking
        switches[n - 2].performSemanticsAction(SemanticsActions.OnClick) // pets
        tapIcon(sharedText("increase_floor"))
        type(sharedText("description_x_100", 0), "Quiet rooms by the park")
        type(sharedText("target_disciplines"), "#Speech")
        tapIcon(sharedText("add"))
        press(sharedText("save_draft_short"))
        val kept = savedDraft
        assertNotNull("saved", kept)
        assertEquals("+961 71555444", kept!!.ownerPhone)
        assertEquals(listOf(true, true, true, true), kept.rules.let { listOf(it.smokingAllowed, it.foodAllowed, it.petsAllowed, it.offHoursAccess) })
        assertEquals("Quiet rooms by the park", kept.description)
        assertTrue(kept.complementarySpecialties.toString(), "Speech" in kept.complementarySpecialties)
    }

    @Test fun `what is typed is kept by itself, and the caption says so only when it was`() {
        language("en")
        val kept = mutableListOf<SpaceListing>()
        var reached = false
        compose.setContent {
            ProHostTheme {
                CreateListingDialog(
                    currentUser = host, existingDraft = null, onDismiss = {}, onListingCreated = {}, onSaveDraft = {},
                    onAutoSaveDraft = { kept += it; reached }
                )
            }
        }
        fun after(name: String) { type(sharedText("space_name"), name); compose.mainClock.advanceTimeBy(4_000); repeat(5) { Thread.sleep(30); compose.waitForIdle() } }
        after("My clinic")
        assertEquals("My clinic", kept.last().title)
        assertTrue("not saved: nothing is claimed", !shown(sharedText("draft_auto_saved")))
        reached = true
        after("My clinic 2")
        assertEquals("My clinic 2", kept.last().title)
        assertTrue("saved: the caption says it", shown(sharedText("draft_auto_saved")))
    }

    @Test fun `a room's hashtags are added, written once, and taken off`() {
        language("en")
        wizard(draft(listOf(Subdivision(id = "SUB-1", name = "Room 1", type = Level2Type.ROOMS, capacity = 2, imageUrls = listOf(photo), pricing = priced(RentalStrategyType.HOURLY))), RentMode.DIVIDED))
        press(sharedText("next"))
        press("Room 1")
        press(sharedText("more_options"))
        fun tag(word: String) {
            // Its field has no label of its own, only the grey example.
            val unnamed = SemanticsMatcher("an unnamed empty field") { n ->
                n.config.getOrNull(SemanticsProperties.EditableText)?.text == "" && n.config.getOrNull(SemanticsProperties.Text).orEmpty().all { it.text.isBlank() || it.text == sharedText("e_g_dentalclinic") }
            }
            assertTrue("the hashtag field among " + compose.onAllNodes(SemanticsMatcher("any") { true }, useUnmergedTree = true).fetchSemanticsNodes().flatMap { n ->
                n.config.getOrNull(SemanticsProperties.Text).orEmpty().map { it.text } + listOfNotNull(n.config.getOrNull(SemanticsProperties.EditableText)?.let { "[${it.text}]" })
            }, compose.onAllNodes(unnamed and hasSetTextAction()).fetchSemanticsNodes().isNotEmpty())
            compose.onAllNodes(unnamed and hasSetTextAction()).onLast().performTextReplacement(word)
            compose.waitForIdle()
            tapIcon(sharedText("add_hashtag"))
        }
        tag("#Dental"); tag("Dental"); tag("Quiet")
        press("#Quiet")
        press(sharedText("save_division"))
        press(sharedText("save_draft_short"))
        assertEquals(listOf("Dental"), savedDraft!!.subdivisions.single().hashtags)
    }
}
