package com.example.ui.util

import com.example.data.model.MonthlyConfig
import com.example.data.model.RentalPricingConfig
import com.example.data.model.RentalStrategyType
import com.example.data.model.ShiftName
import kotlinx.datetime.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ListingDefaultsTest {
    private val today = LocalDate(2026, 12, 10)

    @Test
    fun monthlyStartsThisMonthWithNoEnd() {
        val m = ListingDefaults.monthly(today)
        assertEquals(12, m.fromMonth)
        assertEquals(2026, m.fromYear)
        assertTrue(m.isIndefinite)
        assertEquals(0.0, m.rateUsd, 0.0)
    }

    @Test
    fun shiftsCoverTheDayInFourBlocks() {
        val shifts = ListingDefaults.shifts()
        assertEquals(listOf(ShiftName.MORNING, ShiftName.MID, ShiftName.EVENING, ShiftName.NIGHT), shifts.map { it.name })
        assertEquals(listOf(8 to 12, 12 to 16, 16 to 20, 20 to 24), shifts.map { it.startHour to it.endHour })
    }

    @Test
    fun aFreshPriceSetOffersNothingYet() {
        for (type in RentalStrategyType.entries) {
            val config = ListingDefaults.forStrategy(type, today, bookingHorizonMonths = 3)
            assertEquals(type, config.strategyType)
            assertEquals(3, config.bookingHorizonMonths)
            assertFalse(type.name, config.hasRealPrice())
        }
        assertEquals(12, ListingDefaults.forStrategy(RentalStrategyType.MONTHLY, today).monthly?.fromMonth)
        assertNull(ListingDefaults.forStrategy(RentalStrategyType.HOURLY, today).monthly)
    }
}

class QuickPriceTest {
    private val today = LocalDate(2026, 12, 10)
    private val days = listOf("Mon", "Tue", "Wed")

    @Test
    fun monthlySetsTheRate() {
        val config = QuickPrice.apply(RentalPricingConfig.default(), 450.0, days, "08:00", "20:00", today)
        assertEquals(450.0, config.monthly!!.rateUsd, 0.0)
        assertEquals(450.0, QuickPrice.uniformPrice(config)!!, 0.0)
        // The month the host already chose is kept.
        val chosen = RentalPricingConfig(RentalStrategyType.MONTHLY, monthly = MonthlyConfig(fromMonth = 3, fromYear = 2027))
        assertEquals(3, QuickPrice.apply(chosen, 450.0, days, "08:00", "20:00", today).monthly!!.fromMonth)
    }

    @Test
    fun hourlyPricesEveryOpenHourOfEveryOpenDay() {
        val config = QuickPrice.apply(ListingDefaults.forStrategy(RentalStrategyType.HOURLY, today), 20.0, days, "09:00", "13:00", today)
        val cells = config.hourly!!.cellPrices
        assertEquals(3 * 4, cells.size)
        assertEquals(20.0, cells["Tue|12"]!!, 0.0)
        assertNull(cells["Tue|13"])
        assertEquals(20.0, QuickPrice.uniformPrice(config)!!, 0.0)
        assertEquals(listOf(9, 10, 11, 12), QuickPrice.openHours("09:00", "13:00"))
        assertEquals(listOf(9), QuickPrice.openHours("09:00", "09:00"))
    }

    @Test
    fun shiftsPriceTheShiftsInsideTheOpeningHours() {
        val config = QuickPrice.apply(ListingDefaults.forStrategy(RentalStrategyType.SHIFT_BASED, today), 60.0, days, "08:00", "16:00", today)
        val shift = config.shiftBased!!
        assertTrue(shift.shifts.all { it.price == 60.0 })
        assertEquals(listOf("MORNING", "MID"), shift.distribution["Mon"])
        assertEquals(days.toSet(), shift.distribution.keys)
        assertTrue(config.hasRealPrice())
        assertEquals(60.0, QuickPrice.uniformPrice(config)!!, 0.0)
        // Hours no shift overlaps offer them all.
        val odd = QuickPrice.apply(config, 60.0, days, "00:00", "06:00", today)
        assertEquals(4, odd.shiftBased!!.distribution["Mon"]!!.size)
    }

    @Test
    fun dailyPricesEveryOpenDay() {
        val config = QuickPrice.apply(ListingDefaults.forStrategy(RentalStrategyType.DAY_BASED, today), 120.0, days, "08:00", "20:00", today)
        assertEquals(days.toSet(), config.dayBased!!.distribution.keys)
        assertEquals(120.0, QuickPrice.uniformPrice(config)!!, 0.0)
    }

    @Test
    fun differentPricesHaveNoSinglePrice() {
        val config = QuickPrice.apply(ListingDefaults.forStrategy(RentalStrategyType.HOURLY, today), 20.0, days, "09:00", "11:00", today)
        val varied = config.copy(hourly = config.hourly!!.copy(cellPrices = config.hourly!!.cellPrices + ("Mon|9" to 30.0)))
        assertNull(QuickPrice.uniformPrice(varied))
        assertNull(QuickPrice.uniformPrice(ListingDefaults.forStrategy(RentalStrategyType.HOURLY, today)))
    }
}
