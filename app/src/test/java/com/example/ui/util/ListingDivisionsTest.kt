package com.example.ui.util

import com.example.data.model.AttendeePackage
import com.example.data.model.Level2Type
import com.example.data.model.MonthlyConfig
import com.example.data.model.RentalPricingConfig
import com.example.data.model.RentalStrategyType
import com.example.data.model.Subdivision
import com.example.data.model.SubdivisionPricingMode
import com.example.demoSpaces
import com.example.ui.preview.mockSpace1
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ListingDivisionsTest {
    private val monthly = RentalPricingConfig(RentalStrategyType.MONTHLY, monthly = MonthlyConfig(rateUsd = 500.0))
    private val room = Subdivision(
        id = "SUB-A", name = "Room A", type = Level2Type.ROOMS,
        imageUrls = listOf("a1", "a2"), amenities = listOf("Wi-Fi", "Sink"), hashtags = listOf("dental"),
        pricing = monthly
    )
    private val roomB = room.copy(id = "SUB-B", name = "Room B", imageUrls = listOf("b1"))

    @Test
    fun modeFollowsTheStoredDivisions() {
        assertEquals(RentMode.WHOLE, ListingDivisions.modeOf(null))
        assertEquals(RentMode.WHOLE, ListingDivisions.modeOf(mockSpace1))
        assertEquals(RentMode.DIVIDED, ListingDivisions.modeOf(mockSpace1.copy(subdivisions = listOf(room))))
    }

    @Test
    fun theWholePlaceIsSavedAsTheListingItself() {
        val whole = ListingDivisions.wholePlace("Clinic", Level2Type.OFFICE, monthly, listOf("p1", "p2", "p1"), capacity = 6)
            .copy(amenities = listOf("Sink"), hashtags = listOf("dental"))
        val shape = ListingDivisions.toListingShape(RentMode.WHOLE, listOf(whole), listOf("Wi-Fi", "Parking"), listOf("dentist"))
        assertEquals(monthly, shape.pricing)
        assertEquals(emptyList<Subdivision>(), shape.subdivisions)
        assertEquals(listOf("p1", "p2"), shape.imageUrls)
        assertEquals(listOf("Wi-Fi", "Parking", "Sink"), shape.facilities)
        assertEquals(listOf("dentist", "dental"), shape.hashtags)
        assertEquals(6, shape.capacity)
    }

    @Test
    fun oneDivisionStaysADivision() {
        // Renting "in divisions" with one division keeps it as a named division (the host chose divisions).
        val shape = ListingDivisions.toListingShape(RentMode.DIVIDED, listOf(room), listOf("Wi-Fi"), emptyList())
        assertEquals(listOf(room), shape.subdivisions)
        assertEquals(RentalPricingConfig.default(), shape.pricing)
        assertEquals(listOf("a1"), shape.imageUrls)
        assertEquals(listOf("Wi-Fi"), shape.facilities)
        assertEquals(null, shape.capacity)
    }

    @Test
    fun dividedPhotosAreEachDivisionsFirstPhoto() {
        val noPhoto = roomB.copy(id = "SUB-C", imageUrls = emptyList())
        assertEquals(listOf("a1", "b1"), ListingDivisions.photosOf(RentMode.DIVIDED, listOf(room, noPhoto, roomB)))
        assertEquals(listOf("a1", "a2"), ListingDivisions.photosOf(RentMode.WHOLE, listOf(room, roomB)))
        assertEquals(emptyList<String>(), ListingDivisions.photosOf(RentMode.DIVIDED, emptyList()))
    }

    @Test
    fun publishNeedsARealPrice() {
        assertFalse(ListingDivisions.hasRealPricing(emptyList()))
        assertFalse(ListingDivisions.hasRealPricing(listOf(ListingDivisions.wholePlace("", Level2Type.OFFICE))))
        assertTrue(ListingDivisions.hasRealPricing(listOf(room, roomB)))
        val perAttendee = room.copy(
            pricingMode = SubdivisionPricingMode.PER_ATTENDEE,
            pricing = RentalPricingConfig(RentalStrategyType.HOURLY),
            attendeeTiers = emptyList()
        )
        assertFalse(ListingDivisions.hasRealPricing(listOf(perAttendee)))
    }

    @Test
    fun anUndividedListingOpensAsTheWholePlaceAndSavesBackTheSame() {
        val listing = mockSpace1.copy(imageUrls = listOf("cover", "p1", "p2"), capacity = 12)
        val cards = ListingDivisions.openForEditing(listing, Level2Type.OFFICE)
        assertEquals(1, cards.size)
        assertEquals(ListingDivisions.WHOLE_PLACE_ID, cards[0].id)
        assertEquals(listing.title, cards[0].name)
        assertEquals(listOf("cover", "p1", "p2"), cards[0].imageUrls)
        assertEquals(12, cards[0].capacity)
        val shape = ListingDivisions.toListingShape(RentMode.WHOLE, cards, listing.essentialFacilities, listing.complementarySpecialties)
        assertEquals(listing.pricing, shape.pricing)
        assertEquals(listing.imageUrls, shape.imageUrls)
        assertEquals(listing.essentialFacilities, shape.facilities)
        assertEquals(listing.complementarySpecialties, shape.hashtags)
        assertEquals(12, shape.capacity)
    }

    @Test
    fun anOldDividedListingsCoverMovesIntoTheFirstDivision() {
        // Before 1.0.60 a divided listing had a cover of its own (imageUrls[0]); it now follows the first division's photos,
        // so nothing disappears and the first division still leads with its own photo (audit R1.0.60, F2).
        val listing = demoSpaces().first().copy(imageUrls = listOf("cover", "g1", "a1"), subdivisions = listOf(room, roomB))
        val cards = ListingDivisions.openForEditing(listing, Level2Type.ROOMS)
        assertEquals(listOf("a1", "a2", "cover", "g1"), cards[0].imageUrls)
        assertEquals(roomB, cards[1])
        val shape = ListingDivisions.toListingShape(RentMode.DIVIDED, cards, emptyList(), emptyList())
        assertEquals(listOf("a1", "b1"), shape.imageUrls)
    }

    @Test
    fun aDividedListingWithoutOwnPhotosOpensUnchanged() {
        val listing = demoSpaces().first().copy(imageUrls = listOf("a1", "b1"), subdivisions = listOf(room, roomB))
        assertEquals(listOf(room, roomB), ListingDivisions.openForEditing(listing, Level2Type.ROOMS))
    }

    @Test
    fun wholeToDividedKeepsWhatTheHostAlreadySet() {
        val whole = ListingDivisions.wholePlace("Clinic", Level2Type.OFFICE, monthly, listOf("p1"))
        val divided = ListingDivisions.toDivided(listOf(whole), "SUB-NEW")
        assertEquals(1, divided.size)
        assertEquals("SUB-NEW", divided[0].id)
        assertEquals(monthly, divided[0].pricing)
        assertEquals(listOf("p1"), divided[0].imageUrls)
        // An empty whole place starts the divisions empty.
        assertEquals(emptyList<Subdivision>(), ListingDivisions.toDivided(listOf(ListingDivisions.wholePlace("", Level2Type.OFFICE)), "SUB-X"))
        assertEquals(emptyList<Subdivision>(), ListingDivisions.toDivided(emptyList(), "SUB-X"))
    }

    @Test
    fun dividedToWholeUsesTheFirstDivision() {
        val whole = ListingDivisions.toWhole(listOf(room.copy(capacity = 4), roomB), "Clinic", Level2Type.OFFICE)
        assertEquals(1, whole.size)
        assertEquals(ListingDivisions.WHOLE_PLACE_ID, whole[0].id)
        assertEquals("Clinic", whole[0].name)
        assertEquals(monthly, whole[0].pricing)
        assertEquals(listOf("a1", "a2"), whole[0].imageUrls)
        assertEquals(4, whole[0].capacity)
        // A per-person room can't price a whole place: its pricing starts over.
        val perPerson = room.copy(
            pricingMode = SubdivisionPricingMode.PER_ATTENDEE,
            attendeeTiers = listOf(AttendeePackage(id = "T1", name = "Up to 10", pricePerAttendeeUsd = 10.0))
        )
        assertEquals(RentalPricingConfig.default(), ListingDivisions.toWhole(listOf(perPerson), "Clinic", Level2Type.OFFICE)[0].pricing)
        assertEquals(ListingDivisions.WHOLE_PLACE_ID, ListingDivisions.toWhole(emptyList(), "Clinic", Level2Type.OFFICE)[0].id)
    }

    @Test
    fun aSaveKeepsTheLivePricesOfBookedDivisions() {
        val livePrice = RentalPricingConfig(RentalStrategyType.MONTHLY, monthly = MonthlyConfig(rateUsd = 650.0))
        val tiers = listOf(AttendeePackage(id = "T1", name = "Up to 10", pricePerAttendeeUsd = 12.0))
        val live = mockSpace1.copy(subdivisions = listOf(room.copy(pricing = livePrice, attendeeTiers = tiers), roomB))
        val edited = mockSpace1.copy(subdivisions = listOf(room.copy(name = "Room A+"), roomB.copy(pricing = livePrice)))
        val saved = ListingDivisions.withLivePrices(edited, live, setOf("SUB-A"))
        assertEquals("Room A+", saved.subdivisions[0].name)
        assertEquals(livePrice, saved.subdivisions[0].pricing)
        assertEquals(tiers, saved.subdivisions[0].attendeeTiers)
        // An unbooked division keeps the host's edit.
        assertEquals(livePrice, saved.subdivisions[1].pricing)
        assertEquals(edited, ListingDivisions.withLivePrices(edited, live, emptySet()))
    }

    @Test
    fun aSaveKeepsTheLivePriceOfABookedWholePlace() {
        val livePrice = RentalPricingConfig(RentalStrategyType.MONTHLY, monthly = MonthlyConfig(rateUsd = 900.0))
        val live = mockSpace1.copy(pricing = livePrice)
        val edited = mockSpace1.copy(title = "New name", pricing = monthly)
        val saved = ListingDivisions.withLivePrices(edited, live, setOf(ListingDivisions.WHOLE_PLACE_ID))
        assertEquals("New name", saved.title)
        assertEquals(livePrice, saved.pricing)
    }

    @Test
    fun everySpaceNotRentedPerAttendeeStatesItsMaximumCapacity() {
        // Owner, 21 Dec 2026: a desk is 1, a room with three chairs is 3; per-attendee rooms set their numbers with their tiers.
        val desk = room.copy(id = "DESK", name = "Desk", capacity = 1)
        val threeChairs = roomB.copy(capacity = 3)
        val perPerson = room.copy(
            id = "HALL", name = "Hall", capacity = null,
            pricing = RentalPricingConfig(RentalStrategyType.HOURLY),
            pricingMode = SubdivisionPricingMode.PER_ATTENDEE,
            attendeeTiers = listOf(AttendeePackage(id = "T1", name = "Up to 10", pricePerAttendeeUsd = 10.0))
        )
        assertEquals(null, ListingDivisions.missingCapacity(listOf(desk, threeChairs, perPerson)))
        assertEquals("Room A", ListingDivisions.missingCapacity(listOf(desk, room, roomB))?.name)
        assertEquals("Room B", ListingDivisions.missingCapacity(listOf(desk, roomB.copy(capacity = 0)))?.name)
        // The whole place is the listing's one division and needs it too.
        val whole = ListingDivisions.wholePlace("Clinic", Level2Type.OFFICE, monthly, listOf("p1"))
        assertEquals(ListingDivisions.WHOLE_PLACE_ID, ListingDivisions.missingCapacity(listOf(whole))?.id)
        assertEquals(null, ListingDivisions.missingCapacity(listOf(whole.copy(capacity = 6))))
        // A monthly room is never per person, so it always needs a capacity.
        assertEquals("Room A", ListingDivisions.missingCapacity(listOf(room.copy(pricingMode = SubdivisionPricingMode.PER_ATTENDEE)))?.name)
    }
}
