package com.example.ui.util

import com.example.data.model.Level2Type
import com.example.data.model.RentalPricingConfig
import com.example.data.model.SpaceListing
import com.example.data.model.Subdivision
import com.example.data.model.SubdivisionPricingMode

/** How a place is offered: as one whole place, or in divisions (rooms, desks, halls…). */
enum class RentMode { WHOLE, DIVIDED }

/**
 * How the listing wizard's "Divisions" step maps onto a listing (pure, unit-tested in ListingDivisionsTest).
 *
 * The host first says how the place is rented ([RentMode]). The whole place is one card that is saved as the listing's own
 * `pricing`, `capacity` and photos, with no `subdivisions`. Divisions are saved as `subdivisions` (one division stays a
 * division). There is no separate cover: the listing's photos are the whole place's photos, or the first photo of each
 * division in order, so Explore, the listing page and the server's "at least one photo" check keep reading `imageUrls`.
 */
object ListingDivisions {
    /** Id of the card that stands for the whole place (never stored: a whole place has no `subdivisions`). */
    const val WHOLE_PLACE_ID = "SUB-WHOLE"

    data class Shape(
        val pricing: RentalPricingConfig,
        val subdivisions: List<Subdivision>,
        val imageUrls: List<String>,
        val facilities: List<String>,
        val hashtags: List<String>,
        /** The whole place's capacity (null when divided: each division has its own). */
        val capacity: Int? = null
    )

    /**
     * [divisions] in the maps a listing is stored with, copied into plain `ArrayList` / `LinkedHashMap`s: what a screen can keep when
     * Android rebuilds it. [fromSavedState] reads them back through the listing's own reader, so nothing is parsed twice here.
     */
    fun toSavedState(divisions: List<Subdivision>): Any =
        plain(SpaceListing.fromFirestoreMap("", emptyMap()).copy(subdivisions = divisions).toFirestoreMap()["subdivisions"]) ?: ArrayList<Any?>()

    fun fromSavedState(saved: Any): List<Subdivision> =
        SpaceListing.fromFirestoreMap("", mapOf("subdivisions" to saved)).subdivisions

    private fun plain(value: Any?): Any? = when (value) {
        is Map<*, *> -> LinkedHashMap<String, Any?>().also { out -> value.forEach { (k, v) -> out[k.toString()] = plain(v) } }
        is Collection<*> -> value.mapTo(ArrayList<Any?>()) { plain(it) }
        else -> value
    }

    /** How [listing] is rented today (a new listing starts as the whole place). */
    fun modeOf(listing: SpaceListing?): RentMode = if (listing?.subdivisions?.isNotEmpty() == true) RentMode.DIVIDED else RentMode.WHOLE

    /** The card that stands for the whole place. */
    fun wholePlace(
        name: String,
        type: Level2Type,
        pricing: RentalPricingConfig = RentalPricingConfig.default(),
        photos: List<String> = emptyList(),
        capacity: Int? = null
    ): Subdivision = Subdivision(id = WHOLE_PLACE_ID, name = name, type = type, imageUrls = photos, pricing = pricing, capacity = capacity)

    /**
     * The cards the wizard edits for an existing listing. A whole place is one card holding every listing photo. A divided
     * listing keeps its divisions; photos the listing had of its own (the cover asked for before 1.0.60) go after the first
     * division's photos, so nothing disappears and that division's Explore card and room page still lead with its own photo
     * (integration audit R1.0.60, F2: at the front, a brand-logo cover would replace the room's photo once the edit is saved).
     */
    fun openForEditing(listing: SpaceListing, wholePlaceType: Level2Type): List<Subdivision> {
        if (listing.subdivisions.isEmpty()) {
            return listOf(wholePlace(listing.title, wholePlaceType, listing.pricing, listing.imageUrls.distinct(), listing.capacity))
        }
        val inDivisions = listing.subdivisions.flatMap { it.imageUrls }.toSet()
        val own = listing.imageUrls.filter { it !in inDivisions }.distinct()
        if (own.isEmpty()) return listing.subdivisions
        val first = listing.subdivisions.first()
        return listOf(first.copy(imageUrls = (first.imageUrls + own).distinct())) + listing.subdivisions.drop(1)
    }

    /** True once at least one division has a real price (per-attendee: configured tiers) — part of the publish gate. */
    fun hasRealPricing(divisions: List<Subdivision>): Boolean = divisions.any {
        if (AttendeePricing.isPerAttendee(it)) AttendeePricing.isConfigured(it) else it.pricing.hasRealPrice()
    }

    /**
     * The first space still missing its maximum capacity, or null when every one states it (owner, 21 Dec 2026: hosts say how
     * many people a space fits; a desk is 1, a room with three chairs is 3). Per-attendee divisions set their numbers with
     * their tiers and need none. The whole place is the one division of a WHOLE listing.
     */
    fun missingCapacity(divisions: List<Subdivision>): Subdivision? =
        divisions.firstOrNull { !AttendeePricing.isPerAttendee(it) && (it.capacity ?: 0) <= 0 }

    /** The listing's photos: the whole place's, or each division's first photo in order. */
    fun photosOf(mode: RentMode, divisions: List<Subdivision>): List<String> = when (mode) {
        RentMode.WHOLE -> divisions.firstOrNull()?.imageUrls.orEmpty().distinct()
        RentMode.DIVIDED -> divisions.mapNotNull { it.imageUrls.firstOrNull() }.distinct()
    }

    /** The listing fields for [divisions] rented as [mode]. */
    fun toListingShape(mode: RentMode, divisions: List<Subdivision>, facilities: List<String>, hashtags: List<String>): Shape {
        if (mode == RentMode.WHOLE) {
            val d = divisions.firstOrNull()
            return Shape(
                pricing = d?.pricing ?: RentalPricingConfig.default(),
                subdivisions = emptyList(),
                imageUrls = photosOf(mode, divisions),
                facilities = (facilities + d?.amenities.orEmpty()).distinct(),
                hashtags = (hashtags + d?.hashtags.orEmpty()).distinct(),
                capacity = d?.capacity
            )
        }
        return Shape(
            pricing = RentalPricingConfig.default(),
            subdivisions = divisions,
            imageUrls = photosOf(mode, divisions),
            facilities = facilities,
            hashtags = hashtags
        )
    }

    /** Whole place → divisions: the whole place's card becomes the first division (new id [newId]) when it holds anything. */
    fun toDivided(divisions: List<Subdivision>, newId: String): List<Subdivision> {
        val whole = divisions.firstOrNull() ?: return emptyList()
        val holdsSomething = whole.pricing.hasRealPrice() || whole.imageUrls.isNotEmpty()
        return if (holdsSomething) listOf(whole.copy(id = newId)) else emptyList()
    }

    /**
     * Divisions → the whole place: the first division becomes the whole place's card. A per-person room or one with its own
     * hours can't price a whole place, so those parts start over.
     */
    fun toWhole(divisions: List<Subdivision>, name: String, type: Level2Type): List<Subdivision> {
        val first = divisions.firstOrNull() ?: return listOf(wholePlace(name, type))
        val perPerson = first.pricingMode == SubdivisionPricingMode.PER_ATTENDEE
        return listOf(
            wholePlace(
                name = name,
                type = first.type,
                pricing = if (perPerson) RentalPricingConfig.default() else first.pricing,
                photos = first.imageUrls,
                capacity = first.capacity
            )
        )
    }

    /**
     * [updated] with the live prices of the divisions people have booked ([lockedIds]; [WHOLE_PLACE_ID] for a booked whole
     * place). The wizard shows those prices read-only and changes them only through Change price (`changeSlotPrice`), which
     * writes the listing while the wizard is open: a save must not put the old prices back. Change price can also reach a division
     * nobody booked: with [opened] (the listing when the wizard opened), prices the host did not touch in the wizard stay live too.
     * Days and hours opened in this edit get the place's one price (QuickPrice.followOpenTimes).
     */
    fun withLivePrices(updated: SpaceListing, live: SpaceListing, lockedIds: Set<String>, opened: SpaceListing? = null): SpaceListing {
        val result = if (updated.subdivisions.isEmpty()) {
            val untouched = opened != null && opened.subdivisions.isEmpty() && updated.pricing == opened.pricing
            if (live.subdivisions.isEmpty() && (WHOLE_PLACE_ID in lockedIds || untouched)) {
                updated.copy(pricing = QuickPrice.followOpenTimes(live.pricing, OpenTimes.of(live.schedule), OpenTimes.of(updated.schedule)))
            } else updated
        } else {
            val liveById = live.subdivisions.associateBy { it.id }
            val openedById = opened?.subdivisions.orEmpty().associateBy { it.id }
            updated.copy(subdivisions = updated.subdivisions.map { d ->
                val l = liveById[d.id]
                val o = openedById[d.id]
                val untouched = o != null && d.pricing == o.pricing && d.attendeeTiers == o.attendeeTiers
                if (l == null || (d.id !in lockedIds && !untouched)) d else {
                    val pricing = if (AttendeePricing.isPerAttendee(l)) l.pricing else QuickPrice.followOpenTimes(
                        l.pricing,
                        OpenTimes.of(l.scheduleOverride ?: live.schedule),
                        OpenTimes.of(d.scheduleOverride ?: updated.schedule)
                    )
                    d.copy(pricing = pricing, attendeeTiers = l.attendeeTiers)
                }
            })
        }
        // The figure kept for old readers follows the prices that are really saved.
        return if (result == updated) updated else result.copy(baseMonthlyRateUsd = ListingBuilder.baseMonthlyOf(result))
    }
}
