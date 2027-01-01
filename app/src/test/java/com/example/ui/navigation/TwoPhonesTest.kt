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

/**
 * The whole app on two phones over one database kept in memory: what a professional does on one is seen by the host on the other,
 * through the app's own pages and buttons. The rules and the server's own work are tests/rules and tests/e2e.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "w411dp-h2400dp-xxhdpi")
class TwoPhonesTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    /** The documents as Firestore keeps them (maps), and what each phone listens to. */
    private class Cloud {
        val listings = linkedMapOf<String, Map<String, Any?>>()
        val bookings = linkedMapOf<String, Map<String, Any?>>()
        val profiles = linkedMapOf<String, Map<String, Any?>>()
        val phones = mutableListOf<Phone>()
        fun changed() = phones.toList().forEach { it.push() }
    }

    private class Phone(private val cloud: Cloud) : FirestoreGateway by FirestoreService.localOnly() {
        private var uid: String? = null
        private var toSpaces: ((List<SpaceListing>) -> Unit)? = null
        private var toBookings: ((List<BookingRequest>) -> Unit)? = null
        private val occupancy = mutableMapOf<String, (List<BookingRequest>) -> Unit>()

        init { cloud.phones += this }

        fun push() {
            // As the rules let each side read: live places of everyone and one's own; bookings of either side.
            toSpaces?.invoke(cloud.listings.map { (id, d) -> SpaceListing.fromFirestoreMap(id, d) }.filter { it.status == ListingStatus.ACTIVE || it.ownerId == uid })
            toBookings?.invoke(all().filter { it.ownerId == uid || it.practitionerId == uid })
            occupancy.forEach { (space, tell) -> tell(taken(space)) }
        }
        private fun all() = cloud.bookings.map { (id, d) -> BookingRequest.fromFirestoreMap(id, d) }
        private fun taken(space: String) = all().filter { it.spaceId == space && it.status == BookingRequestStatus.ACCEPTED }

        override fun attachLiveListeners(
            currentUid: String?, isAdminCaller: Boolean, onWorkspacesUpdated: (List<SpaceListing>) -> Unit, onUsersUpdated: (List<AppUser>) -> Unit,
            onBookingsUpdated: (List<BookingRequest>) -> Unit, onSchemaUpdated: (SpaceArchitectureSchema) -> Unit,
            onAuditLogsUpdated: (List<AuditSecurityLog>) -> Unit, onWorkspacesError: (Exception) -> Unit, publicListingsLimit: Int,
            onPublicListingsPage: (hasMore: Boolean) -> Unit, onReviewQueueUpdated: (List<SpaceListing>) -> Unit,
            onNotificationsUpdated: (List<FCMAlert>) -> Unit
        ) {
            uid = currentUid
            toSpaces = onWorkspacesUpdated
            toBookings = onBookingsUpdated
            push()
        }
        override fun clearListeners() { toSpaces = null; toBookings = null }
        override fun listenOccupancy(spaceId: String, onUpdate: (List<BookingRequest>) -> Unit): ListenerHandle {
            occupancy[spaceId] = onUpdate
            onUpdate(taken(spaceId))
            return ListenerHandle { occupancy.remove(spaceId) }
        }
        override suspend fun fetchListing(spaceId: String) = cloud.listings[spaceId]?.let { SpaceListing.fromFirestoreMap(spaceId, it) }
        override suspend fun lookUpListing(spaceId: String): ListingLookup =
            fetchListing(spaceId)?.let { ListingLookup.Found(it) } ?: ListingLookup.Gone
        override suspend fun getUserProfile(userId: String): Map<String, Any>? =
            cloud.profiles[userId]?.filterValues { it != null }?.mapValues { it.value!! }
        override suspend fun updateUserProfileFields(uid: String, fields: Map<String, Any?>): Boolean { cloud.profiles[uid] = cloud.profiles[uid].orEmpty() + fields; return true }
        override suspend fun saveBookingRequest(booking: BookingRequest): Boolean { cloud.bookings[booking.id] = booking.toFirestoreMap(); cloud.changed(); return true }
        override suspend fun updateBookingStatus(requestId: String, status: BookingRequestStatus, rejectionReason: String?, extraFields: Map<String, Any?>): Boolean =
            updateBookingFields(requestId, mapOf("status" to status.name, "rejectionReason" to rejectionReason) + extraFields)
        override suspend fun updateBookingFields(requestId: String, fields: Map<String, Any?>): Boolean {
            cloud.bookings[requestId] = cloud.bookings.getValue(requestId) + fields
            cloud.changed()
            return true
        }
        override suspend fun updateWorkspaceListingFields(spaceId: String, fields: Map<String, Any?>): Boolean {
            cloud.listings[spaceId] = cloud.listings[spaceId].orEmpty() + fields
            cloud.changed()
            return true
        }
        override suspend fun setSavedSpace(uid: String, spaceId: String, saved: Boolean): Boolean = true
        override suspend fun deleteWorkspace(spaceId: String): Boolean { cloud.listings -= spaceId; cloud.changed(); return true }
    }

    private inner class Session(val name: String, val repository: ProHostRepository) : ViewModelStoreOwner {
        override val viewModelStore = ViewModelStore()
        val app = ProHostViewModel(repository)
        init {
            // The app's own Explore view model, over this phone's data instead of the shared instance.
            ViewModelProvider(this, viewModelFactory { initializer { DiscoveryViewModel(repository) } })[DiscoveryViewModel::class.java]
        }
    }

    private object Slots : AppRootSlots {
        @Composable override fun Splash(onSplashCompleted: () -> Unit) { LaunchedEffect(Unit) { onSplashCompleted() } }
    }

    private val cloud = Cloud()
    private val opened = mutableListOf<Session>()
    private val saved = Triple(RepositoryDefaults.firestore, RepositoryDefaults.functions, RepositoryDefaults.storage)
    private lateinit var host: Session
    private lateinit var pro: Session
    private var shown by mutableStateOf<Session?>(null)
    private var tab by mutableStateOf<String?>(null)
    private var taps by mutableStateOf(0L)

    private fun person(id: String, name: String, role: UserRole) = AppUser(
        id = id, email = "$id@example.com", fullName = name, role = role, specialty = "", phone = "+96170000001", profilePictureUrl = "https://example.com/p.jpg",
        country = "لبنان", city = "بيروت", ownerPackageId = if (role == UserRole.PRO_HOST) "admin_forced" else null
    )

    private fun session(user: AppUser): Session {
        cloud.profiles[user.id] = user.toFirestoreMap() + mapOf("role" to user.role.name, "ownerPackageId" to user.ownerPackageId)
        val repository = ProHostRepository(Phone(cloud), FakeFunctionsClient())
        runBlocking { repository.login(uid = user.id, email = user.email, verifiedRole = user.role) }
        return Session(user.fullName, repository).also { opened += it }
    }

    @Before fun twoPhones() {
        RepositoryDefaults.firestore = { FirestoreService.localOnly() }
        RepositoryDefaults.functions = { FakeFunctionsClient() }
        com.example.analytics.AnalyticsConsent.deny() // its first-run question has its own test
    }

    @After fun back() {
        // A view model left running would answer for the next test (PendingAgentCode is one per process).
        opened.forEach { it.app.viewModelScope.cancel(); it.viewModelStore.clear() }
        RepositoryDefaults.firestore = saved.first
        RepositoryDefaults.functions = saved.second
        RepositoryDefaults.storage = saved.third
    }

    private fun start(language: String) {
        compose.runOnUiThread {
            val res = compose.activity.resources
            val config = Configuration(res.configuration).apply { setLocale(Locale(language)); setLayoutDirection(Locale(language)) }
            @Suppress("DEPRECATION")
            res.updateConfiguration(config, res.displayMetrics)
            UiText.init(res, res)
            host = session(person("host-1", "المضيف سامي", UserRole.PRO_HOST))
            pro = session(person("pro-1", "الأخصائية ريم", UserRole.SPECIALIST))
        }
        compose.setContent {
            ProHostTheme {
                shown?.let { s ->
                    key(s) {
                        CompositionLocalProvider(LocalViewModelStoreOwner provides s) {
                            ProHostAppRoot(deepLinkTab = tab, deepLinkNonce = taps, slots = Slots, viewModel = s.app)
                        }
                    }
                }
            }
        }
    }

    private fun take(phone: Session, page: String) {
        compose.runOnUiThread { tab = page; taps++; shown = phone }
        settle()
    }

    /** The repositories save on their own threads: give both time, then let the screen draw. */
    private fun settle() {
        repeat(6) { Thread.sleep(40); org.robolectric.shadows.ShadowLooper.idleMainLooper(); compose.waitForIdle() }
    }

    /** Every word on the screen, windows included, and what a screen reader says for the icons. */
    private fun words(): List<String> = compose.onAllNodes(SemanticsMatcher("any") { true }, useUnmergedTree = true).fetchSemanticsNodes().flatMap { n ->
        n.config.getOrNull(SemanticsProperties.Text).orEmpty().map { it.text } + n.config.getOrNull(SemanticsProperties.ContentDescription).orEmpty() +
            listOfNotNull(n.config.getOrNull(SemanticsProperties.EditableText)?.text)
    }.filter { it.isNotBlank() }

    /** [whole]: the button that says just this, where another one has the word in its text ("Accept" beside "Accepted (0)"). */
    private fun press(text: String, whole: Boolean = false) {
        val control = (hasText(text, substring = !whole) or hasContentDescription(text)) and hasClickAction()
        assertTrue("no \"$text\" to press on: ${words().distinct()}", compose.onAllNodes(control).fetchSemanticsNodes().isNotEmpty())
        compose.onAllNodes(control).onLast().performSemanticsAction(SemanticsActions.OnClick)
        settle()
    }

    private fun sees(text: String) = assertTrue("\"$text\" is not on: ${words().distinct()}", words().any { text in it })

    /** An hour, a shift and a monthly room, made as the wizard makes them, named in the reader's own alphabet. */
    private fun place(id: String): SpaceListing {
        fun room(n: Int, type: RentalStrategyType, price: Double, name: String) = Subdivision(
            id = "SUB-$n", name = name, type = Level2Type.OFFICE, capacity = 2, imageUrls = listOf("https://example.com/r$n.jpg"),
            pricing = QuickPrice.apply(
                ListingDefaults.forStrategy(type, IsoDate.todayDate()), price, listOf("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"), "08:00", "20:00", IsoDate.todayDate()
            )
        )
        return ListingBuilder.build(
            ListingForm(
                listingId = id, title = "عيادة الحمرا", country = "لبنان", city = "بيروت", cityEn = "Beirut", streetAddress = "شارع الحمرا",
                pin = GeoPoint(33.8938, 35.5018), ownerPhone = "+96170000001", governorate = Governorate.BEIRUT, mode = RentMode.DIVIDED,
                operatingDays = listOf("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"),
                divisions = listOf(
                    room(1, RentalStrategyType.SHIFT_BASED, 40.0, "غرفة أولى"), room(2, RentalStrategyType.HOURLY, 15.0, "غرفة ثانية"),
                    room(3, RentalStrategyType.MONTHLY, 450.0, "غرفة ثالثة")
                )
            ), null, host.repository.currentUser.value!!, ListingStatus.ACTIVE
        )
    }

    private fun publish() {
        runBlocking { assertTrue("published", host.repository.addSpaceListing(place("PLACE-1"))) }
        settle()
    }

    /** From Explore to a sent request for the morning shift of the 15th of next month. */
    private fun bookMorning() {
        take(pro, "search_map")
        press("غرفة أولى")
        press(sharedText("check_availability"))
        press(sharedText("next_month"))
        press("15")
        press("08:00")
        press(sharedText("request_these_dates"))
        press(sharedText("send"))
    }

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
