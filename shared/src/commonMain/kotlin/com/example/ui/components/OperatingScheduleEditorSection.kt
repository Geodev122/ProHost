package com.example.ui.components

import com.example.ui.theme.Spacing
import com.example.ui.util.localizedLabel
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import com.example.shared.resources.Res
import com.example.shared.resources.closes
import com.example.shared.resources.closes_after_opens
import com.example.shared.resources.opens
import com.example.shared.resources.operating_days
import com.example.ui.util.appString

/** Whole hours as stored ("08:00"); [current] stays an option when it is not a whole hour (an older value such as "08:30"). */
internal fun hourOptions(range: IntRange, current: String): List<String> {
    val whole = range.map { h -> (if (h < 10) "0$h" else "$h") + ":00" }
    return if (current.isNotBlank() && current !in whole) (whole + current).sorted() else whole
}

/** Minutes since midnight of "HH:mm" (null when it can't be read). */
internal fun minutesOf(value: String): Int? {
    val parts = value.trim().split(':')
    val h = parts.getOrNull(0)?.toIntOrNull() ?: return null
    val m = parts.getOrNull(1)?.toIntOrNull() ?: 0
    return h * 60 + m
}

/**
 * The opening/closing hours and the day chips, shared by the listing wizard's "More details" (the place's own hours) and the
 * division form's own-hours option. Hours are picked as whole hours; closing must come after opening. Callers own everything
 * around this (titles, a Save button).
 */
@Composable
fun OperatingScheduleEditorSection(
    openingHour: String,
    onOpeningHourChange: (String) -> Unit,
    closingHour: String,
    onClosingHourChange: (String) -> Unit,
    selectedDays: Set<String>,
    onDaysChange: (Set<String>) -> Unit,
    weekDayOptions: List<String> = listOf("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"),
    modifier: Modifier = Modifier
) {
    val open = minutesOf(openingHour)
    val close = minutesOf(closingHour)
    val closesTooEarly = open != null && close != null && close <= open
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.md)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(Spacing.sm)
        ) {
            SelectField(
                label = appString(Res.string.opens),
                options = hourOptions(0..23, openingHour),
                selected = openingHour.takeIf { it.isNotBlank() },
                optionLabel = { it },
                onSelect = onOpeningHourChange,
                modifier = Modifier.weight(1f)
            )
            SelectField(
                label = appString(Res.string.closes),
                options = hourOptions(1..24, closingHour),
                selected = closingHour.takeIf { it.isNotBlank() },
                optionLabel = { it },
                onSelect = onClosingHourChange,
                modifier = Modifier.weight(1f)
            )
        }
        if (closesTooEarly) {
            Text(appString(Res.string.closes_after_opens), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.error)
        }

        Text(appString(Res.string.operating_days), fontWeight = FontWeight.Bold, style = MaterialTheme.typography.bodySmall)
        LazyRow(horizontalArrangement = Arrangement.spacedBy(Spacing.sm)) {
            items(weekDayOptions) { day ->
                val isSelected = selectedDays.contains(day)
                FilterChip(
                    selected = isSelected,
                    onClick = {
                        onDaysChange(if (isSelected) selectedDays - day else selectedDays + day)
                    },
                    label = { Text(localizedLabel(day), style = MaterialTheme.typography.labelMedium) }
                )
            }
        }
    }
}
