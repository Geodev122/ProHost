package com.example.ui.util

import com.example.data.model.AppUser
import com.example.data.model.Governorate
import com.example.data.model.Level2Type
import com.example.data.model.ListingStatus
import com.example.data.model.MonthlyConfig
import com.example.data.model.RentalPricingConfig
import com.example.data.model.RentalStrategyType
import com.example.data.model.SpaceListing
import com.example.data.model.SpaceType
import com.example.data.model.Subdivision
import com.example.data.model.UserRole
import com.example.ui.preview.mockSpace1
import com.example.util.GeoPoint
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ListingBuilderTest {
    private val host = AppUser(
        id = "OWNER-01", email = "host@example.com", fullName = "Rania Host", role = UserRole.PRO_HOST, specialty = "",
        phone = "+961 3 123 456", profilePictureUrl = "https://example.com/rania.jpg"
    )
    private val admin = AppUser(id = "ADMIN-1", email = "admin@example.com", fullName = "Admin", role = UserRole.ADMIN, specialty = "", phone = "")
    private val monthly = RentalPricingConfig(RentalStrategyType.MONTHLY, monthly = MonthlyConfig(rateUsd = 600.0))
    private val pin = GeoPoint(33.89, 35.51)

    /** The form the wizard opens with for [listing] (what CreateListingDialog's state starts from). */
    private fun formOf(listing: SpaceListing) = ListingForm(
        listingId = listing.id,
        title = listing.title,
        description = listing.description,
        spaceType = listing.spaceType,
        categoryId = listing.spaceCategoryId,
        categoryName = listing.spaceCategoryName,
        governorate = listing.governorate,
        district = listing.district,
        streetAddress = listing.streetAddress,
        country = listing.country,
        city = listing.city,
        cityEn = listing.cityEn,
        floorText = listing.floorInfo,
        pin = GeoPoint(listing.lat, listing.lng).takeIf { listing.locationPinned },
        ownerPhone = listing.ownerPhone,
        specialties = listing.complementarySpecialties,
        operatingDays = listing.schedule.operatingDays,
        openingHour = listing.schedule.openingHour,
        closingHour = listing.schedule.closingHour,
        closedDates = listing.schedule.closedDates,
        facilities = listing.essentialFacilities,
        smokingAllowed = listing.rules.smokingAllowed,
        foodAllowed = listing.rules.foodAllowed,
        petsAllowed = listing.rules.petsAllowed,
        offHoursAccess = listing.rules.offHoursAccess,
        mode = ListingDivisions.modeOf(listing),
        divisions = ListingDivisions.openForEditing(listing, Level2Type.OFFICE)
    )

    private val newForm = ListingForm(
        listingId = "SPC-NEW",
        title = "Hamra Studio",
        city = "Beirut",
        country = "Lebanon",
        streetAddress = "Hamra Street",
        pin = pin,
        ownerPhone = "+961 3 123 456",
        closedDates = listOf("2027-01-02", "2026-12-25"),
        mode = RentMode.WHOLE,
        divisions = listOf(ListingDivisions.wholePlace("", Level2Type.OFFICE, monthly, listOf("p1", "p2"), capacity = 3))
    )

    @Test
    fun anOlderScheduleOpenOnSundayKeepsItsSunChip() {
        // Before the Sun chip, Sunday lived only in isSundayOperating: an edit must not save such a place closed on Sundays.
        val old = com.example.data.model.SpaceOperatingSchedule(operatingDays = listOf("Mon", "Tue"), isSundayOperating = true)
        assertEquals(setOf("Mon", "Tue", "Sun"), old.chipDays())
        assertEquals(setOf("Mon", "Tue"), old.copy(isSundayOperating = false).chipDays())
        assertEquals(setOf("Sun", "Mon"), old.copy(operatingDays = listOf("Sun", "Mon")).chipDays())
    }

    @Test
    fun aNewWholePlaceListing() {
        val listing = ListingBuilder.build(newForm, existing = null, user = host, status = ListingStatus.ACTIVE)
        assertEquals("SPC-NEW", listing.id)
        assertEquals(ListingStatus.ACTIVE, listing.status)
        assertEquals("OWNER-01", listing.ownerId)
        assertEquals("Rania Host", listing.ownerName)
        assertEquals("host@example.com", listing.ownerEmail)
        assertEquals("https://example.com/rania.jpg", listing.ownerProfilePictureUrl)
        assertEquals(monthly, listing.pricing)
        assertEquals(emptyList<Subdivision>(), listing.subdivisions)
        assertEquals(listOf("p1", "p2"), listing.imageUrls)
        assertEquals(3, listing.capacity)
        assertEquals(600.0, listing.baseMonthlyRateUsd, 0.0)
        assertEquals(pin.latitude, listing.lat, 0.0)
        assertTrue(listing.locationPinned)
        assertFalse(listing.isVerified)
        assertEquals("Floor 1", listing.floorInfo)
        assertEquals(listOf("2026-12-25", "2027-01-02"), listing.schedule.closedDates)
    }

    @Test
    fun aListingInDivisionsKeepsEachDivision() {
        val rooms = listOf(
            Subdivision(id = "SUB-A", name = "Room A", type = Level2Type.ROOMS, imageUrls = listOf("a1"), pricing = monthly),
            Subdivision(id = "SUB-B", name = "Room B", type = Level2Type.ROOMS, imageUrls = listOf("b1", "b2"), pricing = monthly)
        )
        val listing = ListingBuilder.build(newForm.copy(mode = RentMode.DIVIDED, divisions = rooms), null, host, ListingStatus.DRAFT)
        assertEquals(rooms, listing.subdivisions)
        assertEquals(listOf("a1", "b1"), listing.imageUrls)
        assertEquals(RentalPricingConfig.default(), listing.pricing)
        assertEquals(null, listing.capacity)
        assertEquals(ListingStatus.DRAFT, listing.status)
    }

    @Test
    fun noPinFallsBackToTheAddressThenTheGovernorate() {
        val noPin = newForm.copy(pin = null, governorate = Governorate.NORTH)
        val geocoded = ListingBuilder.build(noPin, null, host, ListingStatus.DRAFT, fallbackPin = GeoPoint(34.4, 35.8))
        assertEquals(34.4, geocoded.lat, 0.0)
        assertFalse(geocoded.locationPinned)
        val centre = ListingBuilder.build(noPin, null, host, ListingStatus.DRAFT, jitter = { 0.0 })
        assertEquals(Governorate.NORTH.centerLat, centre.lat, 0.0)
        assertEquals(Governorate.NORTH.centerLng, centre.lng, 0.0)
    }

    @Test
    fun aDividedListingsMonthlyFigureComesFromItsOwnRooms() {
        // Audit R1.0.60 F6: a new divided listing used to store a default 500, shown as "$500/mo" on map pins and host cards.
        val room300 = Subdivision(id = "SUB-1", name = "Room 1", type = Level2Type.ROOMS, imageUrls = listOf("r1"),
            pricing = RentalPricingConfig(RentalStrategyType.MONTHLY, monthly = MonthlyConfig(rateUsd = 300.0)))
        val unpriced = room300.copy(id = "SUB-2", pricing = RentalPricingConfig(RentalStrategyType.MONTHLY, monthly = MonthlyConfig(rateUsd = 0.0)))
        val divided = newForm.copy(mode = RentMode.DIVIDED, divisions = listOf(unpriced, room300))
        assertEquals(300.0, ListingBuilder.build(divided, null, host, ListingStatus.ACTIVE).baseMonthlyRateUsd, 0.0)
        // An edit replaces a stored default the same way.
        val stored = ListingBuilder.build(divided, null, host, ListingStatus.ACTIVE).copy(baseMonthlyRateUsd = 500.0)
        assertEquals(300.0, ListingBuilder.build(divided, stored, host, ListingStatus.ACTIVE).baseMonthlyRateUsd, 0.0)
        // Nothing priced yet (a draft): no figure, so no invented price.
        val draft = newForm.copy(mode = RentMode.DIVIDED, divisions = listOf(unpriced))
        assertEquals(0.0, ListingBuilder.build(draft, null, host, ListingStatus.DRAFT).baseMonthlyRateUsd, 0.0)
    }

    @Test
    fun aBlankNameIsTheCityAndCategory() {
        val listing = ListingBuilder.build(newForm.copy(title = "", categoryName = "Clinic"), null, host, ListingStatus.DRAFT)
        assertEquals("Beirut Clinic", listing.title)
        val noCity = ListingBuilder.build(newForm.copy(title = "", city = "", spaceType = SpaceType.CENTER), null, host, ListingStatus.DRAFT)
        assertEquals(SpaceType.CENTER.displayName, noCity.title)
    }

    @Test
    fun anOldListingOpensAndSavesBackUnchanged() {
        val stored = mockSpace1.copy(
            locationPinned = true,
            verificationDocUrl = "gs://bucket/proof.pdf",
            videoTourDurationSec = 25,
            ownerProfilePictureUrl = "https://example.com/rania.jpg",
            ownerName = "Rania Host",
            ownerEmail = "host@example.com",
            isVerified = false
        )
        val saved = ListingBuilder.build(formOf(stored), stored, host.copy(id = stored.ownerId), stored.status)
        assertEquals(stored.pricing, saved.pricing)
        assertEquals(stored.imageUrls, saved.imageUrls)
        assertEquals(stored.subdivisions, saved.subdivisions)
        // Free floor text ("2nd Floor") is kept until the host changes the floor.
        assertEquals("2nd Floor", saved.floorInfo)
        assertEquals(stored.essentialFacilities, saved.essentialFacilities)
        assertEquals(stored.complementarySpecialties, saved.complementarySpecialties)
        assertEquals(stored.residentPractitioners, saved.residentPractitioners)
        assertEquals(stored.equipment, saved.equipment)
        assertEquals(stored.rules, saved.rules)
        assertEquals(stored.isShared, saved.isShared)
        assertEquals(stored.ownershipProofUrl, saved.ownershipProofUrl)
        assertEquals("gs://bucket/proof.pdf", saved.verificationDocUrl)
        assertEquals(25, saved.videoTourDurationSec)
        assertEquals(stored.lat, saved.lat, 0.0)
        assertEquals(stored.baseMonthlyRateUsd != 0.0, saved.baseMonthlyRateUsd != 0.0)
    }

    @Test
    fun anAdminEditKeepsTheOwnersDetails() {
        val stored = mockSpace1.copy(ownerProfilePictureUrl = "https://example.com/owner.jpg")
        val saved = ListingBuilder.build(formOf(stored), stored, admin, stored.status)
        assertEquals(stored.ownerId, saved.ownerId)
        assertEquals(stored.ownerName, saved.ownerName)
        assertEquals(stored.ownerEmail, saved.ownerEmail)
        assertEquals("https://example.com/owner.jpg", saved.ownerProfilePictureUrl)
    }

    @Test
    fun monthlyEquivalentForTheLegacyField() {
        assertEquals(600.0, ListingBuilder.monthlyEquivalent(monthly), 0.0)
        val shifts = QuickPrice.apply(
            ListingDefaults.forStrategy(RentalStrategyType.SHIFT_BASED, kotlinx.datetime.LocalDate(2026, 12, 10)),
            50.0, listOf("Mon"), "08:00", "12:00", kotlinx.datetime.LocalDate(2026, 12, 10)
        )
        assertEquals(50.0 * 20, ListingBuilder.monthlyEquivalent(shifts), 0.0)
    }
}
