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

    /** This branch only (claude/store-pictures): the pages of the Google Play pictures. */
    val SCREENS = listOf("store_1_explore", "store_2_place", "store_3_times", "store_4_rentals", "store_5_places", "store_6_requests", "store_7_manage", "store_8_numbers")

    /** Rendered as a Specialist (before the upgrade); every other screen as the Pro Host. */
    private val SPECIALIST_SCREENS = setOf(
        "auth_welcome", "auth_providers_create", "registration_2", "profile", "premium", "premium_tiles", "requirements_host",
        "store_1_explore", "store_2_place", "store_3_times", "store_4_rentals"
    )

    /** A text field in a dialog, or a Snackbar that a frame clock would dismiss: rendered on the manual clock. */
    val MANUAL_CLOCK = setOf("reject_request", "accept_booking", "publish_success")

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

        // --- store pictures: made-up places and people, the website's own photos (public/img, read from design.photoDir) ---
        private val days = listOf("Mon", "Tue", "Wed", "Thu", "Fri", "Sat")
        private fun photo(name: String) = "https://images.unsplash.com/$name"
        private fun price(type: com.example.data.model.RentalStrategyType, usd: Double) = com.example.ui.util.QuickPrice.apply(
            com.example.data.model.RentalPricingConfig(type), usd, days, "08:00", "20:00",
            java.time.LocalDate.now().let { kotlinx.datetime.LocalDate(it.year, it.monthValue, it.dayOfMonth) })
        private fun room(n: Int, name: String, type: com.example.data.model.Level2Type, img: String, strategy: com.example.data.model.RentalStrategyType, usd: Double, fits: Int) =
            com.example.data.model.Subdivision(id = "R$n", name = name, type = type, imageUrls = listOf(photo(img)),
                amenities = listOf("High-Speed Wi-Fi", "Natural Lighting"), pricing = price(strategy, usd), capacity = fits)
        private fun place(id: String, title: String, type: com.example.data.model.SpaceType, area: String, verified: Boolean, owner: String, rooms: List<com.example.data.model.Subdivision>) =
            mockSpace1.copy(
                id = id, title = title, description = "", spaceType = type, district = area, city = t("Beirut", "بيروت"), cityEn = "Beirut", country = t("Lebanon", "لبنان"),
                streetAddress = "", floorInfo = "", isShared = false, complementarySpecialties = emptyList(), residentPractitioners = emptyList(), equipment = emptyList(),
                essentialFacilities = listOf("High-Speed Fiber Wi-Fi", "Client Accessibility / Elevator"), pricing = rooms.first().pricing, subdivisions = rooms,
                schedule = com.example.data.model.SpaceOperatingSchedule(openingHour = "08:00", closingHour = "20:00", operatingDays = days),
                ownerId = owner, ownerName = if (owner == "OWNER-01") t("Maya Haddad", "مايا حداد") else t("Rami Khalil", "رامي خليل"), ownerEmail = "host@example.com", ownerPhone = "+96170000001",
                isVerified = verified, imageUrls = rooms.flatMap { it.imageUrls }
            )
        private val shift = com.example.data.model.RentalStrategyType.SHIFT_BASED
        private val hourly = com.example.data.model.RentalStrategyType.HOURLY
        val clinic = place("ST-1", t("Bright Clinic Rooms", "غرف عيادة مضيئة"), com.example.data.model.SpaceType.POLYCLINIC, t("Hamra", "الحمرا"), true, "OWNER-01", listOf(
            room(1, t("Consultation room", "غرفة استشارات"), com.example.data.model.Level2Type.OFFICE, "clinic", shift, 35.0, 4),
            room(2, t("Examination room", "غرفة فحص"), com.example.data.model.Level2Type.ROOMS, "medical", hourly, 15.0, 3)))
        val therapy = place("ST-2", t("Quiet Therapy Rooms", "غرف علاج هادئة"), com.example.data.model.SpaceType.CENTER, t("Achrafieh", "الأشرفية"), true, "OWNER-01", listOf(
            room(3, t("Therapy room", "غرفة علاج"), com.example.data.model.Level2Type.ROOMS, "therapy", hourly, 18.0, 3)))
        val offices = place("ST-3", t("Garden Offices", "مكاتب الحديقة"), com.example.data.model.SpaceType.COWORKING_SPACE, t("Badaro", "بدارو"), false, "OWNER-02", listOf(
            room(4, t("Meeting room", "قاعة اجتماعات"), com.example.data.model.Level2Type.CONFERENCE_ROOM, "meeting", hourly, 25.0, 10)))
        val store = listOf(clinic, therapy, offices)

        private fun inDays(n: Long) = java.time.LocalDate.now().plusDays(n).toString()
        private fun stay(id: String, p: SpaceListing, r: Int, who: String, name: String, inDays: Long, from: String, to: String, usd: Double, status: BookingRequestStatus) = mockBooking1.copy(
            id = id, spaceId = p.id, spaceTitle = p.title, spaceDistrict = p.district, ownerId = p.ownerId, ownerName = p.ownerName, ownerPhone = p.ownerPhone,
            practitionerId = who, practitionerName = name, practitionerEmail = "member@example.com", practitionerPhone = "+96170000002", practitionerSpecialty = t("Psychologist", "معالج نفسي"),
            formula = com.example.data.model.RentalFormula(
                type = if (p.subdivisions[r].pricing.strategyType == hourly) com.example.data.model.RentalFormulaType.HOURLY else com.example.data.model.RentalFormulaType.SHIFT,
                rateUsd = usd, scheduleDescription = "", startHour = from, endHour = to, daysOfWeek = emptyList()),
            startDate = inDays(inDays), selectedCalendarDates = listOf(inDays(inDays)), selectedStartHour = from, selectedEndHour = to,
            selectedDateTimeRange = "${inDays(inDays)} ($from - $to)", durationMonths = 1, totalAmountUsd = usd, status = status,
            subdivisionId = p.subdivisions[r].id, subdivisionName = p.subdivisions[r].name
        )
        private val karim = t("Karim Saleh", "كريم صالح")
        private val lina = t("Lina Nassar", "لينا نصار")
        val stays = listOf(
            stay("BK-1", therapy, 0, "uid-design", karim, 6, "10:00", "12:00", 36.0, BookingRequestStatus.ACCEPTED),
            stay("BK-2", clinic, 0, "uid-design", karim, 9, "08:00", "12:00", 35.0, BookingRequestStatus.ACCEPTED),
            stay("BK-3", clinic, 1, "DR-9", lina, 12, "14:00", "16:00", 30.0, BookingRequestStatus.PENDING),
            stay("BK-4", therapy, 0, "DR-9", lina, 15, "16:00", "18:00", 36.0, BookingRequestStatus.PENDING)
        ) + listOf(2L to "08:00", 2L to "16:00", 3L to "12:00", 4L to "08:00", 5L to "16:00").mapIndexed { i, (day, from) -> // the host's week, partly booked
            stay("BK-1$i", clinic, 0, "DR-1$i", if (i % 2 == 0) lina else karim, day, from, if (from == "08:00") "12:00" else if (from == "12:00") "16:00" else "20:00", 35.0, BookingRequestStatus.ACCEPTED)
        } + listOf(2L to "09:00", 4L to "14:00", 5L to "10:00").mapIndexed { i, (day, from) ->
            stay("BK-2$i", clinic, 1, "DR-2$i", if (i % 2 == 0) karim else lina, day, from, "${from.take(2).toInt() + 3}:00", 45.0, BookingRequestStatus.ACCEPTED)
        }

        /** Controls tapped (or scrolled to) before the capture, as in DesignScreenshotTest.TAPS. */
        val taps: Map<String, List<DesignScreenshotTest.Tap>> = mapOf(
            "store_3_times" to listOf(DesignScreenshotTest.Tap.Desc(R.string.next_month), DesignScreenshotTest.Tap.Literal("16"), DesignScreenshotTest.Tap.Label("Morning"), DesignScreenshotTest.Tap.Scroll(R.string.request_these_dates)),
            "listing_wizard_2" to listOf(DesignScreenshotTest.Tap.Res(R.string.more_details)),
            "listing_wizard_3" to listOf(DesignScreenshotTest.Tap.Res(R.string.next)),
            "listing_wizard_3_empty" to listOf(DesignScreenshotTest.Tap.Res(R.string.next)),
            "request_detail" to listOf(DesignScreenshotTest.Tap.Literal(pending.practitionerName)),
            "reject_request" to listOf(DesignScreenshotTest.Tap.Literal(pending.practitionerName), DesignScreenshotTest.Tap.Res(R.string.reject)),
            "accept_booking" to listOf(DesignScreenshotTest.Tap.Literal(pending.practitionerName), DesignScreenshotTest.Tap.Exact(R.string.accept)),
            "manage_availability" to listOf(DesignScreenshotTest.Tap.Scroll(R.string.availability)),
            "owner_analytics_yield" to listOf(DesignScreenshotTest.Tap.Scroll(R.string.listings_yield)),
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
        if (screen.startsWith("store_")) {
            repository.replaceSpacesForTest(sample.store)
            runBlocking {
                repository.login(uid = if (host) "OWNER-01" else "uid-design", email = "member@example.com", verifiedRole = if (host) UserRole.PRO_HOST else UserRole.SPECIALIST)
                repository.toggleSavedSpace(sample.therapy.id)
            }
            repository._bookingRequests.value = if (host) sample.stays else sample.stays.take(2)
            repository._hasLoadedBookingsOnce.value = true
            return ProHostViewModel(repository)
        }
        repository.replaceSpacesForTest(if (host) sample.spaces else emptyList())
        runBlocking {
            repository.login(
                uid = if (host) "OWNER-01" else "uid-design", email = "host@example.com",
                verifiedRole = if (host) UserRole.PRO_HOST else UserRole.SPECIALIST
            )
        }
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
                "store_1_explore" -> Shell(UserRole.SPECIALIST, com.example.ui.navigation.AppNavTab.SearchMap, null) {
                    com.example.ui.screens.DiscoveryScreenContent(
                        spaces = sample.store, filterState = com.example.ui.state.DiscoveryFilterState(), savedSpaceIds = listOf(sample.therapy.id),
                        isMapView = false, showFilterSheet = false, onSearchQueryChange = {}, onToggleMapView = {}, onSetFilterSheetVisible = {}, onSelectCategories = {},
                        onSelectDivisionTypes = {}, onSelectStrategies = {}, onPriceRangeChange = {}, onToggleVerifiedOnly = {}, onToggleSavedSpace = {}, onResetFilters = {},
                        onSelectSpace = { _, _ -> }, onQuickWhatsApp = { _, _ -> }, showBrand = true
                    )
                }
                "store_2_place", "store_3_times" -> Shell(null, null, null) {
                    com.example.ui.screens.SpaceDetailsScreenContent(
                        space = sample.clinic, viewModel = vm, acceptedBookings = emptyList(), myRequestsForThisSpace = emptyList(), currentUserRole = UserRole.SPECIALIST,
                        onWhatsAppClick = {}, onShareClick = {}, openAvailability = screen == "store_3_times", onBack = {}
                    )
                }
                "store_4_rentals" -> Shell(UserRole.SPECIALIST, com.example.ui.navigation.AppNavTab.ProfessionalRentals, stringResource(R.string.push_action_my_rentals)) {
                    com.example.ui.screens.MyBookingsScreen(viewModel = vm, onNavigateToDiscovery = {}, onSelectSpace = {})
                }
                "store_5_places" -> Shell(UserRole.PRO_HOST, com.example.ui.navigation.AppNavTab.ManageListings, stringResource(R.string.my_listings)) {
                    OwnerHubScreenContent(
                        ownerSpaces = sample.store.take(2), allBookingRequests = sample.stays, currentPlanId = mockPlanId,
                        ownerPackageExpiryMillis = System.currentTimeMillis() + 240 * 86400000L, onSelectSpace = {}, onManageSpace = {}, onOpenRenewal = {}, onOpenCreateListing = {}, onOpenPackageSelection = {}
                    )
                }
                "store_6_requests" -> Shell(UserRole.PRO_HOST, com.example.ui.navigation.AppNavTab.OwnerRentalRequests, stringResource(R.string.renting_requests)) {
                    OwnerRentalRequestsScreenContent(incomingRequests = sample.stays, spaces = sample.store, viewModel = vm)
                }
                "store_7_manage" -> Shell(null, null, null) { ManageListingScreen(space = sample.clinic, viewModel = vm, onBack = {}) }
                "store_8_numbers" -> Shell(UserRole.PRO_HOST, null, null) { OwnerAnalyticsScreen(viewModel = vm) }
                "auth_welcome" -> LoginAuthScreen(onLoginSuccess = {}, authViewModel = AuthViewModel(vm.repository))
                "auth_providers_create" -> LoginAuthScreen(onLoginSuccess = {}, authViewModel = AuthViewModel(vm.repository),
                    initialStepName = "PROVIDERS", initialIntentName = "CREATE")
                "registration_2" -> LoginAuthScreen(onLoginSuccess = {}, authViewModel = AuthViewModel(vm.repository),
                    initialStepName = "REG_PROFILE", initialFullName = "Maya Haddad", initialPhone = "71 234 567")
                "profile" -> SpecialistProfileScreen(viewModel = vm)
                "premium" -> OwnerSubscriptionsScreen(viewModel = vm)
                "premium_tiles" -> PlanTiles()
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

    /** The app's own frame around a page: room for the status bar, the top bar and, on a phone, the bottom tabs. */
    @Composable
    private fun Shell(role: UserRole?, tab: com.example.ui.navigation.AppNavTab?, title: String?, content: @Composable () -> Unit) {
        val phone = androidx.compose.ui.platform.LocalConfiguration.current.screenWidthDp < 600
        Box(Modifier.fillMaxSize().proHostScreenBackground().padding(bottom = if (phone) 38.dp else 0.dp)) {
            Column(Modifier.fillMaxSize()) {
                androidx.compose.foundation.layout.Spacer(Modifier.height(32.dp))
                if (title != null && role != null) com.example.ui.components.ProHostTopAppBar(
                    currentRole = role, unreadAlertCount = if (role == UserRole.PRO_HOST) 2 else 0, onMenuClick = {}, onAlertsClick = {}, pageTitle = title, showMenu = role == UserRole.PRO_HOST
                )
                Box(Modifier.weight(1f)) { content() }
            }
            if (phone && role != null && tab != null) com.example.ui.components.ProHostBottomNavBar(
                tabs = com.example.ui.navigation.bottomTabsFor(role), activeTabId = tab.id, onTabSelected = {}, highlightWithSecondary = role == UserRole.PRO_HOST,
                modifier = Modifier.align(Alignment.BottomCenter), onExpandChange = {}
            )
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
