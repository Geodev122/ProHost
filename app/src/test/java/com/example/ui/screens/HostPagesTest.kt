package com.example.ui.screens

import android.content.res.Configuration
import androidx.activity.ComponentActivity
import androidx.compose.runtime.Composable
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTextReplacement
import androidx.lifecycle.viewModelScope
import com.example.FakeFunctionsClient
import com.example.TEST_FORMULA
import com.example.data.billing.OfferChoice
import com.example.data.billing.PlayCatalog
import com.example.data.billing.PlayOffer
import com.example.data.billing.PlayOfferText
import com.example.data.billing.PlayProduct
import com.example.data.firestore.FirestoreService
import com.example.data.gateway.FirestoreGateway
import com.example.data.model.BookingRequest
import com.example.data.model.BookingRequestStatus
import com.example.data.model.UserRole
import com.example.data.repository.ProHostRepository
import com.example.data.repository.RepositoryDefaults
import com.example.ui.theme.ProHostTheme
import com.example.ui.util.UiText
import com.example.ui.util.sharedText
import com.example.ui.viewmodel.AppBilling
import com.example.ui.viewmodel.BillingDefaults
import com.example.ui.viewmodel.ProHostViewModel
import com.example.ui.viewmodel.PurchaseHost
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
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
import java.util.Locale
import kotlinx.coroutines.cancel

/** The host's Premium, Requests and Progress pages as they read: who can buy, what a switch says, the tabs in Arabic, finished rentals. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "w600dp-h2600dp-xhdpi")
class HostPagesTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private fun plan(id: String, price: String, micros: Long, period: String) =
        PlayOffer(basePlanId = id, offerId = null, offerTags = emptyList(), offerToken = id, phases = listOf(PlayOfferText.Phase(micros, "USD", price, period, 0)))

    /** The store as the page sees it, with both tiers on sale and no purchase on this phone. */
    private inner class FakeStore : AppBilling {
        val launched = mutableListOf<String>()
        val managed = mutableListOf<String?>()
        override val playProducts = MutableStateFlow(
            listOf(
                PlayProduct(PlayCatalog.PRODUCT_ID, "", listOf(plan("pro-monthly1", "$18", 18_000_000, "P1M"), plan("pro-yearly", "$160", 160_000_000, "P1Y"))),
                PlayProduct(PlayCatalog.SINGLE_PRODUCT_ID, "", listOf(plan("single-monthly", "$9", 9_000_000, "P1M"), plan("single-yearly", "$90", 90_000_000, "P1Y")))
            )
        )
        override val playBillingConnected = MutableStateFlow(true)
        override val billingInfo = MutableStateFlow<String?>(null)
        override val billingSuccess = MutableStateFlow<String?>(null)
        override fun endConnection() {}
        override fun launchSubscription(host: PurchaseHost, basePlanId: String, offerChoice: OfferChoice) { launched += basePlanId }
        override fun openManageSubscriptions(host: PurchaseHost, productId: String?) { managed += productId }
    }

    private val store = FakeStore()
    private val billingBefore = BillingDefaults.create
    private val functionsBefore = RepositoryDefaults.functions
    private var profile: Map<String, Any> = emptyMap()
    private val gateway = object : FirestoreGateway by FirestoreService.localOnly() {
        override suspend fun getUserProfile(userId: String): Map<String, Any>? = profile
    }

    @Before fun setUp() {
        BillingDefaults.create = { _, _, _, _ -> store }
        RepositoryDefaults.functions = { FakeFunctionsClient() }
    }

    private val opened = mutableListOf<ProHostViewModel>()

    @After fun tearDown() {
        // A view model left running would answer for the next test (PendingAgentCode is one per process).
        opened.forEach { it.viewModelScope.cancel() }
        BillingDefaults.create = billingBefore
        RepositoryDefaults.functions = functionsBefore
    }

    private fun signedIn(vararg fields: Pair<String, Any>): ProHostViewModel {
        profile = mapOf("fullName" to "Host", "email" to "host@example.com") + fields
        val repository = ProHostRepository(gateway, FakeFunctionsClient())
        runBlocking { repository.login(uid = "host", email = "host@example.com", verifiedRole = UserRole.PRO_HOST) }
        return ProHostViewModel(repository).also { opened += it }
    }

    private fun show(language: String = "en", content: @Composable () -> Unit) {
        if (language == "ar") compose.runOnUiThread {
            val res = compose.activity.resources
            val config = Configuration(res.configuration).apply { setLocale(Locale("ar")); setLayoutDirection(Locale("ar")) }
            @Suppress("DEPRECATION")
            res.updateConfiguration(config, res.displayMetrics)
            UiText.init(res, res)
        } else UiText.init(compose.activity.resources)
        compose.setContent { ProHostTheme { content() } }
        compose.waitForIdle()
    }

    private fun press(text: String) {
        compose.onAllNodes(hasText(text, substring = true) and hasClickAction()).onLast().performSemanticsAction(SemanticsActions.OnClick)
        compose.waitForIdle()
    }

    private fun isShown(text: String): Boolean {
        compose.waitForIdle()
        return compose.onAllNodes(hasText(text, substring = true), useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty()
    }

    private val inAMonth get() = System.currentTimeMillis() + 30L * 86_400_000L

    @Test fun `a plan of the other store is managed there, never sold here`() {
        val vm = signedIn("ownerPackageId" to "prohost.single.monthly", "entitlementSource" to "app_store", "ownerPackageExpiryMillis" to inAMonth)
        show { OwnerSubscriptionsScreen(vm) }
        assertTrue(isShown("bought in a different app store"))
        assertFalse(isShown("Switch to"))
        press("Manage subscription")
        assertEquals(emptyList<String>(), store.launched)
        assertEquals(listOf<String?>(PlayCatalog.SINGLE_PRODUCT_ID), store.managed)
    }

    @Test fun `a plan on hold is fixed in its store, never bought a second time`() {
        val vm = signedIn("entitlementSource" to "google_play", "billingStatus" to "ON_HOLD")
        show { OwnerSubscriptionsScreen(vm) }
        assertTrue(isShown("would be a second payment"))
        assertFalse(isShown("Subscribe ·"))
        press("Manage subscription")
        assertEquals(emptyList<String>(), store.launched)
        assertEquals(1, store.managed.size)
    }

    @Test fun `a host whose plan ended subscribes again`() {
        val vm = signedIn("entitlementSource" to "google_play", "billingStatus" to "EXPIRED")
        show { OwnerSubscriptionsScreen(vm) }
        assertTrue(isShown("Subscribe · Yearly"))
        assertFalse(isShown("Switch to"))
    }

    @Test fun `what hosting needs is asked before the store opens, and nothing is bought without it`() {
        val vm = signedIn("phone" to "+96170000001", "country" to "Lebanon", "city" to "Beirut")
        show { OwnerSubscriptionsScreen(vm) }
        press("Subscribe ·")
        assertTrue("the photo is asked for", isShown("Add a photo"))
        assertEquals(emptyList<String>(), store.launched)
    }

    @Test fun `the country and city are asked once, saved, and the store opens with the plan that was chosen`() {
        val vm = signedIn("phone" to "+96170000001", "profilePictureUrl" to "https://example.com/p.jpg")
        show { OwnerSubscriptionsScreen(vm) }
        press("Subscribe ·")
        assertTrue("the place is asked for", isShown(sharedText("country_and_city")))
        assertFalse("the photo is there already", isShown("Add a photo"))
        compose.onAllNodes(hasText("City") and hasSetTextAction()).onLast().performTextReplacement("Zahle")
        press(sharedText("save_address"))
        repeat(10) { Thread.sleep(40); compose.waitForIdle() }
        assertEquals("Zahle", vm.currentUser.value?.city)
        assertEquals("Lebanon", vm.currentUser.value?.country)
        assertEquals(1, store.launched.size)
    }

    @Test fun `the terms open from under the buy button`() {
        val vm = signedIn("phone" to "+96170000001")
        show { OwnerSubscriptionsScreen(vm) }
        press(sharedText("terms_privacy"))
        assertTrue(isShown(com.example.legal.LegalContent.termsOfUse.shortDescription))
    }

    /** Google Play's own answer, through the app's billing code, when the person closes its payment sheet. */
    @Test fun `backing out of the payment is said calmly, never as a failure or a success`() {
        UiText.init(compose.activity.resources)
        val scope = kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.Dispatchers.Main.immediate + kotlinx.coroutines.Job())
        val manager = com.example.data.billing.PlayBillingManager(compose.activity, scope)
        val said = mutableListOf<com.example.data.billing.PlayBillingManager.BillingMessage>()
        var bought = 0
        scope.launch { manager.billingMessages.collect { said += it } }
        scope.launch { manager.purchaseEvents.collect { bought++ } }
        fun answer(code: Int) = manager.onPurchasesUpdated(com.android.billingclient.api.BillingResult.newBuilder().setResponseCode(code).build(), null)
        answer(com.android.billingclient.api.BillingClient.BillingResponseCode.USER_CANCELED)
        org.robolectric.shadows.ShadowLooper.idleMainLooper()
        assertEquals(listOf(false), said.map { it.isError })
        assertEquals(sharedText("play_purchase_canceled"), said.single().text)
        answer(com.android.billingclient.api.BillingClient.BillingResponseCode.NETWORK_ERROR)
        org.robolectric.shadows.ShadowLooper.idleMainLooper()
        assertEquals(listOf(false, true), said.map { it.isError })
        assertEquals(0, bought)
        scope.cancel()
    }

    @Test fun `the page celebrates a plan that started, and only that`() {
        val played = mutableListOf<com.example.util.AppSound>()
        val before = com.example.util.SoundPlayer.current
        com.example.util.SoundPlayer.current = object : com.example.util.SoundPlayer { override fun play(sound: com.example.util.AppSound) { played += sound } }
        try {
            val vm = signedIn("phone" to "+96170000001")
            show { OwnerSubscriptionsScreen(vm) }
            store.billingInfo.value = "Purchase canceled"
            compose.waitForIdle()
            assertEquals(emptyList<com.example.util.AppSound>(), played)
            store.billingSuccess.value = "Your plan is active"
            compose.waitForIdle()
            assertEquals(1, played.size)
        } finally {
            com.example.util.SoundPlayer.current = before
        }
    }

    @Test fun `a switch of tier is named and says what is charged`() {
        val vm = signedIn("ownerPackageId" to "single-monthly", "entitlementSource" to "google_play", "ownerPackageExpiryMillis" to inAMonth)
        show { OwnerSubscriptionsScreen(vm) }
        assertTrue(isShown("Switch to Yearly"))
        press("Unlimited listings")
        press("$18")
        assertTrue(isShown("Switch to Unlimited listings · Monthly"))
        assertTrue(isShown("Starts now."))
        assertFalse(isShown("Starts on your renewal date"))
    }

    private fun booking(id: String, status: BookingRequestStatus) = BookingRequest(
        id = id, spaceId = "S", spaceTitle = "Suite", ownerId = "host", ownerName = "Host", practitionerId = "pro", practitionerName = "Rana",
        formula = TEST_FORMULA, startDate = "2099-01-05", status = status, totalAmountUsd = 12.5
    )

    @Test fun `the requests page in Arabic, with its cents, counts what its tabs show`() {
        val vm = signedIn()
        vm.repository._hasLoadedBookingsOnce.value = true
        val requests = listOf(booking("a", BookingRequestStatus.PENDING), booking("b", BookingRequestStatus.CANCELLED))
        show("ar") { OwnerRentalRequestsScreenContent(incomingRequests = requests, spaces = emptyList(), viewModel = vm) }
        assertTrue(isShown("طلب واحد إجمالًا"))
        assertTrue(isShown("قيد الانتظار (1)"))
        assertTrue(isShown("12.50"))
        assertFalse(isShown("Pending"))
        press("مقبولة (0)")
        assertTrue(isShown("لا طلبات مقبولة"))
    }

    @Test fun `a finished unpaid rental leaves the list and can still be marked paid`() {
        val marked = mutableListOf<String>()
        show {
            OwnerRentingProgressScreenContent(
                ownerSpaces = emptyList(), activeBookings = emptyList(), endedUnpaidBookings = listOf(booking("past", BookingRequestStatus.ACCEPTED)),
                currentPlanId = "single-monthly", ownerPackageExpiryMillis = inAMonth, planRenews = false,
                onWhatsAppPractitioner = {}, onSendPaymentReminder = {}, onMarkPaid = { marked += it.id }
            )
        }
        assertTrue(isShown("0 Active Leases"))
        assertTrue(isShown("It won't renew"))
        press("Mark as Paid")
        assertEquals(listOf("past"), marked)
    }
}
