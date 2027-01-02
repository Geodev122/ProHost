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
import com.example.data.model.SpaceOperatingSchedule
import kotlinx.datetime.LocalDate
import kotlin.math.abs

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

/** When a place (or a division with its own hours) is open, as the price tables see it. */
data class OpenTimes(val days: List<String>, val openingHour: String, val closingHour: String) {
    companion object {
        fun of(schedule: SpaceOperatingSchedule) = OpenTimes(schedule.chipDays().toList(), schedule.openingHour, schedule.closingHour)
    }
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
            val shifts = (config.shiftBased?.shifts ?: ListingDefaults.shifts()).map { if (it.isUnavailable) it else it.copy(price = price) }
            val fitting = fittingShifts(shifts, openingHour, closingHour)
            config.copy(shiftBased = ShiftBasedConfig(shifts = shifts, distribution = operatingDays.associateWith { fitting }))
        }
        RentalStrategyType.DAY_BASED -> config.copy(
            dayBased = (config.dayBased ?: DayBasedConfig()).copy(distribution = operatingDays.associateWith { DayPricing(price) })
        )
    }

    /** Names of the shifts that overlap the opening hours (offered every open day); none overlapping offers them all. */
    private fun fittingShifts(shifts: List<ShiftDefinition>, openingHour: String, closingHour: String): List<String> {
        val open = hourOf(openingHour)
        val close = hourOf(closingHour).let { if (it <= open) 24 else it }
        return shifts.filter { !it.isUnavailable && it.startHour < close && DateSlots.shiftEnd(it.startHour, it.endHour) > open }
            .ifEmpty { shifts.filter { !it.isUnavailable } }
            .map { it.name.name }
    }

    /**
     * [config] after the opening days or hours change from [before] to [after]: a place with one price for every time gets that
     * price on the days and hours that open now (they used to have no price, so nobody could book them while the field still showed
     * it). Times the host switched off one by one stay off, and nothing is taken away: closed times are simply not offered.
     */
    fun followOpenTimes(config: RentalPricingConfig, before: OpenTimes, after: OpenTimes): RentalPricingConfig {
        val price = uniformPrice(config) ?: return config
        return when (config.strategyType) {
            RentalStrategyType.MONTHLY -> config
            RentalStrategyType.HOURLY -> {
                val cells = config.hourly?.cellPrices ?: return config
                val wasOpen = openHours(before.openingHour, before.closingHour).toSet()
                val nowOpen = openHours(after.openingHour, after.closingHour)
                val opened = after.days.flatMap { day ->
                    when {
                        day !in before.days -> nowOpen
                        cells.any { (key, p) -> p > 0.0 && key.substringBefore('|') == day } -> nowOpen.filter { it !in wasOpen }
                        else -> emptyList()
                    }.map { "$day|$it" }
                }.filter { (cells[it] ?: 0.0) <= 0.0 }
                if (opened.isEmpty()) config else config.copy(hourly = HourlyConfig(cells + opened.associateWith { price }))
            }
            RentalStrategyType.SHIFT_BASED -> {
                val cfg = config.shiftBased ?: return config
                val samePrice = cfg.shifts.filter { !it.isUnavailable && it.price == price }.map { it.name.name }.toSet()
                val fittedBefore = fittingShifts(cfg.shifts, before.openingHour, before.closingHour).toSet()
                val fitsNow = fittingShifts(cfg.shifts, after.openingHour, after.closingHour).filter { it in samePrice }
                val newlyFits = fitsNow.filter { it !in fittedBefore }
                val offered = cfg.distribution.values.flatten().toSet()
                val distribution = cfg.distribution.toMutableMap()
                for (day in after.days) {
                    val today = distribution[day].orEmpty()
                    if (day !in before.days) {
                        if (today.isEmpty()) distribution[day] = fitsNow.filter { it in offered || it in newlyFits }
                    } else if (today.isNotEmpty() && newlyFits.any { it !in today }) {
                        distribution[day] = (today + newlyFits).distinct()
                    }
                }
                if (distribution == cfg.distribution) config else config.copy(shiftBased = cfg.copy(distribution = distribution))
            }
            RentalStrategyType.DAY_BASED -> {
                val cfg = config.dayBased ?: return config
                val opened = after.days.filter { it !in before.days && (cfg.distribution[it]?.price ?: 0.0) <= 0.0 }
                if (opened.isEmpty()) config else config.copy(dayBased = cfg.copy(distribution = cfg.distribution + opened.associateWith { DayPricing(price) }))
            }
        }
    }

    /**
     * The price an hour gets when the host switches it on in the table without typing one: its nearest priced hour that day, else the
     * one price all hours have; null when there is none to take (an hour saved at $0 looked on and nobody could book it).
     */
    fun priceToOffer(cells: Map<String, Double>, day: String, hour: Int): Double? {
        val priced = cells.filterValues { it > 0.0 }
        return priced.entries
            .filter { it.key.substringBefore('|') == day }
            .minByOrNull { abs((it.key.substringAfter('|').toIntOrNull() ?: 0) - hour) }?.value
            ?: priced.values.distinct().singleOrNull()
    }

    /** The one price every offered slot has, or null when nothing is priced or the prices differ. */
    fun uniformPrice(config: RentalPricingConfig): Double? {
        val prices: List<Double> = when (config.strategyType) {
            RentalStrategyType.MONTHLY -> listOfNotNull(config.monthly?.rateUsd)
            // An hour at 0 is not offered (DateSlots), so it is no second price.
            RentalStrategyType.HOURLY -> config.hourly?.cellPrices?.values?.filter { it > 0.0 }.orEmpty()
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
