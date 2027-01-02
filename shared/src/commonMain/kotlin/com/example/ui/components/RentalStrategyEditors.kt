package com.example.ui.components

import com.example.ui.util.UiMessages
import com.example.ui.util.localizedLabel
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.model.*
import com.example.ui.theme.Spacing
import com.example.shared.resources.Res
import com.example.shared.resources.a_chosen_date_at_booking_time
import com.example.shared.resources.add_excluded_range
import com.example.shared.resources.available_from
import com.example.shared.resources.available_to
import com.example.shared.resources.end_hour_after_start
import com.example.shared.resources.excluded_ranges_x
import com.example.shared.resources.fill_all_hours
import com.example.shared.resources.from
import com.example.shared.resources.from_hr
import com.example.shared.resources.indefinite_no_end_date
import com.example.shared.resources.per_day_a_single_price_leave_blank_to_mark
import com.example.shared.resources.price_per_day_usd
import com.example.shared.resources.price_per_shift_usd
import com.example.shared.resources.rate_usd_mo
import com.example.shared.resources.remove_excluded_range
import com.example.shared.resources.specialist_picks_real_occurrences_one_time
import com.example.shared.resources.strategy_day
import com.example.shared.resources.strategy_day_hint
import com.example.shared.resources.strategy_hourly
import com.example.shared.resources.strategy_hourly_hint
import com.example.shared.resources.strategy_monthly
import com.example.shared.resources.strategy_monthly_hint
import com.example.shared.resources.strategy_shift
import com.example.shared.resources.prices_vary
import com.example.shared.resources.same_price_everywhere
import com.example.shared.resources.set_times_one_by_one
import com.example.shared.resources.strategy_shift_hint
import com.example.shared.resources.switch_on_each_day_this_room_is_offered
import com.example.shared.resources.t_02d_00
import com.example.shared.resources.t_1_shift_configuration
import com.example.shared.resources.t_2_shifts_distribution
import com.example.shared.resources.tap_an_hour_to_offer_it_on_that_day_untouc
import com.example.shared.resources.tap_an_hour_to_toggle_it_on_off_for_that_d
import com.example.shared.resources.to
import com.example.shared.resources.to_hr
import com.example.shared.resources.unavailable
import com.example.shared.resources.usd_hr
import com.example.shared.resources.use_facility_operating_hours_x_x
import com.example.shared.resources.which_shifts_are_offered_on_which_day
import com.example.ui.util.PriceInput
import com.example.ui.util.appString
import com.example.ui.util.monthName
import com.example.ui.util.monthYear
import com.example.ui.util.sharedText

/**
 * The single "Renting Formula Allocation" editor (spec Step 3, item 2/3) — one
 * strategy at a time, picked here, configured by the matching editor below. Used
 * identically for a division's own [RentalPricingConfig] and, when a listing has no
 * subdivisions, the listing's own top-level pricing — the same component either way,
 * since [RentalPricingConfig] doesn't care which one it came from.
 */
@Composable
fun RentalPricingConfigEditor(
    config: RentalPricingConfig,
    operatingDays: List<String>,
    openingHour: String,
    closingHour: String,
    onConfigChange: (RentalPricingConfig) -> Unit,
    modifier: Modifier = Modifier,
    // Per-attendee rooms: configure only WHEN the room is offered; price comes from
    // attendee tiers (see AttendeePricing), so price inputs are hidden, Monthly isn't
    // offered, and offered slots carry the availability marker price.
    availabilityOnly: Boolean = false,
    // A division with live bookings keeps its rental type (hourly bookings cannot become monthly ones); prices and slots stay editable.
    strategyLocked: Boolean = false,
    // Shown between the strategy choice and its price table (the division form asks "fixed price or per person" there).
    afterStrategy: (@Composable ColumnScope.() -> Unit)? = null
) {
    // Per-attendee: which shifts are offered is decided by the day distribution, and the
    // shift editor has no price field — so every shift carries the availability marker.
    // (Shifts used to stay at 0.0 when Shift-Based was picked after switching to per-attendee,
    // so the room could never pass hasRealPrice() and its Save button stayed disabled.)
    val emitConfig: (RentalPricingConfig) -> Unit = { c ->
        onConfigChange(
            if (!availabilityOnly) c else c.copy(
                shiftBased = c.shiftBased?.let { sb ->
                    sb.copy(shifts = sb.shifts.map { it.copy(price = com.example.ui.util.AttendeePricing.AVAILABILITY_MARKER_PRICE) })
                }
            )
        )
    }
    val strategyChoices = if (availabilityOnly) {
        RentalStrategyType.values().filter { it != RentalStrategyType.MONTHLY }
    } else {
        RentalStrategyType.values().toList()
    }
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.md)) {
        val choices = strategyChoices.map { type ->
            when (type) {
                RentalStrategyType.HOURLY -> Choice(type, Icons.Default.Schedule, appString(Res.string.strategy_hourly), appString(Res.string.strategy_hourly_hint))
                RentalStrategyType.SHIFT_BASED -> Choice(type, Icons.Default.AccessTime, appString(Res.string.strategy_shift), appString(Res.string.strategy_shift_hint))
                RentalStrategyType.DAY_BASED -> Choice(type, Icons.Default.CalendarToday, appString(Res.string.strategy_day), appString(Res.string.strategy_day_hint))
                RentalStrategyType.MONTHLY -> Choice(type, Icons.Default.CalendarMonth, appString(Res.string.strategy_monthly), appString(Res.string.strategy_monthly_hint))
            }
        }
        ChoiceGrid(
            choices = choices,
            selected = config.strategyType,
            onSelect = { type ->
                if (config.strategyType != type && strategyLocked) {
                    UiMessages.show(sharedText("rental_type_locked"), long = true)
                } else if (config.strategyType != type) {
                    // A new price set starts from the standard shifts and the current month (ListingDefaults).
                    val fresh = com.example.ui.util.ListingDefaults.forStrategy(type, com.example.ui.util.IsoDate.todayDate(), config.bookingHorizonMonths)
                    emitConfig(
                        fresh.copy(
                            monthly = if (type == RentalStrategyType.MONTHLY) config.monthly ?: fresh.monthly else null,
                            hourly = if (type == RentalStrategyType.HOURLY) config.hourly ?: fresh.hourly else null,
                            shiftBased = if (type == RentalStrategyType.SHIFT_BASED) config.shiftBased ?: fresh.shiftBased else null,
                            dayBased = if (type == RentalStrategyType.DAY_BASED) config.dayBased ?: fresh.dayBased else null
                        )
                    )
                }
            }
        )
        afterStrategy?.invoke(this)

        // One price for every open time, typed once; the table below is for times and prices that differ (folded while the
        // prices are all the same). Per-person rooms price through their tiers, and Monthly already has one price.
        val quick = !availabilityOnly && config.strategyType != RentalStrategyType.MONTHLY
        var showTable by remember(config.strategyType) {
            mutableStateOf(!quick || (config.hasRealPrice() && com.example.ui.util.QuickPrice.uniformPrice(config) == null))
        }
        if (quick) {
            QuickPriceField(config = config, operatingDays = operatingDays, openingHour = openingHour, closingHour = closingHour, onApply = emitConfig)
            TextButton(onClick = { showTable = !showTable }) {
                Text(appString(Res.string.set_times_one_by_one), style = MaterialTheme.typography.labelLarge)
                Icon(if (showTable) Icons.Default.ExpandLess else Icons.Default.ExpandMore, contentDescription = null)
            }
        }

        if (showTable) when (config.strategyType) {
            RentalStrategyType.MONTHLY -> MonthlyStrategyEditor(
                config = config.monthly ?: MonthlyConfig(),
                onConfigChange = { emitConfig(config.copy(monthly = it)) }
            )
            RentalStrategyType.HOURLY -> HourlyStrategyEditor(
                config = config.hourly ?: HourlyConfig(),
                operatingDays = operatingDays,
                openingHour = openingHour,
                closingHour = closingHour,
                onConfigChange = { emitConfig(config.copy(hourly = it)) },
                availabilityOnly = availabilityOnly
            )
            RentalStrategyType.SHIFT_BASED -> ShiftStrategyEditor(
                config = config.shiftBased ?: ShiftBasedConfig(),
                operatingDays = operatingDays,
                onConfigChange = { emitConfig(config.copy(shiftBased = it)) },
                availabilityOnly = availabilityOnly
            )
            RentalStrategyType.DAY_BASED -> DayBasedStrategyEditor(
                config = config.dayBased ?: DayBasedConfig(),
                operatingDays = operatingDays,
                openingHour = openingHour,
                closingHour = closingHour,
                onConfigChange = { emitConfig(config.copy(dayBased = it)) },
                availabilityOnly = availabilityOnly
            )
        }
    }
}

/**
 * "Same price at every open time": typing a price fills every open hour, shift or day with it (QuickPrice). Shows a hint when
 * the prices differ (set in the table), and stays empty then.
 */
@Composable
private fun QuickPriceField(
    config: RentalPricingConfig,
    operatingDays: List<String>,
    openingHour: String,
    closingHour: String,
    onApply: (RentalPricingConfig) -> Unit
) {
    val uniform = com.example.ui.util.QuickPrice.uniformPrice(config)
    var text by remember(config.strategyType) {
        mutableStateOf(uniform?.let { com.example.util.NumberFormats.plainAmount(it) } ?: "")
    }
    InputField(
        value = text,
        onValueChange = { raw ->
            text = PriceInput.clean(raw)
            PriceInput.parse(text)?.takeIf { it > 0.0 }?.let { price ->
                onApply(
                    com.example.ui.util.QuickPrice.apply(
                        config, price, operatingDays, openingHour, closingHour, com.example.ui.util.IsoDate.todayDate()
                    )
                )
            }
        },
        label = appString(Res.string.same_price_everywhere),
        prefix = "$",
        suffix = com.example.ui.util.SpaceCalculationUtils.strategyUnitLabel(config.strategyType),
        keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(keyboardType = androidx.compose.ui.text.input.KeyboardType.Decimal),
        modifier = Modifier.fillMaxWidth()
    )
    if (uniform == null && config.hasRealPrice() && text.isBlank()) {
        Text(appString(Res.string.prices_vary), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
fun MonthlyStrategyEditor(
    config: MonthlyConfig,
    onConfigChange: (MonthlyConfig) -> Unit,
    modifier: Modifier = Modifier
) {
    val today = remember { com.example.ui.util.IsoDate.todayDate() }
    val currentYear = today.year
    val months = (1..12).toList()

    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.md)) {
        val rateText = rememberPriceText(config.rateUsd)
        InputField(
            value = rateText.value,
            onValueChange = { val clean = PriceInput.clean(it); rateText.value = clean; onConfigChange(config.copy(rateUsd = PriceInput.parse(clean) ?: 0.0)) },
            label = appString(Res.string.rate_usd_mo),
            modifier = Modifier.fillMaxWidth(),
            singleLine = true
        )

        Text(appString(Res.string.available_from), style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.SemiBold)
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.sm), modifier = Modifier.fillMaxWidth()) {
            LazyRow(modifier = Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                items(months) { idx ->
                    FilterChip(
                        selected = config.fromMonth == idx,
                        onClick = { onConfigChange(config.copy(fromMonth = idx)) },
                        label = { Text(monthName(idx), style = MaterialTheme.typography.labelSmall) }
                    )
                }
            }
            InputField(
                value = config.fromYear.toString(),
                onValueChange = { onConfigChange(config.copy(fromYear = it.toIntOrNull() ?: currentYear)) },
                label = "",
                modifier = Modifier.width(90.dp),
                singleLine = true
            )
        }

        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
            Text(appString(Res.string.indefinite_no_end_date), style = MaterialTheme.typography.bodySmall)
            Switch(
                checked = config.isIndefinite,
                onCheckedChange = { indefinite ->
                    // Default toMonth/toYear the moment "Indefinite" is turned off,
                    // instead of leaving them null until the host happens to tap a
                    // month chip below — a listing could otherwise publish with
                    // isIndefinite=false and no real end date, which the slot-builder's
                    // own date-range check treats as an already-ended range, so it
                    // stays live forever with permanently zero bookable availability.
                    onConfigChange(
                        if (!indefinite && config.toMonth == null) {
                            config.copy(isIndefinite = false, toMonth = config.fromMonth, toYear = config.fromYear + 1)
                        } else {
                            config.copy(isIndefinite = indefinite)
                        }
                    )
                }
            )
        }

        if (!config.isIndefinite) {
            Text(appString(Res.string.available_to), style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.SemiBold)
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.sm), modifier = Modifier.fillMaxWidth()) {
                LazyRow(modifier = Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                    items(months) { idx ->
                        FilterChip(
                            selected = config.toMonth == idx,
                            onClick = { onConfigChange(config.copy(toMonth = idx)) },
                            label = { Text(monthName(idx), style = MaterialTheme.typography.labelSmall) }
                        )
                    }
                }
                InputField(
                    value = (config.toYear ?: currentYear).toString(),
                    onValueChange = { onConfigChange(config.copy(toYear = it.toIntOrNull() ?: currentYear)) },
                    label = "",
                    modifier = Modifier.width(90.dp),
                    singleLine = true
                )
            }
        }

        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
            Text(appString(Res.string.excluded_ranges_x, config.excludedRanges.size), style = MaterialTheme.typography.bodySmall)
            TextButton(shape = MaterialTheme.shapes.medium, onClick = {
                onConfigChange(
                    config.copy(
                        excludedRanges = config.excludedRanges + MonthYearRange(
                            today.monthNumber, currentYear, today.monthNumber, currentYear
                        )
                    )
                )
            }) { Text(appString(Res.string.add_excluded_range)) }
        }
        // Each excluded range is picked month by month (it used to be stuck on the month it was added in).
        val firstMonth = currentYear * 12 + today.monthNumber - 1
        config.excludedRanges.forEachIndexed { idx, range ->
            val from = range.fromYear * 12 + range.fromMonth - 1
            val to = range.toYear * 12 + range.toMonth - 1
            fun setRange(newFrom: Int, newTo: Int) = onConfigChange(
                config.copy(excludedRanges = config.excludedRanges.mapIndexed { i, r ->
                    if (i == idx) MonthYearRange(newFrom % 12 + 1, newFrom / 12, newTo % 12 + 1, newTo / 12) else r
                })
            )
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.sm), modifier = Modifier.fillMaxWidth()) {
                SelectField(
                    label = appString(Res.string.from),
                    options = excludedMonthOptions(firstMonth, from),
                    selected = from,
                    optionLabel = { monthYear(it % 12 + 1, it / 12) },
                    onSelect = { picked -> setRange(picked, maxOf(picked, to)) },
                    modifier = Modifier.weight(1f)
                )
                SelectField(
                    label = appString(Res.string.to),
                    options = excludedMonthOptions(firstMonth, to).filter { it >= from },
                    selected = to,
                    optionLabel = { monthYear(it % 12 + 1, it / 12) },
                    onSelect = { picked -> setRange(from, picked) },
                    modifier = Modifier.weight(1f)
                )
                IconButton(onClick = { onConfigChange(config.copy(excludedRanges = config.excludedRanges.filterIndexed { i, _ -> i != idx })) }) {
                    Icon(Icons.Default.Delete, contentDescription = appString(Res.string.remove_excluded_range), tint = MaterialTheme.colorScheme.error)
                }
            }
        }
    }
}

/** The next two years of months (year × 12 + month − 1) from [first], plus a stored month outside them. */
fun excludedMonthOptions(first: Int, stored: Int): List<Int> = ((first until first + 24).toList() + stored).distinct().sorted()

private fun parseHourInt(value: String): Int = value.substringBefore(':').trim().toIntOrNull() ?: 0

@Composable
fun HourlyStrategyEditor(
    config: HourlyConfig,
    operatingDays: List<String>,
    openingHour: String,
    closingHour: String,
    onConfigChange: (HourlyConfig) -> Unit,
    modifier: Modifier = Modifier,
    availabilityOnly: Boolean = false
) {
    val marker = com.example.ui.util.AttendeePricing.AVAILABILITY_MARKER_PRICE
    val openH = parseHourInt(openingHour)
    val closeH = parseHourInt(closingHour).let { if (it <= openH) openH + 1 else it }
    val hours = (openH until closeH).toList()
    var bulkPriceByDay by remember { mutableStateOf(mapOf<String, String>()) }
    fun typedPrice(day: String): Double? = bulkPriceByDay[day]?.let { PriceInput.parse(it) }?.takeIf { it > 0.0 }

    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.md)) {
        Text(
            if (availabilityOnly) appString(Res.string.tap_an_hour_to_offer_it_on_that_day_untouc)
            else appString(Res.string.tap_an_hour_to_toggle_it_on_off_for_that_d),
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        operatingDays.forEach { day ->
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.sm)) {
                    Text(localizedLabel(day), fontWeight = FontWeight.Bold, style = MaterialTheme.typography.bodySmall, modifier = Modifier.width(64.dp))
                    if (!availabilityOnly) InputField(
     value = bulkPriceByDay[day] ?: "",
     onValueChange = { bulkPriceByDay = bulkPriceByDay + (day to PriceInput.clean(it)) },
     label = appString(Res.string.usd_hr),
     modifier = Modifier.width(110.dp),
     singleLine = true
 )
                    TextButton(shape = MaterialTheme.shapes.medium, onClick = {
                        val typed = if (availabilityOnly) marker else typedPrice(day)
                        if (typed == null) UiMessages.show(sharedText("hour_needs_price"))
                        val price = typed ?: return@TextButton
                        onConfigChange(config.copy(cellPrices = config.cellPrices + hours.associate { "$day|$it" to price }))
                    }) { Text(appString(Res.string.fill_all_hours)) }
                }
                LazyRow(horizontalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                    items(hours) { hour ->
                        val key = "$day|$hour"
                        // An hour stored at 0 is not offered, so it must not look switched on.
                        val isOn = (config.cellPrices[key] ?: 0.0) > 0.0
                        FilterChip(
                            selected = isOn,
                            onClick = {
                                val price = if (availabilityOnly) marker
                                    else typedPrice(day) ?: com.example.ui.util.QuickPrice.priceToOffer(config.cellPrices, day, hour)
                                when {
                                    isOn -> onConfigChange(config.copy(cellPrices = config.cellPrices - key))
                                    price != null -> onConfigChange(config.copy(cellPrices = config.cellPrices + (key to price)))
                                    else -> UiMessages.show(sharedText("hour_needs_price"))
                                }
                            },
                            label = { Text(com.example.util.formatTwoDigits(appString(Res.string.t_02d_00), hour), style = MaterialTheme.typography.labelSmall) }
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun ShiftStrategyEditor(
    config: ShiftBasedConfig,
    operatingDays: List<String>,
    onConfigChange: (ShiftBasedConfig) -> Unit,
    modifier: Modifier = Modifier,
    availabilityOnly: Boolean = false
) {
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.lg)) {
        Text(appString(Res.string.t_1_shift_configuration), fontWeight = FontWeight.Bold, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
        config.shifts.forEach { shift ->
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(Spacing.sm)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                    Text(localizedLabel(shift.name.displayName), fontWeight = FontWeight.Bold, style = MaterialTheme.typography.bodySmall)
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.sm)) {
                        Text(appString(Res.string.unavailable), style = MaterialTheme.typography.labelSmall)
                        Switch(
                            checked = shift.isUnavailable,
                            onCheckedChange = { checked ->
                                onConfigChange(config.copy(shifts = config.shifts.map { if (it.name == shift.name) it.copy(isUnavailable = checked) else it }))
                            }
                        )
                    }
                }
                if (!shift.isUnavailable) {
                    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.sm), modifier = Modifier.fillMaxWidth()) {
                        HourSelect(appString(Res.string.from_hr), 0..23, shift.startHour, Modifier.weight(1f)) { h ->
                            onConfigChange(config.copy(shifts = config.shifts.map { if (it.name == shift.name) it.copy(startHour = h) else it }))
                        }
                        HourSelect(appString(Res.string.to_hr), 1..24, shift.endHour, Modifier.weight(1f)) { h ->
                            onConfigChange(config.copy(shifts = config.shifts.map { if (it.name == shift.name) it.copy(endHour = h) else it }))
                        }
                    }
                    if (shift.endHour == shift.startHour) {
                        Text(appString(Res.string.end_hour_after_start), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.error)
                    } else if (shift.endHour < shift.startHour) {
                        Text(sharedText("shift_ends_next_day", com.example.ui.util.DateSlots.clock(shift.endHour)), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    // Single flat price per shift (item 7b) — the specialist
                    // configures occurrences (which dates, how many) at booking
                    // time instead of picking one of 3 pre-set commitment tiers.
                    val shiftPriceText = rememberPriceText(shift.price, shift.name)
                    if (!availabilityOnly) InputField(
     value = shiftPriceText.value,
     onValueChange = { raw ->
                            val v = PriceInput.clean(raw)
                            shiftPriceText.value = v
                            onConfigChange(
                                config.copy(
                                    shifts = config.shifts.map {
                                        if (it.name == shift.name) it.copy(price = PriceInput.parse(v) ?: 0.0) else it
                                    }
                                )
                            )
                        },
     label = appString(Res.string.price_per_shift_usd),
     modifier = Modifier.fillMaxWidth(),
     singleLine = true
 )
                }
                HorizontalDivider()
            }
        }

        Text(appString(Res.string.t_2_shifts_distribution), fontWeight = FontWeight.Bold, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
        Text(
            appString(Res.string.which_shifts_are_offered_on_which_day),
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        val availableShifts = config.shifts.filterNot { it.isUnavailable }
        operatingDays.forEach { day ->
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.sm)) {
                Text(localizedLabel(day), fontWeight = FontWeight.Bold, style = MaterialTheme.typography.bodySmall, modifier = Modifier.width(64.dp))
                LazyRow(horizontalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                    items(availableShifts) { shift ->
                        val offeredToday = config.distribution[day] ?: emptyList()
                        val isOn = offeredToday.contains(shift.name.name)
                        FilterChip(
                            selected = isOn,
                            onClick = {
                                val updated = if (isOn) offeredToday - shift.name.name else offeredToday + shift.name.name
                                onConfigChange(config.copy(distribution = config.distribution + (day to updated)))
                            },
                            label = { Text(localizedLabel(shift.name.displayName), style = MaterialTheme.typography.labelSmall) }
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun DayBasedStrategyEditor(
    config: DayBasedConfig,
    operatingDays: List<String>,
    openingHour: String,
    closingHour: String,
    onConfigChange: (DayBasedConfig) -> Unit,
    modifier: Modifier = Modifier,
    availabilityOnly: Boolean = false
) {
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.md)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
            Text(appString(Res.string.use_facility_operating_hours_x_x, openingHour, closingHour), style = MaterialTheme.typography.bodySmall)
            Switch(checked = config.useFacilityHours, onCheckedChange = { onConfigChange(config.copy(useFacilityHours = it)) })
        }
        if (!config.useFacilityHours) {
            val startHour = config.customStartHour ?: parseHourInt(openingHour)
            val endHour = config.customEndHour ?: parseHourInt(closingHour)
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.sm), modifier = Modifier.fillMaxWidth()) {
                HourSelect(appString(Res.string.from_hr), 0..23, startHour, Modifier.weight(1f)) { onConfigChange(config.copy(customStartHour = it)) }
                HourSelect(appString(Res.string.to_hr), 1..24, endHour, Modifier.weight(1f)) { onConfigChange(config.copy(customEndHour = it)) }
            }
            if (endHour <= startHour) {
                Text(appString(Res.string.end_hour_after_start), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.error)
            }
        }

        if (availabilityOnly) {
            Text(
                appString(Res.string.switch_on_each_day_this_room_is_offered),
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            operatingDays.forEach { day ->
                val offered = (config.distribution[day]?.price ?: 0.0) > 0.0
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                    Text(localizedLabel(day), fontWeight = FontWeight.Bold, style = MaterialTheme.typography.bodySmall)
                    Switch(
                        checked = offered,
                        onCheckedChange = { on ->
                            val price = if (on) com.example.ui.util.AttendeePricing.AVAILABILITY_MARKER_PRICE else 0.0
                            onConfigChange(config.copy(distribution = config.distribution + (day to DayPricing(price = price))))
                        }
                    )
                }
            }
            return@Column
        }
        Text(
            appString(Res.string.per_day_a_single_price_leave_blank_to_mark) +
                appString(Res.string.specialist_picks_real_occurrences_one_time) +
                appString(Res.string.a_chosen_date_at_booking_time),
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        operatingDays.forEach { day ->
            val dp = config.distribution[day] ?: DayPricing()
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                Text(localizedLabel(day), fontWeight = FontWeight.Bold, style = MaterialTheme.typography.bodySmall)
                // Single flat price per day (mirrors ShiftStrategyEditor's item 7b
                // rework, same request applied to Day-Based) — occurrence count and
                // recurrence (one-time vs. weekly-recurring) are configured by the
                // specialist at booking time, not pre-set here.
                val dayPriceText = rememberPriceText(dp.price, day)
                InputField(
                    value = dayPriceText.value,
                    onValueChange = { raw ->
                        val v = PriceInput.clean(raw)
                        dayPriceText.value = v
                        val updated = dp.copy(price = PriceInput.parse(v) ?: 0.0)
                        onConfigChange(config.copy(distribution = config.distribution + (day to updated)))
                    },
                    label = appString(Res.string.price_per_day_usd),
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true
                )
            }
        }
    }
}


/** A whole hour stored as a number, picked from a list like the opening hours (typing "14" over an 8 gave 814). */
@Composable
private fun HourSelect(label: String, range: IntRange, hour: Int, modifier: Modifier, onSelect: (Int) -> Unit) {
    SelectField(
        label = label,
        // A stored hour outside the list stays visible until another is picked.
        options = (range.toList() + hour).distinct().sorted(),
        selected = hour,
        optionLabel = { com.example.util.formatTwoDigits("%02d:00", it) },
        onSelect = onSelect,
        modifier = modifier
    )
}

/**
 * Text of a price field. Kept as text so decimals can be typed ("12.5"): deriving it from the number on every
 * change dropped the decimal point. Follows the number when it changes from outside.
 */
@Composable
private fun rememberPriceText(value: Double, key: Any? = null): MutableState<String> {
    val state = remember(key) { mutableStateOf(if (value == 0.0) "" else com.example.util.NumberFormats.plainAmount(value)) }
    if ((PriceInput.parse(state.value) ?: 0.0) != value) {
        state.value = if (value == 0.0) "" else com.example.util.NumberFormats.plainAmount(value)
    }
    return state
}
