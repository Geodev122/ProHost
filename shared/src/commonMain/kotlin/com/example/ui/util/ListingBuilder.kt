package com.example.ui.util

import com.example.data.model.AppUser
import com.example.data.model.Governorate
import com.example.data.model.ListingStatus
import com.example.data.model.MonthlyConfig
import com.example.data.model.PremisesRules
import com.example.data.model.RentalPricingConfig
import com.example.data.model.RentalStrategyType
import com.example.data.model.SpaceListing
import com.example.data.model.SpaceOperatingSchedule
import com.example.data.model.SpaceType
import com.example.data.model.Subdivision
import com.example.util.GeoPoint
import com.example.util.ResolvedAddress

/**
 * The open days as the wizard's day chips show them. Older documents kept Sunday only in isSundayOperating (the separate
 * Sunday switch is gone), so the Sun chip starts ticked for them; otherwise an edit saved them closed on Sundays.
 */
fun SpaceOperatingSchedule.chipDays(): Set<String> =
    if (isSundayOperating && operatingDays.none { it.equals("Sun", ignoreCase = true) }) operatingDays.toSet() + "Sun"
    else operatingDays.toSet()

/** Everything the listing wizard collects, as plain values (the wizard's state; ListingBuilder turns it into a listing). */
data class ListingForm(
    val listingId: String,
    val title: String = "",
    val description: String = "",
    val spaceType: SpaceType = SpaceType.PRIVATE_OFFICE,
    val categoryId: String? = null,
    val categoryName: String? = null,
    val governorate: Governorate = Governorate.BEIRUT,
    val district: String = "",
    val streetAddress: String = "",
    val country: String = "",
    val city: String = "",
    val cityEn: String = "",
    /** What is stored as the floor (FloorInfo): an older listing's own text until the host changes the floor. */
    val floorText: String = FloorInfo.stored(1),
    val pin: GeoPoint? = null,
    val ownerPhone: String = "",
    val specialties: List<String> = emptyList(),
    val operatingDays: List<String> = listOf("Mon", "Tue", "Wed", "Thu", "Fri", "Sat"),
    val openingHour: String = "08:00",
    val closingHour: String = "20:00",
    val closedDates: List<String> = emptyList(),
    val facilities: List<String> = emptyList(),
    val smokingAllowed: Boolean = false,
    val foodAllowed: Boolean = true,
    val petsAllowed: Boolean = false,
    val offHoursAccess: Boolean = true,
    val mode: RentMode = RentMode.WHOLE,
    val divisions: List<Subdivision> = emptyList()
)

/** The wizard's address fields, filled from the pin or typed by the host. */
data class PinAddress(val street: String, val district: String, val city: String, val cityEn: String, val country: String) {
    /**
     * These fields after the pin moved to [found]. A lookup that failed (no country) keeps what the host had. In another city the old
     * street and area go even when the new pin has none: an old street beside a new city sends people to the wrong place.
     */
    fun movedTo(found: ResolvedAddress): PinAddress {
        val line = listOf(found.street, found.area).filter { it.isNotBlank() }.joinToString(", ")
        if (found.country.isBlank()) return copy(street = line.ifBlank { street }, district = found.area.ifBlank { district })
        val sameCity = found.city.trim().equals(city.trim(), ignoreCase = true) && found.country.trim().equals(country.trim(), ignoreCase = true)
        return PinAddress(
            street = line.ifBlank { if (sameCity) street else "" },
            district = found.area.ifBlank { if (sameCity) district else "" },
            city = found.city,
            cityEn = found.cityEn,
            country = found.country
        )
    }
}

/**
 * The listing the wizard saves (pure; ListingBuilderTest). Publish, Save draft, auto-save and an edit's Save all build it here,
 * so they can never disagree. Server-owned fields are never decided here (the repository's keepingServerOwnedFields and
 * toOwnerWriteMap() take care of them).
 */
object ListingBuilder {
    /**
     * [form] as a listing with [status]. [existing] is the listing being edited (or the draft being continued); [user] is who
     * is editing. [fallbackPin] is a geocoded address when no pin was dropped; [jitter] spreads unpinned listings around their
     * governorate's centre (random in the app, fixed in tests).
     */
    fun build(
        form: ListingForm,
        existing: SpaceListing?,
        user: AppUser,
        status: ListingStatus,
        fallbackPin: GeoPoint? = null,
        jitter: () -> Double = { (-20..20).random() / 1000.0 }
    ): SpaceListing {
        val shape = ListingDivisions.toListingShape(form.mode, form.divisions, form.facilities, form.specialties)
        val monthly = when {
            shape.subdivisions.isNotEmpty() -> dividedMonthly(shape.subdivisions)
            form.divisions.isNotEmpty() -> monthlyEquivalent(shape.pricing)
            else -> existing?.baseMonthlyRateUsd ?: 500.0
        }
        val pin = form.pin
        val lat = pin?.latitude ?: fallbackPin?.latitude ?: (form.governorate.centerLat + jitter())
        val lng = pin?.longitude ?: fallbackPin?.longitude ?: (form.governorate.centerLng + jitter())
        // A host editing their own listing writes their current details; an admin editing someone else's keeps the owner's.
        val ownListing = existing == null || existing.ownerId == user.id
        return SpaceListing(
            id = form.listingId,
            title = form.title.ifBlank {
                listOf(form.city.trim(), form.categoryName ?: form.spaceType.displayName).filter { it.isNotBlank() }.joinToString(" ")
            },
            description = form.description,
            spaceType = form.spaceType,
            spaceCategoryId = form.categoryId,
            spaceCategoryName = form.categoryName,
            governorate = form.governorate,
            district = form.district.trim(),
            streetAddress = form.streetAddress.trim(),
            country = form.country.trim(),
            city = form.city.trim(),
            cityEn = form.cityEn.trim(),
            capacity = shape.capacity,
            floorInfo = form.floorText,
            lat = lat,
            lng = lng,
            locationPinned = pin != null,
            // No longer asked in the wizard; a listing keeps what it had.
            isShared = existing?.isShared ?: true,
            complementarySpecialties = shape.hashtags,
            // The booking-accept flow keeps this list; a save never resets it.
            residentPractitioners = existing?.residentPractitioners ?: emptyList(),
            essentialFacilities = shape.facilities,
            equipment = existing?.equipment ?: emptyList(),
            pricing = shape.pricing,
            rules = PremisesRules(
                smokingAllowed = form.smokingAllowed,
                foodAllowed = form.foodAllowed,
                petsAllowed = form.petsAllowed,
                visitorPolicy = existing?.rules?.visitorPolicy ?: "",
                offHoursAccess = form.offHoursAccess
            ),
            schedule = SpaceOperatingSchedule(
                openingHour = form.openingHour,
                closingHour = form.closingHour,
                operatingDays = form.operatingDays,
                closedDates = form.closedDates.sorted(),
                blackoutSlots = existing?.schedule?.blackoutSlots ?: emptyList()
            ),
            ownerId = if (ownListing) user.id else existing!!.ownerId,
            ownerName = if (ownListing) user.fullName else existing!!.ownerName,
            ownerPhone = form.ownerPhone,
            ownerEmail = if (ownListing) user.email else existing!!.ownerEmail,
            ownershipProofUrl = existing?.ownershipProofUrl,
            ownershipDocRole = existing?.ownershipDocRole,
            // Written on every save (merge): an edit keeps the verification proof and tour length the listing already has.
            verificationDocUrl = existing?.verificationDocUrl,
            verificationDocType = existing?.verificationDocType,
            videoTourDurationSec = existing?.videoTourDurationSec ?: 10,
            isVerified = false,
            baseMonthlyRateUsd = monthly,
            subdivisions = shape.subdivisions,
            imageUrls = shape.imageUrls,
            ownerProfilePictureUrl = if (ownListing) user.profilePictureUrl else existing!!.ownerProfilePictureUrl,
            status = status
        )
    }

    /**
     * `baseMonthlyRateUsd` for a divided listing: the lowest rough monthly figure of its priced divisions (per-person rooms
     * have none), or 0 when none is priced. Before, a new divided listing kept a default 500, and Explore's map pins and the
     * host's cards read it as a "$500/mo" no division had (integration audit R1.0.60, F6). 0 is never shown as a price.
     */
    fun dividedMonthly(divisions: List<Subdivision>): Double = divisions
        .filter { !AttendeePricing.isPerAttendee(it) && it.pricing.hasRealPrice() }
        .minOfOrNull { monthlyEquivalent(it.pricing) } ?: 0.0

    /** `baseMonthlyRateUsd` for [listing] as it is priced now (mirrored in functions/src/listings/changeSlotPrice.ts). */
    fun baseMonthlyOf(listing: SpaceListing): Double =
        if (listing.subdivisions.isNotEmpty()) dividedMonthly(listing.subdivisions) else monthlyEquivalent(listing.pricing)

    /** The rough monthly figure kept in `baseMonthlyRateUsd` for an undivided listing (legacy display field only). */
    fun monthlyEquivalent(p: RentalPricingConfig): Double = when (p.strategyType) {
        RentalStrategyType.MONTHLY -> (p.monthly ?: MonthlyConfig()).rateUsd
        RentalStrategyType.HOURLY -> {
            val avg = p.hourly?.cellPrices?.values?.average()?.takeIf { !it.isNaN() } ?: 25.0
            avg * 8 * 22
        }
        RentalStrategyType.SHIFT_BASED -> (p.shiftBased?.shifts?.firstOrNull { !it.isUnavailable }?.price ?: 60.0) * 20
        RentalStrategyType.DAY_BASED -> {
            val prices = p.dayBased?.distribution?.values?.map { it.price }?.filter { it > 0.0 } ?: emptyList()
            val rate = prices.average().takeIf { !it.isNaN() } ?: 120.0
            rate * (p.dayBased?.distribution?.size?.takeIf { it > 0 } ?: 4)
        }
    }
}
