package com.example.ui.util

import com.example.data.model.DayBasedConfig
import com.example.data.model.DayPricing
import com.example.data.model.HourlyConfig
import com.example.data.model.MonthlyConfig
import com.example.data.model.RentalPricingConfig
import com.example.data.model.RentalStrategyType
import com.example.data.model.ShiftBasedConfig
import com.example.data.model.ShiftDefinition
import com.example.data.model.ShiftName
import kotlinx.datetime.LocalDate

/**
 * What a new price set starts from when a host picks how a place is rented (pure; ListingDefaultsTest). The model's own
 * defaults (every shift 08–12, Monthly from January 2026) stay as they are: they are what an old document without those
 * fields reads back as.
 */
object ListingDefaults {
    /** Morning 08–12, mid-day 12–16, evening 16–20, night 20–24. */
    fun shifts(price: Double = 0.0): List<ShiftDefinition> = listOf(
        ShiftDefinition(ShiftName.MORNING, startHour = 8, endHour = 12, price = price),
        ShiftDefinition(ShiftName.MID, startHour = 12, endHour = 16, price = price),
        ShiftDefinition(ShiftName.EVENING, startHour = 16, endHour = 20, price = price),
        ShiftDefinition(ShiftName.NIGHT, startHour = 20, endHour = 24, price = price)
    )

    /** Monthly from the current month, with no end. */
    fun monthly(today: LocalDate, rateUsd: Double = 0.0): MonthlyConfig =
        MonthlyConfig(rateUsd = rateUsd, fromMonth = today.monthNumber, fromYear = today.year, isIndefinite = true)

    /** A fresh price set for [type]: nothing offered yet, except the standard shifts and the current month. */
    fun forStrategy(type: RentalStrategyType, today: LocalDate, bookingHorizonMonths: Int? = null): RentalPricingConfig = RentalPricingConfig(
        strategyType = type,
        monthly = if (type == RentalStrategyType.MONTHLY) monthly(today) else null,
        hourly = if (type == RentalStrategyType.HOURLY) HourlyConfig() else null,
        shiftBased = if (type == RentalStrategyType.SHIFT_BASED) ShiftBasedConfig(shifts = shifts()) else null,
        dayBased = if (type == RentalStrategyType.DAY_BASED) DayBasedConfig() else null,
        bookingHorizonMonths = bookingHorizonMonths
    )
}

/**
 * "One price for everything": the price a host types once, applied to every open hour, every shift of every open day, every
 * open day, or the month (pure; QuickPriceTest). The detailed tables stay available for prices that differ.
 */
object QuickPrice {
    private fun hourOf(value: String): Int = value.substringBefore(':').trim().toIntOrNull() ?: 0

    /** The open hours as the hourly table shows them (closing at or before opening still offers one hour). */
    fun openHours(openingHour: String, closingHour: String): List<Int> {
        val open = hourOf(openingHour)
        val close = hourOf(closingHour).let { if (it <= open) open + 1 else it }
        return (open until close).toList()
    }

    /** [config] with [price] on every open slot of its rental type; the days come from [operatingDays]. */
    fun apply(
        config: RentalPricingConfig,
        price: Double,
        operatingDays: List<String>,
        openingHour: String,
        closingHour: String,
        today: LocalDate
    ): RentalPricingConfig = when (config.strategyType) {
        RentalStrategyType.MONTHLY -> config.copy(monthly = (config.monthly ?: ListingDefaults.monthly(today)).copy(rateUsd = price))
        RentalStrategyType.HOURLY -> {
            val hours = openHours(openingHour, closingHour)
            config.copy(hourly = HourlyConfig(operatingDays.flatMap { day -> hours.map { "$day|$it" to price } }.toMap()))
        }
        RentalStrategyType.SHIFT_BASED -> {
            val open = hourOf(openingHour)
            val close = hourOf(closingHour).let { if (it <= open) 24 else it }
            val shifts = (config.shiftBased?.shifts ?: ListingDefaults.shifts()).map { if (it.isUnavailable) it else it.copy(price = price) }
            // Shifts that overlap the opening hours are offered every open day; none overlapping offers them all.
            val fitting = shifts.filter { !it.isUnavailable && it.startHour < close && it.endHour > open }
                .ifEmpty { shifts.filter { !it.isUnavailable } }
                .map { it.name.name }
            config.copy(shiftBased = ShiftBasedConfig(shifts = shifts, distribution = operatingDays.associateWith { fitting }))
        }
        RentalStrategyType.DAY_BASED -> config.copy(
            dayBased = (config.dayBased ?: DayBasedConfig()).copy(distribution = operatingDays.associateWith { DayPricing(price) })
        )
    }

    /** The one price every offered slot has, or null when nothing is priced or the prices differ. */
    fun uniformPrice(config: RentalPricingConfig): Double? {
        val prices: List<Double> = when (config.strategyType) {
            RentalStrategyType.MONTHLY -> listOfNotNull(config.monthly?.rateUsd)
            RentalStrategyType.HOURLY -> config.hourly?.cellPrices?.values?.toList().orEmpty()
            RentalStrategyType.SHIFT_BASED -> {
                val byName = config.shiftBased?.shifts?.associateBy { it.name.name }.orEmpty()
                config.shiftBased?.distribution?.values?.flatten()?.mapNotNull { byName[it]?.takeIf { s -> !s.isUnavailable }?.price }.orEmpty()
            }
            RentalStrategyType.DAY_BASED -> config.dayBased?.distribution?.values?.map { it.price }.orEmpty()
        }
        val first = prices.firstOrNull() ?: return null
        return first.takeIf { it > 0.0 && prices.all { p -> p == first } }
    }
}
