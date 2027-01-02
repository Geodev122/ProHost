package com.example.ui.util

import com.example.data.model.AttendeePackage
import com.example.data.model.DayBasedConfig
import com.example.data.model.DayPricing
import com.example.data.model.HourlyConfig
import com.example.data.model.Level2Type
import com.example.data.model.MonthYearRange
import com.example.data.model.MonthlyConfig
import com.example.data.model.RentalPricingConfig
import com.example.data.model.RentalStrategyType
import com.example.data.model.ShiftBasedConfig
import com.example.data.model.ShiftDefinition
import com.example.data.model.ShiftName
import com.example.data.model.SpaceOperatingSchedule
import com.example.data.model.Subdivision
import com.example.data.model.SubdivisionPricingMode
import com.example.demoSpaces
import com.example.ui.util.Bookability.Problem
import kotlinx.datetime.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

/** Typing a price: thousands commas, decimals, Arabic digits (listing audit, 3 and 5). */
class PriceInputTest {
    /** What the field shows after typing [text] key by key, as a person does. */
    private fun typed(text: String): String = text.fold("") { shown, key -> PriceInput.clean(shown + key) }

    @Test
    fun aCommaBeforeThreeDigitsIsAThousandsMark() {
        assertEquals("1,300", typed("1,300"))
        assertEquals(1300.0, PriceInput.parse("1,300")!!, 0.0)
        assertEquals(1300.5, PriceInput.parse("1,300.50")!!, 0.0)
        assertEquals(1250000.0, PriceInput.parse("1,250,000")!!, 0.0)
        // The price as the app itself shows it, pasted back.
        assertEquals(1250.0, PriceInput.parse("$1,250")!!, 0.0)
    }

    @Test
    fun anyOtherCommaIsTheDecimalMark() {
        assertEquals(12.5, PriceInput.parse("12,5")!!, 0.0)
        assertEquals(12.5, PriceInput.parse("12,50")!!, 0.0)
        assertEquals(0.5, PriceInput.parse("0,500")!!, 0.0)
        assertEquals(12.0, PriceInput.parse("12,")!!, 0.0)
        assertNull(PriceInput.parse("1,2,3"))
    }

    @Test
    fun arabicAndPersianDigitsAreRead() {
        assertEquals("25", typed("٢٥"))
        assertEquals(25.0, PriceInput.parse("٢٥")!!, 0.0)
        assertEquals(12.5, PriceInput.parse("١٢٫٥")!!, 0.0)
        assertEquals(1300.0, PriceInput.parse("١٬٣٠٠")!!, 0.0)
        assertEquals(40.0, PriceInput.parse("۴۰")!!, 0.0)
    }

    @Test
    fun theFieldKeepsOnePointAndTwoDecimals() {
        assertEquals("12.50", typed("12.505"))
        assertEquals("12.5", typed("12.5x"))
        assertEquals("12.5", typed("1,2.5").let { typed("12..5") })
        assertEquals("1,300", typed("1,3005"))
        assertEquals("", typed("abc,"))
        assertNull(PriceInput.parse(""))
        assertNull(PriceInput.parse("."))
    }
}

/** One price for every time keeps covering the place when its days or hours change, and an hour is never offered at $0 (9 and 10). */
class OpenTimesPriceTest {
    private val today = LocalDate(2027, 1, 1)
    private val week = listOf("Mon", "Tue", "Wed")
    private val before = OpenTimes(week, "08:00", "12:00")

    private fun priced(type: RentalStrategyType, price: Double = 25.0) =
        QuickPrice.apply(ListingDefaults.forStrategy(type, today), price, before.days, before.openingHour, before.closingHour, today)

    @Test
    fun aNewDayAndNewHoursGetTheOnePrice() {
        val config = priced(RentalStrategyType.HOURLY)
        val sunday = QuickPrice.followOpenTimes(config, before, before.copy(days = week + "Sun"))
        assertEquals(listOf(8, 9, 10, 11), (0..23).filter { sunday.hourly!!.cellPrices["Sun|$it"] == 25.0 })
        val later = QuickPrice.followOpenTimes(config, before, before.copy(closingHour = "14:00"))
        assertEquals(25.0, later.hourly!!.cellPrices["Tue|13"]!!, 0.0)
        assertEquals(25.0, QuickPrice.uniformPrice(later)!!, 0.0)
        // Shorter hours take nothing away: closed hours are simply not offered.
        assertSame(config, QuickPrice.followOpenTimes(config, before, before.copy(closingHour = "10:00")))
    }

    @Test
    fun hoursTheHostSwitchedOffStayOff() {
        val config = priced(RentalStrategyType.HOURLY)
        val cells = config.hourly!!.cellPrices.filterKeys { it != "Mon|9" && !it.startsWith("Wed") }
        val later = QuickPrice.followOpenTimes(config.copy(hourly = HourlyConfig(cells)), before, before.copy(closingHour = "13:00"))
        assertNull(later.hourly!!.cellPrices["Mon|9"])
        assertEquals(25.0, later.hourly!!.cellPrices["Mon|12"]!!, 0.0)
        assertTrue(later.hourly!!.cellPrices.keys.none { it.startsWith("Wed") })
    }

    @Test
    fun differentPricesAreTheHostsToSet() {
        val config = priced(RentalStrategyType.HOURLY)
        val varied = config.copy(hourly = HourlyConfig(config.hourly!!.cellPrices + ("Mon|9" to 30.0)))
        assertSame(varied, QuickPrice.followOpenTimes(varied, before, before.copy(days = week + "Sun")))
    }

    @Test
    fun shiftsAndDaysFollowToo() {
        val shifts = priced(RentalStrategyType.SHIFT_BASED)
        assertEquals(listOf("MORNING"), shifts.shiftBased!!.distribution["Mon"])
        val longer = QuickPrice.followOpenTimes(shifts, before, OpenTimes(week + "Sun", "08:00", "16:00"))
        assertEquals(listOf("MORNING", "MID"), longer.shiftBased!!.distribution["Mon"])
        assertEquals(listOf("MORNING", "MID"), longer.shiftBased!!.distribution["Sun"])
        val days = QuickPrice.followOpenTimes(priced(RentalStrategyType.DAY_BASED, 120.0), before, before.copy(days = week + "Sun"))
        assertEquals(120.0, days.dayBased!!.distribution["Sun"]!!.price, 0.0)
        val monthly = priced(RentalStrategyType.MONTHLY, 450.0)
        assertSame(monthly, QuickPrice.followOpenTimes(monthly, before, before.copy(days = week + "Sun")))
    }

    @Test
    fun anHourSwitchedOnAgainTakesItsNeighboursPrice() {
        val cells = mapOf("Mon|9" to 25.0, "Mon|15" to 40.0, "Tue|9" to 30.0)
        assertEquals(25.0, QuickPrice.priceToOffer(cells, "Mon", 10)!!, 0.0)
        assertEquals(40.0, QuickPrice.priceToOffer(cells, "Mon", 14)!!, 0.0)
        // A day with no price of its own takes the one price, and never picks between two.
        assertEquals(25.0, QuickPrice.priceToOffer(mapOf("Mon|9" to 25.0, "Tue|9" to 0.0), "Tue", 9)!!, 0.0)
        assertNull(QuickPrice.priceToOffer(cells, "Wed", 9))
        assertNull(QuickPrice.priceToOffer(emptyMap(), "Mon", 9))
    }

    @Test
    fun anHourAtZeroIsNoSecondPrice() {
        val config = priced(RentalStrategyType.HOURLY)
        val withZero = config.copy(hourly = HourlyConfig(config.hourly!!.cellPrices + ("Mon|9" to 0.0)))
        assertEquals(25.0, QuickPrice.uniformPrice(withZero)!!, 0.0)
    }
}

/** A place nobody can book is not ready to publish (listing audit, 11 and 13). */
class BookabilityTest {
    private val today = "2027-01-01" // a Friday
    private val open = SpaceOperatingSchedule(openingHour = "08:00", closingHour = "20:00", operatingDays = listOf("Mon", "Fri"))
    private val hourly = RentalPricingConfig(RentalStrategyType.HOURLY, hourly = HourlyConfig(mapOf("Mon|9" to 25.0)))

    private fun shift(start: Int, end: Int, off: Boolean = false) = RentalPricingConfig(
        RentalStrategyType.SHIFT_BASED,
        shiftBased = ShiftBasedConfig(listOf(ShiftDefinition(ShiftName.NIGHT, start, end, off, 50.0)), mapOf("Mon" to listOf("NIGHT")))
    )

    private fun monthly(config: MonthlyConfig) = RentalPricingConfig(RentalStrategyType.MONTHLY, monthly = config)

    private fun problem(p: RentalPricingConfig, s: SpaceOperatingSchedule = open, closed: List<String> = emptyList()) =
        Bookability.problem(p, s, closed, today)

    @Test
    fun openDaysAndHoursMustOfferSomething() {
        assertNull(problem(hourly))
        assertEquals(Problem.NO_OPEN_DAY, problem(hourly, open.copy(operatingDays = emptyList())))
        assertEquals(Problem.CLOSES_BEFORE_OPENS, problem(hourly, open.copy(openingHour = "20:00", closingHour = "08:00")))
        assertEquals(Problem.NOTHING_OFFERED, problem(hourly, open.copy(openingHour = "12:00")))
        assertEquals(Problem.NOTHING_OFFERED, problem(hourly, open.copy(operatingDays = listOf("Fri"))))
        // An old document that keeps Sunday only in its own flag is open.
        val sunday = RentalPricingConfig(RentalStrategyType.HOURLY, hourly = HourlyConfig(mapOf("Sun|9" to 25.0)))
        assertNull(problem(sunday, open.copy(operatingDays = emptyList(), isSundayOperating = true)))
    }

    @Test
    fun aShiftNeedsALengthAndMayEndTheNextDay() {
        assertNull(problem(shift(20, 24)))
        assertNull("20:00 to 02:00 is offered and bookable", problem(shift(20, 2)))
        assertEquals(Problem.ENDS_BEFORE_START, problem(shift(8, 8)))
        assertFalse(Bookability.endsBeforeStart(shift(20, 2), open))
        assertTrue(Bookability.endsBeforeStart(shift(8, 8), open))
        assertFalse(Bookability.endsBeforeStart(shift(8, 8, off = true), open))
        assertEquals("02:00", DateSlots.clock(26))
        assertEquals("24:00", DateSlots.clock(24))
        val ownHours = RentalPricingConfig(
            RentalStrategyType.DAY_BASED,
            dayBased = DayBasedConfig(useFacilityHours = false, customStartHour = 18, customEndHour = 9, distribution = mapOf("Mon" to DayPricing(80.0)))
        )
        assertEquals(Problem.ENDS_BEFORE_START, problem(ownHours))
        assertNull(problem(ownHours.copy(dayBased = ownHours.dayBased!!.copy(customEndHour = 22))))
    }

    @Test
    fun monthsMustLieAhead() {
        assertNull(problem(monthly(MonthlyConfig(400.0, 3, 2026))))
        assertNull(problem(monthly(MonthlyConfig(400.0, 3, 2026, isIndefinite = false, toMonth = 1, toYear = 2027))))
        assertEquals(Problem.MONTHS_PAST, problem(monthly(MonthlyConfig(400.0, 3, 2026, isIndefinite = false, toMonth = 12, toYear = 2026))))
        assertEquals(Problem.MONTHS_REVERSED, problem(monthly(MonthlyConfig(400.0, 6, 2027, isIndefinite = false, toMonth = 2, toYear = 2027))))
        assertEquals(Problem.NOTHING_OFFERED, problem(monthly(MonthlyConfig(400.0, 1, 2027, isIndefinite = false))))
        val excluded = MonthlyConfig(400.0, 1, 2027, isIndefinite = false, toMonth = 2, toYear = 2027, excludedRanges = listOf(MonthYearRange(1, 2027, 2, 2027)))
        assertEquals(Problem.NOTHING_OFFERED, problem(monthly(excluded)))
        assertNull(problem(monthly(excluded.copy(toMonth = 3))))
    }

    @Test
    fun closedDatesCanCloseEverything() {
        val window = hourly.copy(bookingHorizonMonths = 1)
        val mondays = listOf("2027-01-04", "2027-01-11", "2027-01-18", "2027-01-25", "2027-02-01")
        assertEquals(Problem.NOTHING_OFFERED, problem(window, closed = mondays))
        assertNull(problem(window, closed = mondays.drop(1)))
    }

    @Test
    fun oneBookableDivisionIsEnough() {
        val fine = Subdivision(id = "A", name = "Room A", type = Level2Type.ROOMS, pricing = hourly)
        val over = Subdivision(
            id = "B", name = "Room B", type = Level2Type.ROOMS,
            pricing = monthly(MonthlyConfig(400.0, 1, 2026, isIndefinite = false, toMonth = 6, toYear = 2026))
        )
        val unpriced = Subdivision(id = "C", name = "Room C", type = Level2Type.ROOMS)
        assertNull(Bookability.listingProblem(listOf(over, fine), open, today))
        assertEquals("B" to Problem.MONTHS_PAST, Bookability.listingProblem(listOf(unpriced, over), open, today)?.let { it.first.id to it.second })
        assertNull("no price is the price check's message", Bookability.listingProblem(listOf(unpriced), open, today))
        // A division's own hours replace the place's.
        val own = fine.copy(scheduleOverride = open.copy(operatingDays = emptyList()))
        assertEquals(Problem.NO_OPEN_DAY, Bookability.listingProblem(listOf(own), open, today)?.second)
    }
}

/** What a save keeps when Change price wrote the listing while the wizard was open, and what survives a rebuilt screen (4, 22, 29). */
class WizardSaveTest {
    private fun monthly(rate: Double) = RentalPricingConfig(RentalStrategyType.MONTHLY, monthly = MonthlyConfig(rateUsd = rate))
    private val room = Subdivision(id = "A", name = "Room A", type = Level2Type.ROOMS, pricing = monthly(500.0), capacity = 2)
    private val listing = demoSpaces().first().copy(subdivisions = listOf(room, room.copy(id = "B", name = "Room B")))

    @Test
    fun aPriceChangedMeanwhileOnAnUnbookedDivisionStays() {
        val live = listing.copy(subdivisions = listOf(room, room.copy(id = "B", name = "Room B", pricing = monthly(650.0))))
        // The host only renamed Room B in the wizard: the price Change price wrote must not go back to 500.
        val edited = listing.copy(subdivisions = listOf(room.copy(pricing = monthly(480.0)), room.copy(id = "B", name = "Big room")))
        val saved = ListingDivisions.withLivePrices(edited, live, emptySet(), opened = listing)
        assertEquals("Big room", saved.subdivisions[1].name)
        assertEquals(650.0, saved.subdivisions[1].pricing.monthly!!.rateUsd, 0.0)
        // A price the host typed in the wizard is the host's.
        assertEquals(480.0, saved.subdivisions[0].pricing.monthly!!.rateUsd, 0.0)
        assertEquals(480.0, saved.baseMonthlyRateUsd, 0.0)
        assertSame(edited, ListingDivisions.withLivePrices(edited, listing, emptySet(), opened = listing))
    }

    @Test
    fun theFigureOlderScreensReadFollowsTheLivePrice() {
        val whole = demoSpaces().first().copy(pricing = monthly(450.0), baseMonthlyRateUsd = 450.0)
        val live = whole.copy(pricing = monthly(600.0))
        val saved = ListingDivisions.withLivePrices(whole.copy(title = "New name"), live, setOf(ListingDivisions.WHOLE_PLACE_ID), whole)
        assertEquals(600.0, saved.pricing.monthly!!.rateUsd, 0.0)
        assertEquals(600.0, saved.baseMonthlyRateUsd, 0.0)
    }

    @Test
    fun aBookedHourlyPlaceGetsItsPriceOnANewDay() {
        val open = SpaceOperatingSchedule(openingHour = "09:00", closingHour = "11:00", operatingDays = listOf("Mon"))
        val price = RentalPricingConfig(RentalStrategyType.HOURLY, hourly = HourlyConfig(mapOf("Mon|9" to 25.0, "Mon|10" to 25.0)))
        val live = demoSpaces().first().copy(pricing = price, schedule = open)
        val edited = live.copy(schedule = open.copy(operatingDays = listOf("Mon", "Sun")))
        val saved = ListingDivisions.withLivePrices(edited, live, setOf(ListingDivisions.WHOLE_PLACE_ID), live)
        assertEquals(25.0, saved.pricing.hourly!!.cellPrices["Sun|9"]!!, 0.0)
    }

    @Test
    fun theDivisionsComeBackTheSameAfterAndroidRebuildsTheScreen() {
        val full = listOf(
            room.copy(
                imageUrls = listOf("a1", "a2"), amenities = listOf("Whiteboard"), hashtags = listOf("dental"), displayCode = "D-ABC123",
                scheduleOverride = SpaceOperatingSchedule(openingHour = "10:00", closingHour = "18:00", operatingDays = listOf("Tue"), closedDates = listOf("2027-01-05")),
                pricing = monthly(500.0).copy(monthly = MonthlyConfig(500.0, 2, 2027, false, 5, 2028, listOf(MonthYearRange(7, 2027, 8, 2027))))
            ),
            Subdivision(
                id = "H", name = "Hall", type = Level2Type.CONFERENCE_ROOM, pricingMode = SubdivisionPricingMode.PER_ATTENDEE, minAttendees = 2,
                pricing = RentalPricingConfig(RentalStrategyType.HOURLY, hourly = HourlyConfig(mapOf("Mon|9" to 1.0)), bookingHorizonMonths = 3),
                attendeeTiers = listOf(AttendeePackage(id = "T1", name = "Small", pricePerAttendeeUsd = 7.5, maxAttendees = 10, isSystemDefault = false))
            ),
            Subdivision(
                id = "S", name = "Shifts", type = Level2Type.STUDIO, capacity = 4,
                pricing = RentalPricingConfig(
                    RentalStrategyType.SHIFT_BASED,
                    shiftBased = ShiftBasedConfig(ListingDefaults.shifts(60.0), mapOf("Mon" to listOf("MORNING", "NIGHT")))
                )
            )
        )
        val saved = ListingDivisions.toSavedState(full)
        assertTrue("Android must be able to keep it", saved is java.io.Serializable)
        val bytes = java.io.ByteArrayOutputStream().also { java.io.ObjectOutputStream(it).writeObject(saved) }.toByteArray()
        val restored = java.io.ObjectInputStream(bytes.inputStream()).readObject()
        assertEquals(full, ListingDivisions.fromSavedState(restored))
        assertEquals(emptyList<Subdivision>(), ListingDivisions.fromSavedState(ListingDivisions.toSavedState(emptyList())))
    }
}
