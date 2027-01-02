package com.example.ui.navigation

import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTextReplacement
import com.example.data.model.ListingStatus
import com.example.data.repository.RepositoryDefaults
import com.example.data.gateway.StorageGateway
import com.example.ui.util.sharedText
import com.example.util.AppUpdater
import com.example.util.FileAccess
import com.example.util.PickedFile
import com.example.util.UpdateState
import java.io.File
import java.net.URLDecoder
import kotlinx.coroutines.flow.MutableStateFlow
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** The smaller functions of every page, pressed one by one inside the whole app (the big journeys are in [TwoPhonesTest]). */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "w411dp-h2400dp-xxhdpi")
class EveryPageTest : PhonesHarness() {

    /** Like settle(), without waiting for a cursor that blinks for ever. */
    private fun calm() = repeat(8) { Thread.sleep(40); compose.waitForIdle() }
    private fun isShown(text: String) = words().any { text in it }

    private class Updates(state: UpdateState) : AppUpdater {
        override val updateState = MutableStateFlow(state)
        var checks = 0
        var opened = 0
        override fun checkForAppUpdate() { checks++ }
        override fun openStoreUpdate() { opened++ }
    }

    // --- account ---

    @Test fun `find space and my rentals on the profile`() {
        start("ar")
        publish()
        take(pro, "pro_profile")
        press(sharedText("view_rentals"))
        sees(sharedText("pending_x", 0))
        take(pro, "pro_profile")
        press(sharedText("find_space"))
        sees("غرفة أولى")
    }

    @Test fun `a host without a number gives it before the host pages, then lands on the page he asked for`() {
        start("ar", asHost = { it.copy(phone = "") })
        take(host, "manage_listings")
        sees(sharedText("your_whatsapp_number"))
        press(sharedText("save_number"))
        sees(sharedText("please_enter_a_valid_number_with_its_count"))
        compose.onAllNodes(hasSetTextAction()).onLast().performTextReplacement("70123456")
        compose.onAllNodes(hasText(sharedText("save_number")) and hasClickAction()).onLast().performSemanticsAction(SemanticsActions.OnClick)
        calm()
        assertEquals("+96170123456", cloud.profiles.getValue("host-1")["phone"])
        sees(sharedText("prohost_portal"))
    }

    @Test fun `become a host opens Premium, and the legal menu opens from the profile`() {
        start("en")
        take(pro, "pro_profile")
        press(sharedText("become_a_pro_host"))
        sees(sharedText("choose_your_plan").uppercase())
        take(pro, "pro_profile")
        press(sharedText("legal_privacy_terms_policies"))
        sees(com.example.legal.LegalContent.termsOfUse.shortDescription)
    }

    @Test fun `a first request asks for the photo that is missing, and sends nothing before it`() {
        start("ar", asPro = { it.copy(profilePictureUrl = null) })
        publish()
        take(pro, "search_map")
        press("غرفة أولى")
        press(sharedText("check_availability"))
        press(sharedText("next_month"))
        press("15")
        press("08:00")
        press(sharedText("request_these_dates"))
        if (!isShown(sharedText("almost_there"))) press(sharedText("send"))
        sees(sharedText("almost_there"))
        sees(sharedText("add_a_photo"))
        assertEquals(0, cloud.bookings.size)
    }

    @Test fun `the version row says what the check found, and a newer version stops the app until it is updated`() {
        val updates = Updates(UpdateState.UP_TO_DATE)
        updater = updates
        start("en")
        take(pro, "pro_profile")
        sees(sharedText("prohost_up_to_date"))
        press(sharedText("check_update"))
        assertEquals(1, updates.checks)
        updates.updateState.value = UpdateState.FAILED
        settle()
        sees(sharedText("update_check_failed"))
        assertTrue(words().joinToString(), !isShown(sharedText("prohost_up_to_date")))
        updates.updateState.value = UpdateState.REQUIRED
        settle()
        sees(sharedText("update_window_title"))
        // Back and a tap beside it leave it where it is; its one button opens the store, and it is still there after.
        org.robolectric.shadows.ShadowDialog.getLatestDialog().onBackPressed()
        settle()
        sees(sharedText("update_window_text"))
        compose.onNode(androidx.compose.ui.test.hasTestTag("update_now")).performSemanticsAction(SemanticsActions.OnClick)
        settle()
        assertEquals(1, updates.opened)
        sees(sharedText("update_window_title"))
    }

    @Test fun `without a store check the version row points to the App Store`() {
        start("ar")
        take(pro, "pro_profile")
        press(sharedText("check_update"))
        sees(sharedText("version_x_updates_from_app_store", com.example.util.AppInfo.versionName))
    }

    private fun everyPage(language: String, night: Boolean) {
        start(language, night)
        publish()
        bookMorning()
        for (page in listOf("search_map", "pro_rentals", "pro_profile", "my_favorites", "owner_subscriptions")) { take(pro, page); assertTrue("pro $page", words().size >= 5) }
        for (page in listOf("search_map", "manage_listings", "owner_requests", "owner_progress", "stats", "owner_subscriptions", "my_favorites")) { take(host, page); assertTrue("host $page", words().size >= 5) }
    }
    @Test fun `every page in the dark look`() = everyPage("ar", night = true)

    @Test fun `a new theme or language keeps the page, and never goes back to the last notification`() {
        start("en")
        publish()
        take(host, "owner_requests") // opened from a notification
        sees(sharedText("renting_requests"))
        take(host, "manage_listings")
        press(sharedText("manage"))
        sees(sharedText("division_performance"))
        rebuild.emulateSavedInstanceStateRestore()
        settle()
        sees(sharedText("division_performance"))
        press(sharedText("back"))
        sees(sharedText("prohost_portal"))
        rebuild.emulateSavedInstanceStateRestore()
        settle()
        sees(sharedText("prohost_portal"))
    }

    // --- legal ---

    @Test fun `the contract template opens as a PDF, and a PDF that can't be made is said on the page`() {
        val before = com.example.legal.LegalPdfs.current
        var made: PickedFile? = null
        // Drawing the pages is the phone's own work (Android and iPhone each have theirs): here it answers, or fails.
        com.example.legal.LegalPdfs.current = object : com.example.legal.LegalPdfs { override fun generate(document: com.example.legal.LegalDocument) = made }
        try {
            start("en")
            publish()
            take(host, "manage_listings")
            press(sharedText("earn_verified_badge"))
            press(sharedText("i_m_re_renting_this_space"))
            press(sharedText("download_authorization_template"))
            press(sharedText("download_pdf_a5"))
            sees(sharedText("an_error_occurred_please_try_again"))
            assertEquals(0, handed.files.size)
            made = PickedFile("template.pdf")
            press(sharedText("download_pdf_a5"))
            assertEquals(listOf(PickedFile("template.pdf") to "application/pdf"), handed.files.toList())
            assertTrue(!isShown(sharedText("an_error_occurred_please_try_again")))
        } finally {
            com.example.legal.LegalPdfs.current = before
        }
    }

    // --- a host's places ---

    @Test fun `add a place, a draft's own page, go on with it, and Manage`() {
        start("ar")
        publish()
        kotlinx.coroutines.runBlocking { assertTrue(host.repository.saveListingDraft(place("DRAFT-1").copy(title = "مسودة زحلة", status = ListingStatus.DRAFT))) }
        take(host, "manage_listings")
        sees("مسودة زحلة")
        sees(sharedText("draft_not_published_yet"))
        press(sharedText("details"))
        sees("مسودة زحلة")
        sees(sharedText("rooms_title", 3))
        press(sharedText("back"))
        press(sharedText("continue_editing"))
        sees(sharedText("continue_draft_listing"))
        press(sharedText("close"))
        press(sharedText("manage"))
        sees(sharedText("division_performance"))
        press(sharedText("back"))
        press(sharedText("add_listing"))
        sees(sharedText("create_listing"))
    }

    // --- the place's page ---

    @Test fun `who works there is shown only when the host said it, and the bar has the chosen room's price`() {
        start("en")
        publish()
        take(pro, "search_map")
        press("غرفة أولى")
        assertTrue(words().joinToString(), !isShown(sharedText("co_working_synergy")))
        press("غرفة ثانية")
        val shownPrices = words().filter { "$" in it }
        assertTrue("the hourly room's own price in the bar: $shownPrices", shownPrices.any { "15" in it })
        press(sharedText("back"))
        cloud.listings["PLACE-1"] = cloud.listings.getValue("PLACE-1") + ("complementarySpecialties" to listOf("Dermatology"))
        cloud.changed()
        settle()
        press("غرفة أولى")
        sees(sharedText("co_working_synergy"))
        sees("Dermatology")
    }

    @Test fun `a room's photos turn with the arrows`() {
        start("en")
        publish()
        @Suppress("UNCHECKED_CAST")
        val rooms = (cloud.listings.getValue("PLACE-1")["subdivisions"] as List<Map<String, Any?>>).map { it + ("imageUrls" to listOf("https://example.com/1.jpg", "https://example.com/2.jpg")) }
        cloud.listings["PLACE-1"] = cloud.listings.getValue("PLACE-1") + ("subdivisions" to rooms)
        cloud.changed()
        take(pro, "search_map")
        press("غرفة أولى")
        val next = sharedText("next_photo")
        fun arrows(label: String) = compose.onAllNodes(hasContentDescription(label)).fetchSemanticsNodes().size
        val before = arrows(next)
        assertTrue("an arrow on each room", before >= 1)
        press(next)
        assertEquals(before - 1, arrows(next))
        assertEquals(1, arrows(sharedText("previous_photo")))
    }

    @Test fun `WhatsApp from the times sheet carries the dates, and is not offered without a number`() {
        start("en")
        publish()
        take(pro, "search_map")
        press("غرفة أولى")
        press(sharedText("check_availability"))
        press(sharedText("next_month"))
        press("15")
        press("08:00")
        press(sharedText("whatsapp"), whole = true)
        val link = handed.links.last { "wa.me" in it }
        assertTrue(link, link.startsWith("https://wa.me/96170000001?text="))
        val text = URLDecoder.decode(link.substringAfter("text="), "UTF-8")
        assertTrue(text, "عيادة الحمرا" in text && "08:00" in text && "15" in text)
        cloud.listings["PLACE-1"] = cloud.listings.getValue("PLACE-1") + ("ownerPhone" to "")
        cloud.changed()
        settle()
        assertTrue(words().joinToString(), !isShown(sharedText("whatsapp")))
    }

    @Test fun `a menu left open makes way for the page a tapped notification opens`() {
        start("en")
        take(host, "manage_listings")
        fun menuIsOpen() = compose.onAllNodes(hasText(sharedText("explore_workspaces"))).fetchSemanticsNodes().any { it.boundsInRoot.right > 0f && it.boundsInRoot.width > 0f }
        compose.onNode(androidx.compose.ui.test.hasTestTag("hamburger_menu_button")).performSemanticsAction(SemanticsActions.OnClick)
        calm()
        assertTrue("the menu opens", menuIsOpen())
        take(host, "owner_requests")
        calm()
        assertTrue("the menu is closed", !menuIsOpen())
        sees(sharedText("renting_requests"))
    }

    // --- rentals, both sides ---

    private fun accepted() {
        publish()
        bookMorning()
        take(host, "owner_requests")
        press("الأخصائية ريم")
        press(sharedText("accept"), whole = true)
        press(sharedText("accept"), whole = true)
        assertEquals("ACCEPTED", cloud.bookings.values.single()["status"])
    }

    @Test fun `the host reminds of the payment, and the professional says it is paid`() {
        start("ar")
        accepted()
        take(host, "owner_progress")
        press(sharedText("remind_dues"))
        assertEquals(listOf("reminder ${cloud.bookings.keys.single()}"), asked)
        take(pro, "pro_rentals")
        press(sharedText("mark_as_paid"))
        assertEquals(true, cloud.bookings.values.single()["paymentAcknowledgedBySpecialist"])
        sees(sharedText("you_marked_this_paid"))
    }

    @Test fun `a booking without weekdays is announced with its own date, and the profession in the app's language`() {
        start("ar")
        accepted()
        val (id, kept) = cloud.bookings.entries.single().let { it.key to it.value }
        @Suppress("UNCHECKED_CAST") val formula = kept["formula"] as Map<String, Any?>
        cloud.bookings[id] = kept + mapOf("selectedDays" to emptyList<String>(), "formula" to formula + ("daysOfWeek" to emptyList<String>()), "practitionerSpecialty" to "Specialist")
        cloud.changed()
        take(host, "owner_progress")
        sees(sharedText("practice_schedule_x_has_an_upcoming_shift", "الأخصائية ريم", ""))
        assertTrue("on and nothing", !isShown(sharedText("practice_schedule_x_has_an_upcoming_shift", "الأخصائية ريم", "") + sharedText("at_x", "").take(3)))
        sees("أخصائي")
        assertTrue(!isShown("Specialist"))
    }

    @Test fun `accept with a rules file, and the professional opens it`() {
        RepositoryDefaults.storage = {
            object : StorageGateway {
                override suspend fun uploadProfilePicture(uid: String, file: PickedFile, onProgress: (Float) -> Unit): String? = null
                override suspend fun uploadListingVerificationDocument(spaceId: String, file: PickedFile, fileExtension: String, onProgress: (Float) -> Unit): String? = null
                override suspend fun uploadBookingAgreement(bookingId: String, file: PickedFile, fileExtension: String, onProgress: (Float) -> Unit) = "https://files.test/$bookingId.$fileExtension"
                override suspend fun uploadListingImageBytes(spaceId: String, imageId: String, rawBytes: ByteArray, fileExtension: String, onProgress: (Float) -> Unit): String? = null
                override suspend fun uploadSubdivisionImageBytes(spaceId: String, subdivisionId: String, imageId: String, rawBytes: ByteArray, fileExtension: String, onProgress: (Float) -> Unit): String? = null
                override suspend fun purgeListingStorage(spaceId: String) = true
            }
        }
        val before = FileAccess.current
        FileAccess.current = com.example.util.AndroidFileAccess(compose.activity)
        try {
            start("en")
            publish()
            bookMorning()
            val id = cloud.bookings.keys.single()
            compose.runOnUiThread { host.app.acceptBookingRequest(id, PickedFile(File("rules.pdf").toURI().toString())) }
            settle()
            val url = "https://files.test/$id.pdf"
            assertEquals("ACCEPTED", cloud.bookings.values.single()["status"])
            assertEquals(url, cloud.bookings.values.single()["agreementUrl"])
            take(pro, "pro_rentals")
            sees(sharedText("space_rules_on_file"))
            press(sharedText("more_actions"))
            press(sharedText("view_space_rules_access"))
            assertEquals(url, handed.links.last())
        } finally {
            FileAccess.current = before
        }
    }

    @Test fun `a waiting request is in the amounts as pending`() {
        start("en")
        publish()
        bookMorning()
        take(host, "stats")
        sees(sharedText("pending"))
        sees("\$40")
    }
}
