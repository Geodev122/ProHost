package com.example.ui.screens

import com.example.ui.util.localizedLabel
import com.example.ui.theme.Elevation
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.*
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.model.*
import com.example.ui.components.*
import com.example.ui.components.Button
import com.example.ui.theme.*
import com.example.ui.util.BookingRecurrence
import com.example.ui.util.RentableSlot
import com.example.ui.util.SpaceCalculationUtils
import com.example.ui.viewmodel.ProHostViewModel
import com.example.util.ShareLinks
import kotlinx.coroutines.launch
import com.example.shared.resources.Res
import com.example.shared.resources.availability
import com.example.shared.resources.check_availability
import com.example.shared.resources.currently_occupied
import com.example.shared.resources.custom_hours_2
import com.example.shared.resources.open_availability
import com.example.shared.resources.preview_mode
import com.example.shared.resources.up_to_x
import com.example.shared.resources.usdx
import com.example.shared.resources.x_more
import com.example.shared.resources.x_more_2
import com.example.ui.util.appString
import com.example.ui.util.sharedPlural
import com.example.ui.util.sharedText

data class SubdivisionRentalCardInfo(
    val name: String,
    val typeBadge: String,
    val imageUrls: List<String>,
    val amenities: List<String>,
    val hashtags: List<String>,
    val priceSummary: String,
    val isOccupied: Boolean,
    val capacity: Int? = null,
    val hasCustomHours: Boolean = false,
    val isPerAttendee: Boolean = false
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SubdivisionRentalCard(
    info: SubdivisionRentalCardInfo,
    onClick: () -> Unit,
    onCheckAvailability: () -> Unit
) {
    val name = info.name
    val typeBadge = info.typeBadge
    val imageUrls = info.imageUrls
    val amenities = info.amenities
    val hashtags = info.hashtags
    val priceSummary = info.priceSummary
    val isOccupied = info.isOccupied
    val capacity = info.capacity
    val hasCustomHours = info.hasCustomHours
    val isPerAttendee = info.isPerAttendee
    Surface(
        shape = MaterialTheme.shapes.medium,
        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.4f)),
        modifier = Modifier
            .fillMaxWidth()
            .then(if (!isOccupied) Modifier.clickable(onClick = onClick) else Modifier)
    ) {
        Column {
        Box {
            Column {
                // Photo carousel
                if (imageUrls.isNotEmpty()) {
                    val pagerState = rememberPagerState(pageCount = { imageUrls.size })
                    val cardScope = rememberCoroutineScope()
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(130.dp)
                            .clip(RoundedCornerShape(topStart = 12.dp, topEnd = 12.dp))
                    ) {
                        HorizontalPager(state = pagerState) { page ->
                            coil3.compose.AsyncImage(
                                model = coil3.request.ImageRequest.Builder(coil3.compose.LocalPlatformContext.current).data(imageUrls[page]).size(800).build(),
                                contentDescription = name,
                                modifier = Modifier.fillMaxSize(),
                                contentScale = androidx.compose.ui.layout.ContentScale.Crop
                            )
                        }
                        if (imageUrls.size > 1) {
                            if (pagerState.currentPage > 0) {
                                PhotoCarouselArrow(
                                    forward = false,
                                    onClick = { cardScope.launch { pagerState.animateScrollToPage(pagerState.currentPage - 1) } },
                                    visualSize = 28.dp,
                                    modifier = Modifier.align(Alignment.CenterStart)
                                )
                            }
                            if (pagerState.currentPage < imageUrls.size - 1) {
                                PhotoCarouselArrow(
                                    forward = true,
                                    onClick = { cardScope.launch { pagerState.animateScrollToPage(pagerState.currentPage + 1) } },
                                    visualSize = 28.dp,
                                    modifier = Modifier.align(Alignment.CenterEnd)
                                )
                            }
                            Row(
                                modifier = Modifier
                                    .align(Alignment.BottomCenter)
                                    .padding(bottom = 6.dp),
                                horizontalArrangement = Arrangement.spacedBy(Spacing.xs)
                            ) {
                                repeat(imageUrls.size) { index ->
                                    Box(
                                        modifier = Modifier
                                            .size(if (pagerState.currentPage == index) 6.dp else 4.dp)
                                            .clip(CircleShape)
                                            .background(Color.White.copy(alpha = if (pagerState.currentPage == index) 1f else 0.5f))
                                    )
                                }
                            }
                        }
                    }
                } else {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(80.dp)
                            .clip(RoundedCornerShape(topStart = 12.dp, topEnd = 12.dp))
                            .background(Brush.linearGradient(listOf(MaterialTheme.colorScheme.primaryContainer, MaterialTheme.colorScheme.secondaryContainer)))
                    ) {
                        Icon(
                            Icons.Default.Business,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onPrimaryContainer.copy(alpha = 0.4f),
                            modifier = Modifier.align(Alignment.Center).size(32.dp)
                        )
                    }
                }

                Column(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalArrangement = Arrangement.spacedBy(Spacing.sm)
                ) {
                    // Name + type badge
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(Spacing.sm)
                    ) {
                        Text(
                            name,
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.weight(1f),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Surface(
                            color = MaterialTheme.colorScheme.secondaryContainer,
                            shape = MaterialTheme.shapes.extraSmall
                        ) {
                            Text(
                                typeBadge,
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSecondaryContainer,
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }
                    }

                    // Pricing
                    Text(
                        priceSummary,
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.secondary
                    )

                    // Capacity / custom-hours / per-attendee badges — surfaced here so
                    // a user isn't left to discover them only after opening the sheet.
                    if (capacity != null || hasCustomHours || isPerAttendee) {
                        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                            if (capacity != null) {
                                Surface(
                                    color = MaterialTheme.colorScheme.tertiaryContainer,
                                    shape = MaterialTheme.shapes.extraSmall
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                    ) {
                                        Icon(Icons.Default.Groups, contentDescription = null, modifier = Modifier.size(12.dp))
                                        Spacer(modifier = Modifier.width(Spacing.xs))
                                        Text(appString(Res.string.up_to_x, capacity), style = MaterialTheme.typography.labelSmall)
                                    }
                                }
                            }
                            if (hasCustomHours) {
                                Surface(
                                    color = MaterialTheme.colorScheme.tertiaryContainer,
                                    shape = MaterialTheme.shapes.extraSmall
                                ) {
                                    Text(
                                        appString(Res.string.custom_hours_2),
                                        style = MaterialTheme.typography.labelSmall,
                                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                    )
                                }
                            }
                        }
                    }

                    // Amenities chips (first 3 + overflow)
                    if (amenities.isNotEmpty()) {
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                            val visible = amenities.take(3)
                            val overflow = amenities.size - visible.size
                            items(visible) { a ->
                                Surface(
                                    color = MaterialTheme.colorScheme.surface,
                                    shape = MaterialTheme.shapes.extraSmall,
                                    border = BorderStroke(0.5.dp, MaterialTheme.colorScheme.outlineVariant)
                                ) {
                                    Text(
                                        localizedLabel(a),
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.onSurface,
                                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                                        maxLines = 1, overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                                    )
                                }
                            }
                            if (overflow > 0) {
                                item {
                                    Surface(
                                        color = MaterialTheme.colorScheme.surfaceVariant,
                                        shape = MaterialTheme.shapes.extraSmall
                                    ) {
                                        Text(
                                            appString(Res.string.x_more, overflow),
                                            style = MaterialTheme.typography.labelSmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }

                    // Hashtag chips (first 2 + overflow)
                    if (hashtags.isNotEmpty()) {
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                            val visible = hashtags.take(2)
                            val overflow = hashtags.size - visible.size
                            items(visible) { tag ->
                                Surface(
                                    color = MaterialTheme.proColors.infoContainer,
                                    shape = MaterialTheme.shapes.extraSmall
                                ) {
                                    Text(
                                        "#$tag",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.proColors.onInfoContainer,
                                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                    )
                                }
                            }
                            if (overflow > 0) {
                                item {
                                    Surface(
                                        color = MaterialTheme.proColors.infoContainer.copy(alpha = 0.5f),
                                        shape = MaterialTheme.shapes.extraSmall
                                    ) {
                                        Text(
                                            appString(Res.string.x_more_2, overflow),
                                            style = MaterialTheme.typography.labelSmall,
                                            color = MaterialTheme.proColors.onInfoContainer,
                                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // Occupied overlay
            if (isOccupied) {
                Box(
                    modifier = Modifier
                        .matchParentSize()
                        .clip(MaterialTheme.shapes.medium)
                        .background(Color.Black.copy(alpha = 0.55f)),
                    contentAlignment = Alignment.Center
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(Spacing.sm)
                    ) {
                        Icon(Icons.Default.Lock, contentDescription = null, tint = Color.White, modifier = Modifier.size(28.dp))
                        Text(
                            appString(Res.string.currently_occupied),
                            color = Color.White,
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        }

        // Explicit CTA — the whole card is also tappable (peek preview),
        // but this button jumps straight to the full availability sheet
        // so it's never left implicit that this card can be booked from. It stays under an
        // occupied room too: the calendar shows from when it is free again.
        Button(
            onClick = onCheckAvailability,
            modifier = Modifier.fillMaxWidth().padding(start = 12.dp, end = 12.dp, bottom = 8.dp),
            shape = MaterialTheme.shapes.small,
            colors = proPrimaryButtonColors(),
            contentPadding = PaddingValues(vertical = 8.dp)
        ) {
            Icon(Icons.Default.EventAvailable, contentDescription = null, modifier = Modifier.size(16.dp))
            Spacer(modifier = Modifier.width(Spacing.sm))
            Text(appString(Res.string.check_availability), style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold)
        }
        }
    }
}

/** Fill shared by the selected folder tab and the panel under it, so they read as one piece. */
@Composable
fun folderColor(): Color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.55f)

/**
 * Folder-style tabs, one per room: the room's name with its type underneath. The selected
 * tab joins the [RoomFolderPanel] below it; the others sit behind it.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RoomFolderTabs(
    rooms: List<Subdivision>,
    selectedId: String,
    onSelect: (Subdivision) -> Unit
) {
    Row(
        modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(Spacing.xs),
        verticalAlignment = Alignment.Bottom
    ) {
        rooms.forEach { room ->
            val selected = room.id == selectedId
            // Selectable surface: TalkBack announces the active room tab as "selected".
            Surface(
                selected = selected,
                onClick = { onSelect(room) },
                shape = RoundedCornerShape(topStart = 12.dp, topEnd = 12.dp),
                color = if (selected) folderColor() else MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.6f),
                modifier = Modifier.widthIn(min = 96.dp, max = 180.dp)
            ) {
                Column {
                    Box(
                        Modifier
                            .fillMaxWidth()
                            .height(3.dp)
                            .background(if (selected) MaterialTheme.colorScheme.primary else Color.Transparent)
                    )
                    Column(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                        verticalArrangement = Arrangement.spacedBy(1.dp)
                    ) {
                        Text(
                            room.name,
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = if (selected) FontWeight.ExtraBold else FontWeight.SemiBold,
                            color = if (selected) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                            overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                        )
                        Text(
                            localizedLabel(room.type.displayName),
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                            overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun RoomFolderPanel(firstTabSelected: Boolean, content: @Composable ColumnScope.() -> Unit) {
    Surface(
        color = folderColor(),
        shape = RoundedCornerShape(
            topStart = if (firstTabSelected) 0.dp else 12.dp,
            topEnd = 12.dp,
            bottomStart = 12.dp,
            bottomEnd = 12.dp
        ),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.padding(8.dp), content = content)
    }
}

/**
 * The listing page's bottom booking bar: one card with a drag-handle hint, the selected
 * room and its live availability (specialists; tapping it opens the availability sheet),
 * then the price and the Availability action (WhatsApp lives on the host card above).
 * Pro Host / Admin viewers see "Preview mode" instead of the actions.
 */
@Composable
fun DetailsBookingBar(
    roomName: String?,
    showAvailability: Boolean,
    hasSchedule: Boolean,
    /** Free slots of the room's week; for a monthly room 1 when nobody rents it today, else 0. */
    openSlotCount: Int,
    /** 0 = the room has no price yet: no price is shown. */
    priceUsd: Double,
    pricePrefix: String,
    priceUnit: String,
    formulaName: String,
    isPreview: Boolean,
    /** A monthly room is rented whole, so the bar says available / occupied instead of counting slots. */
    isMonthly: Boolean,
    onOpenAvailability: () -> Unit
) {
    val pro = MaterialTheme.proColors
    Surface(
        color = MaterialTheme.colorScheme.surface,
        shape = RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp),
        shadowElevation = Elevation.level3,
        // White in light mode: a tonal step tints it grey-blue.
        tonalElevation = if (MaterialTheme.proColors.isDark) Elevation.level2 else Elevation.level0,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f)),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(start = Spacing.lg, end = Spacing.lg, bottom = Spacing.md),
            verticalArrangement = Arrangement.spacedBy(Spacing.sm)
        ) {
            // Drag-handle hint: the bar opens into the availability sheet.
            Box(
                modifier = Modifier
                    .padding(top = Spacing.sm)
                    .align(Alignment.CenterHorizontally)
                    .size(width = 36.dp, height = 4.dp)
                    .clip(CircleShape)
                    .background(MaterialTheme.colorScheme.outlineVariant)
            )

            if (showAvailability) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(MaterialTheme.shapes.medium)
                        .clickable(enabled = hasSchedule, onClick = onOpenAvailability)
                        .padding(vertical = Spacing.xs),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(Spacing.sm)
                ) {
                    Surface(
                        shape = CircleShape,
                        color = MaterialTheme.colorScheme.primaryContainer,
                        modifier = Modifier.weight(1f, fill = false)
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(Spacing.sm)
                        ) {
                            Icon(
                                Icons.Default.MeetingRoom,
                                contentDescription = null,
                                tint = MaterialTheme.colorScheme.onPrimaryContainer,
                                modifier = Modifier.size(16.dp)
                            )
                            Text(
                                roomName ?: sharedText("whole_space_2"),
                                style = MaterialTheme.typography.labelLarge,
                                fontWeight = FontWeight.SemiBold,
                                color = MaterialTheme.colorScheme.onPrimaryContainer,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                    val (dot, label) = when {
                        !hasSchedule -> MaterialTheme.colorScheme.outline to sharedText("no_schedule_yet")
                        openSlotCount > 0 -> pro.success to
                            (if (isMonthly) sharedText("available") else sharedPlural("n_slots_open", openSlotCount, openSlotCount))
                        isMonthly -> MaterialTheme.colorScheme.error to sharedText("currently_occupied")
                        else -> MaterialTheme.colorScheme.error to sharedText("fully_booked_2")
                    }
                    Row(
                        modifier = Modifier.weight(1f),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp, Alignment.End)
                    ) {
                        Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(dot))
                        Text(
                            label,
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1, overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                        )
                        if (hasSchedule) {
                            Icon(
                                Icons.Default.KeyboardArrowUp,
                                contentDescription = appString(Res.string.open_availability),
                                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                    }
                }
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f))
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(Spacing.md)
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    if (priceUsd > 0.0) Row(verticalAlignment = Alignment.Bottom) {
                        Text(
                            pricePrefix + com.example.util.NumberFormats.usdAuto(priceUsd),
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.ExtraBold,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Text(
                            appString(Res.string.usdx, priceUnit),
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.padding(bottom = 3.dp)
                        )
                    }
                    Text(
                        formulaName,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                if (isPreview) {
                    Surface(shape = CircleShape, color = MaterialTheme.colorScheme.secondaryContainer) {
                        Text(
                            appString(Res.string.preview_mode),
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSecondaryContainer,
                            modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp)
                        )
                    }
                } else {
                    if (showAvailability && hasSchedule) {
                        Button(
                            colors = proPrimaryButtonColors(),
                            onClick = onOpenAvailability,
                            shape = MaterialTheme.shapes.medium,
                            contentPadding = PaddingValues(horizontal = 16.dp),
                            modifier = Modifier.heightIn(min = 48.dp)
                        ) {
                            Icon(Icons.Default.EventAvailable, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(Spacing.sm))
                            Text(appString(Res.string.availability), style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }
    }
}

/**
 * The rooms of a divided listing as a compact grid (owner, 23 Nov 2026: rooms are what is rented, so they come first and must
 * scale to many): two tiles per row with photo, name, type and capacity, the lowest price and whether anything is still
 * free. The selected tile is outlined in the brand colour; its full card shows under the grid.
 */
@Composable
fun RoomPickerGrid(
    rooms: List<Subdivision>,
    selectedId: String,
    priceOf: (Subdivision) -> String,
    isFull: (Subdivision) -> Boolean,
    onSelect: (Subdivision) -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.sm)) {
        rooms.chunked(2).forEach { row ->
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.sm), modifier = Modifier.fillMaxWidth()) {
                row.forEach { room ->
                    RoomTile(
                        room = room,
                        selected = room.id == selectedId,
                        price = priceOf(room),
                        full = isFull(room),
                        onClick = { onSelect(room) },
                        modifier = Modifier.weight(1f)
                    )
                }
                if (row.size == 1) Spacer(modifier = Modifier.weight(1f))
            }
        }
    }
}

@Composable
private fun RoomTile(room: Subdivision, selected: Boolean, price: String, full: Boolean, onClick: () -> Unit, modifier: Modifier) {
    val scheme = MaterialTheme.colorScheme
    Surface(
        onClick = onClick,
        shape = Radius.Sm,
        color = if (selected) scheme.primaryContainer.copy(alpha = 0.55f) else scheme.surfaceContainerLow,
        border = BorderStroke(if (selected) 2.dp else 1.dp, if (selected) scheme.primary else scheme.outlineVariant),
        modifier = modifier.testTag("room_tile_${room.id}")
    ) {
        Column {
            Box(modifier = Modifier.fillMaxWidth().height(84.dp).background(scheme.surfaceVariant)) {
                val photo = room.imageUrls.firstOrNull()
                if (photo != null) {
                    coil3.compose.AsyncImage(
                        model = photo,
                        contentDescription = room.name,
                        contentScale = androidx.compose.ui.layout.ContentScale.Crop,
                        modifier = Modifier.fillMaxSize()
                    )
                } else {
                    Icon(Icons.Default.MeetingRoom, contentDescription = null, tint = scheme.onSurfaceVariant, modifier = Modifier.align(Alignment.Center).size(28.dp))
                }
                Surface(
                    color = if (full) scheme.errorContainer else MaterialTheme.proColors.success.copy(alpha = 0.92f),
                    shape = Radius.Full,
                    modifier = Modifier.align(Alignment.TopEnd).padding(6.dp)
                ) {
                    Text(
                        sharedText(if (full) "room_tile_full" else "room_tile_open"),
                        style = MaterialTheme.typography.labelSmall,
                        color = if (full) scheme.onErrorContainer else Color.White,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                    )
                }
            }
            Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(room.name, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(
                    buildString {
                        append(localizedLabel(room.type.displayName))
                        room.capacity?.takeIf { it > 0 }?.let { append(" · ").append(sharedText("up_to_x", it)) }
                    },
                    style = MaterialTheme.typography.labelMedium,
                    color = scheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(price, style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold, color = scheme.primary, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
    }
}

/** The host's four house rules (wizard > More details) as one quiet line on the listing page, read before asking for a room (owner, 2 Jan 2027). */
@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun HouseRulesLine(rules: PremisesRules, modifier: Modifier = Modifier) {
    val items = listOf(
        (if (rules.smokingAllowed) Icons.Default.SmokingRooms else Icons.Default.SmokeFree) to if (rules.smokingAllowed) "rule_smoking_yes" else "rule_smoking_no",
        (if (rules.foodAllowed) Icons.Default.Restaurant else Icons.Default.NoFood) to if (rules.foodAllowed) "rule_food_yes" else "rule_food_no",
        Icons.Default.Pets to if (rules.petsAllowed) "rule_pets_yes" else "rule_pets_no",
        Icons.Default.Schedule to if (rules.offHoursAccess) "rule_after_hours_yes" else "rule_after_hours_no"
    )
    FlowRow(
        modifier = modifier.fillMaxWidth().testTag("house_rules"),
        horizontalArrangement = Arrangement.spacedBy(Spacing.md),
        verticalArrangement = Arrangement.spacedBy(Spacing.xs)
    ) {
        items.forEach { (icon, text) ->
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(icon, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(14.dp))
                Spacer(Modifier.width(4.dp))
                Text(sharedText(text), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}
