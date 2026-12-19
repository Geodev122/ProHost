package com.example.ui.util

import com.example.data.model.BookingRequest
import com.example.data.model.Level2Type
import com.example.data.model.RentalPricingConfig
import com.example.data.model.RentalStrategyType
import com.example.data.model.ShiftName
import com.example.data.model.SpaceListing
import com.example.data.model.SpaceOperatingSchedule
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
        /** In the formula's own unit: per person for [PricingFormulaFilter.PER_ATTENDEE]. Null when no real price is set. */
        val price: Double?,
        val pricing: RentalPricingConfig,
        val schedule: SpaceOperatingSchedule,
        /** The listing's closed dates and the room's own, together. */
        val closedDates: List<String>,
        /** Per-attendee rooms: the fewest people they take. */
        val minPeople: Int = 1,
        /** The most people: the room's capacity, or a per-attendee room's tier limit. Null = not stated / no limit. */
        val maxPeople: Int? = null,
        val isPerAttendee: Boolean = false
    )

    /** The standard shift hours, used to read Morning / Mid / Evening / Night on rooms rented by the hour or the day. */
    fun shiftHours(shift: ShiftName): Pair<Int, Int> =
        ListingDefaults.shifts().first { it.name == shift }.let { it.startHour to it.endHour }

    fun units(space: SpaceListing): List<RentableUnit> =
        if (space.subdivisions.isNotEmpty()) {
            space.subdivisions.map { sub ->
                val schedule = sub.scheduleOverride ?: space.schedule
                val closed = space.schedule.closedDates + sub.scheduleOverride?.closedDates.orEmpty()
                // A per-attendee room's slot prices are availability markers; its real price is per person, so it is its own
                // formula with its cheapest tier as the price.
                if (AttendeePricing.isPerAttendee(sub)) {
                    val tiers = AttendeePricing.tiersFor(sub)
                    RentableUnit(
                        subdivisionId = sub.id, divisionType = sub.type, formula = PricingFormulaFilter.PER_ATTENDEE,
                        price = tiers.minOfOrNull { it.pricePerAttendeeUsd }, pricing = sub.pricing, schedule = schedule,
                        closedDates = closed, minPeople = AttendeePricing.minAttendees(sub, tiers),
                        maxPeople = AttendeePricing.maxAttendees(sub, tiers), isPerAttendee = true
                    )
                } else {
                    RentableUnit(
                        subdivisionId = sub.id, divisionType = sub.type, formula = PricingFormulaFilter.of(sub.pricing.strategyType),
                        price = SpaceCalculationUtils.lowestPriceFor(sub.pricing)?.amount, pricing = sub.pricing,
                        schedule = schedule, closedDates = closed, maxPeople = sub.capacity?.takeIf { it > 0 }
                    )
                }
            }
        } else {
            listOf(
                RentableUnit(
                    subdivisionId = null, divisionType = null, formula = PricingFormulaFilter.of(space.pricing.strategyType),
                    price = SpaceCalculationUtils.lowestPriceFor(space.pricing)?.amount ?: space.baseMonthlyRateUsd.takeIf { it > 0.0 },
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
    ): Boolean {
        val pricing = unit.pricing
        if (pricing.strategyType == RentalStrategyType.MONTHLY) {
            return DateSlots.monthlyProblem(date, 1, today, pricing, bookings) == null
        }
        val view = DateSlots.dayView(date, today, pricing, unit.schedule, unit.closedDates, bookings)
        if (view.state != DateSlots.DayState.OPEN) return false
        val free = view.slots.filter { !it.taken && (date != today || it.startHour > nowHour) }
        if (free.isEmpty()) return false
        if (shift != null && pricing.strategyType == RentalStrategyType.SHIFT_BASED) {
            return free.any { it.shiftName == shift.name }
        }
        val window = when {
            fromHour != null && toHour != null && toHour > fromHour -> fromHour to toHour
            shift != null -> shiftHours(shift)
            else -> return true
        }
        return (window.first until window.second).all { h -> free.any { it.startHour <= h && h < it.endHour } }
    }

    /**
     * Whether [people] fit [unit]. Per-attendee rooms take their tier range. Other rooms take up to their capacity; a room
     * whose host stated no capacity stays in (nothing says it is too small; on 19 Dec 2026 no live room stated one).
     */
    fun fitsPeople(unit: RentableUnit, people: Int): Boolean {
        if (people <= 0) return true
        if (unit.isPerAttendee) return people >= unit.minPeople && (unit.maxPeople == null || people <= unit.maxPeople)
        val max = unit.maxPeople ?: return true
        return people <= max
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
        val range = filter.priceRange
        val priceUnit = priceUnitOf(filter)
        if (range != null && priceUnit != null) {
            if (unit.formula != priceUnit) return false
            val price = unit.price ?: return false
            if (price.toFloat() !in range) return false
        }
        if (!fitsPeople(unit, filter.people)) return false
        val date = filter.date
        if (date != null && !isFree(unit, date, today, nowHour, bookingsFor(unit, bookings), filter.shift, filter.fromHour, filter.toHour)) {
            return false
        }
        return true
    }

    /** Lowest..highest real price per pricing formula across [units] (whole dollars; never zero-width). */
    fun priceBounds(units: List<RentableUnit>): Map<PricingFormulaFilter, ClosedFloatingPointRange<Float>> =
        units.filter { (it.price ?: 0.0) > 0.0 }
            .groupBy { it.formula }
            .mapValues { (_, list) ->
                val prices = list.map { it.price!!.toFloat() }
                val min = kotlin.math.floor(prices.min())
                val max = kotlin.math.ceil(prices.max())
                min..(if (max > min) max else min + 1f)
            }
}
