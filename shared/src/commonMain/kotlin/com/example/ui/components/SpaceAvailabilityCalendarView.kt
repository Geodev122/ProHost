package com.example.ui.components

import com.example.ui.util.timeRange
import com.example.ui.util.localizedLabel
import com.example.ui.theme.Radius
import com.example.ui.theme.proColors
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.model.*
import com.example.ui.theme.StatusErrorContainer
import com.example.ui.theme.StatusInfo
import com.example.ui.theme.StatusInfoContainer
import com.example.ui.theme.StatusLocked
import com.example.ui.theme.StatusLockedContainer
import com.example.ui.theme.StatusOnErrorContainer
import com.example.ui.theme.StatusOnInfoContainer
import com.example.ui.theme.StatusOnSuccessContainer
import com.example.ui.theme.StatusSuccess
import com.example.ui.theme.StatusSuccessContainer
import com.example.ui.theme.Spacing
import com.example.shared.resources.Res
import com.example.shared.resources.available_x_h
import com.example.shared.resources.blackout_closed_x_h
import com.example.shared.resources.capacity_allocation
import com.example.shared.resources.fully_booked
import com.example.shared.resources.hidden
import com.example.shared.resources.non_operating_owner_blackout_hours
import com.example.shared.resources.operating_x_x
import com.example.shared.resources.rented_x_h
import com.example.shared.resources.slots_over_the_next_7_days_x_in_total
import com.example.shared.resources.slots_remaining_label
import com.example.shared.resources.slots_rented_label
import com.example.shared.resources.smart_availability
import com.example.shared.resources.x_hrs_wk_open
import com.example.shared.resources.x_rented
import com.example.ui.util.appPlural
import com.example.ui.util.appString

@Composable
fun SpaceAvailabilityCalendarView(
    space: SpaceListing,
    acceptedBookings: List<RentalBookingRequest>,
    modifier: Modifier = Modifier
) {
    val schedule = space.schedule

    // The next 7 days over every room, read with the booking calendar's own rules. (It used to count every accepted booking, even
    // an ended one, as 30 hours a week against one room's hours, and called nearly empty places "Fully Booked".)
    val week = remember(space, acceptedBookings) { com.example.ui.util.ListingAvailability.week(space, acceptedBookings) }

    // Calculate blackout hours (never more than what is still free)
    val totalBlackoutHours = schedule.blackoutSlots.sumOf { slot ->
        val startH = slot.startTime.substringBefore(":").toIntOrNull() ?: 0
        val endH = slot.endTime.substringBefore(":").toIntOrNull() ?: 0
        (endH - startH).coerceAtLeast(1)
    }.coerceAtMost(week.totalHours - week.rentedHours)

    val remainingAvailableHours = (week.totalHours - week.rentedHours - totalBlackoutHours).coerceAtLeast(0)

    Card(
        modifier = modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(Spacing.lg),
            verticalArrangement = Arrangement.spacedBy(Spacing.lg)
        ) {
            // Title Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        Icons.Default.CalendarMonth,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(20.dp)
                    )
                    Spacer(modifier = Modifier.width(Spacing.sm))
                    Text(
                        text = appString(Res.string.smart_availability),
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                }

                // Nothing offered in the next 7 days (a monthly room that starts later): neither "open" nor "full" is true.
                if (week.totalSlots > 0) Surface(
                    color = if (remainingAvailableHours > 0) MaterialTheme.proColors.successContainer else MaterialTheme.colorScheme.errorContainer,
                    shape = MaterialTheme.shapes.small
                ) {
                    Text(
                        text = if (remainingAvailableHours > 0) appString(Res.string.x_hrs_wk_open, remainingAvailableHours) else appString(Res.string.fully_booked),
                        color = if (remainingAvailableHours > 0) MaterialTheme.proColors.onSuccessContainer else MaterialTheme.colorScheme.onErrorContainer,
                        fontWeight = FontWeight.Bold,
                        style = MaterialTheme.typography.labelSmall,
                        modifier = Modifier.padding(horizontal = Spacing.sm, vertical = Spacing.xs)
                    )
                }
            }

            // Facility Schedule Summary
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                    Icon(
                        Icons.Default.AccessTime,
                        contentDescription = null,
                        modifier = Modifier.size(12.dp),
                        tint = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Text(
                        text = appString(Res.string.operating_x_x, schedule.openingHour, schedule.closingHour),
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                    Icon(Icons.Default.DateRange, contentDescription = null, modifier = Modifier.size(12.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(
                        text = schedule.operatingDays.joinToString { localizedLabel(it) },
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Medium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }

            // Live Visual Capacity Breakdown Bar
            if (week.totalSlots > 0) Column(verticalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        appString(Res.string.capacity_allocation),
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Text(
                        appString(Res.string.x_rented, week.rentedPercent),
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.primary
                    )
                }

                // Multi-segment progress bar
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(10.dp)
                        .clip(Radius.Xs)
                        .background(MaterialTheme.colorScheme.surfaceVariant)
                ) {
                    val rentedFraction = if (week.totalHours > 0) {
                        (week.rentedHours.toFloat() / week.totalHours.toFloat()).coerceIn(0f, 1f)
                    } else {
                        0f
                    }
                    val blackoutFraction = if (week.totalHours > 0) {
                        (totalBlackoutHours.toFloat() / week.totalHours.toFloat()).coerceIn(0f, 1f - rentedFraction)
                    } else {
                        0f
                    }
                    val availableFraction = (1f - rentedFraction - blackoutFraction).coerceAtLeast(0f)

                    if (rentedFraction > 0f) {
                        Box(
                            modifier = Modifier
                                .weight(rentedFraction)
                                .fillMaxHeight()
                                .background(MaterialTheme.colorScheme.primary)
                        )
                    }
                    if (blackoutFraction > 0f) {
                        Box(
                            modifier = Modifier
                                .weight(blackoutFraction)
                                .fillMaxHeight()
                                .background(MaterialTheme.colorScheme.outline)
                        )
                    }
                    if (availableFraction > 0f) {
                        Box(
                            modifier = Modifier
                                .weight(availableFraction)
                                .fillMaxHeight()
                                .background(MaterialTheme.proColors.success)
                        )
                    }
                }

                // Legend
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(Spacing.md)
                ) {
                    LegendItem(color = MaterialTheme.colorScheme.primary, text = appString(Res.string.rented_x_h, week.rentedHours))
                    LegendItem(color = MaterialTheme.colorScheme.outline, text = appString(Res.string.blackout_closed_x_h, totalBlackoutHours))
                    LegendItem(color = MaterialTheme.proColors.success, text = appString(Res.string.available_x_h, remainingAvailableHours))
                }
            }

            // This week's slots: rented vs still open (no names or booking details are public).
            if (week.totalSlots > 0) {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(Spacing.sm)) {
                    SlotCountTile(
                        label = appPlural(Res.plurals.slots_rented_label, week.rentedSlots),
                        count = week.rentedSlots,
                        container = MaterialTheme.colorScheme.errorContainer,
                        content = MaterialTheme.colorScheme.onErrorContainer,
                        modifier = Modifier.weight(1f)
                    )
                    SlotCountTile(
                        label = appPlural(Res.plurals.slots_remaining_label, week.totalSlots - week.rentedSlots),
                        count = week.totalSlots - week.rentedSlots,
                        container = MaterialTheme.proColors.successContainer,
                        content = MaterialTheme.proColors.onSuccessContainer,
                        modifier = Modifier.weight(1f)
                    )
                }
                Text(
                    appString(Res.string.slots_over_the_next_7_days_x_in_total, week.totalSlots),
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            // Blackout / Non-Operating Slots (if any)
            if (schedule.blackoutSlots.isNotEmpty()) {
                Column(verticalArrangement = Arrangement.spacedBy(Spacing.sm)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                        Icon(Icons.Default.Block, contentDescription = null, modifier = Modifier.size(14.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(
                            text = appString(Res.string.non_operating_owner_blackout_hours),
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }

                    schedule.blackoutSlots.forEach { slot ->
                        Surface(
                            color = MaterialTheme.colorScheme.surface,
                            shape = MaterialTheme.shapes.small,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column {
                                    Text(
                                        text = "${localizedLabel(slot.dayOfWeek)}: ${timeRange(slot.startTime, slot.endTime)}",
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = FontWeight.SemiBold,
                                        color = MaterialTheme.colorScheme.onSurface
                                    )
                                    Text(
                                        text = slot.reason,
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }

                                Surface(
                                    color = MaterialTheme.colorScheme.surfaceVariant,
                                    shape = MaterialTheme.shapes.small
                                ) {
                                    Text(
                                        text = appString(Res.string.hidden),
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = FontWeight.Bold,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun LegendItem(color: Color, text: String) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(
            modifier = Modifier
                .size(8.dp)
                .clip(CircleShape)
                .background(color)
        )
        Spacer(modifier = Modifier.width(Spacing.xs))
        Text(text, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun SlotCountTile(label: String, count: Int, container: Color, content: Color, modifier: Modifier = Modifier) {
    Surface(color = container, shape = MaterialTheme.shapes.medium, modifier = modifier) {
        Column(modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp)) {
            Text("$count", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold, color = content)
            Text(label, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold, color = content)
        }
    }
}
