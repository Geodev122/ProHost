package com.example.ui.components

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowDropDown
import androidx.compose.material.icons.filled.History
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.data.model.BookingRequest
import com.example.data.model.BookingRequestStatus
import com.example.ui.theme.Spacing
import com.example.ui.theme.proColors
import com.example.ui.util.BookingTiming
import com.example.ui.util.PastBookings
import com.example.ui.util.monthYear
import com.example.ui.util.sharedText

private const val PAGE = 20

/**
 * The host's finished and cancelled bookings (owner, 2 Jan 2027: concise, tidy, with filters): one quiet filter row, then two lines a
 * booking under its month. Tapping one opens the same sheet as every other request.
 */
@Composable
fun PastBookingsList(requests: List<BookingRequest>, onOpen: (BookingRequest) -> Unit, modifier: Modifier = Modifier) {
    var filter by remember { mutableStateOf(PastBookings.Filter.ALL) }
    var placeId by remember { mutableStateOf<String?>(null) }
    var shown by remember(filter, placeId) { mutableStateOf(PAGE) }
    val places = remember(requests) { PastBookings.places(requests) }
    val bookings = remember(requests, filter, placeId) { PastBookings.list(requests, filter, placeId) }

    Column(modifier = modifier.fillMaxWidth().testTag("past_bookings"), verticalArrangement = Arrangement.spacedBy(Spacing.md)) {
        LazyRow(horizontalArrangement = Arrangement.spacedBy(Spacing.xs), verticalAlignment = Alignment.CenterVertically) {
            if (places.size > 1) item { PlaceFilter(places, placeId) { placeId = it } }
            items(PastBookings.Filter.entries) { f ->
                FilterChip(
                    selected = filter == f,
                    onClick = { filter = f },
                    label = { Text(sharedText(f.textKey), style = MaterialTheme.typography.labelSmall) },
                    modifier = Modifier.testTag("past_filter_${f.name}")
                )
            }
        }
        if (bookings.isEmpty()) {
            ProEmptyState(
                title = sharedText("past_none_title"), description = sharedText("past_none_text"),
                icon = Icons.Default.History, modifier = Modifier.padding(vertical = Spacing.md)
            )
        }
        PastBookings.byMonth(bookings.take(shown)).forEach { month ->
            Column {
                if (month.month in 1..12) {
                    Text(
                        monthYear(month.month, month.year),
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.padding(bottom = Spacing.xs)
                    )
                }
                month.bookings.forEachIndexed { i, booking ->
                    if (i > 0) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f))
                    PastBookingRow(booking, showPlace = placeId == null && places.size > 1) { onOpen(booking) }
                }
            }
        }
        if (bookings.size > shown) {
            TextButton(onClick = { shown += PAGE }, modifier = Modifier.align(Alignment.CenterHorizontally)) { Text(sharedText("past_show_more")) }
        }
    }
}

@Composable
private fun PlaceFilter(places: List<Pair<String, String>>, selected: String?, onSelect: (String?) -> Unit) {
    var open by remember { mutableStateOf(false) }
    Box {
        FilterChip(
            selected = selected != null,
            onClick = { open = true },
            label = {
                Text(
                    places.firstOrNull { it.first == selected }?.second ?: sharedText("past_all_places"),
                    style = MaterialTheme.typography.labelSmall, maxLines = 1, overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.widthIn(max = 140.dp)
                )
            },
            trailingIcon = { Icon(Icons.Default.ArrowDropDown, contentDescription = null, modifier = Modifier.size(16.dp)) },
            modifier = Modifier.testTag("past_place_filter")
        )
        DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
            (listOf<Pair<String?, String>>(null to sharedText("past_all_places")) + places).forEach { (id, title) ->
                DropdownMenuItem(text = { Text(title, maxLines = 1, overflow = TextOverflow.Ellipsis) }, onClick = { open = false; onSelect(id) })
            }
        }
    }
}

/** Who and how much on the first line; when, where and how it ended on the second. */
@Composable
private fun PastBookingRow(booking: BookingRequest, showPlace: Boolean, onClick: () -> Unit) {
    val cancelled = booking.status == BookingRequestStatus.CANCELLED
    val lines = BookingTiming.lines(booking)
    val whenText = lines.firstOrNull().orEmpty() + if (lines.size > 1) " \u2066+${lines.size - 1}\u2069" else ""
    val where = (if (showPlace) booking.spaceTitle else null) ?: booking.subdivisionName?.takeIf { it.isNotBlank() }
    Column(
        modifier = Modifier.fillMaxWidth().clickable(onClick = onClick).padding(vertical = 10.dp).testTag("past_${booking.id}"),
        verticalArrangement = Arrangement.spacedBy(2.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.sm)) {
            Text(
                booking.practitionerName, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold,
                maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f)
            )
            Text(
                "\u2066${formatUsd(booking.totalAmountUsd)}\u2069", style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold,
                color = if (cancelled) MaterialTheme.colorScheme.onSurfaceVariant else MaterialTheme.colorScheme.onSurface
            )
        }
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.sm)) {
            Text(
                listOfNotNull(whenText.takeIf { it.isNotBlank() }, where).joinToString(" · "),
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f)
            )
            Text(
                sharedText(if (cancelled) "cancelled" else if (booking.paymentAcknowledgedByHost) "past_paid" else "past_not_paid"),
                style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold,
                color = when {
                    cancelled -> MaterialTheme.colorScheme.onSurfaceVariant
                    booking.paymentAcknowledgedByHost -> MaterialTheme.proColors.success
                    else -> MaterialTheme.proColors.warning
                }
            )
        }
    }
}
