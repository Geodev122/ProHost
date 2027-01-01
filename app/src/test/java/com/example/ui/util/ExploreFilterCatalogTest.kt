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
import com.example.data.model.SpaceOperatingSchedule
import com.example.data.model.SpaceType
import com.example.data.model.Subdivision
import com.example.data.model.SubdivisionPricingMode
import com.example.ui.preview.mockSpace1
import com.example.ui.state.DiscoveryFilterState
import com.example.ui.state.PricingFormulaFilter
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Explore's filters against a small catalogue whose right answers are written by hand ([facts]): every filter alone, then every
 * mix of them compared with a separate, plain reading of those facts ([expected]), in English and in Arabic.
 * "Today" is Fri 1 Jan 2027, 06:00.
 */
class ExploreFilterCatalogTest {
    private val today = "2027-01-01"
    private val monday = "2027-01-04"
    private val sunday = "2027-01-03"

    private val days = listOf("Mon", "Tue", "Wed", "Thu", "Fri", "Sat")

    private fun hourly(from: Int, to: Int, price: (Int) -> Double) = RentalPricingConfig(
        strategyType = RentalStrategyType.HOURLY,
        hourly = HourlyConfig(days.flatMap { d -> (from until to).map { h -> "$d|$h" to price(h) } }.toMap())
    )

    private fun shifts(vararg prices: Pair<ShiftName, Double>) = RentalPricingConfig(
        strategyType = RentalStrategyType.SHIFT_BASED,
        shiftBased = ShiftBasedConfig(
            shifts = ListingDefaults.shifts().map { s -> s.copy(price = prices.toMap()[s.name] ?: 0.0, isUnavailable = s.name !in prices.toMap()) },
            distribution = days.associateWith { prices.map { it.first.name } }
        )
    )

    private fun daily(price: Double) = RentalPricingConfig(
        strategyType = RentalStrategyType.DAY_BASED, dayBased = DayBasedConfig(distribution = days.associateWith { DayPricing(price) })
    )

    private fun monthly(rate: Double) = RentalPricingConfig(strategyType = RentalStrategyType.MONTHLY, monthly = MonthlyConfig(rateUsd = rate))

    private fun listing(id: String, country: String, category: String?, type: SpaceType, verified: Boolean, city: String) = mockSpace1.copy(
        id = id, title = "Place $id", description = "", country = country, spaceCategoryId = category, spaceType = type, isVerified = verified,
        city = city, cityEn = "", district = "", streetAddress = "", complementarySpecialties = emptyList(), essentialFacilities = emptyList(),
        equipment = emptyList(), subdivisions = emptyList(), capacity = null, baseMonthlyRateUsd = 0.0, schedule = SpaceOperatingSchedule()
    )

    /** Also used by ExploreScreenFiltersTest. */
    internal val catalogue: List<SpaceListing> = listOf(
        listing("clinic", "Lebanon", "ST-03", SpaceType.POLYCLINIC, true, "زحلة").copy(
            subdivisions = listOf(
                Subdivision(id = "office", name = "A", type = Level2Type.OFFICE, capacity = 4, pricing = shifts(ShiftName.MORNING to 40.0, ShiftName.EVENING to 55.0)),
                Subdivision(id = "room", name = "B", type = Level2Type.ROOMS, capacity = 2, pricing = hourly(9, 17) { if (it < 13) 15.0 else 25.0 })
            )
        ),
        // Saved before the country field existed, and without a category id.
        listing("old", "", null, SpaceType.PRIVATE_OFFICE, false, "Beirut").copy(capacity = 1, pricing = monthly(300.0)),
        // Typed by an Arabic-speaking host.
        listing("hall", "لبنان", "ST-02", SpaceType.CENTER, false, "Jounieh").copy(
            subdivisions = listOf(
                Subdivision(
                    id = "talks", name = "C", type = Level2Type.CONFERENCE_ROOM, pricing = daily(1.0), pricingMode = SubdivisionPricingMode.PER_ATTENDEE,
                    attendeeTiers = listOf(
                        AttendeePackage(id = "T1", name = "S", pricePerAttendeeUsd = 8.0, minAttendees = 1, maxAttendees = 10),
                        AttendeePackage(id = "T2", name = "L", pricePerAttendeeUsd = 5.0, minAttendees = 20, maxAttendees = 50)
                    )
                ),
                Subdivision(id = "gym", name = "D", type = Level2Type.GYM, pricing = daily(60.0)) // no capacity stated
            )
        ),
        listing("amman", "jordan ", "custom-1", SpaceType.PRIVATE_OFFICE, true, "Amman").copy(
            subdivisions = listOf(Subdivision(id = "desk", name = "E", type = Level2Type.DESK_IN_SHARED_AREA, capacity = 1, pricing = hourly(8, 20) { 6.0 }))
        )
    )

    private fun booked(space: String, room: String, from: Int, to: Int, date: String) = BookingRequest(
        spaceId = space, spaceTitle = "", ownerId = "o", ownerName = "", practitionerId = "p", practitionerName = "",
        formula = RentalFormula(type = RentalFormulaType.HOURLY, rateUsd = 0.0, scheduleDescription = ""),
        startDate = date, bookedSlots = listOf(BookedSlot(date, "x", from, to)), subdivisionId = room, status = BookingRequestStatus.ACCEPTED
    )

    /** On [date] (a Monday) the office's morning and the room's 10:00 are taken. */
    internal fun bookingsOn(date: String) =
        mapOf("clinic" to listOf(booked("clinic", "office", 8, 12, date), booked("clinic", "room", 10, 11, date)))

    private val bookings = bookingsOn(monday)

    // ---- The facts, by hand ----

    private class Block(val shift: ShiftName?, val from: Int, val to: Int, val price: Double)

    private class Fact(
        val id: String, val type: Level2Type?, val rented: PricingFormulaFilter, val country: String, val category: String, val verified: Boolean,
        /** Group size → fits. */ val fits: (Int) -> Boolean,
        /** What is offered on a normal open day, before bookings. */ val week: List<Block>,
        /** What is still free on Monday 4 January. */ val freeMonday: List<Block>,
        /** Per-person rooms: what each of a group pays. */ val perPerson: ((Int) -> Double)? = null
    )

    private val officeWeek = listOf(Block(ShiftName.MORNING, 8, 12, 40.0), Block(ShiftName.EVENING, 16, 20, 55.0))
    private val roomWeek = (9 until 17).map { Block(null, it, it + 1, if (it < 13) 15.0 else 25.0) }
    private val deskWeek = (8 until 20).map { Block(null, it, it + 1, 6.0) }
    private val facts = listOf(
        Fact("clinic/office", Level2Type.OFFICE, PricingFormulaFilter.SHIFT_BASED, "Lebanon", "ST-03", true, { it <= 4 }, officeWeek, officeWeek.drop(1)),
        Fact("clinic/room", Level2Type.ROOMS, PricingFormulaFilter.HOURLY, "Lebanon", "ST-03", true, { it <= 2 }, roomWeek, roomWeek.filter { it.from != 10 }),
        Fact("old", null, PricingFormulaFilter.MONTHLY, "Lebanon", "ST-01", false, { it <= 1 }, listOf(Block(null, 0, 24, 300.0)), listOf(Block(null, 0, 24, 300.0))),
        Fact("hall/talks", Level2Type.CONFERENCE_ROOM, PricingFormulaFilter.PER_ATTENDEE, "Lebanon", "ST-02", false, { it in 1..10 || it in 20..50 },
            listOf(Block(null, 8, 20, 0.0)), listOf(Block(null, 8, 20, 0.0)), { if (it <= 10) 8.0 else 5.0 }),
        Fact("hall/gym", Level2Type.GYM, PricingFormulaFilter.DAY_BASED, "Lebanon", "ST-02", false, { true }, listOf(Block(null, 8, 20, 60.0)), listOf(Block(null, 8, 20, 60.0))),
        Fact("amman/desk", Level2Type.DESK_IN_SHARED_AREA, PricingFormulaFilter.HOURLY, "Jordan", "custom-1", true, { it <= 1 }, deskWeek, deskWeek)
    )

    private val shiftHours = mapOf(ShiftName.MORNING to (8 to 12), ShiftName.MID to (12 to 16), ShiftName.EVENING to (16 to 20), ShiftName.NIGHT to (20 to 24))

    /** The right answer, read straight from [facts]. */
    private fun expected(f: DiscoveryFilterState): Set<String> = facts.filter { r ->
        if (f.selectedCategoryIds.isNotEmpty() && r.category !in f.selectedCategoryIds) return@filter false
        if (f.onlyVerified && !r.verified) return@filter false
        if (f.selectedCountries.isNotEmpty() && r.country !in f.selectedCountries) return@filter false
        if (f.selectedDivisionTypes.isNotEmpty() && r.type !in f.selectedDivisionTypes) return@filter false
        if (f.selectedStrategies.isNotEmpty() && r.rented !in f.selectedStrategies) return@filter false
        if (f.people > 0 && !r.fits(f.people)) return@filter false
        val month = r.rented == PricingFormulaFilter.MONTHLY
        // The offers (each a list of blocks taken together) that answer When.
        val offers: List<List<Block>> = when {
            f.date == null -> r.week.map { listOf(it) }
            f.date == sunday && !month -> emptyList()
            month -> r.week.map { listOf(it) }
            f.shift != null && r.rented == PricingFormulaFilter.SHIFT_BASED -> r.freeMonday.filter { it.shift == f.shift }.map { listOf(it) }
            f.shift != null || f.fromHour != null -> {
                val (from, to) = f.shift?.let { shiftHours.getValue(it) } ?: (f.fromHour!! to f.toHour!!)
                val needed = (from until to).map { h -> r.freeMonday.firstOrNull { h >= it.from && h < it.to } }
                if (needed.any { it == null }) emptyList() else listOf(needed.filterNotNull())
            }
            else -> r.freeMonday.map { listOf(it) }
        }
        if (offers.isEmpty()) return@filter false
        val range = f.priceRange ?: return@filter true
        if (r.rented != f.priceUnit) return@filter false
        val prices = r.perPerson?.let { pay -> if (f.people > 0) listOf(pay(f.people)) else listOf(pay(1), pay(20)) }
            ?: offers.map { blocks -> blocks.maxOf { it.price } }
        prices.any { it >= range.start && it <= range.endInclusive }
    }.map { it.id }.toSet()

    private fun shown(f: DiscoveryFilterState, query: String = ""): Set<String> {
        val r = ExploreFilter.search(catalogue, f, query, today, 6) { bookings[it].orEmpty() }
        return r.listings.flatMap { s ->
            if (s.subdivisions.isEmpty()) listOf(s.id)
            else s.subdivisions.filter { sub -> r.matchingSubdivisionIds[s.id]?.contains(sub.id) ?: true }.map { "${s.id}/${it.id}" }
        }.toSet()
    }

    private val everything = facts.map { it.id }.toSet()

    @After
    fun backToEnglish() {
        AppLanguage.current = { "" }
        LocaleNames.country = { "" }
    }

    private fun arabic() {
        AppLanguage.current = { "ar" }
        LocaleNames.country = { iso -> mapOf("LB" to "لبنان", "JO" to "الأردن")[iso].orEmpty() }
    }

    @Test
    fun `each filter alone brings what it says`() {
        val none = DiscoveryFilterState()
        assertEquals(everything, shown(none))
        assertEquals(setOf("clinic/office", "clinic/room"), shown(none.copy(selectedCategoryIds = setOf("ST-03"))))
        assertEquals(setOf("old"), shown(none.copy(selectedCategoryIds = setOf("ST-01")))) // no category id: its old type counts
        assertEquals(setOf("amman/desk"), shown(none.copy(selectedCategoryIds = setOf("custom-1"))))
        assertEquals(setOf("hall/gym"), shown(none.copy(selectedDivisionTypes = setOf(Level2Type.GYM))))
        assertEquals(setOf("clinic/office", "clinic/room", "amman/desk"), shown(none.copy(onlyVerified = true)))
        assertEquals(setOf("clinic/room", "amman/desk"), shown(none.copy(selectedStrategies = setOf(PricingFormulaFilter.HOURLY))))
        assertEquals(everything - "amman/desk", shown(none.copy(selectedCountries = setOf("Lebanon")))) // blank and "لبنان" too
        assertEquals(setOf("amman/desk"), shown(none.copy(selectedCountries = setOf("Jordan"))))
        assertEquals(setOf("clinic/office", "hall/talks", "hall/gym"), shown(none.copy(people = 4)))
        assertEquals(setOf("hall/gym"), shown(none.copy(people = 15)))
        assertEquals(everything, shown(none.copy(date = monday)))
        assertEquals(setOf("old"), shown(none.copy(date = sunday)))
        assertEquals(setOf("old", "hall/talks", "hall/gym", "amman/desk"), shown(none.copy(date = monday, shift = ShiftName.MORNING)))
        assertEquals(setOf("old", "hall/talks", "hall/gym", "clinic/office", "amman/desk"), shown(none.copy(date = monday, shift = ShiftName.EVENING)))
        assertEquals(setOf("old", "hall/talks", "hall/gym", "amman/desk"), shown(none.copy(date = monday, fromHour = 9, toHour = 12)))
        assertEquals(setOf("clinic/office"), shown(none.copy(priceUnit = PricingFormulaFilter.SHIFT_BASED, priceRange = 50f..60f)))
        assertEquals(setOf("amman/desk"), shown(none.copy(priceUnit = PricingFormulaFilter.HOURLY, priceRange = 0f..10f)))
    }

    @Test
    fun `every mix of filters brings exactly what fits all of them`() {
        val f = PricingFormulaFilter.entries
        val categories = listOf(emptySet(), setOf("ST-03"), setOf("ST-02", "custom-1"))
        val types = listOf(emptySet(), setOf(Level2Type.OFFICE, Level2Type.ROOMS), setOf(Level2Type.CONFERENCE_ROOM), setOf(Level2Type.STORAGE))
        val rented = listOf(emptySet(), setOf(PricingFormulaFilter.HOURLY), setOf(PricingFormulaFilter.SHIFT_BASED, PricingFormulaFilter.PER_ATTENDEE))
        val prices = listOf(null) + listOf(0f..20f, 20f..50f, 50f..Float.MAX_VALUE).flatMap { range -> f.map { it to range } }
        val times = listOf<(DiscoveryFilterState) -> DiscoveryFilterState>(
            { it }, { it.copy(date = sunday) }, { it.copy(date = monday) }, { it.copy(date = monday, shift = ShiftName.MORNING) },
            { it.copy(date = monday, shift = ShiftName.EVENING) }, { it.copy(date = monday, fromHour = 11, toHour = 15) }
        )
        var checked = 0
        var empty = 0
        for (c in categories) for (t in types) for (s in rented) for (p in prices) for (people in listOf(0, 1, 4, 15, 30)) for (w in times)
            for (country in listOf(emptySet(), setOf("Lebanon"))) for (verified in listOf(false, true)) {
                val filter = w(
                    DiscoveryFilterState(
                        selectedCategoryIds = c, selectedDivisionTypes = t, selectedStrategies = s, priceUnit = p?.first, priceRange = p?.second,
                        people = people, selectedCountries = country, onlyVerified = verified
                    )
                )
                val right = expected(filter)
                assertEquals("$filter", right, shown(filter))
                checked++
                if (right.isEmpty()) empty++
            }
        assertEquals(69_120, checked)
        assertTrue("both full and empty answers are covered", empty in 1 until checked)
        // Clear: everything is back.
        assertEquals(everything, shown(DiscoveryFilterState()))
    }

    @Test
    fun `filters answer the same in Arabic`() {
        val filters = listOf(
            DiscoveryFilterState(selectedCountries = setOf("Lebanon")), DiscoveryFilterState(selectedCountries = setOf("Jordan")),
            DiscoveryFilterState(selectedDivisionTypes = setOf(Level2Type.OFFICE)), DiscoveryFilterState(selectedCategoryIds = setOf("ST-02")),
            DiscoveryFilterState(date = monday, shift = ShiftName.EVENING, priceUnit = PricingFormulaFilter.SHIFT_BASED, priceRange = 50f..60f)
        )
        val english = filters.map { shown(it) }
        arabic()
        assertEquals(english, filters.map { shown(it) })
        assertEquals(filters.map { expected(it) }, filters.map { shown(it) })
        // One entry per country, however the host wrote it, and its name in Arabic.
        val offered = catalogue.map { ExploreText.country(it.country) }.distinct().sorted()
        assertEquals(listOf("Jordan", "Lebanon"), offered)
        assertEquals(listOf("الأردن", "لبنان"), offered.map { ListingLocation.countryLabel(it) })
    }

    @Test
    fun `search finds places by country, type and city in either language`() {
        val office = setOf("clinic/office", "clinic/room") // a search finds the place, with all its rooms
        fun check() {
            assertEquals(everything - "amman/desk", shown(DiscoveryFilterState(), "lebanon"))
            assertEquals(everything - "amman/desk", shown(DiscoveryFilterState(), "لبنان"))
            assertEquals(setOf("hall/talks", "hall/gym"), shown(DiscoveryFilterState(), "conference"))
            assertEquals(office, shown(DiscoveryFilterState(), "زحلة"))
            assertEquals(office, shown(DiscoveryFilterState(), " زحله ")) // the usual typed spelling
            assertEquals(emptySet<String>(), shown(DiscoveryFilterState(), "zzz"))
            // With a filter too.
            assertEquals(setOf("clinic/office"), shown(DiscoveryFilterState(selectedDivisionTypes = setOf(Level2Type.OFFICE)), "زحلة"))
        }
        check()
        arabic()
        check()
    }

    @Test
    fun `country names read as one`() {
        listOf("", "  ", "Lebanon", "lebanon ", "LB", "لبنان", "Liban").forEach { assertEquals("Lebanon", ExploreText.country(it)) }
        assertEquals("Turkey", ExploreText.country("Türkiye"))
        assertEquals("United Arab Emirates", ExploreText.country("الإمارات"))
        assertEquals("Malta", ExploreText.country(" Malta ")) // not in the app's list: kept as typed
    }
}
