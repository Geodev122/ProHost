package com.example.ui.screens

import com.example.ui.util.HostStats
import com.example.ui.util.SaveStats
import com.example.util.NumberFormats.plainAmount
import com.example.ui.util.locationLine
import com.example.ui.util.localizedLabel
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.*
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.model.BookingRequestStatus
import com.example.data.model.ListingStatus
import com.example.data.model.RentalFormulaType
import com.example.data.model.SpaceListing
import com.example.ui.components.*
import com.example.ui.theme.*
import com.example.ui.util.SpaceCalculationUtils
import com.example.ui.viewmodel.ProHostViewModel
import com.example.shared.resources.Res
import com.example.shared.resources.active_spaces
import com.example.shared.resources.analytics_revenue
import com.example.shared.resources.attracted_discipline
import com.example.shared.resources.average_group_x
import com.example.shared.resources.awaiting_approval
import com.example.shared.resources.booking_mix
import com.example.shared.resources.bookings
import com.example.shared.resources.by_specialists
import com.example.shared.resources.confirmed_revenue_this_month_vs_last
import com.example.shared.resources.confirmed_this_mo
import com.example.shared.resources.est_mrr
import com.example.shared.resources.inquiries
import com.example.shared.resources.last_month_x
import com.example.shared.resources.listings
import com.example.shared.resources.listings_yield
import com.example.shared.resources.live_telemetry
import com.example.shared.resources.monthly_potential
import com.example.shared.resources.my_listings
import com.example.shared.resources.no_accepted_bookings_yet_this_month
import com.example.shared.resources.no_booking_requests_yet_demand_by_discipli
import com.example.shared.resources.no_booking_requests_yet_the_mix_of_hourly
import com.example.shared.resources.no_listings_yet
import com.example.shared.resources.pending
import com.example.shared.resources.per_attendee_x_accepted_x_attendees
import com.example.shared.resources.premium_active
import com.example.shared.resources.premium_lapsed_renew_to_publish
import com.example.shared.resources.publish_a_workspace_listing_to_start_seein
import com.example.shared.resources.publish_an_active_listing_to_see_yield_dat
import com.example.shared.resources.requests_by_strategy
import com.example.shared.resources.revenue_this_month
import com.example.shared.resources.save_inquiry_rates
import com.example.shared.resources.saved_2
import com.example.shared.resources.saves_this_month_down
import com.example.shared.resources.saves_this_month_up
import com.example.shared.resources.subscription_listing_health
import com.example.shared.resources.this_month_x
import com.example.shared.resources.vs_last_month
import com.example.shared.resources.whatsapp_leads
import com.example.shared.resources.x_accepted_x_value
import com.example.shared.resources.x_demand
import com.example.shared.resources.x_saved
import com.example.shared.resources.x_usd
import com.example.ui.util.appPlural
import com.example.ui.util.appString
import com.example.ui.util.sharedText

@Composable
fun OwnerAnalyticsScreen(
    viewModel: ProHostViewModel
) {
    val isLoading by viewModel.isRestoringSession.collectAsState()
    val ownerSpaces by viewModel.ownerSpaces.collectAsState()
    val bookingRequests by viewModel.bookingRequests.collectAsState()

    // Used to silently fall back to up to 3 arbitrary OTHER owners' listings when this
    // owner had none of their own — a real data leak (their pricing/occupancy shown
    // under a "Workspace Analytics" header with no indication it wasn't the viewer's
    // own data) as well as misleading UX. An owner with no listings now sees a real
    // empty state instead (below).
    val displayListings = ownerSpaces
    // A Draft or Paused listing isn't actually live — it earns nothing and isn't
    // an "active space" — but both the "Listings" tile (labeled "Active spaces")
    // and "Est. MRR" (labeled "Monthly Potential") used to sum every owned
    // listing regardless of status, inflating both figures. Inquiries/favorites
    // stay over every owned listing below — those are real historical engagement
    // even for a listing that's since been paused.
    val activeListings = displayListings.filter { it.status == ListingStatus.ACTIVE }
    val totalRevenuePotential = activeListings.sumOf { it.baseMonthlyRateUsd }
    val totalInquiries = displayListings.sumOf { it.avatarInquiryClicks }
    val totalFavorites = displayListings.sumOf { it.favoriteCount }
    val savesThisMonth = remember(displayListings) { SaveStats.savesInMonth(displayListings, com.example.util.nowMillis()) }
    val savesLastMonth = remember(displayListings) { SaveStats.savesInMonth(displayListings, com.example.util.nowMillis(), monthsBack = 1) }

    // Date boundaries computed once at composable scope so every section shares them
    val now = remember { com.example.util.nowMillis() }
    val monthBoundaries = remember(now) { com.example.ui.util.MonthBoundaries.analytics(now) }
    val currentMonthStart = monthBoundaries.currentMonthStart
    val prevMonthSameDay = monthBoundaries.prevMonthSameDay
    val prevMonthStart = monthBoundaries.prevMonthStart

    val acceptedBookings = remember(bookingRequests) {
        bookingRequests.filter { it.status == BookingRequestStatus.ACCEPTED }
    }
    val pendingBookings = remember(bookingRequests) {
        bookingRequests.filter { it.status == BookingRequestStatus.PENDING }
    }

    val ownerSpaceIds = remember(displayListings) { displayListings.map { it.id }.toSet() }

    // Portfolio-wide financial summary
    val confirmedRevThisMonth = remember(acceptedBookings, ownerSpaceIds, currentMonthStart, now) {
        acceptedBookings.filter { it.spaceId in ownerSpaceIds && HostStats.confirmedAt(it) in currentMonthStart..now }
            .sumOf { it.totalAmountUsd }
    }
    val confirmedRevLastMonth = remember(acceptedBookings, ownerSpaceIds, prevMonthStart, prevMonthSameDay) {
        acceptedBookings.filter { it.spaceId in ownerSpaceIds && HostStats.confirmedAt(it) in prevMonthStart..prevMonthSameDay }
            .sumOf { it.totalAmountUsd }
    }
    val bookingsThisMonth = remember(acceptedBookings, ownerSpaceIds, currentMonthStart, now) {
        acceptedBookings.count { it.spaceId in ownerSpaceIds && HostStats.confirmedAt(it) in currentMonthStart..now }
    }
    val pendingRevenue = remember(pendingBookings, ownerSpaceIds) {
        pendingBookings.filter { it.spaceId in ownerSpaceIds }.sumOf { it.totalAmountUsd }
    }
    val revenueDelta = confirmedRevThisMonth - confirmedRevLastMonth

    val specialtyDemand = remember(bookingRequests, ownerSpaceIds) {
        bookingRequests
            .filter { it.spaceId in ownerSpaceIds }
            .groupingBy { it.practitionerSpecialty.ifBlank { sharedText("unspecified") } }
            .eachCount()
            .toList()
            .sortedByDescending { it.second }
            .take(5)
    }

    // Booking mix by renting strategy — same grouping as the admin analytics
    // (per-attendee bookings are their own slice), scoped to this host's listings.
    data class MixRow(val label: String, val requests: Int, val accepted: Int, val acceptedValueUsd: Double)
    val ownerBookings = remember(bookingRequests, ownerSpaceIds) {
        bookingRequests.filter { it.spaceId in ownerSpaceIds }
    }
    val bookingMix = remember(ownerBookings) {
        ownerBookings
            .groupBy { b ->
                if (b.attendeeCount > 0) sharedText("per_attendee") else when (b.formula.type) {
                    RentalFormulaType.HOURLY -> sharedText("per_hour")
                    RentalFormulaType.SHIFT -> sharedText("shift_based")
                    RentalFormulaType.DAY_PER_WEEK -> sharedText("day_based")
                    RentalFormulaType.FULL_MONTH -> sharedText("monthly")
                }
            }
            .map { (label, list) ->
                val accepted = list.filter { it.status == BookingRequestStatus.ACCEPTED }
                MixRow(label, list.size, accepted.size, accepted.sumOf { it.totalAmountUsd })
            }
            .sortedByDescending { it.requests }
    }
    val acceptedAttendeeBookings = remember(ownerBookings) {
        ownerBookings.filter { it.attendeeCount > 0 && it.status == BookingRequestStatus.ACCEPTED }
    }

    if (isLoading) {
        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            CircularProgressIndicator()
        }
        return
    }

    if (displayListings.isEmpty()) {
        ProEmptyState(
            title = appString(Res.string.no_listings_yet),
            description = appString(Res.string.publish_a_workspace_listing_to_start_seein),
            icon = Icons.Default.Analytics,
            modifier = Modifier.fillMaxSize().testTag("owner_analytics_screen")
        )
        return
    }

    // Tablets (owner, 19 Dec 2026): the list stays full width (it scrolls from anywhere); its items sit in a centred column.
    WithReadingGutter { gutter ->
    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .proHostScreenBackground()
            .testTag("owner_analytics_screen"),
        contentPadding = PaddingValues(start = 16.dp + gutter, end = 16.dp + gutter, top = 16.dp, bottom = 16.dp),
        verticalArrangement = Arrangement.spacedBy(Spacing.lg)
    ) {
        // Header
        item {
            ProSurfaceCard {
                Column(verticalArrangement = Arrangement.spacedBy(Spacing.lg)) {
                    ProSectionHeader(
                        title = appString(Res.string.analytics_revenue),
                        subtitle = appString(Res.string.live_telemetry),
                        icon = Icons.Default.Analytics
                    )

                    // 4 Quick Metric Cards
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(Spacing.md)
                    ) {
                        ProMetricTile(
                            title = appString(Res.string.listings),
                            value = "${activeListings.size}",
                            subtitle = appString(Res.string.active_spaces),
                            icon = Icons.Default.HomeWork,
                            modifier = Modifier.weight(1f)
                        )
                        ProMetricTile(
                            title = appString(Res.string.inquiries),
                            value = "$totalInquiries",
                            subtitle = appString(Res.string.whatsapp_leads),
                            icon = Icons.AutoMirrored.Filled.Chat,
                            iconTint = WhatsAppGreen,
                            modifier = Modifier.weight(1f)
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(Spacing.md)
                    ) {
                        ProMetricTile(
                            title = appString(Res.string.est_mrr),
                            value = "$${plainAmount(totalRevenuePotential)}",
                            subtitle = appString(Res.string.monthly_potential),
                            icon = Icons.Default.AttachMoney,
                            iconTint = MaterialTheme.proColors.success,
                            modifier = Modifier.weight(1f)
                        )
                        ProMetricTile(
                            title = appString(Res.string.saved_2),
                            value = "$totalFavorites",
                            // New saves this month (and the direction vs last month); "By specialists" until there are any.
                            subtitle = when {
                                savesThisMonth == 0 && savesLastMonth == 0 -> appString(Res.string.by_specialists)
                                savesThisMonth >= savesLastMonth -> appString(Res.string.saves_this_month_up, savesThisMonth)
                                else -> appString(Res.string.saves_this_month_down, savesThisMonth, savesLastMonth)
                            },
                            icon = Icons.Default.Favorite,
                            iconTint = MaterialTheme.colorScheme.error,
                            modifier = Modifier.weight(1f)
                        )
                    }

                    HorizontalDivider(thickness = 0.5.dp, color = MaterialTheme.colorScheme.outlineVariant)

                    // Wide Revenue card: this month's total + month-over-month delta
                    Surface(
                        shape = MaterialTheme.shapes.medium,
                        color = MaterialTheme.proColors.success.copy(alpha = 0.08f),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = Spacing.md, vertical = Spacing.sm),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(Spacing.sm)
                            ) {
                                Icon(
                                    Icons.Default.MonetizationOn,
                                    contentDescription = null,
                                    tint = MaterialTheme.proColors.success,
                                    modifier = Modifier.size(28.dp)
                                )
                                Column {
                                    Text(
                                        text = appString(Res.string.x_usd, plainAmount(confirmedRevThisMonth)),
                                        style = MaterialTheme.typography.headlineSmall,
                                        fontWeight = FontWeight.ExtraBold,
                                        color = MaterialTheme.proColors.success
                                    )
                                    Text(
                                        text = appString(Res.string.revenue_this_month),
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            }
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(Spacing.xs)
                            ) {
                                Icon(
                                    if (revenueDelta >= 0) Icons.AutoMirrored.Filled.TrendingUp else Icons.AutoMirrored.Filled.TrendingDown,
                                    contentDescription = null,
                                    tint = if (revenueDelta >= 0) MaterialTheme.proColors.success else MaterialTheme.colorScheme.error,
                                    modifier = Modifier.size(18.dp)
                                )
                                Column(horizontalAlignment = Alignment.End) {
                                    Text(
                                        text = if (revenueDelta >= 0) "+$${plainAmount(revenueDelta)}" else "-$${plainAmount(-revenueDelta)}",
                                        style = MaterialTheme.typography.titleSmall,
                                        fontWeight = FontWeight.Bold,
                                        color = if (revenueDelta >= 0) MaterialTheme.proColors.success else MaterialTheme.colorScheme.error
                                    )
                                    Text(
                                        text = appString(Res.string.vs_last_month),
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            }
                        }
                    }

                    // Bookings + Pending side by side
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(Spacing.md)
                    ) {
                        ProMetricTile(
                            title = appString(Res.string.bookings),
                            value = "$bookingsThisMonth",
                            subtitle = appString(Res.string.confirmed_this_mo),
                            icon = Icons.Default.EventAvailable,
                            iconTint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.weight(1f)
                        )
                        ProMetricTile(
                            title = appString(Res.string.pending),
                            value = "$${plainAmount(pendingRevenue)}",
                            subtitle = appString(Res.string.awaiting_approval),
                            icon = Icons.Default.HourglassTop,
                            iconTint = MaterialTheme.colorScheme.secondary,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }
        }

        // Listing Occupancy & Inquiry Breakdown — computed from real booking requests
        // against this owner's own listings (previously five hardcoded percentages
        // that never changed, badged "Live Telemetry" as if real).
        item {
            ProSurfaceCard {
                Column(verticalArrangement = Arrangement.spacedBy(Spacing.md)) {
                    ProSectionHeader(
                        title = appString(Res.string.attracted_discipline),
                        icon = Icons.Default.LocalHospital
                    )

                    Spacer(modifier = Modifier.height(Spacing.xs))

                    if (specialtyDemand.isEmpty()) {
                        Text(
                            text = appString(Res.string.no_booking_requests_yet_demand_by_discipli),
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    } else {
                        // Uses MaterialTheme.colorScheme.primary (not a fixed OxfordBlue) so the first
                        // bar's percentage label — rendered in this same color directly on the
                        // screen's ambient background (see DisciplineDemandBar) — stays legible in
                        // dark mode, where a hardcoded dark navy would be near-invisible.
                        val demandColors = listOf(MaterialTheme.colorScheme.primary, MaterialTheme.colorScheme.primary, MaterialTheme.colorScheme.secondary, MaterialTheme.proColors.warning, MaterialTheme.proColors.success)
                        specialtyDemand.forEachIndexed { index, (specialty, count) ->
                            DisciplineDemandBar(
                                name = localizedLabel(specialty),
                                percentage = HostStats.sharePercent(count, ownerBookings.size),
                                color = demandColors[index % demandColors.size]
                            )
                        }
                    }
                }
            }
        }

        item {
            ProSurfaceCard {
                Column(verticalArrangement = Arrangement.spacedBy(Spacing.md)) {
                    ProSectionHeader(
                        title = appString(Res.string.booking_mix),
                        subtitle = appPlural(Res.plurals.requests_by_strategy, ownerBookings.size, ownerBookings.size),
                        icon = Icons.Default.Analytics
                    )
                    if (bookingMix.isEmpty()) {
                        Text(
                            text = appString(Res.string.no_booking_requests_yet_the_mix_of_hourly),
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    } else {
                        val mixColors = listOf(
                            MaterialTheme.colorScheme.primary,
                            MaterialTheme.colorScheme.secondary,
                            MaterialTheme.proColors.success,
                            MaterialTheme.proColors.warning,
                            MaterialTheme.colorScheme.primary
                        )
                        bookingMix.forEachIndexed { index, row ->
                            Column(verticalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                                DisciplineDemandBar(
                                    name = "${row.label} · ${row.requests}",
                                    percentage = HostStats.sharePercent(row.requests, ownerBookings.size),
                                    color = mixColors[index % mixColors.size]
                                )
                                Text(
                                    appString(Res.string.x_accepted_x_value, row.accepted, com.example.util.NumberFormats.usdAuto(row.acceptedValueUsd)),
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                        if (acceptedAttendeeBookings.isNotEmpty()) {
                            val people = acceptedAttendeeBookings.sumOf { it.attendeeCount }
                            Text(
                                appString(Res.string.per_attendee_x_accepted_x_attendees, acceptedAttendeeBookings.size, people) + " " +
                                    appString(Res.string.average_group_x, com.example.util.NumberFormats.oneDecimal(people.toDouble() / acceptedAttendeeBookings.size)),
                                style = MaterialTheme.typography.bodySmall,
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                    }
                }
            }
        }

        // Active Listings Health
        item {
            ProSectionHeader(
                title = appString(Res.string.my_listings),
                subtitle = appString(Res.string.subscription_listing_health),
                icon = Icons.Default.Shield
            )
        }

        items(displayListings, key = { it.id }) { space ->
            ListingHealthCard(space = space)
        }

        // Listings Yield — per-space (and per-division) accepted revenue, current vs prior month
        item {
            ProSurfaceCard {
                Column(verticalArrangement = Arrangement.spacedBy(Spacing.md)) {
                    ProSectionHeader(
                        title = appString(Res.string.listings_yield),
                        subtitle = appString(Res.string.confirmed_revenue_this_month_vs_last),
                        icon = Icons.AutoMirrored.Filled.TrendingUp
                    )

                    val yieldListings = activeListings.ifEmpty { displayListings }
                    if (yieldListings.isEmpty()) {
                        Text(
                            text = appString(Res.string.publish_an_active_listing_to_see_yield_dat),
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    } else {
                        yieldListings.forEach { listing ->
                            val thisMonth = acceptedBookings
                                .filter { it.spaceId == listing.id && HostStats.confirmedAt(it) in currentMonthStart..now }
                                .sumOf { it.totalAmountUsd }
                            val prevMonth = acceptedBookings
                                .filter { it.spaceId == listing.id && HostStats.confirmedAt(it) in prevMonthStart..prevMonthSameDay }
                                .sumOf { it.totalAmountUsd }
                            val diff = thisMonth - prevMonth

                            Column(
                                modifier = Modifier.fillMaxWidth().padding(vertical = 2.dp),
                                verticalArrangement = Arrangement.spacedBy(Spacing.xs)
                            ) {
                                // Space header row
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = listing.title,
                                        style = MaterialTheme.typography.bodyMedium,
                                        fontWeight = FontWeight.Bold,
                                        color = MaterialTheme.colorScheme.onSurface,
                                        modifier = Modifier.weight(1f),
                                        maxLines = 1,
                                        overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = if (diff >= 0) "+$${plainAmount(diff)}" else "-$${plainAmount(-diff)}",
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = FontWeight.Bold,
                                        color = if (diff >= 0) MaterialTheme.proColors.success else MaterialTheme.colorScheme.error
                                    )
                                }
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text(
                                        text = appString(Res.string.this_month_x, plainAmount(thisMonth)),
                                        style = MaterialTheme.typography.labelMedium,
                                        color = if (thisMonth >= prevMonth) MaterialTheme.proColors.success else MaterialTheme.colorScheme.error
                                    )
                                    Text(
                                        text = appString(Res.string.last_month_x, plainAmount(prevMonth)),
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }

                                // Division breakdown — shown only when the listing has subdivisions
                                if (listing.subdivisions.isNotEmpty()) {
                                    listing.subdivisions.forEach { sub ->
                                        val subThis = acceptedBookings
                                            .filter { it.spaceId == listing.id && it.subdivisionId == sub.id && HostStats.confirmedAt(it) in currentMonthStart..now }
                                            .sumOf { it.totalAmountUsd }
                                        val subPrev = acceptedBookings
                                            .filter {
                                                it.spaceId == listing.id && it.subdivisionId == sub.id && HostStats.confirmedAt(it) in prevMonthStart..prevMonthSameDay
                                            }
                                            .sumOf { it.totalAmountUsd }
                                        val subDiff = subThis - subPrev
                                        Row(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .padding(start = 12.dp, top = 2.dp),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Row(
                                                verticalAlignment = Alignment.CenterVertically,
                                                modifier = Modifier.weight(1f),
                                                horizontalArrangement = Arrangement.spacedBy(Spacing.xs)
                                            ) {
                                                Surface(
                                                    color = MaterialTheme.colorScheme.secondaryContainer,
                                                    shape = MaterialTheme.shapes.extraSmall
                                                ) {
                                                    Text(
                                                        text = localizedLabel(sub.type.displayName),
                                                        style = MaterialTheme.typography.labelSmall,
                                                        color = MaterialTheme.colorScheme.onSecondaryContainer,
                                                        modifier = Modifier.padding(horizontal = 4.dp, vertical = 2.dp)
                                                    )
                                                }
                                                Text(
                                                    text = sub.name,
                                                    style = MaterialTheme.typography.labelMedium,
                                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                    maxLines = 1,
                                                    overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                                                )
                                            }
                                            Column(horizontalAlignment = Alignment.End) {
                                                Text(
                                                    text = "$${plainAmount(subThis)} / $${plainAmount(subPrev)}",
                                                    style = MaterialTheme.typography.labelSmall,
                                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                                )
                                                Text(
                                                    text = if (subDiff >= 0) "+$${plainAmount(subDiff)}" else "-$${plainAmount(-subDiff)}",
                                                    style = MaterialTheme.typography.labelSmall,
                                                    fontWeight = FontWeight.SemiBold,
                                                    color = if (subDiff >= 0) MaterialTheme.proColors.success else MaterialTheme.colorScheme.error
                                                )
                                            }
                                        }
                                    }
                                }

                                if (thisMonth == 0.0 && prevMonth == 0.0 && listing.subdivisions.isEmpty()) {
                                    Text(
                                        text = appString(Res.string.no_accepted_bookings_yet_this_month),
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                                HorizontalDivider(thickness = 0.5.dp, color = MaterialTheme.colorScheme.outlineVariant)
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
fun DisciplineDemandBar(name: String, percentage: Int, color: Color) {
    Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Spacing.xs)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = name,
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.Medium,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = appString(Res.string.x_demand, percentage),
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.Bold,
                color = color
            )
        }
        LinearProgressIndicator(
            progress = { percentage / 100f },
            modifier = Modifier
                .fillMaxWidth()
                .height(8.dp)
                .clip(MaterialTheme.shapes.extraSmall),
            color = color,
            trackColor = MaterialTheme.colorScheme.surfaceVariant
        )
    }
}

@Composable
fun ListingHealthCard(space: SpaceListing) {
    val (lowestPrice, lowestUnit) = remember(space) { SpaceCalculationUtils.lowestPriceSummary(space) }
    // Premium state from the server's mirror of the owner's Play entitlement (isOwnerPackageLapsed,
    // written by grantProHost/removeProHost), never the admin listing toggle.
    val premiumActive = !space.isOwnerPackageLapsed
    ProSurfaceCard {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.weight(1f)
            ) {
                Surface(
                    color = if (premiumActive) MaterialTheme.proColors.successContainer else MaterialTheme.colorScheme.errorContainer,
                    shape = CircleShape,
                    modifier = Modifier.size(42.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = if (premiumActive) Icons.Default.CheckCircle else Icons.Default.Warning,
                            contentDescription = null,
                            tint = if (premiumActive) MaterialTheme.proColors.success else MaterialTheme.colorScheme.error,
                            modifier = Modifier.size(24.dp)
                        )
                    }
                }

                Spacer(modifier = Modifier.width(Spacing.md))

                Column {
                    Text(
                        text = space.title,
                        style = MaterialTheme.typography.titleSmall,
                        color = MaterialTheme.colorScheme.onSurface,
                        maxLines = 1, overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                    )
                    Text(
                        text = "${space.locationLine()} • $${plainAmount(lowestPrice)}$lowestUnit",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    // How views turn into saves and inquiries (hidden until the listing has views).
                    val saveRate = SaveStats.ratePercent(space.favoriteCount, space.avatarEngagementViews)
                    val inquiryRate = SaveStats.ratePercent(space.avatarInquiryClicks, space.avatarEngagementViews)
                    if (saveRate != null && inquiryRate != null) {
                        Text(
                            text = appString(Res.string.save_inquiry_rates, space.avatarEngagementViews, saveRate, inquiryRate),
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1, overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                        )
                    }
                    Text(
                        text = if (premiumActive) appString(Res.string.premium_active) else appString(Res.string.premium_lapsed_renew_to_publish),
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.SemiBold,
                        color = if (premiumActive) MaterialTheme.proColors.success else MaterialTheme.colorScheme.error
                    )
                }
            }

            Spacer(modifier = Modifier.width(Spacing.sm))

            Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                Surface(
                    color = MaterialTheme.colorScheme.primaryContainer,
                    shape = MaterialTheme.shapes.small
                ) {
                    Text(
                        // spaceType is no longer the source of truth once spaceCategoryId is
                        // set (see SpaceListing's own doc comment) — a listing under a
                        // genuinely new admin category has no legacy equivalent and would
                        // otherwise always show as "Private Office" here. Same fallback
                        // OwnerSubscriptionsScreen already uses.
                        text = space.spaceCategoryName ?: localizedLabel(space.spaceType.displayName),
                        modifier = Modifier.padding(horizontal = Spacing.sm, vertical = Spacing.xs),
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onPrimaryContainer
                    )
                }
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                    Icon(Icons.Default.Favorite, contentDescription = null, tint = MaterialTheme.colorScheme.error, modifier = Modifier.size(12.dp))
                    Text(
                        text = appString(Res.string.x_saved, space.favoriteCount),
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }
    }
}
