package com.example.design

import com.example.ui.viewmodel.billing
import coil3.imageDecoderEnabled
import coil3.request.crossfade
import android.content.res.Configuration
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.platform.LocalConfiguration
import androidx.activity.compose.setContent
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.ui.Modifier
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.ui.unit.dp
import com.example.data.billing.PlayCatalog
import com.example.data.billing.PlayOfferText
import com.example.data.model.UserRole
import com.example.ui.theme.proHostScreenBackground
import com.example.hermeticRepository
import com.example.ui.preview.*
import com.example.ui.screens.*
import com.example.ui.theme.ProHostTheme
import com.example.ui.viewmodel.ProHostViewModel
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.test.hasScrollToNodeAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import com.example.R
import com.example.data.model.COUNTRIES
import com.example.ui.components.*
import com.example.ui.components.dialogs.DrawerDialogsHandler
import com.example.ui.viewmodel.AuthViewModel
import com.github.takahirom.roborazzi.ExperimentalRoborazziApi
import com.github.takahirom.roborazzi.captureRoboImage
import com.github.takahirom.roborazzi.captureScreenRoboImage
import org.junit.Assume
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.ParameterizedRobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlinx.coroutines.runBlocking
import java.io.File

/**
 * Design review screenshots: key screens, every sheet / dialog / form (OVERLAYS, captured with their own windows) ×
 * light / dark / font scale 1.3 / RTL / Arabic, for checking design changes
 * (docs/design/UI_AUDIT.md) before and after. Runs only under `recordRoborazziDebug` (workflow "Design
 * Screenshots"); the normal unit-test run skips it, so it never gates CI. A screen that can't render here
 * writes `<name>.error.txt` instead of failing.
 */
@RunWith(ParameterizedRobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w390dp-h844dp-xxhdpi", sdk = [34])
open class DesignScreenshotTest(private val screen: String, private val variant: String) {

    @get:Rule val compose = androidx.compose.ui.test.junit4.createAndroidComposeRule<androidx.activity.ComponentActivity>()

    /**
     * The mock listings' photos are network images. With -Pdesign.photoDir (CI downloads them first, with the real clock) they are
     * read from that folder instead: the render JVM runs at a frozen date (see app/build.gradle.kts), where TLS certificates issued
     * since then are "not yet valid", and a local file also removes the network timing the gate had to re-render around.
     */
    private fun useLocalPhotos() {
        val dir = System.getProperty("design.photoDir").orEmpty().takeIf { it.isNotBlank() }?.let(::File)?.takeIf { it.isDirectory } ?: return
        val context = org.robolectric.RuntimeEnvironment.getApplication()
        coil3.SingletonImageLoader.setUnsafe(
            coil3.ImageLoader.Builder(context)
                // Fetch and decode on the main thread, immediately: the photo is on screen before the capture instead of racing it.
                .coroutineContext(kotlinx.coroutines.Dispatchers.Main.immediate)
                .crossfade(false)
                .imageDecoderEnabled(false) // BitmapFactory, as in the app (ProHostApplication) and Coil 2
                .components {
                add(coil3.intercept.Interceptor { chain ->
                    val url = chain.request.data as? String
                    val local = url?.takeIf { it.startsWith("https://images.unsplash.com/") }?.let { File(dir, it.substringAfterLast('/') + ".jpg") }
                    if (local != null && local.isFile) chain.withRequest(chain.request.newBuilder().data(local).build()).proceed() else chain.proceed()
                })
            }.build()
        )
    }

    @Test
    fun capture() {
        Assume.assumeTrue(System.getProperty("roborazzi.test.record") == "true")
        // -PdesignOnly=a,b renders just those screens (quick checks); empty = everything.
        val only = System.getProperty("design.only").orEmpty().split(',').map { it.trim() }.filter { it.isNotEmpty() }
        Assume.assumeTrue(only.isEmpty() || only.any { screen.startsWith(it) })
        // -PdesignShard=i/n renders one slice (all variants of a screen stay together): CI runs the 280 renders as parallel jobs.
        System.getProperty("design.shard").orEmpty().takeIf { it.contains('/') }?.let { shard ->
            val (index, count) = shard.split('/').map { it.trim().toInt() }
            Assume.assumeTrue(Math.floorMod(screen.hashCode(), count) == index)
        }
        val out = File(OUT_DIR).apply { mkdirs() }
        val name = "${screen}_$variant"
        File(out, "_last_${System.getProperty("design.shard").orEmpty().replace('/', 'o')}.txt").writeText(name) // the render a hung run was in
        useLocalPhotos()
        // The profile and Delete account print the app version: render the golden's, so a version bump is never a design change
        // (1.0.58 -> 1.0.59 changed one digit in 15 renders on 10 Dec 2026). Move it with the golden when it is re-baselined.
        com.example.util.AppInfo.versionName = GOLDEN_VERSION_NAME
        // Tablet renders (TabletScreenshotTest) switch the tablet layout on for this render only; phones never see it. The shipped
        // default (on since 1.0.62) comes back afterwards, so other tests in the same JVM see the app's real setting.
        // The profile's incentive program card shows what the server answers: a local answer for the profile pages (owner, 1 Jan 2027).
        val functionsBefore = com.example.data.repository.RepositoryDefaults.functions
        if (screen.startsWith("profile") || screen == "delete_account") {
            val answers = com.example.FakeFunctionsClient()
            if (screen.startsWith("profile_incentive")) {
                answers.incentiveReply = answers.incentiveReply?.copy(status = com.example.data.sales.IncentiveStatus.PENDING)
            }
            com.example.data.repository.RepositoryDefaults.functions = { answers }
        }
        val shippedTabletDefault = com.example.ui.util.AdaptiveLayout.tabletEnabled
        com.example.ui.util.AdaptiveLayout.tabletEnabled = isTablet(variant)
        try {
            // -PdesignData=tutorial: the YouTube guide's screens with neutral sample data (TutorialData), not the design set.
            val sample = if (TutorialData.enabled) TutorialData.Sample(ar = isArabic(variant)) else null
            val vm = if (sample != null) TutorialData.viewModel(screen, sample)
                else signedInViewModel(if (screen in HOST_SCREENS) UserRole.PRO_HOST else UserRole.SPECIALIST)
            applyVariantToActivity(variant)
            // A text field inside a Dialog window never reports idle under Robolectric (Material's own field included):
            // those overlays run on a manual clock instead of waiting for idle.
            val manualClock = if (sample != null) screen in TutorialData.MANUAL_CLOCK else screen in FIELD_DIALOGS
            if (manualClock) compose.mainClock.autoAdvance = false
            if (manualClock) {
                // The rule's setContent waits for idle, which a field in a Dialog never reaches: set it on the activity.
                compose.runOnUiThread { compose.activity.setContent { Variant(variant) { AnyScreen(screen, vm, sample) } } }
            } else {
                compose.setContent { Variant(variant) { AnyScreen(screen, vm, sample) } }
            }
            if (manualClock) {
                compose.mainClock.advanceTimeBy(1_000)
            } else {
                compose.waitForIdle()
                Thread.sleep(400) // let async image decoding land before the capture
                compose.waitForIdle()
            }
            (sample?.taps ?: TAPS)[screen]?.forEach { tap(it, manualClock) }
            if (manualClock) compose.mainClock.advanceTimeBy(1_000)
            else System.getenv("DESIGN_EXTRA_SETTLE_MS")?.toLongOrNull()?.takeIf { it > 0 }?.let {
                // Springs in newer Material sheets/dialogs keep running after the idle check: let them end before the capture.
                compose.mainClock.advanceTimeBy(it)
                compose.waitForIdle()
            }
            // The real Play Billing client answers "can't load plans" from its own thread at an arbitrary moment under Robolectric;
            // its banner must never be half-present in a render (the golden has none), so a message that already arrived is dismissed.
            if (vm.billing.billingError.value != null) {
                compose.runOnUiThread { vm.billing.clearBillingMessages() }
                if (manualClock) compose.mainClock.advanceTimeBy(100) else compose.waitForIdle()
            }
            if (screen in OVERLAYS || sample != null) captureWithWindows("$OUT_DIR/$name.png")
            else compose.onRoot().captureRoboImage(filePath = "$OUT_DIR/$name.png")
            if (isTablet(variant)) recordTabletLayout(name)
        } catch (e: Throwable) {
            File(out, "$name.error.txt").writeText(e.stackTraceToString())
        } finally {
            runCatching { compose.mainClock.autoAdvance = true }
            com.example.ui.util.AdaptiveLayout.tabletEnabled = shippedTabletDefault
            com.example.data.repository.RepositoryDefaults.functions = functionsBefore
        }
    }

    /**
     * Tablet renders: which tablet layout the page used (the kinds marked with TabletLayoutKey, and the side rail), "self-sized" for
     * a sheet or dialog that sizes itself, or MISSING. The workflow fails on any MISSING (owner: every page opens in its tablet layout).
     */
    private fun recordTabletLayout(name: String) {
        val file = File(OUT_DIR, "$name.tablet.txt")
        val kinds = try {
            val marked = compose.onAllNodes(androidx.compose.ui.test.SemanticsMatcher.keyIsDefined(TabletLayoutKey), useUnmergedTree = true)
                .fetchSemanticsNodes().map { it.config[TabletLayoutKey] }.toSortedSet()
            if (compose.onAllNodes(androidx.compose.ui.test.hasTestTag("navigation_rail"), useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty()) {
                marked += "rail"
            }
            marked
        } catch (e: Throwable) {
            file.writeText("ERROR ${e.message}")
            return
        }
        file.writeText(
            when {
                kinds.isNotEmpty() -> kinds.joinToString(",")
                screen in SELF_SIZED_OVERLAYS -> "self-sized"
                else -> "MISSING"
            }
        )
    }

    /** Dialogs and sheets live in their own windows: capture the whole screen, not just the activity's root. */
    @OptIn(ExperimentalRoborazziApi::class)
    private fun captureWithWindows(path: String) = captureScreenRoboImage(filePath = path)

    /** Opens an overlay the way a person does: scrolls to the control (its text or icon description) and taps it. */
    private fun tap(target: Tap, manualClock: Boolean = false) {
        val matcher = when (target) {
            is Tap.Res -> hasText(com.example.ui.util.UiText.get(target.id), substring = true)
            is Tap.Literal -> hasText(target.text, substring = true)
            is Tap.LastLiteral -> hasText(target.text, substring = true)
            is Tap.Label -> hasText(com.example.ui.util.localizedLabel(target.english), substring = true)
            is Tap.Desc -> androidx.compose.ui.test.hasContentDescription(com.example.ui.util.UiText.get(target.id))
            is Tap.Exact -> hasText(com.example.ui.util.UiText.get(target.id), substring = false)
            is Tap.Scroll -> hasText(com.example.ui.util.UiText.get(target.id), substring = true)
            is Tap.Tag -> androidx.compose.ui.test.hasTestTag(target.tag)
            is Tap.Type -> androidx.compose.ui.test.hasSetTextAction()
        }
        runCatching { compose.onAllNodes(hasScrollToNodeAction()).onFirst().performScrollToNode(matcher) }.onFailure {
            // A scroll-only step may sit in a later scroller (a sheet's form below a photo strip): try the others in turn.
            if (target is Tap.Scroll || target is Tap.Tag) {
                val scrollers = compose.onAllNodes(hasScrollToNodeAction())
                val count = runCatching { scrollers.fetchSemanticsNodes().size }.getOrDefault(0)
                val listed = (1 until count).any { i -> runCatching { scrollers[i].performScrollToNode(matcher) }.isSuccess }
                // A plain scrolling column (a form, not a list): scroll its nearest scrolling parent to the node.
                if (!listed) runCatching { compose.onAllNodes(matcher, useUnmergedTree = true).onFirst().performScrollTo() }
            }
        }
        when (target) {
            is Tap.Scroll -> Unit
            is Tap.Label -> compose.onAllNodes(matcher, useUnmergedTree = true).onLast().let { if (screen.startsWith("store_")) runCatching { it.performScrollTo() }; it.performClick() }
            is Tap.Type -> compose.onAllNodes(matcher).onFirst().performTextInput(target.text)
            is Tap.LastLiteral -> compose.onAllNodes(matcher, useUnmergedTree = true).onLast().performClick()
            else -> compose.onAllNodes(matcher, useUnmergedTree = true).onFirst().performClick()
        }
        if (manualClock) {
            compose.mainClock.advanceTimeBy(800)
        } else {
            compose.waitForIdle()
            Thread.sleep(300)
            compose.waitForIdle()
        }
    }

    sealed interface Tap {
        data class Res(val id: Int) : Tap
        data class Literal(val text: String) : Tap

        /** Taps the last node with this text: the top layer, when a sheet covers a page that shows the same text. */
        data class LastLiteral(val text: String) : Tap
        /** A data-layer English label, shown translated in the Arabic variant. */
        data class Label(val english: String) : Tap
        data class Desc(val id: Int) : Tap
        /** The whole text, not a part ("Accept", not the "Accepted (1)" filter). */
        data class Exact(val id: Int) : Tap
        /** Only scrolls the control into view (a lower section of a long screen); no click. */
        data class Scroll(val id: Int) : Tap
        /** Taps the node with this test tag (a chip whose text carries a count). */
        data class Tag(val tag: String) : Tap
        /** Types into the first text field on screen (a price in a sheet). */
        data class Type(val text: String) : Tap
    }

    /**
     * Dark and Arabic go onto the activity's own resources: dialogs and sheets open in their own windows, which take
     * their configuration (locale, night mode) from the activity, not from the composition.
     */
    private fun applyVariantToActivity(variant: String) {
        if (!isDark(variant) && !isArabic(variant) && variant != SMALL) {
            com.example.ui.util.UiText.init(compose.activity.resources)
            return
        }
        compose.runOnUiThread {
            val res = compose.activity.resources
            val config = Configuration(res.configuration)
            if (isDark(variant)) {
                config.uiMode = (config.uiMode and Configuration.UI_MODE_NIGHT_MASK.inv()) or Configuration.UI_MODE_NIGHT_YES
            }
            if (variant == SMALL) {
                // A 360 dp phone at the largest text the app allows (FontScaleCap): same pixels, higher density.
                config.densityDpi = (res.displayMetrics.densityDpi * SMALL_SCALE).toInt()
                config.screenWidthDp = SMALL_WIDTH_DP
                config.screenHeightDp = (844 / SMALL_SCALE).toInt()
                config.fontScale = com.example.ui.theme.FontScaleCap.MAX_FONT_SCALE
            } else if (isArabic(variant)) {
                config.setLocale(java.util.Locale("ar"))
                config.setLayoutDirection(java.util.Locale("ar"))
            }
            @Suppress("DEPRECATION")
            res.updateConfiguration(config, res.displayMetrics)
            com.example.ui.util.UiText.init(res, res)
        }
    }

    @Composable
    private fun Variant(variant: String, content: @Composable () -> Unit) {
        val config = Configuration(LocalConfiguration.current)
        if (isDark(variant)) {
            config.uiMode = (config.uiMode and Configuration.UI_MODE_NIGHT_MASK.inv()) or Configuration.UI_MODE_NIGHT_YES
        }
        if (isArabic(variant)) {
            config.setLocale(java.util.Locale("ar"))
            config.setLayoutDirection(java.util.Locale("ar"))
        }
        if (variant == SMALL) {
            config.screenWidthDp = SMALL_WIDTH_DP
            config.fontScale = com.example.ui.theme.FontScaleCap.MAX_FONT_SCALE
        }
        CompositionLocalProvider(
            LocalConfiguration provides config,
            LocalDensity provides if (variant == SMALL) {
                Density(BASE_DENSITY * SMALL_SCALE, com.example.ui.theme.FontScaleCap.MAX_FONT_SCALE)
            } else if (isTablet(variant)) {
                Density(TABLET_DENSITY, 1f)
            } else {
                Density(BASE_DENSITY, 1f)
            },
            LocalLayoutDirection provides if (variant == "rtl" || isArabic(variant)) LayoutDirection.Rtl else LayoutDirection.Ltr,
            content = { if (isTablet(variant)) ProvideLayoutClass { TabletFrame(content) } else content() }
        )
    }

    /**
     * A tab's page on a tablet sits beside the side rail, as in the app's shell (ProHostAppRoot): the same tabs, order and accent.
     * Pages that open full-screen (a listing, Premium, the sheets' own pages) have no rail, as in the app.
     */
    @Composable
    private fun TabletFrame(content: @Composable () -> Unit) {
        val (role, tab) = TABLET_TABS[screen] ?: run { content(); return }
        androidx.compose.foundation.layout.Box(Modifier.fillMaxSize()) {
            androidx.compose.foundation.layout.Box(Modifier.fillMaxSize().padding(start = NavRailWidth)) { content() }
            ProHostTheme {
                ProHostNavRail(
                    tabs = com.example.ui.navigation.bottomTabsFor(role),
                    activeTabId = tab.id,
                    onTabSelected = {},
                    highlightWithSecondary = role == UserRole.PRO_HOST,
                    modifier = Modifier.align(androidx.compose.ui.Alignment.CenterStart)
                        .padding(top = if (screen.startsWith("store_")) 32.dp else 0.dp).width(NavRailWidth)
                )
            }
        }
    }

    /** Hermetic view model (never production Firebase) with the mock listings and a signed-in user. */
    private fun signedInViewModel(role: UserRole): ProHostViewModel {
        val repository = hermeticRepository()
        repository.replaceSpacesForTest(listOf(mockSpace1, mockSpace2, mockSpace3))
        runBlocking {
            // The host owns the mock listings (OWNER-01), so host sheets (Change price, verification) have data.
            repository.login(uid = if (role == UserRole.PRO_HOST) "OWNER-01" else "uid-design", email = "design@pro-host.tech", verifiedRole = role)
            repository.toggleSavedSpace(mockSpace1.id)
        }
        repository._hasLoadedBookingsOnce.value = true
        return ProHostViewModel(repository)
    }

    @Composable
    private fun AnyScreen(screen: String, vm: ProHostViewModel, sample: TutorialData.Sample?) {
        if (sample != null) TutorialData.Screen(screen, vm, sample) else Screen(screen, vm)
    }

    @Composable
    private fun Screen(screen: String, vm: ProHostViewModel) {
        when (screen) {
            "explore_list" -> Preview01_DiscoveryScreen()
            "explore_map" -> Preview03_MapViewScreen()
            "owner_hub" -> Preview06_OwnerHubScreen()
            "renting_progress" -> Preview08_ActiveTenanciesScreen()
            else -> ProHostTheme {
                when (screen) {
                    "space_details" -> SpaceDetailsScreenContent(
                        space = mockSpace1, viewModel = vm, acceptedBookings = emptyList(),
                        myRequestsForThisSpace = emptyList(),
                        currentUserRole = UserRole.SPECIALIST, onWhatsAppClick = {},
                        onShareClick = {}, onBack = {}
                    )
                    "renting_requests" -> OwnerRentalRequestsScreenContent(
                        incomingRequests = listOf(mockBooking2, mockBooking1), spaces = listOf(mockSpace1, mockSpace2),
                        viewModel = vm
                    )
                    "my_rentals" -> MyBookingsScreen(viewModel = vm, onNavigateToDiscovery = {}, onSelectSpace = {})
                    "saved" -> MyFavoritesScreen(viewModel = vm, onSelectSpace = { _, _ -> })
                    "premium" -> OwnerSubscriptionsScreen(viewModel = vm)
                    "profile" -> SpecialistProfileScreen(viewModel = vm)
                    "owner_analytics" -> OwnerAnalyticsScreen(viewModel = vm)
                    "premium_plans" -> PremiumPlans()
                    "premium_tiers" -> Column(Modifier.fillMaxSize().proHostScreenBackground().padding(16.dp).readingWidth()) {
                        PlanTierSwitch(
                            title = androidx.compose.ui.res.stringResource(R.string.choose_your_plan),
                            selected = PlayCatalog.PlanTier.SINGLE,
                            monthlyPrice = { if (it == PlayCatalog.PlanTier.SINGLE) "$8.99" else "$17.99" },
                            currentTier = null, onSelect = {}
                        )
                    }
                    "whatsapp_number" -> KycScreen(currentPhone = "", onSave = { null }, onKycComplete = {})
                    "manage_listing" -> ManageListingScreen(space = mockSpace1, viewModel = vm, onBack = {})
                    else -> Overlay(screen, vm)
                }
            }
        }
    }

    /** Every sheet, dialog and form, opened directly or (TAPS) through the screen that owns it. */
    @Composable
    private fun Overlay(screen: String, vm: ProHostViewModel) {
        val user by vm.currentUser.collectAsState()
        when (screen) {
            "splash" -> SplashScreen(onSplashCompleted = {})
            "auth_welcome" -> LoginAuthScreen(onLoginSuccess = {}, authViewModel = AuthViewModel(vm.repository))
            "auth_providers_signin" -> LoginAuthScreen(onLoginSuccess = {}, authViewModel = AuthViewModel(vm.repository), initialStepName = "PROVIDERS")
            "auth_providers_create" -> LoginAuthScreen(onLoginSuccess = {}, authViewModel = AuthViewModel(vm.repository), initialStepName = "PROVIDERS", initialIntentName = "CREATE")
            "auth_email" -> LoginAuthScreen(onLoginSuccess = {}, authViewModel = AuthViewModel(vm.repository), initialStepName = "EMAIL", initialEmail = "rana@example.com")
            "auth_password_signin" -> LoginAuthScreen(onLoginSuccess = {}, authViewModel = AuthViewModel(vm.repository), initialStepName = "PASSWORD", initialEmail = "rana@example.com")
            "auth_password_create" -> LoginAuthScreen(onLoginSuccess = {}, authViewModel = AuthViewModel(vm.repository), initialStepName = "PASSWORD", initialEmail = "rana@example.com", initialIntentName = "CREATE")
            "auth_forgot" -> LoginAuthScreen(onLoginSuccess = {}, authViewModel = AuthViewModel(vm.repository), initialStepName = "FORGOT_PASSWORD", initialEmail = "rana@example.com")
            "auth_reset_sent" -> LoginAuthScreen(onLoginSuccess = {}, authViewModel = AuthViewModel(vm.repository), initialStepName = "RESET_SENT", initialEmail = "rana@example.com")
            // Sign-up is one screen since 10 Dec 2026: registration = empty, _2 = filled in, _3 = the WhatsApp number error.
            "registration_2" -> LoginAuthScreen(onLoginSuccess = {}, authViewModel = AuthViewModel(vm.repository), initialStepName = "REG_PROFILE",
                initialFullName = "Rana Haddad", initialPhone = "71 234 567")
            "registration_3" -> LoginAuthScreen(onLoginSuccess = {}, authViewModel = AuthViewModel(vm.repository), initialStepName = "REG_PROFILE",
                initialFullName = "Rana Haddad", initialPhone = "71", initialPhoneError = true)
            "profile_verify_email" -> {
                LaunchedEffect(Unit) { vm.showEmailVerificationReminderForTest() }
                SpecialistProfileScreen(viewModel = vm)
            }
            "profile_details" -> user?.let { ProfileDetailsPage(viewModel = vm, user = it, onClose = {}) }
            "registration" -> LoginAuthScreen(onLoginSuccess = {}, resumeAtRegistration = true, authViewModel = AuthViewModel(vm.repository))
            "filters" -> ExploreWithFilters()
            "filters_2" -> ExploreWithFilters(filled = true)
            "availability_sheet" -> SpaceDetailsScreenContent(
                space = mockSpace1, viewModel = vm, acceptedBookings = emptyList(),
                myRequestsForThisSpace = emptyList(),
                currentUserRole = UserRole.SPECIALIST, onWhatsAppClick = {},
                onShareClick = {}, openAvailability = true, onBack = {}
            )
            "request_sent" -> RequestSentSheet(hasWhatsApp = true, onDismiss = {}, onViewRequest = {}, onWhatsApp = {})
            "requirements" -> user?.let { RequirementsSheet(user = it, viewModel = vm, onDismiss = {}, onReady = {}) }
            "requirements_host" -> user?.let { RequirementsSheet(user = it, viewModel = vm, onDismiss = {}, onReady = {}, requireAddress = true) }
            "rebook" -> RebookDialog(space = mockSpace1, initialFormula = mockFormula1, viewModel = vm, onDismiss = {}, onRequestSubmitted = {})
            "edit_booking" -> EditBookingDialog(space = mockSpace1, initialFormula = mockFormula1, replacesBookingId = mockBooking1.id,
                viewModel = vm, onDismiss = {}, onRequestSubmitted = {})
            "cancel_booking" -> CancelAcceptedBookingDialog(spaceTitle = mockSpace1.title, partyLabel = "host", onDismiss = {}, onConfirm = { _, _ -> })
            "country_picker" -> CountryPickerDialog(selected = COUNTRIES.first(), onSelect = {}, onDismiss = {})
            "legal_documents" -> DrawerDialogsHandler(dialogId = "legal_documents", viewModel = vm, onDismiss = {})
            "notifications" -> DrawerDialogsHandler(dialogId = "fcm_alerts", viewModel = vm, onDismiss = {})
            "analytics_consent" -> AnalyticsConsentDialog()
            // A newer version in the store (owner, 2 Jan 2027): on Android under Google Play's own screen.
            "update_window" -> com.example.ui.components.UpdateWindow(onUpdate = {})
            "delete_account", "profile_host", "profile_ready_host", "profile_incentive", "profile_incentive_host" -> SpecialistProfileScreen(viewModel = vm)
            "incentive_sheet", "incentive_sheet_2" -> com.example.ui.components.IncentiveProgramSheet(onApply = {}, onDismiss = {})
            "reject_request" -> OwnerRentalRequestsScreenContent(
                incomingRequests = listOf(mockBooking2, mockBooking1), spaces = listOf(mockSpace1, mockSpace2), viewModel = vm
            )
            "request_detail" -> OwnerRequestDetailSheet(request = mockBooking2, onDismiss = {}, onAccept = {}, onReject = {}, onWhatsApp = {}, onChangePrice = {})
            "change_price" -> ChangePriceSheet(viewModel = vm, onDismiss = {}, initialSpaceId = mockSpace1.id)
            "listing_wizard_1" -> CreateListingDialog(currentUser = user, onDismiss = {}, onListingCreated = {})
            "listing_wizard_2", "listing_wizard_3" ->
                CreateListingDialog(currentUser = user, onDismiss = {}, onListingCreated = {}, existingDraft = mockSpace1)
            // Opened directly (like availability_sheet): a tap from the wizard leaves its debounced autosave pending.
            "listing_division_sheet" -> DivisionSheet(
                spaceId = mockSpace1.id, initial = null, onSave = {}, onDismiss = {},
                operatingDays = listOf("Mon", "Tue", "Wed", "Thu", "Fri"), openingHour = "08:00", closingHour = "20:00"
            )
            "listing_edit", "listing_edit_2" -> CreateListingDialog(
                currentUser = user, onDismiss = {}, onListingCreated = {}, existingDraft = mockSpace1, onListingUpdated = {}
            )
            "listing_division_sheet_2" -> DivisionSheet(
                spaceId = mockSpace1.id,
                initial = com.example.data.model.Subdivision(
                    id = "SUB-DESIGN", name = "Consultation room", type = com.example.data.model.Level2Type.ROOMS,
                    pricing = com.example.data.model.RentalPricingConfig(
                        com.example.data.model.RentalStrategyType.MONTHLY,
                        monthly = com.example.data.model.MonthlyConfig(rateUsd = 400.0)
                    ),
                    capacity = 3
                ),
                onSave = {}, onDismiss = {},
                operatingDays = listOf("Mon", "Tue", "Wed", "Thu", "Fri"), openingHour = "08:00", closingHour = "20:00"
            )
            "listing_wizard_3_empty" -> CreateListingDialog(
                currentUser = user, onDismiss = {}, onListingCreated = {},
                existingDraft = mockSpace1.copy(subdivisions = emptyList(), pricing = com.example.data.model.RentalPricingConfig.default())
            )
            "listing_verification" -> ListingVerificationDialog(space = mockSpace1, viewModel = vm, onDismiss = {})
            "location_prompt" -> SystemStylePermissionDialog(
                icon = androidx.compose.material.icons.Icons.Filled.LocationOn,
                title = permissionTitle(com.example.ui.util.uiText(R.string.access_this_device_s_location)),
                message = androidx.compose.ui.res.stringResource(R.string.used_only_to_centre_the_map_on_where_you_a),
                onAllow = {}, onDeny = {}
            )
            "delete_listing" -> OwnerHubScreen(viewModel = vm, onSelectSpace = {})
            "past_bookings" -> OwnerRentalRequestsScreenContent(
                incomingRequests = pastBookings(), spaces = listOf(mockSpace1, mockSpace2), viewModel = vm
            )
            "house_rules", "share_menu" -> SpaceDetailsScreenContent(
                space = mockSpace1, viewModel = vm, acceptedBookings = emptyList(),
                myRequestsForThisSpace = emptyList(),
                currentUserRole = UserRole.SPECIALIST, onWhatsAppClick = {},
                onShareClick = {}, onBack = {}
            )
            "change_price_slots", "change_price_new" -> ChangePriceSheet(viewModel = vm, onDismiss = {}, initialSpaceId = mockSpace1.id)
        }
    }

    /**
     * Explore list with the filter window open (same data as the explore_list preview): empty, or [filled] in (tomorrow
     * morning, 3 people, hourly rooms up to a price) to show every section in use.
     */
    @Composable
    private fun ExploreWithFilters(filled: Boolean = false) {
        val spaces = listOf(mockSpace1, mockSpace2, mockSpace3)
        val bounds = com.example.ui.util.ExploreFilter.priceBounds(spaces.flatMap { com.example.ui.util.ExploreFilter.units(it) })
        val filter = if (!filled) com.example.ui.state.DiscoveryFilterState() else {
            val unit = bounds.keys.minByOrNull { it.ordinal }
            com.example.ui.state.DiscoveryFilterState(
                date = com.example.ui.util.IsoDate.addDays(com.example.ui.util.IsoDate.todayIso(), 1),
                shift = com.example.data.model.ShiftName.MORNING,
                people = 3,
                selectedStrategies = setOfNotNull(unit),
                priceRange = unit?.let { bounds[it] }?.let { it.start..(it.start + (it.endInclusive - it.start) / 2f) }
            )
        }
        DiscoveryScreenContent(
            spaces = spaces,
            filterState = filter,
            priceBoundsByFormula = bounds,
            savedSpaceIds = listOf(mockSpace1.id),
            isMapView = false,
            showFilterSheet = true,
            onSearchQueryChange = {},
            onToggleMapView = {},
            onSetFilterSheetVisible = {},
            onSelectCategories = {},
            onSelectDivisionTypes = {},
            onSelectStrategies = {},
            onPriceRangeChange = {},
            onToggleVerifiedOnly = {},
            onToggleSavedSpace = {},
            onResetFilters = {},
            onSelectSpace = { _, _ -> },
            onQuickWhatsApp = { _, _ -> }
        )
    }

    /** Both plan tiles + the explainer with Play-shaped offers (Play itself isn't reachable in a unit test). */
    @Composable
    private fun PremiumPlans() {
        val monthly = PlayOfferText.OfferSummary(
            offerId = "free-4-months", headline = "Free", headlinePeriod = "month", original = "$8.99",
            discountPercent = 100, introSpan = null, trialSpan = "4 months", recurring = "$8.99", recurringPeriod = "month",
            introPeriods = listOf("P1M" to 4)
        )
        val yearly = PlayOfferText.OfferSummary(
            offerId = "launch-50-first-year", headline = "$39.99", headlinePeriod = "year", original = "$79.99",
            discountPercent = 50, introSpan = "first year", trialSpan = null, recurring = "$79.99", recurringPeriod = "year",
            introPeriods = listOf("P1Y" to 1), headlinePerMonth = "≈ $3.33 / month"
        )
        Column(
            Modifier.fillMaxSize().proHostScreenBackground().padding(16.dp).readingWidth(),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Row(Modifier.height(IntrinsicSize.Min), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                PlanTile(PlayCatalog.PlanKind.MONTHLY, monthly, selected = false, isCurrent = false, savingsPercent = null,
                    modifier = Modifier.weight(1f), onClick = {})
                PlanTile(PlayCatalog.PlanKind.YEARLY, yearly, selected = true, isCurrent = false, savingsPercent = 26,
                    modifier = Modifier.weight(1f), onClick = {})
            }
            PlanExplainer(yearly, hasOffer = true)
        }
    }

    /** A host's history around the renders' date (8 Nov 2026): finished, unpaid and cancelled, in two places. */
    private fun pastBookings(): List<com.example.data.model.BookingRequest> {
        fun past(n: Int, name: String, usd: Double, paid: Boolean, cancelled: Boolean, second: Boolean, vararg slots: com.example.data.model.BookedSlot) =
            (if (second) mockBooking2 else mockBooking1).copy(
                id = "PAST-$n", practitionerName = name, totalAmountUsd = usd, paymentAcknowledgedByHost = paid, subdivisionName = null,
                status = if (cancelled) com.example.data.model.BookingRequestStatus.CANCELLED else com.example.data.model.BookingRequestStatus.ACCEPTED,
                cancelledByRole = if (cancelled) "SPECIALIST" else null, dateModel = 2, bookedSlots = slots.toList(),
                formula = mockBooking1.formula.copy(type = com.example.data.model.RentalFormulaType.SHIFT),
                selectedCalendarDates = slots.map { it.date }, startDate = slots.first().date
            )
        fun slot(date: String, key: String, from: Int, to: Int) = com.example.data.model.BookedSlot(date, key, from, to, key, 50.0)
        return listOf(
            mockBooking2, mockBooking1,
            past(1, "Dr. Layla Karam", 150.0, true, false, false, slot("2026-11-03", "MORNING", 8, 12), slot("2026-11-05", "MORNING", 8, 12), slot("2026-11-06", "MORNING", 8, 12)),
            past(2, "Dr. Tariq Mansour", 50.0, false, false, true, slot("2026-11-04", "NIGHT", 20, 26)),
            past(3, "Nour Haddad", 50.0, false, true, false, slot("2026-11-02", "EVENING", 16, 20)),
            past(4, "Dr. Layla Karam", 100.0, true, false, false, slot("2026-10-20", "MORNING", 8, 12), slot("2026-10-22", "MORNING", 8, 12)),
            past(5, "Rami Saade", 600.0, true, false, true, slot("2026-10-12", "EVENING", 16, 20))
        )
    }

    companion object {
        const val OUT_DIR = "build/design-shots"
        /** The app version the golden baseline (golden-v1058p) was rendered at. */
        const val GOLDEN_VERSION_NAME = "1.0.58"

        val SCREENS = listOf(
            "explore_list", "explore_map", "space_details", "saved", "my_rentals", "profile",
            "premium", "premium_plans", "premium_tiers", "whatsapp_number", "owner_hub", "manage_listing", "renting_requests", "renting_progress", "owner_analytics"
        )
        /** Sheets, dialogs and forms (captured with their windows). */
        val OVERLAYS = listOf(
            "splash", "auth_welcome", "auth_providers_signin", "auth_providers_create", "auth_email", "auth_password_signin",
            "auth_password_create", "auth_forgot", "auth_reset_sent", "registration", "registration_2", "registration_3",
            "profile_verify_email", "profile_details", "filters", "filters_2", "availability_sheet", "update_window", "house_rules", "past_bookings", "request_sent", "requirements",
            "requirements_host", "rebook", "edit_booking", "cancel_booking", "country_picker", "legal_documents", "notifications",
            "analytics_consent", "delete_account", "reject_request", "request_detail", "change_price",
            "listing_wizard_1", "listing_wizard_2", "listing_wizard_3", "listing_wizard_3_empty", "listing_division_sheet",
            "listing_division_sheet_2", "listing_edit", "listing_edit_2", "listing_verification", "location_prompt",
            "delete_listing", "share_menu", "change_price_slots", "change_price_new",
            "profile_host", "profile_ready_host", "profile_incentive", "profile_incentive_host", "incentive_sheet", "incentive_sheet_2"
        )
        /** Dialogs holding a text field: rendered on a manual clock (see capture()). */
        val FIELD_DIALOGS = setOf("cancel_booking", "country_picker", "reject_request")
        /** Overlays opened by tapping a control on their screen (string resources of the controls, in order). */
        val TAPS: Map<String, List<Tap>> = mapOf(
            "delete_account" to listOf(Tap.Res(R.string.delete_account)),
            // The list opens the request's sheet; Reject there asks for an optional reason.
            "reject_request" to listOf(Tap.Literal(mockBooking2.spaceTitle), Tap.Res(R.string.reject)),
            // Since 1.0.60 the wizard has two steps: Your place (its folded "More details" opened for _2), then Divisions.
            "listing_wizard_2" to listOf(Tap.Res(R.string.more_details)),
            "listing_wizard_3" to listOf(Tap.Res(R.string.next)),
            "listing_wizard_3_empty" to listOf(Tap.Res(R.string.next)),
            // Maximum capacity (owner, 21 Dec 2026): a room filled in with 3, and an older listing that still needs it.
            "listing_division_sheet_2" to listOf(Tap.Scroll(R.string.max_capacity_hint)),
            "listing_edit_2" to listOf(Tap.Scroll(R.string.max_capacity_hint)),
            "delete_listing" to listOf(Tap.Desc(R.string.delete_listing_2)),
            "share_menu" to listOf(Tap.Desc(R.string.share)),
            // The host's finished and cancelled bookings (owner, 2 Jan 2027).
            "past_bookings" to listOf(Tap.Tag("requests_filter_PAST")),
            // The host's rules, one line under the rooms (owner, 2 Jan 2027).
            "house_rules" to listOf(Tap.Scroll(R.string.rule_smoking_no)),
            "change_price_slots" to listOf(Tap.Literal(mockSpace1.title)),
            "change_price_new" to listOf(Tap.Literal(mockSpace1.title), Tap.Label("Morning")),
            // The incentive program card (owner, 1 Jan 2027) on both account types, its sheet and the card after the request.
            "profile_host" to listOf(Tap.Scroll(R.string.incentive_card_button)),
            "profile_incentive" to listOf(Tap.Scroll(R.string.incentive_pending_title)),
            "profile_incentive_host" to listOf(Tap.Scroll(R.string.incentive_pending_title)),
            "incentive_sheet_2" to listOf(Tap.Scroll(R.string.incentive_send))
        )
        val HOST_SCREENS = setOf(
            "past_bookings", "renting_requests", "owner_analytics", "manage_listing", "requirements_host", "reject_request",
            "request_detail", "change_price", "listing_wizard_1", "listing_wizard_2", "listing_wizard_3", "listing_wizard_3_empty",
            "listing_division_sheet", "listing_division_sheet_2", "listing_edit", "listing_edit_2", "listing_verification",
            "delete_listing", "change_price_slots", "change_price_new", "profile_host", "profile_ready_host", "profile_incentive_host"
        )
        /** Also rendered in Arabic in the dark look. */
        val TWO_LANGUAGES_DARK = setOf("house_rules", "past_bookings", "update_window")
        /** Smallest common phone (360 dp wide) at the largest text the app allows. */
        const val SMALL = "small"
        const val SMALL_WIDTH_DP = 360
        const val SMALL_SCALE = 390f / SMALL_WIDTH_DP
        const val BASE_DENSITY = 3f // xxhdpi, as in @Config
        val VARIANTS = listOf("light", "dark", SMALL, "rtl", "ar")

        /** Tablet variants (TabletScreenshotTest): an 11-inch tablet upright (tablet, tablet_ar) and on its side (tabletwide). */
        const val TABLET = "tablet"
        const val TABLET_AR = "tablet_ar"
        const val TABLET_WIDE = "tabletwide"
        const val TABLET_DENSITY = 2f // xhdpi, as in TabletScreenshotTest's @Config
        fun isTablet(variant: String) = variant.startsWith(TABLET)
        fun isDark(variant: String) = variant.startsWith("dark")
        fun isArabic(variant: String) = variant == "ar" || variant.endsWith("_ar")
        /** -PdesignTablet=true renders the tablet set only; otherwise the phone set only (the Parity Gate's). */
        val tabletRun: Boolean get() = System.getProperty("design.tablet") == "true"
        fun tabletParams(variants: List<String>): List<Array<Any>> =
            if (!tabletRun) emptyList()
            else if (TutorialData.enabled) TutorialData.SCREENS.flatMap { s -> variants.map { v -> arrayOf<Any>(s, v) } }
            else (SCREENS + OVERLAYS).flatMap { s -> variants.map { v -> arrayOf<Any>(s, v) } }
        /**
         * Overlays rendered on their own that size themselves on a tablet: Material sheets (at most 640 dp wide) and dialogs at the
         * platform's dialog width. Every other render must show a tablet layout (recordTabletLayout).
         */
        val SELF_SIZED_OVERLAYS = setOf(
            "splash", "request_sent", "requirements", "requirements_host", "rebook", "edit_booking", "cancel_booking", "country_picker",
            "legal_documents", "notifications", "analytics_consent", "update_window", "request_detail", "change_price", "change_price_slots",
            "change_price_new", "listing_division_sheet", "listing_division_sheet_2", "location_prompt", "incentive_sheet", "incentive_sheet_2"
        )
        /** Pages that are a tab (or open over one) and so sit beside the rail on a tablet: the role whose tabs show, and the tab. */
        val TABLET_TABS: Map<String, Pair<UserRole, com.example.ui.navigation.AppNavTab>> = mapOf(
            "store_1_explore" to (UserRole.SPECIALIST to com.example.ui.navigation.AppNavTab.SearchMap),
            "store_4_rentals" to (UserRole.SPECIALIST to com.example.ui.navigation.AppNavTab.ProfessionalRentals),
            "store_5_places" to (UserRole.PRO_HOST to com.example.ui.navigation.AppNavTab.ManageListings),
            "store_6_requests" to (UserRole.PRO_HOST to com.example.ui.navigation.AppNavTab.OwnerRentalRequests),
            "explore_list" to (UserRole.SPECIALIST to com.example.ui.navigation.AppNavTab.SearchMap),
            "explore_map" to (UserRole.SPECIALIST to com.example.ui.navigation.AppNavTab.SearchMap),
            "filters" to (UserRole.SPECIALIST to com.example.ui.navigation.AppNavTab.SearchMap),
            "filters_2" to (UserRole.SPECIALIST to com.example.ui.navigation.AppNavTab.SearchMap),
            "saved" to (UserRole.SPECIALIST to com.example.ui.navigation.AppNavTab.MyFavorites),
            "my_rentals" to (UserRole.SPECIALIST to com.example.ui.navigation.AppNavTab.ProfessionalRentals),
            "profile" to (UserRole.SPECIALIST to com.example.ui.navigation.AppNavTab.ProfessionalProfile),
            "profile_verify_email" to (UserRole.SPECIALIST to com.example.ui.navigation.AppNavTab.ProfessionalProfile),
            "delete_account" to (UserRole.SPECIALIST to com.example.ui.navigation.AppNavTab.ProfessionalProfile),
            "profile_incentive" to (UserRole.SPECIALIST to com.example.ui.navigation.AppNavTab.ProfessionalProfile),
            "profile_ready_host" to (UserRole.PRO_HOST to com.example.ui.navigation.AppNavTab.ProfessionalProfile),
            "profile_host" to (UserRole.PRO_HOST to com.example.ui.navigation.AppNavTab.ProfessionalProfile),
            "profile_incentive_host" to (UserRole.PRO_HOST to com.example.ui.navigation.AppNavTab.ProfessionalProfile),
            "owner_hub" to (UserRole.PRO_HOST to com.example.ui.navigation.AppNavTab.ManageListings),
            "delete_listing" to (UserRole.PRO_HOST to com.example.ui.navigation.AppNavTab.ManageListings)
        )

        @JvmStatic
        @ParameterizedRobolectricTestRunner.Parameters(name = "{0}_{1}")
        fun params(): List<Array<Any>> =
            if (tabletRun) emptyList()
            else if (TutorialData.enabled) TutorialData.SCREENS.flatMap { s -> TutorialData.VARIANTS.map { v -> arrayOf<Any>(s, v) } }
            else (SCREENS + OVERLAYS).flatMap { s -> (if (s in TWO_LANGUAGES_DARK) VARIANTS + "dark_ar" else VARIANTS).map { v -> arrayOf<Any>(s, v) } }
    }
}
