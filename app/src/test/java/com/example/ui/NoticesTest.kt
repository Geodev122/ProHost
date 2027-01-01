package com.example.ui

import android.content.res.Configuration
import androidx.activity.ComponentActivity
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.unit.LayoutDirection
import com.example.FakeFunctionsClient
import com.example.R
import com.example.data.firestore.FirestoreService
import com.example.data.gateway.FirestoreGateway
import com.example.data.model.FCMAlert
import com.example.data.model.ListingStatus
import com.example.data.model.UserRole
import com.example.data.repository.ProHostRepository
import com.example.data.repository.RepositoryDefaults
import com.example.demoSpaces
import com.example.ui.components.dialogs.DrawerDialogsHandler
import com.example.ui.navigation.AppRootSlots
import com.example.ui.navigation.ProHostAppRoot
import com.example.ui.theme.ProHostTheme
import com.example.ui.util.UiText
import com.example.ui.viewmodel.ProHostViewModel
import com.example.util.NoticePages
import com.github.takahirom.roborazzi.ExperimentalRoborazziApi
import com.github.takahirom.roborazzi.captureScreenRoboImage
import java.io.File
import java.util.Locale
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * The automatic notices (functions/src/notifications/noticeRules.ts) in the app's own shell: the words as the notification list shows
 * them, from the file the server's test checks (tests/vectors/notices.json), and the page each one opens, from the phone's own
 * notification and from the list. With -Proborazzi.test.record=true the screens are kept in build/notice-shots.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34], qualifiers = "w390dp-h844dp-xxhdpi")
class NoticesTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private val functionsBefore = RepositoryDefaults.functions
    private val saved = mutableListOf<Map<String, Any?>>()
    private val gateway = object : FirestoreGateway by FirestoreService.localOnly() {
        override suspend fun updateUserProfileDocument(uid: String, fields: Map<String, Any?>) { saved += fields }
    }
    private val functions = FakeFunctionsClient()
    private lateinit var repository: ProHostRepository

    private object Slots : AppRootSlots {
        @Composable override fun Splash(onSplashCompleted: () -> Unit) { LaunchedEffect(Unit) { onSplashCompleted() } }
        @Composable override fun AdminDrawer(
            currentUser: com.example.data.model.AppUser?, pendingRequestsCount: Int, activeTabId: String?, onTabSelected: (String) -> Unit,
            onDrawerAction: (String) -> Unit, onSignOut: () -> Unit
        ) {}
        @Composable override fun DrawerDialogs(
            dialogId: String?, viewModel: ProHostViewModel, onNavigateToTab: (String) -> Unit, onOpenNotification: (FCMAlert, String) -> Unit,
            onDismiss: () -> Unit
        ) = DrawerDialogsHandler(dialogId, viewModel, onNavigateToTab, onOpenNotification, onDismiss)
    }

    @Before fun setUp() {
        RepositoryDefaults.functions = { functions }
        runCatching { com.example.analytics.AnalyticsConsent.deny() } // or its first-run question covers the page
    }
    @After fun tearDown() { RepositoryDefaults.functions = functionsBefore }

    private data class Words(val kind: String, val to: String, val title: String, val body: String, val data: Map<String, String>)

    private fun words(language: String): List<Words> {
        val file = listOf("../tests/vectors/notices.json", "tests/vectors/notices.json").map(::File).first { it.isFile }
        return Json.parseToJsonElement(file.readText()).jsonArray.map { it.jsonObject }.map { n ->
            Words(
                n["kind"]!!.jsonPrimitive.content, n["to"]!!.jsonPrimitive.content,
                n["title"]!!.jsonObject[language]!!.jsonPrimitive.content, n["body"]!!.jsonObject[language]!!.jsonPrimitive.content,
                n["data"]!!.jsonObject.mapValues { it.value.jsonPrimitive.content }
            )
        }
    }
    private fun alert(w: Words, i: Int) = FCMAlert(
        id = "n$i", title = w.title, body = w.body, category = w.data["category"] ?: "GENERAL", targetTab = w.data["targetTab"],
        bookingId = w.data["bookingId"], spaceId = w.data["spaceId"], timestamp = System.currentTimeMillis() - i * 60_000L
    )

    private fun signedIn(role: UserRole, alerts: List<FCMAlert> = emptyList()): ProHostViewModel {
        repository = ProHostRepository(gateway, functions)
        runBlocking { repository.login(uid = "me", email = "me@example.com", verifiedRole = role) }
        repository._currentUser.value = repository._currentUser.value!!.copy(fullName = "Rana Haddad", phone = "+96171234567")
        repository.replaceSpacesForTest(demoSpaces().take(1).map { it.copy(id = "P1", title = "Cedar Clinic", status = ListingStatus.ACTIVE) })
        repository._hasLoadedBookingsOnce.value = true
        repository._fcmAlerts.value = alerts
        return ProHostViewModel(repository)
    }

    private fun show(language: String, content: @Composable () -> Unit) {
        if (language == "ar") compose.runOnUiThread {
            val res = compose.activity.resources
            val config = Configuration(res.configuration).apply { setLocale(Locale("ar")); setLayoutDirection(Locale("ar")) }
            @Suppress("DEPRECATION")
            res.updateConfiguration(config, res.displayMetrics)
            UiText.init(res, res)
        } else UiText.init(compose.activity.resources)
        // The phone mirrors the whole page for Arabic; here it has to be said.
        val direction = if (language == "ar") LayoutDirection.Rtl else LayoutDirection.Ltr
        compose.setContent { CompositionLocalProvider(LocalLayoutDirection provides direction) { ProHostTheme { content() } } }
        settle()
        // The phone's own questions (notifications, location) come first at every start.
        repeat(2) {
            val notNow = compose.onAllNodes(hasText(UiText.get(R.string.not_now)) and hasClickAction())
            if (notNow.fetchSemanticsNodes().isNotEmpty()) { notNow.onLast().performSemanticsAction(SemanticsActions.OnClick); settle() }
        }
    }
    private fun settle() { compose.waitForIdle(); Thread.sleep(300); compose.waitForIdle() }

    private fun isShown(text: String): Boolean {
        settle()
        return compose.onAllNodes(hasText(text, substring = true), useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty()
    }

    @OptIn(ExperimentalRoborazziApi::class)
    private fun keep(name: String) {
        if (System.getProperty("roborazzi.test.record") != "true") return
        File("build/notice-shots").mkdirs()
        captureScreenRoboImage(filePath = "build/notice-shots/$name.png")
    }

    private fun openBell(unread: Int = 1) {
        compose.onAllNodes(hasContentDescription(UiText.get(R.string.notifications_x_unread, unread), substring = true)).onFirst()
            .performSemanticsAction(SemanticsActions.OnClick)
        settle()
    }
    private fun pressOpen() {
        compose.onAllNodes(hasText(UiText.get(R.string.open), substring = true) and hasClickAction()).onLast()
            .performSemanticsAction(SemanticsActions.OnClick)
        settle()
    }

    // DIAGNOSIS, not kept: what keeps changing while the page won't rest.
    private fun watchLoop(name: String): () -> Unit {
        val main = Thread.currentThread()
        val changes = java.util.concurrent.ConcurrentHashMap<String, Int>()
        val stacks = java.util.concurrent.ConcurrentHashMap<String, Int>()
        val seen = java.util.concurrent.atomic.AtomicBoolean(false)
        val h = androidx.compose.runtime.snapshots.Snapshot.registerApplyObserver { set, _ ->
            if (seen.get()) set.forEach { changes.merge(it.toString().take(160).replace(Regex("@[0-9a-f]+"), ""), 1, Int::plus) }
        }
        val t = Thread {
            try {
                Thread.sleep(5000); seen.set(true)
                repeat(300) {
                    Thread.sleep(10)
                    main.stackTrace.filter { it.className.startsWith("androidx.compose") || it.className.startsWith("com.example") || it.className.startsWith("android.") }
                        .take(14).joinToString("\n      ") { "${it.className}.${it.methodName}:${it.lineNumber}" }.let { k -> stacks.merge(k, 1, Int::plus) }
                }
                File("build/notice-shots").mkdirs()
                File("build/notice-shots/loop-$name.txt").writeText("CHANGES\n" + changes.entries.sortedByDescending { it.value }.take(25).joinToString("\n") { "${it.value} ${it.key}" } +
                    "\nSTACKS\n" + stacks.entries.sortedByDescending { it.value }.take(14).joinToString("\n") { "${it.value} ${it.key}" })
            } catch (_: InterruptedException) {}
        }.apply { isDaemon = true; start() }
        return { t.interrupt(); h.dispose() }
    }

    /** The list behind the bell, from the real shell, with [kinds] in it. */
    private fun theList(name: String, to: String, role: UserRole, language: String, vararg kinds: String) {
        val mine = kinds.map { kind -> words(language).filter { it.kind == kind }.let { all -> all.find { it.to == to } ?: all.first() } }
        val vm = signedIn(role, mine.mapIndexed { i, w -> alert(w, i) })
        show(language) { ProHostAppRoot(deepLinkTab = "pro_profile", deepLinkNonce = 1L, slots = Slots, viewModel = vm) }
        val stop = watchLoop("$name-$language")
        try { openBell(mine.size) } finally { stop() }
        assertTrue(mine.take(2).all { isShown(it.title) && isShown(it.body) })
        keep("$name-$language")
    }
    private fun both(language: String) = theList("both-notices", "host", UserRole.PRO_HOST, language, "incentive_program", "publish_place")
    private fun hostReminders(language: String) =
        theList("host-reminders", "host", UserRole.PRO_HOST, language, "request_waiting", "booking_tomorrow", "unfinished_listing")
    private fun professionalReminders(language: String) =
        theList("professional-reminders", "pro", UserRole.SPECIALIST, language, "booking_tomorrow", "lease_ending", "new_place")
    @Test fun `both notices in the list, English`() = both("en")
    @Test fun `both notices in the list, Arabic`() = both("ar")
    @Test fun `the host's reminders in the list, English`() = hostReminders("en")
    @Test fun `the host's reminders in the list, Arabic`() = hostReminders("ar")
    @Test fun `the professional's reminders in the list, English`() = professionalReminders("en")
    @Test fun `the professional's reminders in the list, Arabic`() = professionalReminders("ar")

    private fun incentiveFromThePhone(language: String, role: UserRole) {
        val target = words(language).first { it.kind == "incentive_program" }.data["targetTab"]
        val vm = signedIn(role)
        show(language) { ProHostAppRoot(deepLinkTab = target, deepLinkNonce = 1L, slots = Slots, viewModel = vm) }
        assertTrue(isShown(UiText.get(R.string.incentive_sheet_title)))
        keep("opens-incentive-$language")
    }
    @Test fun `a tap on the incentive notice opens its page, English`() = incentiveFromThePhone("en", UserRole.SPECIALIST)
    @Test fun `a tap on the incentive notice opens its page, Arabic`() = incentiveFromThePhone("ar", UserRole.PRO_HOST)

    @Test fun `who already asked to join sees the profile, not the page that asks`() {
        functions.incentiveReply = functions.incentiveReply!!.copy(status = com.example.data.sales.IncentiveStatus.PENDING)
        val vm = signedIn(UserRole.SPECIALIST)
        show("en") { ProHostAppRoot(deepLinkTab = NoticePages.INCENTIVE_PROGRAM, deepLinkNonce = 1L, slots = Slots, viewModel = vm) }
        assertFalse(isShown(UiText.get(R.string.incentive_sheet_title)))
    }

    private fun publishFromTheList(language: String) {
        val w = words(language).first { it.kind == "publish_place" }
        val vm = signedIn(UserRole.PRO_HOST, listOf(alert(w, 0)))
        show(language) { ProHostAppRoot(deepLinkTab = "pro_profile", deepLinkNonce = 1L, slots = Slots, viewModel = vm) }
        openBell()
        assertTrue(isShown(w.title))
        pressOpen()
        assertTrue("the empty wizard", isShown(UiText.get(R.string.create_listing)))
        assertTrue("the server knows a place was started", saved.any { (it["listingStartedAt"] as? Long ?: 0L) > 0L })
        keep("opens-new-place-$language")
    }
    @Test fun `Open on the publishing notice opens the wizard, English`() = publishFromTheList("en")
    @Test fun `Open on the publishing notice opens the wizard, Arabic`() = publishFromTheList("ar")

    @Test fun `Open on a new place shows that place`() {
        val w = words("en").first { it.kind == "new_place" }
        val vm = signedIn(UserRole.SPECIALIST, listOf(alert(w, 0)))
        show("en") { ProHostAppRoot(deepLinkTab = "pro_profile", deepLinkNonce = 1L, slots = Slots, viewModel = vm) }
        openBell()
        pressOpen()
        assertTrue(isShown("Cedar Clinic"))
        keep("opens-the-place-en")
    }

    @Test fun `a professional can't be sent to the host's wizard, and an unknown page opens nothing`() {
        val vm = signedIn(UserRole.SPECIALIST)
        show("en") { ProHostAppRoot(deepLinkTab = NoticePages.ADD_LISTING, deepLinkNonce = 1L, slots = Slots, viewModel = vm) }
        assertFalse(isShown(UiText.get(R.string.create_listing)))
        assertEquals(null, NoticePages.tabOf("something_new"))
    }

    @Test fun `the app tells the server that it knows these pages`() {
        val vm = signedIn(UserRole.PRO_HOST)
        runBlocking { vm.repository.saveAppLanguage("me", "ar") }
        assertEquals(mapOf<String, Any?>("appLanguage" to "ar", "noticeLevel" to NoticePages.LEVEL), saved.single { "appLanguage" in it })
    }
}
