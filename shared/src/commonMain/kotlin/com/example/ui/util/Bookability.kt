package com.example.ui.util

import com.example.data.model.MonthlyConfig
import com.example.data.model.RentalPricingConfig
import com.example.data.model.RentalStrategyType
import com.example.data.model.SpaceOperatingSchedule
import com.example.data.model.Subdivision

/**
 * Whether anyone could book a priced place at all (pure; BookabilityTest): the last check before Publish. A price alone is not
 * enough: with no open day, closing before opening, a shift with no length or months that are over, the listing went
 * live with nothing to book. Uses [DateSlots], the booking sheet's own rules.
 */
object Bookability {
    /** Why nothing can be booked; [textKey] is the string that tells the host what to change. */
    enum class Problem(val textKey: String) {
        NO_OPEN_DAY("publish_needs_open_day"),
        CLOSES_BEFORE_OPENS("closes_after_opens"),
        ENDS_BEFORE_START("end_hour_after_start"),
        MONTHS_REVERSED("monthly_window_invalid"),
        MONTHS_PAST("publish_months_past"),
        NOTHING_OFFERED("publish_nothing_offered")
    }

    /** A shift in use has no length (one that ends earlier than it starts ends the next day), or the day price's own hours end at or before their start. */
    fun endsBeforeStart(pricing: RentalPricingConfig, schedule: SpaceOperatingSchedule): Boolean = when (pricing.strategyType) {
        RentalStrategyType.SHIFT_BASED -> pricing.shiftBased?.shifts.orEmpty().any { !it.isUnavailable && it.endHour == it.startHour }
        RentalStrategyType.DAY_BASED -> pricing.dayBased?.let { d ->
            !d.useFacilityHours &&
                (d.customEndHour ?: hourOf(schedule.closingHour) ?: 24) <= (d.customStartHour ?: hourOf(schedule.openingHour) ?: 0)
        } ?: false
        else -> false
    }

    /** Why no one can book [pricing] from [today] on, or null when at least one slot or month is offered. */
    fun problem(pricing: RentalPricingConfig, schedule: SpaceOperatingSchedule, closedDates: Collection<String>, today: String): Problem? {
        if (pricing.strategyType == RentalStrategyType.MONTHLY) return monthsProblem(pricing.monthly ?: MonthlyConfig(), today)
        if (schedule.chipDays().isEmpty()) return Problem.NO_OPEN_DAY
        val week = (0..6).mapNotNull { IsoDate.addDays(today, it) }
        if (week.none { offersOn(it, pricing, schedule) }) return when {
            endsBeforeStart(pricing, schedule) -> Problem.ENDS_BEFORE_START
            pricing.strategyType != RentalStrategyType.SHIFT_BASED && closesBeforeOpens(schedule) -> Problem.CLOSES_BEFORE_OPENS
            else -> Problem.NOTHING_OFFERED
        }
        if (closedDates.isEmpty()) return null
        val end = DateSlots.horizonEnd(today, pricing)
        var date = today
        while (date <= end) {
            if (date !in closedDates && offersOn(date, pricing, schedule)) return null
            date = IsoDate.addDays(date, 1) ?: break
        }
        return Problem.NOTHING_OFFERED
    }

    /**
     * The first priced division nobody can book and why, or null when at least one can be booked (or none is priced: the price
     * check says that). [schedule] is the place's own; a division's own hours replace it, its closed dates add to the place's.
     */
    fun listingProblem(divisions: List<Subdivision>, schedule: SpaceOperatingSchedule, today: String): Pair<Subdivision, Problem>? {
        var first: Pair<Subdivision, Problem>? = null
        for (d in divisions.filter { it.pricing.hasRealPrice() }) {
            val own = d.scheduleOverride
            val why = problem(d.pricing, own ?: schedule, schedule.closedDates + own?.closedDates.orEmpty(), today) ?: return null
            if (first == null) first = d to why
        }
        return first
    }

    private fun hourOf(value: String): Int? = value.substringBefore(':').trim().toIntOrNull()

    private fun closesBeforeOpens(schedule: SpaceOperatingSchedule): Boolean =
        (hourOf(schedule.closingHour) ?: 24) <= (hourOf(schedule.openingHour) ?: 0)

    private fun offersOn(date: String, pricing: RentalPricingConfig, schedule: SpaceOperatingSchedule): Boolean =
        DateSlots.offeredSlots(pricing, schedule, date).any { it.startHour < it.endHour }

    private fun monthIndex(year: Int, month: Int) = year * 12 + month - 1

    private fun monthsProblem(config: MonthlyConfig, today: String): Problem? {
        val date = IsoDate.parse(today) ?: return null
        val now = monthIndex(date.year, date.monthNumber)
        val from = monthIndex(config.fromYear, config.fromMonth)
        val toYear = config.toYear
        val toMonth = config.toMonth
        val to = when {
            config.isIndefinite -> null
            toYear == null || toMonth == null -> return Problem.NOTHING_OFFERED
            else -> monthIndex(toYear, toMonth)
        }
        if (to != null && to < from) return Problem.MONTHS_REVERSED
        if (to != null && to < now) return Problem.MONTHS_PAST
        val first = maxOf(now, from)
        // Ten years ahead is enough to find a month between excluded ranges of a place with no end.
        val last = to ?: (first + 120)
        return if ((first..last).any { DateSlots.monthOffered(config, it / 12, it % 12 + 1) }) null else Problem.NOTHING_OFFERED
    }
}
