package com.example.ui.util

import com.example.data.model.RentalPricingConfig
import com.example.data.model.RentalStrategyType
import com.example.util.NumberFormats

/** The price a room shows on the listing page: its lowest real price, cents kept, never a stored 0. */
object ListingPrice {
    /** Lowest price of [pricing] in its own unit: zeros and shifts the host switched off don't count; null when nothing is priced. */
    fun lowest(pricing: RentalPricingConfig): SpaceCalculationUtils.PriceDisplay? = SpaceCalculationUtils.lowestPriceFor(
        pricing.copy(shiftBased = pricing.shiftBased?.let { s -> s.copy(shifts = s.shifts.filter { !it.isUnavailable }) })
    )

    /** [amount] as the "$%1$s" texts take it: "1,250" or "7.50" (the sign is in the text). */
    fun amountText(amount: Double): String = NumberFormats.usdAuto(amount).removePrefix("$")

    /** "from $7.50/hr", or "$400/mo" for a monthly rate; null when nothing is priced. */
    fun label(pricing: RentalPricingConfig): String? {
        val price = lowest(pricing) ?: return null
        val amount = amountText(price.amount)
        return when (pricing.strategyType) {
            RentalStrategyType.MONTHLY -> NumberFormats.usdAuto(price.amount) + price.unitLabel
            RentalStrategyType.HOURLY -> sharedText("from_x_hr", amount)
            RentalStrategyType.SHIFT_BASED -> sharedText("from_x_shift", amount)
            RentalStrategyType.DAY_BASED -> sharedText("from_x_day", amount)
        }
    }
}
