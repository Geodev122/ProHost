package com.example.ui.screens

import com.example.data.gateway.StorageGateway
import com.example.data.gateway.StorageBridge
import com.example.data.gateway.BridgedStorageGateway
import com.example.data.gateway.UploadResult
import com.example.data.model.AppUser
import com.example.data.model.BookingRequestStatus
import com.example.data.model.HourlyConfig
import com.example.data.model.ListingStatus
import com.example.data.model.MonthYearRange
import com.example.data.model.MonthlyConfig
import com.example.data.model.RentalFormulaType
import com.example.data.model.RentalPricingConfig
import com.example.data.model.RentalStrategyType
import com.example.data.model.SpaceListing
import com.example.data.model.SpaceOperatingSchedule
import com.example.data.model.UserRole
import com.example.demoSpaces
import com.example.ui.components.limitedUpload
import com.example.ui.components.excludedMonthOptions
import com.example.ui.components.uploadPickedPhotos
import com.example.ui.preview.mockBooking1
import com.example.ui.util.SharedText
import com.example.ui.viewmodel.ListingCreateResult
import com.example.ui.viewmodel.publishRefusal
import com.example.util.FileAccess
import com.example.util.PickedFile
import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.runBlocking
import kotlinx.datetime.LocalDate
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** The Manage page's cells (listing audit, 25). */
class ManageCellsTest {
    private val lease = mockBooking1.copy(
        status = BookingRequestStatus.ACCEPTED, startDate = "2026-12-15", durationMonths = 1, selectedCalendarDates = emptyList(), bookedSlots = emptyList(),
        formula = mockBooking1.formula.copy(type = RentalFormulaType.FULL_MONTH)
    )

    @Test
    fun aMonthFromTheMiddleTakesBothMonthsAndExcludedMonthsAreNotListed() {
        val config = MonthlyConfig(
            rateUsd = 450.0, fromMonth = 11, fromYear = 2026, isIndefinite = false, toMonth = 4, toYear = 2027,
            excludedRanges = listOf(MonthYearRange(3, 2027, 3, 2027))
        )
        val cells = monthlyCells(config, listOf(lease))
        assertEquals(listOf("Nov 2026", "Dec 2026", "Jan 2027", "Feb 2027", "Apr 2027"), cells.map { it.label })
        assertEquals(listOf(false, true, true, false, false), cells.map { it.isRented })
        // Whole months from the 1st take exactly their own month.
        assertEquals(listOf(false, true, false, false, false), monthlyCells(config, listOf(lease.copy(startDate = "2026-12-01"))).map { it.isRented })
    }

    @Test
    fun aClosedDateAndAnHourWithoutAPriceAreNotFree() {
        val pricing = RentalPricingConfig(RentalStrategyType.HOURLY, hourly = HourlyConfig(mapOf("Mon|9" to 25.0, "Mon|10" to 0.0, "Tue|9" to 25.0)))
        val schedule = SpaceOperatingSchedule(openingHour = "08:00", closingHour = "12:00", operatingDays = listOf("Mon", "Tue"))
        val friday = LocalDate(2027, 1, 1)
        val open = upcomingDays(pricing, schedule, emptyList(), emptyList(), friday)
        assertEquals(listOf("2027-01-04", "2027-01-05"), open.map { it.isoDate })
        assertEquals(listOf(9), open.first().slots.map { it.startHour })
        assertEquals(listOf("2027-01-05"), upcomingDays(pricing, schedule, listOf("2027-01-04"), emptyList(), friday).map { it.isoDate })
    }

    @Test
    fun excludedMonthsCanBePickedTwoYearsAhead() {
        val jan2027 = 2027 * 12
        assertEquals(24, excludedMonthOptions(jan2027, jan2027).size)
        // A month stored earlier stays in the list, first.
        assertEquals(jan2027 - 2, excludedMonthOptions(jan2027, jan2027 - 2).first())
    }
}

/** Who may bring a listing live, and what the listing card reads from the server (14, 15 and 23). */
class ListingLifeTest {
    private val host = AppUser(id = "u1", email = "h@example.com", fullName = "Host", role = UserRole.PRO_HOST, specialty = "", phone = "", ownerPackageId = "single", ownerListingLimit = 1)
    private val live = demoSpaces().first().copy(id = "B", status = ListingStatus.ACTIVE)
    private val paused = live.copy(id = "A", status = ListingStatus.PAUSED)

    @Test
    fun theOneListingPlanRefusesASecondLiveListing() {
        assertEquals(ListingCreateResult.PlanLimitReached, publishRefusal(host, listOf(live, paused), "A", 0L))
        assertNull(publishRefusal(host, listOf(live.copy(status = ListingStatus.PAUSED), paused), "A", 0L))
        assertNull("Undo of a pause", publishRefusal(host, listOf(live), "B", 0L))
        assertNull(publishRefusal(host.copy(ownerListingLimit = null), listOf(live, paused), "A", 0L))
    }

    @Test
    fun withoutALivePlanNothingGoesLiveExceptForAnAdmin() {
        assertEquals(ListingCreateResult.NoActivePackage, publishRefusal(host.copy(ownerPackageId = null), emptyList(), "A", 0L))
        assertEquals(ListingCreateResult.NoActivePackage, publishRefusal(host.copy(ownerPackageExpiryMillis = 5L), emptyList(), "A", 5L))
        assertEquals(ListingCreateResult.NoActivePackage, publishRefusal(null, emptyList(), "A", 0L))
        assertNull(publishRefusal(host.copy(role = UserRole.ADMIN, ownerPackageId = null), listOf(live, paused), "A", 0L))
    }

    @Test
    fun theServersMarksAreReadAndNeverSentBack() {
        val read = SpaceListing.fromFirestoreMap("A", mapOf("verificationRequestedAt" to 7L, "adminHidden" to true))
        assertEquals(7L, read.verificationRequestedAt)
        assertTrue(read.isHiddenByAdmin)
        assertFalse(read.toOwnerWriteMap().keys.any { it == "verificationRequestedAt" || it == "adminHidden" })
        // The admin's decision clears the request: no longer pending.
        assertNull(SpaceListing.fromFirestoreMap("A", mapOf("verificationRequestedAt" to null, "verificationDocUrl" to "gs://x")).verificationRequestedAt)
    }
}

/** Uploads without internet end with a clear text instead of spinning for minutes (F15). */
class UploadLimitTest {
    private val savedLookup = SharedText.lookup
    private val savedAccess = FileAccess.current

    @After fun restore() { SharedText.lookup = savedLookup; FileAccess.current = savedAccess }

    private val storage: StorageGateway = BridgedStorageGateway(object : StorageBridge {
        override fun uploadBytes(path: String, bytes: ByteArray, contentType: String?, onProgress: (Float) -> Unit, completion: (UploadResult) -> Unit) = Unit
        override fun uploadPickedFile(path: String, file: PickedFile, contentType: String?, onProgress: (Float) -> Unit, completion: (UploadResult) -> Unit) = Unit
        override fun compressJpeg(bytes: ByteArray, maxDim: Int, quality: Int): ByteArray? = bytes
        override fun deletePrefix(path: String, completion: (Boolean) -> Unit) = Unit
    })

    @Test
    fun anUploadWithNoAnswerIsGivenUp() = runBlocking {
        val none = limitedUpload(20L) { awaitCancellation() }
        assertTrue(none.timedOut)
        assertNull(none.url)
        assertEquals("u", limitedUpload(5_000L) { "u" }.url)
        assertFalse(limitedUpload(5_000L) { null }.timedOut)
    }

    @Test
    fun theFirstPhotoWithNoAnswerEndsTheRoundAndKeepsTheOthers() = runBlocking {
        SharedText.lookup = { name, args -> if (args.isEmpty()) name else "$name ${args.joinToString(" ")}" }
        FileAccess.current = object : FileAccess {
            override fun extension(file: PickedFile, fallback: String) = fallback
            override suspend fun readBytes(file: PickedFile): ByteArray? = byteArrayOf(1)
            override suspend fun sizeBytes(file: PickedFile): Long? = 1L
        }
        var tries = 0
        val files = listOf(PickedFile("1"), PickedFile("2"), PickedFile("3"))
        val (urls, message) = uploadPickedPhotos(files, storage, limitMs = 50L) { _, _ ->
            tries++
            if (tries == 1) "url-1" else awaitCancellation()
        }
        assertEquals(listOf("url-1"), urls)
        assertEquals("x_of_x_photos_failed_to_upload_x 2 3 no_internet_try_again", message)
        assertEquals("the third photo is not tried", 2, tries)
        val (nothing, offline) = uploadPickedPhotos(files.take(1), storage, limitMs = 20L) { _, _ -> awaitCancellation() }
        assertTrue(nothing.isEmpty())
        assertEquals("no_internet_try_again", offline)
    }
}
