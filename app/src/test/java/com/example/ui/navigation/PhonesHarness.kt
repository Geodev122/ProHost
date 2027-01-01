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
import androidx.compose.ui.test.junit4.StateRestorationTester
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
abstract class PhonesHarness {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    /** The documents as Firestore keeps them (maps), and what each phone listens to. */
    protected class Cloud {
        val listings = linkedMapOf<String, Map<String, Any?>>()
        val bookings = linkedMapOf<String, Map<String, Any?>>()
        val profiles = linkedMapOf<String, Map<String, Any?>>()
        val phones = mutableListOf<Phone>()
        fun changed() = phones.toList().forEach { it.push() }
    }

    protected class Phone(private val cloud: Cloud) : FirestoreGateway by FirestoreService.localOnly() {
        private var uid: String? = null
        private var toSpaces: ((List<SpaceListing>) -> Unit)? = null
        private var toBookings: ((List<BookingRequest>) -> Unit)? = null
        private var toUsers: ((List<AppUser>) -> Unit)? = null
        private val occupancy = mutableMapOf<String, (List<BookingRequest>) -> Unit>()

        init { cloud.phones += this }

        fun push() {
            // As the rules let each side read: live places of everyone and one's own; bookings of either side.
            toSpaces?.invoke(cloud.listings.map { (id, d) -> SpaceListing.fromFirestoreMap(id, d) }.filter { it.status == ListingStatus.ACTIVE || it.ownerId == uid })
            toBookings?.invoke(all().filter { it.ownerId == uid || it.practitionerId == uid })
            uid?.let { me -> cloud.profiles[me]?.let { toUsers?.invoke(listOf(AppUser.fromFirestoreMap(me, it))) } }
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
            toUsers = onUsersUpdated
            push()
        }
        override fun clearListeners() { toSpaces = null; toBookings = null; toUsers = null }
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
        override suspend fun updateUserProfileFields(uid: String, fields: Map<String, Any?>): Boolean { cloud.profiles[uid] = cloud.profiles[uid].orEmpty() + fields; cloud.changed(); return true }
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

    protected inner class Session(val name: String, val repository: ProHostRepository) : ViewModelStoreOwner {
        override val viewModelStore = ViewModelStore()
        val app = ProHostViewModel(repository)
        init {
            // The app's own Explore view model, over this phone's data instead of the shared instance.
            ViewModelProvider(this, viewModelFactory { initializer { DiscoveryViewModel(repository) } })[DiscoveryViewModel::class.java]
        }
    }

    protected object Slots : AppRootSlots {
        @Composable override fun Splash(onSplashCompleted: () -> Unit) { LaunchedEffect(Unit) { onSplashCompleted() } }
        @Composable override fun DrawerDialogs(
            dialogId: String?, viewModel: ProHostViewModel, onNavigateToTab: (String) -> Unit, onOpenNotification: (FCMAlert, String) -> Unit, onDismiss: () -> Unit
        ) { com.example.ui.components.memberDrawerDialog(dialogId, viewModel, onNavigateToTab, onOpenNotification, onDismiss) }
    }

    /** What the app handed to the phone: links, files, texts. */
    protected class Handed : com.example.ui.util.PlatformActions {
        val links = mutableListOf<String>()
        val files = mutableListOf<Pair<com.example.util.PickedFile, String>>()
        override fun openUrl(url: String, newTask: Boolean) { links += url }
        override fun sendMail(mailtoUri: String) { links += mailtoUri }
        override fun openFile(file: com.example.util.PickedFile, mimeType: String) { files += file to mimeType }
        override fun openAppSettings() {}
        override fun openAppLanguageSettings() {}
        override fun addCalendarEvent(chooserTitle: String, title: String, description: String, allDayStartUtcMillis: Long, allDayEndUtcMillis: Long, rrule: String?) {}
        override fun shareText(chooserTitle: String, subject: String, text: String) { links += text }
        override fun copyText(label: String, text: String) { links += text }
    }
    protected val handed = Handed()
    private val actionsBefore = com.example.ui.util.PlatformActions.current

    /** What the app asked the server for, beyond the documents. */
    protected val asked = mutableListOf<String>()
    private val server = object : FakeFunctionsClient() {
        override suspend fun sendPaymentReminder(bookingId: String): Result<Unit> { asked += "reminder $bookingId"; return Result.success(Unit) }
    }

    protected val cloud = Cloud()
    protected val opened = mutableListOf<Session>()
    protected val saved = Triple(RepositoryDefaults.firestore, RepositoryDefaults.functions, RepositoryDefaults.storage)
    protected lateinit var host: Session
    protected lateinit var pro: Session
    protected var shown by mutableStateOf<Session?>(null)
    protected var tab by mutableStateOf<String?>(null)
    protected var taps by mutableStateOf(0L)

    protected fun person(id: String, name: String, role: UserRole) = AppUser(
        id = id, email = "$id@example.com", fullName = name, role = role, specialty = "", phone = "+96170000001", profilePictureUrl = "https://example.com/p.jpg",
        country = "لبنان", city = "بيروت", ownerPackageId = if (role == UserRole.PRO_HOST) "admin_forced" else null
    )

    protected fun session(user: AppUser): Session {
        cloud.profiles[user.id] = user.toFirestoreMap() + mapOf("role" to user.role.name, "ownerPackageId" to user.ownerPackageId)
        val repository = ProHostRepository(Phone(cloud), server)
        runBlocking { repository.login(uid = user.id, email = user.email, verifiedRole = user.role) }
        return Session(user.fullName, repository).also { opened += it }
    }

    @Before fun twoPhones() {
        RepositoryDefaults.firestore = { FirestoreService.localOnly() }
        RepositoryDefaults.functions = { FakeFunctionsClient() }
        com.example.analytics.AnalyticsConsent.deny() // its first-run question has its own test
        com.example.ui.util.PlatformActions.current = handed
    }

    @After fun back() {
        // A view model left running would answer for the next test (PendingAgentCode is one per process).
        opened.forEach { it.app.viewModelScope.cancel(); it.viewModelStore.clear() }
        RepositoryDefaults.firestore = saved.first
        RepositoryDefaults.functions = saved.second
        RepositoryDefaults.storage = saved.third
        com.example.ui.util.PlatformActions.current = actionsBefore
    }

    protected var updater: com.example.util.AppUpdater? = null
    /** Rebuilds the screen from what it saved, as the phone does for a new theme or language, or when it freed the memory. */
    protected val rebuild by lazy { StateRestorationTester(compose) }

    /** [night]: the phone's dark look. [asHost] and [asPro] change the two people before they sign in. */
    protected fun start(language: String, night: Boolean = false, asHost: (AppUser) -> AppUser = { it }, asPro: (AppUser) -> AppUser = { it }) {
        compose.runOnUiThread {
            val res = compose.activity.resources
            val config = Configuration(res.configuration).apply { setLocale(Locale(language)); setLayoutDirection(Locale(language)) }
            if (night) config.uiMode = (config.uiMode and Configuration.UI_MODE_NIGHT_MASK.inv()) or Configuration.UI_MODE_NIGHT_YES
            @Suppress("DEPRECATION")
            res.updateConfiguration(config, res.displayMetrics)
            UiText.init(res, res)
            host = session(asHost(person("host-1", "المضيف سامي", UserRole.PRO_HOST)))
            pro = session(asPro(person("pro-1", "الأخصائية ريم", UserRole.SPECIALIST)))
        }
        rebuild.setContent {
            ProHostTheme(darkTheme = night) {
                shown?.let { s ->
                    key(s) {
                        CompositionLocalProvider(LocalViewModelStoreOwner provides s) {
                            ProHostAppRoot(deepLinkTab = tab, deepLinkNonce = taps, inAppUpdateManager = updater, slots = Slots, viewModel = s.app)
                        }
                    }
                }
            }
        }
    }

    protected fun take(phone: Session, page: String) {
        compose.runOnUiThread { tab = page; taps++; shown = phone }
        settle()
    }

    /** The repositories save on their own threads: give both time, then let the screen draw. */
    protected fun settle() {
        repeat(6) { Thread.sleep(40); org.robolectric.shadows.ShadowLooper.idleMainLooper(); compose.waitForIdle() }
    }

    /** Every word on the screen, windows included, and what a screen reader says for the icons. */
    protected fun words(): List<String> = compose.onAllNodes(SemanticsMatcher("any") { true }, useUnmergedTree = true).fetchSemanticsNodes().flatMap { n ->
        n.config.getOrNull(SemanticsProperties.Text).orEmpty().map { it.text } + n.config.getOrNull(SemanticsProperties.ContentDescription).orEmpty() +
            listOfNotNull(n.config.getOrNull(SemanticsProperties.EditableText)?.text)
    }.filter { it.isNotBlank() }

    /** [whole]: the button that says just this, where another one has the word in its text ("Accept" beside "Accepted (0)"). */
    protected fun press(text: String, whole: Boolean = false) {
        val control = (hasText(text, substring = !whole) or hasContentDescription(text)) and hasClickAction()
        assertTrue("no \"$text\" to press on: ${words().distinct()}", compose.onAllNodes(control).fetchSemanticsNodes().isNotEmpty())
        compose.onAllNodes(control).onLast().performSemanticsAction(SemanticsActions.OnClick)
        settle()
    }

    protected fun sees(text: String) = assertTrue("\"$text\" is not on: ${words().distinct()}", words().any { text in it })

    /** An hour, a shift and a monthly room, made as the wizard makes them, named in the reader's own alphabet. */
    protected fun place(id: String): SpaceListing {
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

    protected fun publish() {
        runBlocking { assertTrue("published", host.repository.addSpaceListing(place("PLACE-1"))) }
        settle()
    }

    /** From Explore to a sent request for the morning shift of the 15th of next month. */
    protected fun bookMorning() {
        take(pro, "search_map")
        press("غرفة أولى")
        press(sharedText("check_availability"))
        press(sharedText("next_month"))
        press("15")
        press("08:00")
        press(sharedText("request_these_dates"))
        press(sharedText("send"))
    }
}
