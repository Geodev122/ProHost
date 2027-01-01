package com.example.ui.navigation

import android.content.res.Configuration
import androidx.activity.ComponentActivity
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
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
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.ViewModelStore
import androidx.lifecycle.ViewModelStoreOwner
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.LocalViewModelStoreOwner
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.example.FakeFunctionsClient
import com.example.data.firestore.FirestoreService
import com.example.data.gateway.FirestoreGateway
import com.example.data.gateway.ListenerHandle
import com.example.data.gateway.ListingLookup
import com.example.data.model.AppUser
import com.example.data.model.AuditSecurityLog
import com.example.data.model.BookingRequest
import com.example.data.model.BookingRequestStatus
import com.example.data.model.FCMAlert
import com.example.data.model.Governorate
import com.example.data.model.Level2Type
import com.example.data.model.ListingStatus
import com.example.data.model.RentalStrategyType
import com.example.data.model.SpaceArchitectureSchema
import com.example.data.model.SpaceListing
import com.example.data.model.Subdivision
import com.example.data.model.UserRole
import com.example.data.repository.ProHostRepository
import com.example.data.repository.RepositoryDefaults
import com.example.ui.theme.ProHostTheme
import com.example.ui.util.IsoDate
import com.example.ui.util.ListingBuilder
import com.example.ui.util.ListingDefaults
import com.example.ui.util.ListingForm
import com.example.ui.util.QuickPrice
import com.example.ui.util.RentMode
import com.example.ui.util.UiText
import com.example.ui.util.sharedText
import com.example.ui.viewmodel.DiscoveryViewModel
import com.example.ui.viewmodel.ProHostViewModel
import com.example.util.GeoPoint
import java.util.Locale
import kotlinx.coroutines.cancel
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** What the two sides do with one another, from a published place to a paid booking, and every page of both in both languages. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "w411dp-h2400dp-xxhdpi")
class TwoPhonesTest : PhonesHarness() {
    private fun journey(language: String) {
        start(language)
        publish()
        bookMorning()
        val sent = cloud.bookings.values.single()
        assertEquals("PENDING", sent["status"])
        assertEquals(40.0, (sent["totalAmountUsd"] as Number).toDouble(), 0.0)
        assertEquals("SUB-1", sent["subdivisionId"])
        take(pro, "pro_rentals")
        press(sharedText("pending_x", 1))
        sees("عيادة الحمرا")

        take(host, "owner_requests")
        press("الأخصائية ريم") // the request's own page
        press(sharedText("accept"), whole = true)
        press(sharedText("accept"), whole = true) // the window that offers to share the house rules
        assertEquals("ACCEPTED", cloud.bookings.values.single()["status"])
        take(host, "owner_progress")
        sees("عيادة الحمرا")
        press(sharedText("mark_as_paid"))
        assertEquals(true, cloud.bookings.values.single()["paymentAcknowledgedByHost"])

        take(pro, "pro_rentals")
        sees(sharedText("active_x", 1))
        sees("عيادة الحمرا")
    }

    private fun declined(language: String, note: String?) {
        start(language)
        publish()
        bookMorning()
        take(host, "owner_requests")
        press("الأخصائية ريم")
        sees(sharedText("reject"))
        // The window that asks for an optional reason has a text field, which never goes idle under Robolectric: it is drawn in
        // DesignScreenshotTest (reject_request), and its button's action is called here.
        compose.runOnUiThread { host.app.rejectBookingRequest(cloud.bookings.keys.single(), note) }
        settle()
        assertEquals("REJECTED", cloud.bookings.values.single()["status"])
        take(pro, "pro_rentals")
        press(sharedText("past_x", 1))
        sees("عيادة الحمرا")
        // The host's own words; without any, the badge says it and the stored English default is never shown.
        if (note != null) sees(sharedText("declined_x", note)) else assertTrue(words().joinToString(), words().none { "space owner" in it })
    }

    @Test fun `a declined request says why, English`() = declined("en", "Closed for repairs")
    @Test fun `a declined request says why, Arabic`() = declined("ar", "الغرفة مسكّرة للصيانة")
    @Test fun `a request declined without a reason, Arabic`() = declined("ar", null)

    @Test fun `a withdrawn request leaves the host's list`() {
        start("ar")
        publish()
        bookMorning()
        take(pro, "pro_rentals")
        press(sharedText("pending_x", 1))
        press(sharedText("more_actions"))
        press(sharedText("cancel_request"))
        press(sharedText("cancel_request")) // are you sure
        assertEquals("CANCELLED", cloud.bookings.values.single()["status"])
        take(host, "owner_requests")
        assertEquals(words().joinToString(), 0, words().count { "الأخصائية ريم" in it })
    }

    @Test fun `a saved room is in Saved, and a paused place leaves Explore`() {
        start("en")
        publish()
        take(pro, "search_map")
        press(sharedText("save_space"))
        take(pro, "my_favorites")
        sees("غرفة")
        take(host, "manage_listings")
        press(sharedText("pause_listing"))
        assertEquals("PAUSED", cloud.listings.values.single()["status"])
        take(pro, "search_map")
        assertEquals(words().joinToString(), 0, words().count { "غرفة أولى" in it })
        take(host, "manage_listings")
        press(sharedText("resume_listing"))
        take(pro, "search_map")
        sees("غرفة أولى")
    }

    @Test fun `from a published place to a paid booking, both sides, English`() = journey("en")
    @Test fun `from a published place to a paid booking, both sides, Arabic`() = journey("ar")

    private val latin = Regex("[A-Za-z]{3,}")
    /** Brand names, and the units and codes that are written the same in both languages. */
    private val allowed = setOf("ProHost", "Pro", "Host", "Premium", "WhatsApp", "Google", "Play", "Apple", "App", "Store", "Explore", "PDF", "USD", "GPS", "Analytics", "English")

    /** Opens every page a person of each side can reach, in Arabic: none falls over, and no English word is left on any. */
    @Test fun `every page in Arabic has no English left`() {
        start("ar")
        publish()
        bookMorning()
        val english = linkedMapOf<String, Set<String>>()
        fun look(page: String) {
            val found = words().flatMap { w -> latin.findAll(w.replace(Regex("\\S+@\\S+"), "")).map { it.value }.filter { it !in allowed }.map { _ -> w } }.toSet()
            if (found.isNotEmpty()) english[page] = found
        }
        look("request sent")
        for (page in listOf("search_map", "pro_rentals", "pro_profile", "my_favorites", "owner_subscriptions")) { take(pro, page); look("pro $page") }
        take(pro, "pro_rentals"); press(sharedText("pending_x", 1)); look("pro pending request")
        for (page in listOf("search_map", "manage_listings", "owner_requests", "owner_progress", "stats", "owner_subscriptions", "my_favorites")) { take(host, page); look("host $page") }
        take(pro, "search_map")
        press("غرفة ثانية"); look("place page")
        press(sharedText("check_availability")); look("availability, by the hour")
        assertEquals(english.entries.joinToString("\n") { "${it.key}: ${it.value}" }, 0, english.size)
    }

    @Test fun `every page in English opens`() {
        start("en")
        publish()
        bookMorning()
        val blank = mutableListOf<String>()
        for (page in listOf("search_map", "pro_rentals", "pro_profile", "my_favorites", "owner_subscriptions")) { take(pro, page); if (words().size < 5) blank += "pro $page" }
        for (page in listOf("search_map", "manage_listings", "owner_requests", "owner_progress", "stats", "owner_subscriptions", "my_favorites")) { take(host, page); if (words().size < 5) blank += "host $page" }
        assertEquals(emptyList<String>(), blank)
    }
}
