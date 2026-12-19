package com.example.ui.util

import com.example.data.model.AttendeePackage
import com.example.data.model.BookedSlot
import com.example.data.model.BookingRequest
import com.example.data.model.BookingRequestStatus
import com.example.data.model.DayBasedConfig
import com.example.data.model.DayPricing
import com.example.data.model.HourlyConfig
import com.example.data.model.Level2Type
import com.example.data.model.MonthlyConfig
import com.example.data.model.RentalFormula
import com.example.data.model.RentalFormulaType
import com.example.data.model.RentalPricingConfig
import com.example.data.model.RentalStrategyType
import com.example.data.model.ShiftBasedConfig
import com.example.data.model.ShiftDefinition
import com.example.data.model.ShiftName
import com.example.data.model.SpaceListing
import com.example.data.model.Subdivision
import com.example.data.model.SubdivisionPricingMode
import com.example.ui.preview.mockSpace1
import com.example.ui.state.DiscoveryFilterState
import com.example.ui.state.PricingFormulaFilter
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Explore's room-level filters (owner, 19 Dec 2026): each filter alone, all together, and Clear. Fixed dates: "today" is
 * Fri 1 Jan 2027, so Mon 4 Jan 2027 is a normal open day.
 */
class ExploreFilterTest {
    private val today = "2027-01-01"
    private val monday = "2027-01-04"
    private val earlyHour = 6 // before every room opens

    private val shiftOffice = Subdivision(
        id = "A", name = "Office A", type = Level2Type.OFFICE, capacity = 4,
        pricing = RentalPricingConfig(
            strategyType = RentalStrategyType.SHIFT_BASED,
            shiftBased = ShiftBasedConfig(
                shifts = listOf(
                    ShiftDefinition(ShiftName.MORNING, 8, 12, price = 40.0),
                    ShiftDefinition(ShiftName.MID, 12, 16, isUnavailable = true),
                    ShiftDefinition(ShiftName.EVENING, 16, 20, price = 55.0),
                    ShiftDefinition(ShiftName.NIGHT, 20, 24, isUnavailable = true)
                ),
                distribution = mapOf("Mon" to listOf("MORNING", "EVENING"), "Fri" to listOf("MORNING", "EVENING"))
            )
        )
    )
    private val hourlyRoom = Subdivision(
        id = "B", name = "Room B", type = Level2Type.ROOMS,
        pricing = RentalPricingConfig(
            strategyType = RentalStrategyType.HOURLY,
            hourly = HourlyConfig((9 until 17).flatMap { h -> listOf("Mon|$h" to 15.0, "Fri|$h" to 15.0) }.toMap())
        )
    )
    private val conference = Subdivision(
        id = "C", name = "Conference C", type = Level2Type.CONFERENCE_ROOM,
        pricingMode = SubdivisionPricingMode.PER_ATTENDEE,
        attendeeTiers = listOf(AttendeePackage(id = "T1", name = "Standard", pricePerAttendeeUsd = 8.0, minAttendees = 5, maxAttendees = 20)),
        pricing = RentalPricingConfig(
            strategyType = RentalStrategyType.DAY_BASED,
            dayBased = DayBasedConfig(distribution = mapOf("Mon" to DayPricing(1.0)))
        )
    )
    private val divided = mockSpace1.copy(id = "S1", subdivisions = listOf(shiftOffice, hourlyRoom, conference))
    private val wholePlace = mockSpace1.copy(
        id = "S2", subdivisions = emptyList(), capacity = 10,
        pricing = RentalPricingConfig(strategyType = RentalStrategyType.MONTHLY, monthly = MonthlyConfig(rateUsd = 900.0))
    )

    private fun booking(sub: String?, slots: List<BookedSlot> = emptyList(), start: String = monday, monthly: Boolean = false) = BookingRequest(
        spaceId = "S1", spaceTitle = "", ownerId = "o", ownerName = "", practitionerId = "p", practitionerName = "",
        formula = RentalFormula(type = if (monthly) RentalFormulaType.FULL_MONTH else RentalFormulaType.HOURLY, rateUsd = 0.0, scheduleDescription = ""),
        startDate = start, bookedSlots = slots, subdivisionId = sub, status = BookingRequestStatus.ACCEPTED
    )

    /** The ids of [space]'s rooms (or "whole") that pass [filter]. */
    private fun matching(
        space: SpaceListing, filter: DiscoveryFilterState, bookings: List<BookingRequest> = emptyList(), nowHour: Int = earlyHour
    ): Set<String> = ExploreFilter.units(space)
        .filter { ExploreFilter.matches(it, filter, today, nowHour, bookings) }
        .map { it.subdivisionId ?: "whole" }
        .toSet()

    @Test
    fun `no filter keeps every room`() {
        assertEquals(setOf("A", "B", "C"), matching(divided, DiscoveryFilterState()))
        assertEquals(setOf("whole"), matching(wholePlace, DiscoveryFilterState()))
        assertFalse(ExploreFilter.hasRoomFilter(DiscoveryFilterState()))
    }

    @Test
    fun `each filter alone`() {
        assertEquals(setOf("A"), matching(divided, DiscoveryFilterState(selectedDivisionTypes = setOf(Level2Type.OFFICE))))
        assertEquals(setOf("B"), matching(divided, DiscoveryFilterState(selectedStrategies = setOf(PricingFormulaFilter.HOURLY))))
        assertEquals(setOf("C"), matching(divided, DiscoveryFilterState(selectedStrategies = setOf(PricingFormulaFilter.PER_ATTENDEE))))
        // Price per shift: $40-$45 keeps the office (its cheapest shift is $40) and nothing priced in another unit.
        assertEquals(setOf("A"), matching(divided, DiscoveryFilterState(priceUnit = PricingFormulaFilter.SHIFT_BASED, priceRange = 40f..45f)))
        assertEquals(emptySet<String>(), matching(divided, DiscoveryFilterState(priceUnit = PricingFormulaFilter.SHIFT_BASED, priceRange = 41f..45f)))
        // People: 6 is too many for the 4-seat office, fits the conference room (5-20) and the room with no stated capacity.
        assertEquals(setOf("B", "C"), matching(divided, DiscoveryFilterState(people = 6)))
        assertEquals(setOf("whole"), matching(wholePlace, DiscoveryFilterState(people = 10)))
        assertEquals(emptySet<String>(), matching(wholePlace, DiscoveryFilterState(people = 11)))
        // When: Monday is open for all three; Sunday for none.
        assertEquals(setOf("A", "B", "C"), matching(divided, DiscoveryFilterState(date = monday)))
        assertEquals(emptySet<String>(), matching(divided, DiscoveryFilterState(date = "2027-01-03")))
    }

    @Test
    fun `the price range reads the single way picked when no unit is chosen`() {
        val filter = DiscoveryFilterState(selectedStrategies = setOf(PricingFormulaFilter.HOURLY), priceRange = 10f..20f)
        assertEquals(PricingFormulaFilter.HOURLY, ExploreFilter.priceUnitOf(filter))
        assertEquals(setOf("B"), matching(divided, filter))
        assertEquals(emptySet<String>(), matching(divided, filter.copy(priceRange = 16f..20f)))
        // Two ways and no unit: there is nothing to read a range in, so it does not filter.
        assertNull(ExploreFilter.priceUnitOf(DiscoveryFilterState(selectedStrategies = setOf(PricingFormulaFilter.HOURLY, PricingFormulaFilter.MONTHLY))))
    }

    @Test
    fun `shifts and chosen hours`() {
        val morning = DiscoveryFilterState(date = monday, shift = ShiftName.MORNING)
        // The office offers its own morning shift; the hourly room is open 9-17, so 8-12 is not fully covered; the
        // conference room's day covers the facility hours (08:00-20:00).
        assertEquals(setOf("A", "C"), matching(divided, morning))
        assertEquals(setOf("A", "C"), matching(divided, morning.copy(shift = ShiftName.EVENING)))
        assertEquals(emptySet<String>(), matching(divided, morning.copy(shift = ShiftName.NIGHT)))
        // A shift room is free for chosen hours when one of its free shifts covers them (the morning covers 10-12).
        val hours = DiscoveryFilterState(date = monday, fromHour = 10, toHour = 12)
        assertEquals(setOf("A", "B", "C"), matching(divided, hours))
        assertEquals(setOf("B", "C"), matching(divided, hours.copy(fromHour = 12, toHour = 14)))
        assertEquals(setOf("A", "C"), matching(divided, hours.copy(fromHour = 8, toHour = 9))) // the room opens at 9
    }

    @Test
    fun `booked times are not free`() {
        val bookings = listOf(
            booking("A", listOf(BookedSlot(monday, "MORNING", 8, 12, "MORNING"))),
            booking("B", listOf(BookedSlot(monday, "10", 10, 11)))
        )
        assertEquals(setOf("C"), matching(divided, DiscoveryFilterState(date = monday, shift = ShiftName.MORNING), bookings))
        assertEquals(setOf("C"), matching(divided, DiscoveryFilterState(date = monday, fromHour = 9, toHour = 12), bookings))
        // Any time that day: the office still has its evening, the room its other hours.
        assertEquals(setOf("A", "B", "C"), matching(divided, DiscoveryFilterState(date = monday), bookings))
        // A booking in another room never takes this one.
        assertEquals(setOf("B", "C"), matching(divided, DiscoveryFilterState(date = monday, fromHour = 12, toHour = 14), listOf(booking("A", listOf(BookedSlot(monday, "x", 12, 14))))))
    }

    @Test
    fun `today's times that have started are gone`() {
        val friday = DiscoveryFilterState(date = today)
        assertEquals(setOf("A", "B"), matching(divided, friday, nowHour = earlyHour))
        // At 13:00 the office's morning has started; its evening is still free; the room has 14:00-17:00 left.
        assertEquals(setOf("A", "B"), matching(divided, friday, nowHour = 13))
        assertEquals(emptySet<String>(), matching(divided, friday.copy(shift = ShiftName.MORNING), nowHour = 13))
        assertEquals(emptySet<String>(), matching(divided, friday, nowHour = 20))
    }

    @Test
    fun `a monthly place is free when a month from that day is`() {
        assertEquals(setOf("whole"), matching(wholePlace, DiscoveryFilterState(date = monday)))
        val rented = listOf(booking(null, start = "2027-01-01", monthly = true))
        assertEquals(emptySet<String>(), matching(wholePlace, DiscoveryFilterState(date = monday), rented))
        assertEquals(setOf("whole"), matching(wholePlace, DiscoveryFilterState(date = "2027-02-01"), rented))
    }

    @Test
    fun `filters work together`() {
        val all = DiscoveryFilterState(
            selectedDivisionTypes = setOf(Level2Type.OFFICE, Level2Type.ROOMS),
            selectedStrategies = setOf(PricingFormulaFilter.SHIFT_BASED, PricingFormulaFilter.HOURLY),
            priceUnit = PricingFormulaFilter.HOURLY, priceRange = 10f..20f,
            people = 2, date = monday, fromHour = 10, toHour = 12
        )
        assertEquals(setOf("B"), matching(divided, all))
        assertEquals(emptySet<String>(), matching(divided, all.copy(people = 2, selectedDivisionTypes = setOf(Level2Type.OFFICE))))
        assertTrue(ExploreFilter.hasRoomFilter(all))
        // Clear: the empty filter keeps everything again.
        assertEquals(setOf("A", "B", "C"), matching(divided, DiscoveryFilterState()))
    }

    @Test
    fun `price bounds per unit`() {
        val bounds = ExploreFilter.priceBounds(ExploreFilter.units(divided) + ExploreFilter.units(wholePlace))
        // A room's price is its lowest, as on its card ($40 for shifts of $40 and $55).
        assertEquals(40f..41f, bounds[PricingFormulaFilter.SHIFT_BASED])
        assertEquals(15f..16f, bounds[PricingFormulaFilter.HOURLY]) // one price: never a zero-width slider
        assertEquals(8f..9f, bounds[PricingFormulaFilter.PER_ATTENDEE])
        assertEquals(900f..901f, bounds[PricingFormulaFilter.MONTHLY])
        assertNull(bounds[PricingFormulaFilter.DAY_BASED])
    }

    @Test
    fun `active filter count counts When and people`() {
        assertEquals(0, DiscoveryFilterState().activeFilterCount)
        assertEquals(2, DiscoveryFilterState(date = monday, shift = ShiftName.MORNING, people = 3).activeFilterCount)
    }
}
