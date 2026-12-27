package com.example.design

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Celebration
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.Text
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.data.billing.PlayCatalog
import com.example.data.billing.PlayOfferText
import com.example.data.model.BookingRequest
import com.example.data.model.BookingRequestStatus
import com.example.data.model.FCMAlert
import com.example.data.model.SpaceListing
import com.example.data.model.UserRole
import com.example.hermeticRepository
import com.example.ui.components.Button
import com.example.ui.components.ChangePriceSheet
import com.example.ui.components.CreateListingDialog
import com.example.ui.components.DivisionSheet
import com.example.ui.components.ProHostDialog
import com.example.ui.components.ProHostDrawerSheet
import com.example.ui.components.ProHostSnackbarHost
import com.example.ui.components.RequirementsSheet
import com.example.ui.components.dialogs.DrawerDialogsHandler
import com.example.ui.components.drawer.SpecialistDrawerContent
import com.example.ui.components.proPrimaryButtonColors
import com.example.ui.preview.mockBooking1
import com.example.ui.preview.mockBooking2
import com.example.ui.preview.mockFormula3
import com.example.ui.preview.mockPlanId
import com.example.ui.preview.mockSpace1
import com.example.ui.preview.mockSpace2
import com.example.ui.preview.mockSpace3
import com.example.ui.screens.LoginAuthScreen
import com.example.ui.screens.ManageListingScreen
import com.example.ui.screens.OwnerAnalyticsScreen
import com.example.ui.screens.OwnerHubScreenContent
import com.example.ui.screens.OwnerRentalRequestsScreenContent
import com.example.ui.screens.OwnerRentingProgressScreenContent
import com.example.ui.screens.OwnerSubscriptionsScreen
import com.example.ui.screens.PlanTile
import com.example.ui.screens.SpecialistProfileScreen
import com.example.ui.theme.ProHostTheme
import com.example.ui.theme.proHostScreenBackground
import com.example.ui.util.UiMessages
import com.example.ui.viewmodel.AuthViewModel
import com.example.ui.viewmodel.ProHostViewModel
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking

/**
 * Renders for the Pro Host guide videos on YouTube (marketing/studio/projects/2026-12-10-youtube-pro-host-guide).
 * `-PdesignData=tutorial` makes DesignScreenshotTest render [SCREENS] in light English and Arabic with this neutral
 * sample data instead of the design set: no place names in titles, no plan prices, no offers. The golden design set
 * (no -PdesignData) never reads this file, so its list and pixels stay the same.
 */
object TutorialData {
    val enabled: Boolean get() = System.getProperty("design.data") == "tutorial"

    val VARIANTS = listOf("light", "ar")

    val SCREENS = listOf(
        // Video 1: sign-in to a published listing
        "auth_welcome", "auth_providers_create", "registration_2", "profile", "premium", "premium_tiles",
        "requirements_host", "pro_host_welcome", "owner_hub_empty", "listing_wizard_1", "listing_wizard_2",
        "listing_wizard_3_empty", "listing_division_sheet", "listing_wizard_3", "publish_success",
        // Video 2: requests, availability, price, progress, revenue
        "notifications", "drawer_host", "renting_requests", "request_detail", "accept_booking", "reject_request",
        "owner_hub", "manage_listing", "manage_availability", "listing_edit", "change_price", "change_price_slots",
        "change_price_new", "change_price_impact", "renting_progress", "owner_analytics", "owner_analytics_yield",
        // The agents' course: "Have a code?" on the Premium page
        "code_closed", "code_open", "code_typed", "code_wrong", "code_not_new", "code_locked", "code_retry", "code_paste_empty",
        "code_active", "code_linked",
        "more_profile", "more_profile_premium", "more_need_pin", "more_need_photo", "more_ready", "more_draft", "more_unlimited"
    )

    /** Rendered as a Specialist (before the upgrade); every other screen as the Pro Host. */
    private val SPECIALIST_SCREENS = setOf(
        "auth_welcome", "auth_providers_create", "registration_2", "profile", "premium", "premium_tiles", "requirements_host",
        "code_closed", "code_open", "code_typed", "code_wrong", "code_not_new", "code_locked", "code_retry", "code_paste_empty",
        "code_active", "code_linked", "more_profile", "more_profile_premium", "more_draft", "more_unlimited"
    )

    /** A text field in a dialog, or a Snackbar that a frame clock would dismiss: rendered on the manual clock. */
    val MANUAL_CLOCK = setOf("reject_request", "accept_booking", "publish_success")

    private fun applied(code: String) = listOf(
        DesignScreenshotTest.Tap.Res(R.string.agent_code_question), DesignScreenshotTest.Tap.Type(code),
        DesignScreenshotTest.Tap.Exact(R.string.agent_code_apply)
    )

    /** The sample listings and requests, in the variant's language (hosts type their own titles). */
    class Sample(private val ar: Boolean) {
        private fun t(en: String, arabic: String) = if (ar) arabic else en
        private fun neutral(space: SpaceListing, title: String, description: String) = space.copy(
            title = title, description = description, district = "", streetAddress = "", city = "",
            ownerName = t("Sample host", "مضيف تجريبي"), ownerEmail = "host@example.com", residentPractitioners = emptyList()
        )

        val space1 = neutral(mockSpace1, t("Dental Care Suite", "جناح طب الأسنان"),
            t("A bright treatment suite with a dental chair and sterilisation.", "جناح علاج مضوّا مع كرسي أسنان وتعقيم."))
        val space2 = neutral(mockSpace2, t("Physio Clinic", "عيادة العلاج الفيزيائي"),
            t("A quiet clinic for physiotherapy sessions.", "عيادة هادية لجلسات العلاج الفيزيائي."))
        val space3 = neutral(mockSpace3, t("Consultation Office", "مكتب استشارات"),
            t("Private office for consultations.", "مكتب خاص للاستشارات."))
        val spaces = listOf(space1, space2, space3)

        val accepted = mockBooking1.copy(
            spaceTitle = space1.title, spaceDistrict = "", ownerName = space1.ownerName,
            practitionerName = t("Dr. Layla Karam", "د. ليلى كرم"), practitionerEmail = "layla@example.com"
        )
        val pending = mockBooking2.copy(
            spaceTitle = space2.title, spaceDistrict = "", ownerName = space2.ownerName,
            practitionerName = t("Dr. Tariq Mansour", "د. طارق منصور"), practitionerEmail = "tariq@example.com"
        )
        val pendingHourly = mockBooking2.copy(
            id = "BK-103", spaceId = space1.id, spaceTitle = space1.title, spaceDistrict = "", ownerName = space1.ownerName,
            practitionerId = "DR-003", practitionerName = t("Dr. Nour Saleh", "د. نور صالح"), practitionerEmail = "nour@example.com",
            practitionerSpecialty = "Orthodontist", formula = mockFormula3, selectedDateTimeRange = "Mon, Wed (10:00 - 12:00)",
            totalAmountUsd = 320.0, status = BookingRequestStatus.PENDING
        )
        val bookings: List<BookingRequest> = listOf(pending, pendingHourly, accepted)

        /** The push a host gets for a new request (pushes are English only: functions/src/notifications). */
        val alert = FCMAlert(
            title = "New Booking Request",
            body = "${pending.practitionerName} requested \"${pending.spaceTitle}\" — ${pending.selectedDateTimeRange}",
            category = "BOOKING_REQUEST", targetTab = "owner_requests", bookingId = pending.id, spaceId = pending.spaceId
        )

        /** Controls tapped (or scrolled to) before the capture, as in DesignScreenshotTest.TAPS. */
        val taps: Map<String, List<DesignScreenshotTest.Tap>> = mapOf(
            "listing_wizard_2" to listOf(DesignScreenshotTest.Tap.Res(R.string.more_details)),
            "listing_wizard_3" to listOf(DesignScreenshotTest.Tap.Res(R.string.next)),
            "listing_wizard_3_empty" to listOf(DesignScreenshotTest.Tap.Res(R.string.next)),
            "request_detail" to listOf(DesignScreenshotTest.Tap.Literal(pending.practitionerName)),
            "reject_request" to listOf(DesignScreenshotTest.Tap.Literal(pending.practitionerName), DesignScreenshotTest.Tap.Res(R.string.reject)),
            "accept_booking" to listOf(DesignScreenshotTest.Tap.Literal(pending.practitionerName), DesignScreenshotTest.Tap.Exact(R.string.accept)),
            "manage_availability" to listOf(DesignScreenshotTest.Tap.Scroll(R.string.availability)),
            "owner_analytics_yield" to listOf(DesignScreenshotTest.Tap.Scroll(R.string.listings_yield)),
            "more_profile_premium" to listOf(DesignScreenshotTest.Tap.Scroll(R.string.browsing_and_booking_workspaces_is_free_pr)),
            "more_need_pin" to listOf(DesignScreenshotTest.Tap.Res(R.string.next)),
            "more_need_photo" to listOf(DesignScreenshotTest.Tap.Res(R.string.next)),
            "more_ready" to listOf(DesignScreenshotTest.Tap.Res(R.string.next)),
            "code_open" to listOf(DesignScreenshotTest.Tap.Res(R.string.agent_code_question)),
            "code_typed" to listOf(DesignScreenshotTest.Tap.Res(R.string.agent_code_question), DesignScreenshotTest.Tap.Type("RANA27")),
            "code_wrong" to applied("RANA2"),
            "code_not_new" to applied("RANA27"),
            "code_locked" to applied("RANA27"),
            "code_retry" to applied("RANA27"),
            "code_paste_empty" to listOf(DesignScreenshotTest.Tap.Res(R.string.agent_code_question), DesignScreenshotTest.Tap.Res(R.string.agent_code_paste)),
            "change_price_slots" to listOf(DesignScreenshotTest.Tap.LastLiteral(space1.title)),
            "change_price_new" to listOf(
                DesignScreenshotTest.Tap.LastLiteral(space1.title), DesignScreenshotTest.Tap.Exact(R.string.change), DesignScreenshotTest.Tap.Type("400")
            ),
            "change_price_impact" to listOf(
                DesignScreenshotTest.Tap.LastLiteral(space1.title), DesignScreenshotTest.Tap.Exact(R.string.change), DesignScreenshotTest.Tap.Type("400"),
                DesignScreenshotTest.Tap.Res(R.string.action_continue)
            )
        )
    }

    /** Hermetic view model (never production Firebase) holding the sample listings, requests and the request push. */
    fun viewModel(screen: String, sample: Sample): ProHostViewModel {
        val host = screen !in SPECIALIST_SCREENS
        val repository = hermeticRepository()
        repository.replaceSpacesForTest(if (host) sample.spaces else emptyList())
        runBlocking {
            repository.login(
                uid = if (host) "OWNER-01" else "uid-design", email = "host@example.com",
                verifiedRole = if (host) UserRole.PRO_HOST else UserRole.SPECIALIST
            )
        }
        if (screen.startsWith("more_")) repository._currentUser.value = repository._currentUser.value?.copy(displayCode = "U-7K3Q9P", fullName = "Karim Daher")
        if (host) {
            repository._bookingRequests.value = sample.bookings
            repository._fcmAlerts.value = listOf(sample.alert)
        }
        repository._hasLoadedBookingsOnce.value = true
        return ProHostViewModel(repository)
    }

    @Composable
    fun Screen(screen: String, vm: ProHostViewModel, sample: Sample) {
        ProHostTheme {
            val user by vm.currentUser.collectAsState()
            when (screen) {
                "auth_welcome" -> LoginAuthScreen(onLoginSuccess = {}, authViewModel = AuthViewModel(vm.repository))
                "auth_providers_create" -> LoginAuthScreen(onLoginSuccess = {}, authViewModel = AuthViewModel(vm.repository),
                    initialStepName = "PROVIDERS", initialIntentName = "CREATE")
                "registration_2" -> LoginAuthScreen(onLoginSuccess = {}, authViewModel = AuthViewModel(vm.repository),
                    initialStepName = "REG_PROFILE", initialFullName = "Maya Haddad", initialPhone = "71 234 567")
                "profile" -> SpecialistProfileScreen(viewModel = vm)
                "premium" -> OwnerSubscriptionsScreen(viewModel = vm)
                "premium_tiles" -> PlanTiles()
                "code_closed", "code_open", "code_typed", "code_wrong", "code_not_new", "code_locked", "code_retry", "code_paste_empty",
                "code_active", "code_linked", "more_draft", "more_unlimited" -> CodeOnPremium(screen)
                "more_profile", "more_profile_premium" -> SpecialistProfileScreen(viewModel = vm)
                "more_need_pin", "more_need_photo", "more_ready" -> CreateListingDialog(
                    currentUser = user, onDismiss = {}, onListingCreated = {},
                    existingDraft = sample.space1.copy(
                        capacity = 2, locationPinned = screen != "more_need_pin",
                        imageUrls = if (screen == "more_need_photo") emptyList() else sample.space1.imageUrls
                    )
                )
                "requirements_host" -> user?.let { RequirementsSheet(user = it, viewModel = vm, onDismiss = {}, onReady = {}, requireAddress = true) }
                "pro_host_welcome" -> {
                    Hub(sample, listOf())
                    ProHostWelcome()
                }
                "owner_hub_empty" -> Hub(sample, listOf())
                "listing_wizard_1" -> CreateListingDialog(currentUser = user, onDismiss = {}, onListingCreated = {})
                "listing_wizard_2", "listing_wizard_3" ->
                    CreateListingDialog(currentUser = user, onDismiss = {}, onListingCreated = {}, existingDraft = sample.space1)
                "listing_wizard_3_empty" -> CreateListingDialog(
                    currentUser = user, onDismiss = {}, onListingCreated = {},
                    existingDraft = sample.space1.copy(subdivisions = emptyList(), pricing = com.example.data.model.RentalPricingConfig.default())
                )
                "listing_division_sheet" -> DivisionSheet(
                    spaceId = sample.space1.id, initial = null, onSave = {}, onDismiss = {},
                    operatingDays = listOf("Mon", "Tue", "Wed", "Thu", "Fri"), openingHour = "08:00", closingHour = "20:00"
                )
                "publish_success" -> Box(Modifier.fillMaxSize()) {
                    Hub(sample, listOf(sample.space1))
                    ProHostSnackbarHost(Modifier.align(Alignment.BottomCenter).padding(bottom = 96.dp))
                    val published = stringResource(R.string.workspace_listing_published_successfully)
                    LaunchedEffect(Unit) {
                        delay(100) // after the host has started collecting
                        UiMessages.show(published)
                    }
                }
                "notifications" -> DrawerDialogsHandler(dialogId = "fcm_alerts", viewModel = vm, onDismiss = {})
                "drawer_host" -> ModalNavigationDrawer(
                    drawerState = rememberDrawerState(DrawerValue.Open),
                    drawerContent = {
                        ProHostDrawerSheet {
                            SpecialistDrawerContent(
                                currentUser = user, currentRole = UserRole.PRO_HOST, pendingRequestsCount = 2,
                                activeProHostTabId = null, activeMainTabId = "manage_listings",
                                onTabSelected = {}, onDrawerAction = {}, onSignOut = {}
                            )
                        }
                    }
                ) { Hub(sample, sample.spaces.take(2)) }
                "renting_requests", "request_detail", "accept_booking", "reject_request" ->
                    OwnerRentalRequestsScreenContent(incomingRequests = sample.bookings, spaces = sample.spaces, viewModel = vm)
                "owner_hub" -> Hub(sample, sample.spaces.take(2))
                "manage_listing", "manage_availability" -> ManageListingScreen(space = sample.space1, viewModel = vm, onBack = {})
                "listing_edit" -> CreateListingDialog(
                    currentUser = user, onDismiss = {}, onListingCreated = {}, existingDraft = sample.space1, onListingUpdated = {}
                )
                // over the Manage page, where hosts open it
                "change_price", "change_price_slots", "change_price_new", "change_price_impact" -> Box {
                    ManageListingScreen(space = sample.space1, viewModel = vm, onBack = {})
                    ChangePriceSheet(viewModel = vm, onDismiss = {}, initialSpaceId = sample.space1.id)
                }
                "renting_progress" -> OwnerRentingProgressScreenContent(
                    ownerSpaces = sample.spaces.take(2), activeBookings = listOf(sample.accepted), currentPlanId = mockPlanId,
                    ownerPackageExpiryMillis = System.currentTimeMillis() + 120 * 86400000L,
                    onWhatsAppPractitioner = {}, onSendPaymentReminder = {}
                )
                "owner_analytics", "owner_analytics_yield" -> OwnerAnalyticsScreen(viewModel = vm)
            }
        }
    }

    @Composable
    private fun Hub(sample: Sample, spaces: List<SpaceListing>) {
        OwnerHubScreenContent(
            ownerSpaces = spaces,
            allBookingRequests = sample.bookings.filter { b -> spaces.any { it.id == b.spaceId } },
            currentPlanId = mockPlanId,
            ownerPackageExpiryMillis = System.currentTimeMillis() + 120 * 86400000L,
            onSelectSpace = {},
            onManageSpace = {},
            onOpenRenewal = {},
            onOpenCreateListing = {},
            onOpenPackageSelection = {}
        )
    }

    /** The dialog ProHostNavGraph shows once the server grants the Pro Host role (same component, strings and button). */
    @Composable
    private fun ProHostWelcome() {
        ProHostDialog(
            onDismissRequest = {},
            icon = { Icon(Icons.Default.Celebration, contentDescription = null, tint = MaterialTheme.colorScheme.primary) },
            title = { Text(stringResource(R.string.you_re_now_a_pro_host)) },
            text = {
                Text(
                    stringResource(R.string.your_package_is_active_publish_a_workspace) +
                        stringResource(R.string.requests_and_track_your_rentals_all_from_t)
                )
            },
            confirmButton = {
                Button(onClick = {}, colors = proPrimaryButtonColors()) { Text(stringResource(R.string.let_s_go)) }
            }
        )
    }

    /** The Premium page's own parts, one under the other: the two plans, "Have a code?" and the tiles, with today's store prices. */
    @Composable
    private fun CodeOnPremium(screen: String) {
        val active = screen == "code_active" || screen == "code_linked" || screen == "more_draft"
        val unlimited = screen == "more_unlimited"
        val answer = when (screen) {
            "code_not_new" -> stringResource(R.string.agent_code_not_new)
            "code_locked" -> stringResource(R.string.agent_code_locked)
            "code_retry" -> stringResource(R.string.agent_code_try_again)
            else -> null
        }
        fun plan(regular: String, first: String, percent: Int, period: String, unit: String) = PlayOfferText.OfferSummary(
            offerId = if (active) "agent-code" else null, headline = if (active) first else regular, headlinePeriod = period,
            original = if (active) regular else null, discountPercent = if (active) percent else null,
            introSpan = if (active) "first $period" else null, trialSpan = null, recurring = regular, recurringPeriod = period,
            introPeriods = if (active) listOf(unit to 1) else emptyList()
        )
        Column(
            Modifier.fillMaxSize().proHostScreenBackground().padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            if (screen == "more_draft") com.example.ui.components.ProHostAlertBanner(
                message = stringResource(R.string.you_have_a_saved_draft_waiting_on_a_subscr), severity = com.example.ui.components.ProHostAlertSeverity.INFO
            )
            com.example.ui.screens.PlanTierSwitch(
                selected = if (unlimited) PlayCatalog.PlanTier.UNLIMITED else PlayCatalog.PlanTier.SINGLE,
                monthlyPrice = { if (it == PlayCatalog.PlanTier.SINGLE) "$8.99" else "$17.99" }, currentTier = null, onSelect = {}
            )
            com.example.ui.components.AgentCodeCard(
                state = com.example.data.sales.AgentCodeState(
                    code = if (active) "RANA27" else null, label = if (active) "Rana" else "", eligible = active, locked = screen == "code_linked"
                ),
                discountShown = active, onApply = { _, done -> if (screen != "code_typed") done(answer) }, onPaste = { null }
            )
            Row(Modifier.height(IntrinsicSize.Min), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                PlanTile(PlayCatalog.PlanKind.MONTHLY, plan(if (unlimited) "$17.99" else "$8.99", "$4.50", 50, "month", "P1M"), selected = true, isCurrent = false,
                    savingsPercent = null, modifier = Modifier.weight(1f), onClick = {})
                PlanTile(PlayCatalog.PlanKind.YEARLY, plan(if (unlimited) "$159.99" else "$89.99", "$71.99", 20, "year", "P1Y"), selected = false, isCurrent = false,
                    savingsPercent = null, modifier = Modifier.weight(1f), onClick = {})
            }
            if (active) com.example.ui.screens.PlanExplainer(plan("$8.99", "$4.50", 50, "month", "P1M"), hasOffer = true)
        }
    }

    /** Monthly and Yearly tiles with no price (the video says Google Play shows it) and no offer. */
    @Composable
    private fun PlanTiles() {
        fun noPrice(period: String) = PlayOfferText.OfferSummary(
            offerId = null, headline = "—", headlinePeriod = period, original = null, discountPercent = null,
            introSpan = null, trialSpan = null, recurring = "—", recurringPeriod = period, introPeriods = emptyList()
        )
        Column(
            Modifier.fillMaxSize().proHostScreenBackground().padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Row(Modifier.height(IntrinsicSize.Min), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                PlanTile(PlayCatalog.PlanKind.MONTHLY, noPrice("month"), selected = false, isCurrent = false, savingsPercent = null,
                    modifier = Modifier.weight(1f), onClick = {})
                PlanTile(PlayCatalog.PlanKind.YEARLY, noPrice("year"), selected = true, isCurrent = false, savingsPercent = null,
                    modifier = Modifier.weight(1f), onClick = {})
            }
        }
    }
}
