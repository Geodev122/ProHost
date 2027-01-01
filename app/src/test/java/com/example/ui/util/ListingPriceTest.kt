package com.example.ui.util

import com.example.data.model.DayBasedConfig
import com.example.data.model.DayPricing
import com.example.data.model.HourlyConfig
import com.example.data.model.RentalPricingConfig
import com.example.data.model.RentalStrategyType
import com.example.data.model.ShiftBasedConfig
import com.example.data.model.ShiftDefinition
import com.example.data.model.ShiftName
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** A room's price on its card, tile and bar (audit B9, B18). */
class ListingPriceTest {
    @Test
    fun `a stored zero is not a price`() {
        val hours = RentalPricingConfig(RentalStrategyType.HOURLY, hourly = HourlyConfig(mapOf("Mon|9" to 0.0, "Mon|10" to 7.5, "Mon|11" to 12.0)))
        val days = RentalPricingConfig(RentalStrategyType.DAY_BASED, dayBased = DayBasedConfig(distribution = mapOf("Mon" to DayPricing(0.0), "Tue" to DayPricing(50.0))))
        assertEquals(7.5, ListingPrice.lowest(hours)?.amount)
        assertEquals(50.0, ListingPrice.lowest(days)?.amount)
    }

    @Test
    fun `a shift the host switched off does not set the price`() {
        val shifts = RentalPricingConfig(RentalStrategyType.SHIFT_BASED, shiftBased = ShiftBasedConfig(shifts = listOf(
            ShiftDefinition(ShiftName.MORNING, price = 20.0, isUnavailable = true),
            ShiftDefinition(ShiftName.EVENING, price = 35.0),
            ShiftDefinition(ShiftName.NIGHT, price = 0.0)
        )))
        assertEquals(35.0, ListingPrice.lowest(shifts)?.amount)
    }

    @Test
    fun `a room without any price has none`() {
        assertNull(ListingPrice.lowest(RentalPricingConfig(RentalStrategyType.HOURLY, hourly = HourlyConfig(mapOf("Mon|9" to 0.0)))))
        assertNull(ListingPrice.label(RentalPricingConfig(RentalStrategyType.HOURLY, hourly = HourlyConfig())))
    }

    @Test
    fun `cents are kept`() {
        assertEquals("7.50", ListingPrice.amountText(7.5))
        assertEquals("1,250", ListingPrice.amountText(1250.0))
    }
}
