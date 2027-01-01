package com.example.ui.util

import com.example.data.model.AttendeePackage
import com.example.data.model.BookingRequest
import com.example.data.model.Level2Type
import com.example.data.model.RentalPricingConfig
import com.example.data.model.RentalStrategyType
import com.example.data.model.ShiftName
import com.example.data.model.SpaceListing
import com.example.data.model.SpaceOperatingSchedule
import com.example.data.model.matchesCategory
import com.example.ui.state.DiscoveryFilterState
import com.example.ui.state.PricingFormulaFilter

/**
 * Explore's room-level filters (owner, 19 Dec 2026: "every filter really changes the listings, on the list and the map, alone
 * or together"). One bookable unit is a division, or the whole place when it has none. A listing shows when at least one of its
 * units passes every room-level filter, and only those units show (as list cards and on the map).
 *
 * Pure: no clock (callers pass `today` and `nowHour`), no platform types. Free/taken reuses [DateSlots], the same rules the
 * availability sheet books with.
 */
object ExploreFilter {

    /** One bookable unit and everything the room-level filters read. */
    data class RentableUnit(
        val subdivisionId: String?,
        val divisionType: Level2Type?,
        val formula: PricingFormulaFilter,
        /**
         * Every price a person can really book in a normal week, in the formula's own unit (per person for
         * [PricingFormulaFilter.PER_ATTENDEE]). Empty when no real price is set.
         */
        val prices: List<Double>,
        val pricing: RentalPricingConfig,
        val schedule: SpaceOperatingSchedule,
        /** The listing's closed dates and the room's own, together. */
        val closedDates: List<String>,
        /** Per-attendee rooms: the fewest people they take. */
        val minPeople: Int = 1,
        /** The most people: the room's capacity, or a per-attendee room's tier limit. Null = not stated / no limit. */
        val maxPeople: Int? = null,
        val isPerAttendee: Boolean = false,
        /** Per-attendee rooms: the price tiers (a group size outside all of them can't be booked). */
        val tiers: List<AttendeePackage> = emptyList()
    )

    /** The standard shift hours, used to read Morning / Mid / Evening / Night on rooms rented by the hour or the day. */
    fun shiftHours(shift: ShiftName): Pair<Int, Int> =
        ListingDefaults.shifts().first { it.name == shift }.let { it.startHour to it.endHour }

    // One normal week, Monday to Sunday: which one doesn't matter, hosts describe a weekly pattern.
    private val ANY_WEEK = (1..7).map { "2024-01-0$it" }

    /** Every slot price offered in a normal week; the config's lowest price when its schedule offers nothing. */
    private fun weekPrices(pricing: RentalPricingConfig, schedule: SpaceOperatingSchedule): List<Double> {
        val offered = ANY_WEEK.flatMap { DateSlots.offeredSlots(pricing, schedule, it) }.map { it.priceUsd }.distinct()
        return offered.ifEmpty { listOfNotNull(SpaceCalculationUtils.lowestPriceFor(pricing)?.amount) }
    }

    fun units(space: SpaceListing): List<RentableUnit> =
        if (space.subdivisions.isNotEmpty()) {
            space.subdivisions.map { sub ->
                val schedule = sub.scheduleOverride ?: space.schedule
                val closed = space.schedule.closedDates + sub.scheduleOverride?.closedDates.orEmpty()
                // A per-attendee room's slot prices are availability markers; its real price is per person, so it is its own
                // formula with its tiers' prices.
                if (AttendeePricing.isPerAttendee(sub)) {
                    val tiers = AttendeePricing.tiersFor(sub)
                    RentableUnit(
                        subdivisionId = sub.id, divisionType = sub.type, formula = PricingFormulaFilter.PER_ATTENDEE,
                        prices = tiers.map { it.pricePerAttendeeUsd }.distinct(), pricing = sub.pricing, schedule = schedule,
                        closedDates = closed, minPeople = AttendeePricing.minAttendees(sub, tiers),
                        maxPeople = AttendeePricing.maxAttendees(sub, tiers), isPerAttendee = true, tiers = tiers
                    )
                } else {
                    RentableUnit(
                        subdivisionId = sub.id, divisionType = sub.type, formula = PricingFormulaFilter.of(sub.pricing.strategyType),
                        prices = weekPrices(sub.pricing, schedule), pricing = sub.pricing,
                        schedule = schedule, closedDates = closed, maxPeople = sub.capacity?.takeIf { it > 0 }
                    )
                }
            }
        } else {
            listOf(
                RentableUnit(
                    subdivisionId = null, divisionType = null, formula = PricingFormulaFilter.of(space.pricing.strategyType),
                    // baseMonthlyRateUsd is a monthly figure: it never stands in for an hourly, shift or day price.
                    prices = weekPrices(space.pricing, space.schedule).ifEmpty {
                        listOfNotNull(space.baseMonthlyRateUsd.takeIf { it > 0.0 && space.pricing.strategyType == RentalStrategyType.MONTHLY })
                    },
                    pricing = space.pricing, schedule = space.schedule, closedDates = space.schedule.closedDates,
                    maxPeople = space.capacity?.takeIf { it > 0 }
                )
            )
        }

    /** The bookings that hold [unit]'s slots: a division's own, or the whole place's (no division id). */
    fun bookingsFor(unit: RentableUnit, bookings: List<BookingRequest>): List<BookingRequest> =
        bookings.filter { b -> if (unit.subdivisionId == null) b.subdivisionId.isNullOrBlank() else b.subdivisionId == unit.subdivisionId }

    /**
     * Whether [unit] can be booked on [date] (ISO) at the chosen time: [shift], or the hours [fromHour] until [toHour], or any
     * time when both are null. Hour, shift and day rooms need a free slot covering every hour of the window; a shift room asked
     * for a shift needs that shift free; a monthly room needs a month starting that day to be free. Today's times that have
     * already started don't count ([nowHour]), as in the availability sheet.
     */
    fun isFree(
        unit: RentableUnit, date: String, today: String, nowHour: Int, bookings: List<BookingRequest>,
        shift: ShiftName? = null, fromHour: Int? = null, toHour: Int? = null
    ): Boolean = freePrices(unit, date, today, nowHour, bookings, shift, fromHour, toHour) != null

    /**
     * The slot prices a person can pay on [date] at the chosen time (see [isFree]), or null when [unit] isn't free then. Any
     * time: every free slot's price. A shift on a shift room: that shift's. A window of hours: the dearest hour or shift it
     * needs, so a room never passes a budget that part of the asked time goes over.
     */
    private fun freePrices(
        unit: RentableUnit, date: String, today: String, nowHour: Int, bookings: List<BookingRequest>,
        shift: ShiftName?, fromHour: Int?, toHour: Int?
    ): List<Double>? {
        val pricing = unit.pricing
        if (pricing.strategyType == RentalStrategyType.MONTHLY) {
            return if (DateSlots.monthlyProblem(date, 1, today, pricing, bookings) == null) unit.prices else null
        }
        val view = DateSlots.dayView(date, today, pricing, unit.schedule, unit.closedDates, bookings)
        if (view.state != DateSlots.DayState.OPEN) return null
        val free = view.slots.filter { !it.taken && (date != today || it.startHour > nowHour) }
        if (free.isEmpty()) return null
        if (shift != null && pricing.strategyType == RentalStrategyType.SHIFT_BASED) {
            return free.filter { it.shiftName == shift.name }.map { it.priceUsd }.ifEmpty { null }
        }
        val window = when {
            fromHour != null && toHour != null && toHour > fromHour -> fromHour to toHour
            shift != null -> shiftHours(shift)
            else -> return free.map { it.priceUsd }
        }
        var dearest = 0.0
        for (h in window.first until window.second) {
            val cheapest = free.filter { it.startHour <= h && h < it.endHour }.minOfOrNull { it.priceUsd } ?: return null
            dearest = maxOf(dearest, cheapest)
        }
        return listOf(dearest)
    }

    /**
     * Whether [people] fit [unit]. Per-attendee rooms take a group only when one of their tiers covers it (as the booking sheet
     * does). Other rooms take up to their capacity; a room whose host stated no capacity stays in (nothing says it is too
     * small; on 19 Dec 2026 no live room stated one).
     */
    fun fitsPeople(unit: RentableUnit, people: Int): Boolean {
        if (people <= 0) return true
        if (unit.isPerAttendee) {
            return people >= unit.minPeople && (unit.maxPeople == null || people <= unit.maxPeople) &&
                (unit.tiers.isEmpty() || AttendeePricing.tierFor(people, unit.tiers) != null)
        }
        val max = unit.maxPeople ?: return true
        return people <= max
    }

    /** What [unit] costs for this filter: a per-attendee room's price per person for that many people, else the free slots' prices. */
    private fun pricesFor(unit: RentableUnit, people: Int, freePrices: List<Double>?): List<Double> = when {
        unit.isPerAttendee && people > 0 -> listOfNotNull(AttendeePricing.tierFor(people, unit.tiers)?.pricePerAttendeeUsd)
        unit.isPerAttendee -> unit.prices
        else -> freePrices ?: unit.prices
    }

    /**
     * The range to filter by when the slider shows [picked] out of [bounds]: whole dollars, as the label prints them (a slider
     * stop at 15.7 reads "$15" and must keep a $15 room), and no limit on an end left at its edge, so a dearer or cheaper room
     * loaded later isn't dropped. Null when neither end was moved.
     */
    fun pickedRange(
        picked: ClosedFloatingPointRange<Float>, bounds: ClosedFloatingPointRange<Float>
    ): ClosedFloatingPointRange<Float>? {
        val low = kotlin.math.floor(picked.start + 0.5f).takeIf { it > bounds.start } ?: 0f
        val high = kotlin.math.floor(picked.endInclusive + 0.5f).takeIf { it < bounds.endInclusive } ?: Float.MAX_VALUE
        return if (low == 0f && high == Float.MAX_VALUE) null else low..high
    }

    /** The unit a price range is read in: the one chosen in the price section, else the single pricing formula picked. */
    fun priceUnitOf(filter: DiscoveryFilterState): PricingFormulaFilter? =
        filter.priceUnit ?: filter.selectedStrategies.singleOrNull()

    /** True when any filter reads single rooms (so a listing may show only some of its rooms). */
    fun hasRoomFilter(filter: DiscoveryFilterState): Boolean =
        filter.selectedDivisionTypes.isNotEmpty() || filter.selectedStrategies.isNotEmpty() ||
            (filter.priceRange != null && priceUnitOf(filter) != null) || filter.date != null || filter.people > 0

    /** Every room-level filter at once; [bookings] are the listing's accepted bookings (all rooms). */
    fun matches(
        unit: RentableUnit, filter: DiscoveryFilterState, today: String, nowHour: Int, bookings: List<BookingRequest>
    ): Boolean {
        if (filter.selectedDivisionTypes.isNotEmpty() && unit.divisionType !in filter.selectedDivisionTypes) return false
        if (filter.selectedStrategies.isNotEmpty() && unit.formula !in filter.selectedStrategies) return false
        if (!fitsPeople(unit, filter.people)) return false
        val freePrices = filter.date?.let { date ->
            freePrices(unit, date, today, nowHour, bookingsFor(unit, bookings), filter.shift, filter.fromHour, filter.toHour) ?: return false
        }
        val range = filter.priceRange
        val priceUnit = priceUnitOf(filter)
        if (range != null && priceUnit != null) {
            if (unit.formula != priceUnit) return false
            if (pricesFor(unit, filter.people, freePrices).none { it.toFloat() in range }) return false
        }
        return true
    }

    /** Lowest..highest real price per pricing formula across [units] (whole dollars; never zero-width). */
    fun priceBounds(units: List<RentableUnit>): Map<PricingFormulaFilter, ClosedFloatingPointRange<Float>> =
        units.groupBy { it.formula }
            .mapValues { (_, list) -> list.flatMap { it.prices }.filter { it > 0.0 }.map { it.toFloat() } }
            .filterValues { it.isNotEmpty() }
            .mapValues { (_, prices) ->
                val min = kotlin.math.floor(prices.min())
                val max = kotlin.math.ceil(prices.max())
                min..(if (max > min) max else min + 1f)
            }

    /** What Explore shows: the listings that pass every filter and, when a filter reads single rooms, which rooms of each. */
    data class Result(val listings: List<SpaceListing>, val matchingSubdivisionIds: Map<String, Set<String>>)

    /**
     * Every filter and the search at once over [listings] (already the ones this person may see). [bookingsOf] gives a
     * listing's accepted bookings (all its rooms).
     */
    fun search(
        listings: List<SpaceListing>, filter: DiscoveryFilterState, query: String, today: String, nowHour: Int,
        bookingsOf: (String) -> List<BookingRequest> = { emptyList() }
    ): Result {
        val tokens = ExploreText.tokens(query)
        val countries = filter.selectedCountries.map { ExploreText.country(it) }.toSet()
        val roomFilterActive = hasRoomFilter(filter)
        val rooms = mutableMapOf<String, Set<String>>()
        val shown = listings.filter { space ->
            val passes = (filter.selectedCategoryIds.isEmpty() || filter.selectedCategoryIds.any { space.matchesCategory(it) }) &&
                (!filter.onlyVerified || space.isVerified) &&
                (countries.isEmpty() || ExploreText.country(space.country) in countries) &&
                (tokens.isEmpty() || ExploreText.of(space).let { text -> tokens.all { it in text } })
            if (!passes) return@filter false
            val bookings = bookingsOf(space.id)
            val matching = units(space).filter { matches(it, filter, today, nowHour, bookings) }
            if (roomFilterActive && space.subdivisions.isNotEmpty()) rooms[space.id] = matching.mapNotNull { it.subdivisionId }.toSet()
            matching.isNotEmpty()
        }
        return Result(shown, rooms)
    }
}
