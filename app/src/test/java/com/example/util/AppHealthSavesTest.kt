package com.example.util

import com.example.FakeFunctionsClient
import com.example.data.firestore.FirestoreService
import com.example.data.gateway.FirestoreGateway
import com.example.data.gateway.StorageGateway
import com.example.data.model.BookingRequest
import com.example.data.model.BookingRequestStatus
import com.example.data.model.ListingStatus
import com.example.data.model.UserRole
import com.example.data.repository.ProHostRepository
import com.example.data.repository.RepositoryDefaults
import com.example.demoSpaces
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.lang.reflect.Proxy

/** The repository's own saves, each in the record under its name ([AppHealthTest] has the record itself). */
@OptIn(ExperimentalCoroutinesApi::class)
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class AppHealthSavesTest {
    private val sent = java.util.concurrent.CopyOnWriteArrayList<Map<String, Any?>>()
    private val openBefore = KeyValueStores.open
    private val storageBefore = RepositoryDefaults.storage
    private val store = InMemoryKeyValueStore()

    @Before fun setUp() {
        Dispatchers.setMain(StandardTestDispatcher())
        KeyValueStores.open = { store }
        RepositoryDefaults.storage = {
            Proxy.newProxyInstance(javaClass.classLoader, arrayOf(StorageGateway::class.java)) { _, method, _ ->
                if (method.name == "purgeListingStorage") true else null
            } as StorageGateway
        }
    }

    @After fun tearDown() {
        AppHealth.uninstall()
        KeyValueStores.open = openBefore
        RepositoryDefaults.storage = storageBefore
        Dispatchers.resetMain()
    }

    @Suppress("UNCHECKED_CAST")
    private fun rows(key: String) = sent.flatMap { it[key] as List<Map<String, Any?>> }
    private fun counts() = rows("counts").groupBy({ "${it["op"]} ${it["outcome"]}" }, { it["n"] as Int }).mapValues { it.value.sum() }
    private fun failures() = rows("failures")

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
        val repository = ProHostRepository(firestore, FakeFunctionsClient())
        accepts = true
        repository.login(uid = "host", email = "host@example.com", verifiedRole = UserRole.PRO_HOST)
        AppHealth.install(HealthPhone("android", "release", "15", "Pixel 9") { "ar" }, send = { sent += it; Result.success(Unit) }, scope = backgroundScope)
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
        advanceTimeBy(65_000)
        val saves = listOf(
            "listing_draft", "listing_publish", "listing_edit", "listing_status", "listing_delete", "booking_accept", "booking_decline", "booking_cancel",
            "mark_received", "undo_received", "mark_paid", "undo_paid", "push_register", "profile_save"
        )
        saves.forEach { op ->
            assertEquals(op, listOf(2, 1, 1), listOf("started", "ok", "failed").map { counts()["$op $it"] })
            assertEquals(op, "PERMISSION_DENIED", failures().single { it["op"] == op }["code"])
        }
    }
}
