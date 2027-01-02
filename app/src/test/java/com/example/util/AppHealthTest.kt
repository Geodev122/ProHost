package com.example.util

import com.example.FakeFunctionsClient
import com.example.analytics.AnalyticsTracker
import com.example.data.auth.AccountSuspendedException
import com.example.data.firestore.FirestoreService
import com.example.data.gateway.CallableException
import com.example.data.gateway.FirestoreGateway
import com.example.data.gateway.FunctionsGateway
import com.example.data.gateway.RecordedFunctions
import com.example.data.model.BookingRequest
import com.example.data.model.BookingRequestStatus
import com.example.data.model.ListingStatus
import com.example.data.model.UserRole
import com.example.data.repository.ProHostRepository
import com.example.demoSpaces
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.io.File
import java.lang.reflect.Modifier

/** The app's own record of what works and what fails: what it holds, what it never holds, and that it reaches the server once. */
@OptIn(ExperimentalCoroutinesApi::class)
class AppHealthTest {
    private class DiskStore : KeyValueStore {
        val memory = InMemoryKeyValueStore()
        var atOnce = 0
        override fun getString(key: String) = memory.getString(key)
        override fun getLong(key: String, default: Long) = memory.getLong(key, default)
        override fun put(strings: Map<String, String>, longs: Map<String, Long>) = memory.put(strings, longs)
        override fun putNow(strings: Map<String, String>) { atOnce++; put(strings) }
    }

    private val store = DiskStore()
    private val openBefore = KeyValueStores.open
    private val sent = mutableListOf<Map<String, Any?>>()
    private var answer: () -> Result<Unit> = { Result.success(Unit) }

    @Before fun setUp() { KeyValueStores.open = { store }; AppInfo.versionName = "1.0.9"; Connectivity.report(false) }
    @After fun tearDown() { AppHealth.uninstall(); KeyValueStores.open = openBefore; Connectivity.report(false) }

    private fun TestScope.install() = AppHealth.install(
        HealthPhone("android", "release", "15", "Pixel 9") { "ar" },
        send = { sent += it; answer() }, now = { NOON + testScheduler.currentTime }, scope = backgroundScope
    )
    private fun TestScope.minutes(n: Int) { advanceTimeBy(n * 60_000L + 2_000L) }

    @Suppress("UNCHECKED_CAST")
    private fun rows(report: Map<String, Any?>, key: String) = report[key] as List<Map<String, Any?>>
    private fun counts() = sent.flatMap { rows(it, "counts") }.groupBy({ "${it["op"]} ${it["outcome"]}" }, { it["n"] as Int }).mapValues { it.value.sum() }
    private fun failures() = sent.flatMap { rows(it, "failures") }

    private fun vector() = listOf("../tests/vectors/app-health.json", "tests/vectors/app-health.json").map(::File).first { it.exists() }
        .let { Json.parseToJsonElement(it.readText()).jsonObject }

    @Test fun `the phone and the server know the same functions, ends and codes`() {
        assertEquals(vector().getValue("ops").jsonArray.map { it.jsonPrimitive.content }, HealthOp.entries.map { it.id })
        assertEquals(vector().getValue("outcomes").jsonArray.map { it.jsonPrimitive.content }, HealthOutcome.entries.map { it.id })
        vector().getValue("codes").jsonArray.map { it.jsonObject }.forEach {
            assertEquals(it.getValue("out").jsonPrimitive.content, AppHealth.cleanCode(it.getValue("in").jsonPrimitive.content))
        }
    }

    @Test fun `each end of a save is recorded as what it was`() = runTest {
        install()
        AppHealth.watch(HealthOp.LISTING_PUBLISH) { true }
        AppHealth.watch(HealthOp.LISTING_PUBLISH) { SaveFailures.note("PERMISSION_DENIED: Missing or insufficient permissions."); false }
        AppHealth.watch(HealthOp.LISTING_PUBLISH) { false } // no reason given: the last one's reason must not stick to it
        withTimeoutOrNull(1_000) { AppHealth.watch(HealthOp.LISTING_PUBLISH) { awaitCancellation() } }
        // Android's saves swallow the cancellation and answer false.
        withTimeoutOrNull(1_000) { AppHealth.watch(HealthOp.LISTING_PUBLISH) { try { awaitCancellation() } catch (e: Exception) { false } } }
        runCatching { AppHealth.watch(HealthOp.LISTING_PUBLISH) { throw IllegalStateException("Dr Rima, +961 70 123 456") } }
        minutes(2)
        assertEquals(
            mapOf("listing_publish started" to 6, "listing_publish ok" to 1, "listing_publish failed" to 3, "listing_publish queued" to 2), counts()
        )
        assertEquals(listOf("PERMISSION_DENIED", "UNKNOWN", "ILLEGALSTATEEXCEPTION"), failures().map { it["code"] })
    }

    @Test fun `a report holds the phone and codes, and none of what people wrote`() = runTest {
        install()
        AnalyticsTracker.screen("space_details", params = mapOf("item" to "Hamra Clinic"))
        AppHealth.watchCall<Unit>(HealthOp.PAYMENT_REMINDER, "sendPaymentReminder") {
            Result.failure(CallableException("INTERNAL", "Could not remind rima@example.com about Hamra Clinic"))
        }
        AppHealth.other("Could not save Hamra Clinic", "someone@example.com")
        minutes(1)
        val report = sent.single()
        assertEquals(setOf("batch", "phone", "counts", "failures"), report.keys)
        val phone = report["phone"] as Map<*, *>
        assertEquals(listOf("android", "1.0.9", "release", "15", "Pixel 9", "ar"), listOf("platform", "app", "build", "os", "device", "lang").map { phone[it] })
        assertTrue(Regex("[a-f0-9]{32}").matches(phone["install"] as String) && Regex("[a-f0-9]{32}").matches(report["batch"] as String))
        val failure = failures().single()
        assertEquals(setOf("op", "code", "detail", "screen", "at", "n"), failure.keys)
        assertEquals(listOf("payment_reminder", "INTERNAL", "sendPaymentReminder", "space_details", 1), listOf("op", "code", "detail", "screen", "n").map { failure[it] })
        assertEquals("2027-01-02", rows(report, "counts").first()["day"])
        listOf("rima", "Hamra", "example.com").forEach { assertFalse(report.toString().contains(it)) }
    }

    /** The server's own test reads the same report and keeps every line of it. */
    @Test fun `the phone sends exactly the report that the server reads`() = runTest {
        install()
        AnalyticsTracker.screen("renting_requests")
        AppHealth.watch(HealthOp.BOOKING_ACCEPT) { true }
        AppHealth.watch(HealthOp.BOOKING_ACCEPT) { SaveFailures.note("PERMISSION_DENIED"); false }
        minutes(1)
        fun plain(v: Any?): JsonElement = when (v) {
            is Map<*, *> -> JsonObject(v.entries.filter { it.key != "batch" && it.key != "install" }.associate { it.key as String to plain(it.value) })
            is List<*> -> JsonArray(v.map(::plain))
            is Number -> JsonPrimitive(v)
            else -> JsonPrimitive(v as String)
        }
        assertEquals(vector().getValue("report"), plain(sent.single()))
    }

    @Test fun `what the person stopped or has to change is not a failure of the app`() = runTest {
        install()
        AnalyticsTracker.authError("password", "INVALID_CREDENTIALS")
        AnalyticsTracker.authError("password", "ERROR_WRONG_PASSWORD")
        AnalyticsTracker.authError("google", "cancelled")
        AnalyticsTracker.premiumPurchaseFailed("monthly", "user_cancelled")
        AppHealth.watchCall<Unit>(HealthOp.PAYMENT_REMINDER) { Result.failure(CallableException("RESOURCE_EXHAUSTED", "one a day")) }
        AppHealth.watchCall<Unit>(HealthOp.SERVER_CALL) { Result.failure(AccountSuspendedException("suspended")) }
        Connectivity.report(true)
        AppHealth.watch(HealthOp.PROFILE_SAVE) { SaveFailures.note("UNAVAILABLE"); false }
        Connectivity.report(false)
        minutes(1)
        assertEquals(emptyList<Any>(), failures())
        assertEquals(mapOf("sign_in user" to 3, "purchase user" to 1, "payment_reminder started" to 1, "payment_reminder user" to 1,
            "server_call started" to 1, "server_call user" to 1, "profile_save started" to 1, "profile_save user" to 1), counts())
    }

    @Test fun `a paid plan that doesn't start always counts, and the store's own failures too`() = runTest {
        install()
        val server = object : FakeFunctionsClient() {
            override suspend fun verifyAndRestorePurchase(purchaseToken: String, productId: String, fromCheckout: Boolean): Result<Long> =
                Result.failure(CallableException("FAILED_PRECONDITION", "not active"))
        }
        RecordedFunctions(server).verifyAndRestorePurchase("secret-token", "prohost_premium", true)
        AnalyticsTracker.premiumPurchaseFailed(null, "server_activation") // the same failure, told by the page
        AnalyticsTracker.premiumPurchaseFailed("monthly", "billing_error", 6)
        AnalyticsTracker.premiumPlansLoadFailed("response_12")
        AnalyticsTracker.authError("password", "ERROR_INTERNAL_ERROR")
        minutes(1)
        assertEquals(
            listOf("plan_activation FAILED_PRECONDITION", "purchase STORE_6", "plans_load NETWORK_STORE", "sign_in UNAVAILABLE"),
            failures().map { "${it["op"]} ${it["code"]}" }
        )
        assertFalse(sent.toString().contains("secret-token"))
    }

    @Test fun `without internet it waits on the phone, survives a restart and goes out once`() = runTest {
        install()
        Connectivity.report(true)
        AppHealth.failed(HealthOp.LISTING_DRAFT, "PERMISSION_DENIED")
        minutes(180)
        assertEquals(0, sent.size)
        install() // the app was closed and opened again
        Connectivity.report(false)
        minutes(1)
        assertEquals(1, sent.size)
        assertEquals(1, failures().size)
        minutes(180)
        assertEquals(1, sent.size)
    }

    @Test fun `an unanswered batch is sent again under the same number, slower each time, and one that can't be read is dropped`() = runTest {
        install()
        answer = { Result.failure(CallableException("UNAVAILABLE", "")) }
        AppHealth.failed(HealthOp.EXPLORE_LOAD, "PERMISSION_DENIED")
        minutes(1); assertEquals(1, sent.size)
        AppHealth.ok(HealthOp.EXPLORE_LOAD) // waits for its own batch
        minutes(60)
        assertTrue("${sent.size} tries in an hour", sent.size in 4..6)
        assertEquals(1, sent.map { it["batch"] }.distinct().size)
        answer = { Result.success(Unit) }
        minutes(130)
        assertEquals(2, sent.map { it["batch"] }.distinct().size)
        assertEquals("explore_load ok", rows(sent.last(), "counts").single().let { "${it["op"]} ${it["outcome"]}" })

        answer = { Result.failure(CallableException("INVALID_ARGUMENT", "")) }
        AppHealth.ok(HealthOp.EXPLORE_LOAD); minutes(1)
        val dropped = sent.last()["batch"]
        answer = { Result.success(Unit) }
        AppHealth.ok(HealthOp.EXPLORE_LOAD); minutes(1)
        assertNotEquals(dropped, sent.last()["batch"])
        assertEquals(listOf(60_000L, 120_000L, 240_000L, 3_600_000L), listOf(0, 1, 2, 9).map(AppHealth::waitAfter))
    }

    @Test fun `a crash is on the disk before the app ends, and goes out at the next start`() = runTest {
        install()
        val before = Thread.getDefaultUncaughtExceptionHandler()
        var passedOn: Throwable? = null
        try {
            Thread.setDefaultUncaughtExceptionHandler { _, e -> passedOn = e }
            AndroidAppHealth.recordCrashes()
            val boom = IllegalArgumentException("Hamra Clinic")
            Thread { throw boom }.apply { start(); join() }
            assertEquals("the handler that was there still runs", boom, passedOn)
        } finally {
            Thread.setDefaultUncaughtExceptionHandler(before)
        }
        assertEquals(1, store.atOnce)
        AppHealth.uninstall()
        install(); minutes(1)
        assertEquals("crash ILLEGALARGUMENTEXCEPTION", failures().single().let { "${it["op"]} ${it["code"]}" })
        assertEquals(
            listOf("NOT_RESPONDING", "NATIVE_CRASH", "START_FAILED", "LOW_MEMORY", null, null),
            listOf(6 to false, 5 to false, 7 to false, 3 to true, 3 to false, 10 to true).map { (reason, inFront) -> AndroidAppHealth.codeOf(reason, inFront) }
        )
    }

    @Test fun `a hundred of the same failure is one line, and the record never grows past its limit`() = runTest {
        install()
        repeat(100) { AppHealth.failed(HealthOp.EXPLORE_LOAD, "PERMISSION_DENIED") }
        minutes(1)
        assertEquals(100, failures().single()["n"])
        repeat(80) { AppHealth.failed(HealthOp.SERVER_CALL, "CODE_$it") }
        minutes(1)
        assertEquals(AppHealth.MAX_FAILURES, rows(sent.last(), "failures").size)
    }

    @Test fun `a failure already recorded by name isn't told a second time by the message on the screen`() = runTest {
        install()
        AppHealth.failed(HealthOp.LISTING_DRAFT, "PERMISSION_DENIED")
        AnalyticsTracker.appError("couldnt_save_the_draft", "IllegalStateException")
        advanceTimeBy(5_000)
        AnalyticsTracker.appError("couldnt_open_the_file", "IOException")
        minutes(1)
        assertEquals(listOf("listing_draft", "other"), failures().map { it["op"] })
    }

    @Test fun `what was saved offline is recorded when the server answers it later`() = runTest {
        install()
        AppHealth.lateAnswer(null)
        AppHealth.lateAnswer("Missing or insufficient permissions.")
        minutes(1)
        assertEquals(mapOf("offline_send started" to 2, "offline_send ok" to 1, "offline_send failed" to 1), counts())
        assertEquals("PERMISSION_DENIED", failures().single()["code"])
    }

    /** Every function that was put right is in the record, both ways: here with a server that refuses, then one that accepts. */
    @Test fun `the repository's saves are recorded by name`() = runTest {
        var accepts = false
        fun reply(): Boolean { if (!accepts) SaveFailures.note("PERMISSION_DENIED"); return accepts }
        val firestore = object : FirestoreGateway by FirestoreService.localOnly() {
            override suspend fun updateWorkspaceListingFields(spaceId: String, fields: Map<String, Any?>) = reply()
            override suspend fun deleteWorkspace(spaceId: String) = reply()
            override suspend fun updateBookingStatus(requestId: String, status: BookingRequestStatus, rejectionReason: String?, extraFields: Map<String, Any?>) = reply()
            override suspend fun updateBookingFields(requestId: String, fields: Map<String, Any?>) = reply()
            override suspend fun saveFcmToken(uid: String, token: String) = reply()
            override suspend fun updateUserProfileFields(uid: String, fields: Map<String, Any?>) = reply()
        }
        val repository = ProHostRepository(firestore, RecordedFunctions(FakeFunctionsClient()))
        accepts = true
        repository.login(uid = "host", email = "host@example.com", verifiedRole = UserRole.PRO_HOST)
        install()
        val asked = BookingRequest.fromFirestoreMap("B", mapOf("spaceId" to "P", "ownerId" to "host", "practitionerId" to "pro", "status" to "PENDING"))
        suspend fun everySave() {
            val place = demoSpaces().first().copy(id = "P", ownerId = "host", status = ListingStatus.DRAFT)
            repository._spaces.value = listOf(place)
            repository._bookingRequests.value = listOf(asked)
            repository.saveListingDraft(place)
            repository.addSpaceListing(place)
            repository.updateSpaceListing(place)
            repository.setListingStatus("P", ListingStatus.PAUSED)
            repository.acceptBookingRequest("B")
            repository._bookingRequests.value = listOf(asked)
            repository.rejectBookingRequest("B")
            repository.cancelBookingRequest("B")
            listOf(true, false).forEach { host -> listOf(true, false).forEach { paid -> repository.acknowledgePayment("B", asHost = host, paid = paid) } }
            repository.registerFcmToken("host", "token")
            repository.setAnnouncements(false)
            repository.deleteSpaceListing("P")
        }
        accepts = false; everySave()
        accepts = true; everySave()
        minutes(1)
        val saves = listOf(
            "listing_draft", "listing_publish", "listing_edit", "listing_status", "listing_delete", "booking_accept", "booking_decline", "booking_cancel",
            "mark_received", "undo_received", "mark_paid", "undo_paid", "push_register", "profile_save"
        )
        saves.forEach { op ->
            assertEquals(op, listOf(2, 1, 1), listOf("started", "ok", "failed").map { counts()["$op $it"] })
            assertEquals(op, "PERMISSION_DENIED", failures().single { it["op"] == op }["code"])
        }
    }

    @Test fun `no server call is left out of the record`() {
        // The console's own calls (admin only) and the record itself.
        val notRecorded = setOf("recordAppHealth", "updatePricing", "setListingVerification", "setListingSubscriptionActive")
        val calls = FunctionsGateway::class.java.methods.filter { Modifier.isPublic(it.modifiers) }.map { it.name.substringBefore("-").substringBefore("$") }.toSet()
        val recorded = File(listOf("..", ".").first { File(it, "shared/src").exists() }, "shared/src/commonMain/kotlin/com/example/data/gateway/RecordedGateways.kt").readText()
        assertEquals(emptyList<String>(), (calls - notRecorded).filterNot { recorded.contains("override suspend fun $it(") })
    }

    @Test fun `nothing is recorded where it isn't installed`() = runTest {
        AppHealth.failed(HealthOp.EXPLORE_LOAD, "X"); AppHealth.crash("X")
        assertTrue(AppHealth.watch(HealthOp.LISTING_DRAFT) { true })
        assertEquals(0, store.atOnce)
    }

    private companion object { const val NOON = 1_798_891_200_000L } // 2 Jan 2027, 12:00 UTC
}
