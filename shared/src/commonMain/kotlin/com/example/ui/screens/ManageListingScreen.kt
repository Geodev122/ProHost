package com.example.ui.screens

import com.example.ui.components.readingWidth
import com.example.ui.util.timeRange
import com.example.ui.util.localizedLabel
import com.example.ui.theme.Radius
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.*
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.model.*
import com.example.ui.components.ChangePriceSheet
import com.example.ui.components.EditListingDialog
import com.example.ui.components.ProSectionHeader
import com.example.ui.components.ProSurfaceCard
import com.example.ui.components.formatUsd
import com.example.ui.theme.*
import com.example.ui.util.BookingTerms
import com.example.ui.util.DateLabels
import com.example.ui.util.DateSlots
import com.example.ui.util.IsoDate
import com.example.ui.util.SpaceCalculationUtils
import com.example.ui.viewmodel.ProHostViewModel
import kotlinx.coroutines.launch
import com.example.shared.resources.Res
import com.example.shared.resources.availability
import com.example.shared.resources.back
import com.example.shared.resources.change_price
import com.example.shared.resources.configured_slots_and_their_current_booking
import com.example.shared.resources.division_performance
import com.example.shared.resources.edit_listing
import com.example.shared.resources.jump_to_x_s_availability
import com.example.shared.resources.manage
import com.example.shared.resources.no_active_or_upcoming_term_configured
import com.example.shared.resources.no_monthly_pricing_configured
import com.example.shared.resources.no_slots_configured
import com.example.shared.resources.no_slots_configured_yet
import com.example.shared.resources.no_times_next_7_days
import com.example.shared.resources.occupancy
import com.example.shared.resources.pause_listing
import com.example.shared.resources.resume_listing
import com.example.shared.resources.update_a_slot_s_price_tenants_and_pending
import com.example.shared.resources.vs_x_last_month
import com.example.shared.resources.whole_space_rented_as_one_unit
import com.example.shared.resources.x_of_x_x_booked
import com.example.shared.resources.x_rentable_divisions
import com.example.shared.resources.yield_this_month
import com.example.ui.util.appString
import com.example.ui.util.monthYear
import com.example.ui.util.sharedText

private data class DivisionInfo(
    val id: String,
    val name: String,
    val pricing: RentalPricingConfig,
    val schedule: SpaceOperatingSchedule,
    /** Dates the host closed: the listing's own plus this division's. */
    val closedDates: List<String> = emptyList()
)

/**
 * "Manage" — the whole-listing performance + availability page reached from My
 * Listings' Manage button (OwnerHubScreen.kt), replacing what used to just open
 * the read-only SpaceDetailsScreen. One performance card per division (or a
 * single card for the whole space when it has no subdivisions) showing its
 * rental strategy, real occupancy, and this-month-vs-last-month yield, each
 * with a "jump to" arrow that scrolls straight to that division's own
 * availability table further down the same page — a calendar-style grid keyed
 * by the division's real configured strategy (weekday rows for Hourly/Shift/
 * Day-Based, month rows for Monthly), reusing the exact same slot-building and
 * booking-lock logic every other availability-facing screen shares
 * (SpaceCalculationUtils), so this can never disagree with what a specialist
 * actually sees.
 */
@OptIn(ExperimentalFoundationApi::class, ExperimentalMaterial3Api::class)
@Composable
fun ManageListingScreen(
    space: SpaceListing,
    viewModel: ProHostViewModel,
    onBack: () -> Unit,
    onOpenSubscriptions: (() -> Unit)? = null
) {
    val isLoading by viewModel.isRestoringSession.collectAsState()
    val allSpaces by viewModel.spaces.collectAsState()
    val liveSpace = allSpaces.find { it.id == space.id } ?: space
    val allBookingRequests by viewModel.bookingRequests.collectAsState()
    val acceptedBookings = remember(allBookingRequests, liveSpace.id) {
        allBookingRequests.filter { it.spaceId == liveSpace.id && it.status == BookingRequestStatus.ACCEPTED }
    }

    val divisions = remember(liveSpace) {
        if (liveSpace.subdivisions.isEmpty()) {
            listOf(DivisionInfo(liveSpace.id, liveSpace.title, liveSpace.pricing, liveSpace.schedule, liveSpace.schedule.closedDates))
        } else {
            liveSpace.subdivisions.map { sub ->
                DivisionInfo(sub.id, sub.name, sub.pricing, sub.scheduleOverride ?: liveSpace.schedule,
                    liveSpace.schedule.closedDates + sub.scheduleOverride?.closedDates.orEmpty())
            }
        }
    }

    val scrollState = rememberScrollState()
    val coroutineScope = rememberCoroutineScope()
    var showChangePrice by remember { mutableStateOf(false) }
    // Edit opens the same wizard as My Listings › Edit, so both places change the listing the same way.
    var showEdit by remember { mutableStateOf(false) }
    if (showEdit) {
        EditListingDialog(space = liveSpace, viewModel = viewModel, onDone = { showEdit = false }, onOpenSubscriptions = onOpenSubscriptions)
    }
    if (showChangePrice) {
        ChangePriceSheet(viewModel = viewModel, onDismiss = { showChangePrice = false }, initialSpaceId = liveSpace.id)
    }
    val jumpRequesters = remember(divisions) { divisions.associate { it.id to BringIntoViewRequester() } }

    Scaffold(
        // Every in-app page on the blurred room (owner, 21 Dec 2026), window-aligned with the shell behind it.
        modifier = Modifier.proHostScreenBackground(),
        containerColor = androidx.compose.ui.graphics.Color.Transparent,
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text(appString(Res.string.manage), style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                        Text(liveSpace.title, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = appString(Res.string.back))
                    }
                },
                actions = {
                    if (liveSpace.status != ListingStatus.DRAFT) {
                        val paused = liveSpace.status == ListingStatus.PAUSED
                        IconButton(onClick = {
                            viewModel.setListingStatus(liveSpace.id, if (paused) ListingStatus.ACTIVE else ListingStatus.PAUSED)
                        }) {
                            Icon(
                                if (paused) Icons.Default.PlayCircle else Icons.Default.PauseCircle,
                                contentDescription = if (paused) appString(Res.string.resume_listing) else appString(Res.string.pause_listing)
                            )
                        }
                    }
                    IconButton(onClick = { showEdit = true }) {
                        Icon(Icons.Default.Edit, contentDescription = appString(Res.string.edit_listing), tint = MaterialTheme.colorScheme.primary)
                    }
                }
            )
        }
    ) { innerPadding ->
        if (isLoading) {
            LinearProgressIndicator(modifier = Modifier.fillMaxWidth().padding(innerPadding))
        }
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .verticalScroll(scrollState)
                .readingWidth() // tablets: a centred column that still scrolls from anywhere
        ) {
            Column(
                modifier = Modifier.padding(Spacing.lg),
                verticalArrangement = Arrangement.spacedBy(Spacing.md)
            ) {
                ProSectionHeader(
                    title = appString(Res.string.division_performance),
                    subtitle = if (divisions.size > 1) appString(Res.string.x_rentable_divisions, divisions.size) else appString(Res.string.whole_space_rented_as_one_unit),
                    icon = Icons.Default.Dashboard
                )

                divisions.forEach { division ->
                    DivisionPerformanceCard(
                        division = division,
                        isWholeSpace = liveSpace.subdivisions.isEmpty(),
                        spaceId = liveSpace.id,
                        acceptedBookings = acceptedBookings,
                        onJumpToSection = {
                            coroutineScope.launch {
                                jumpRequesters[division.id]?.bringIntoView()
                            }
                        }
                    )
                }
            }

            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))

            Column(
                modifier = Modifier.padding(Spacing.lg),
                verticalArrangement = Arrangement.spacedBy(Spacing.xl)
            ) {
                ProSurfaceCard(onClick = { showChangePrice = true }) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.LocalOffer, contentDescription = null, tint = MaterialTheme.colorScheme.secondary)
                        Spacer(modifier = Modifier.width(Spacing.md))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(appString(Res.string.change_price), style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                            Text(
                                appString(Res.string.update_a_slot_s_price_tenants_and_pending),
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }

                ProSectionHeader(
                    title = appString(Res.string.availability),
                    subtitle = appString(Res.string.configured_slots_and_their_current_booking),
                    icon = Icons.Default.CalendarMonth
                )

                divisions.forEach { division ->
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .let { m -> jumpRequesters[division.id]?.let { m.bringIntoViewRequester(it) } ?: m }
                    ) {
                        Text(
                            text = division.name,
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold
                        )
                        Spacer(modifier = Modifier.height(Spacing.sm))
                        DivisionAvailabilityTable(
                            division = division,
                            spaceId = liveSpace.id,
                            acceptedBookings = acceptedBookings
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun DivisionPerformanceCard(
    division: DivisionInfo,
    isWholeSpace: Boolean,
    spaceId: String,
    acceptedBookings: List<RentalBookingRequest>,
    onJumpToSection: () -> Unit
) {
    // The same date-aware cells the availability table below draws (next 7 days, or the
    // monthly term's months), so the card and the table can never disagree.
    val cells = remember(division, acceptedBookings) { occupancyCells(division, spaceId, acceptedBookings) }
    val rentedCount = cells.count { it }
    val occupancyPct = if (cells.isEmpty()) 0 else (rentedCount * 100) / cells.size
    val unitWord = if (division.pricing.strategyType == RentalStrategyType.MONTHLY) sharedText("months_unit") else sharedText("slots_this_week")

    // Real revenue booked this calendar month vs last, scoped to this exact
    // division — the only timestamp every strategy's ACCEPTED booking always
    // carries is its review time (HostStats.confirmedAt), so "this month's yield" means bookings closed this
    // month, not necessarily rental periods falling inside it (Monthly/Hourly
    // bookings have no calendar-date range at all to compare against instead).
    val divisionBookings = remember(acceptedBookings, division.id, isWholeSpace) {
        acceptedBookings.filter { if (isWholeSpace) it.subdivisionId == null else it.subdivisionId == division.id }
    }
    val (thisMonthYield, lastMonthYield) = remember(divisionBookings) {
        val (startOfThisMonth, startOfLastMonth) = com.example.ui.util.MonthBoundaries.manage(com.example.util.nowMillis())
        val thisMonth = divisionBookings.filter { com.example.ui.util.HostStats.confirmedAt(it) >= startOfThisMonth }.sumOf { it.totalAmountUsd }
        val lastMonth = divisionBookings.filter {
            com.example.ui.util.HostStats.confirmedAt(it) >= startOfLastMonth && com.example.ui.util.HostStats.confirmedAt(it) < startOfThisMonth
        }.sumOf { it.totalAmountUsd }
        thisMonth to lastMonth
    }

    ProSurfaceCard {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.sm)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(division.name, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                    Spacer(modifier = Modifier.height(Spacing.xs))
                    Surface(
                        color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.5f),
                        shape = MaterialTheme.shapes.small
                    ) {
                        Text(
                            localizedLabel(division.pricing.strategyType.displayName),
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onPrimaryContainer,
                            modifier = Modifier.padding(horizontal = Spacing.sm, vertical = 3.dp)
                        )
                    }
                }
                IconButton(onClick = onJumpToSection) {
                    Icon(Icons.Default.KeyboardArrowDown, contentDescription = appString(Res.string.jump_to_x_s_availability, division.name))
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(Spacing.sm)
            ) {
                Surface(
                    color = MaterialTheme.colorScheme.surfaceVariant,
                    shape = MaterialTheme.shapes.small,
                    modifier = Modifier.weight(1f)
                ) {
                    Column(modifier = Modifier.padding(Spacing.sm)) {
                        Text(appString(Res.string.occupancy), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(
                            "$occupancyPct%",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.ExtraBold,
                            color = when {
                                cells.isEmpty() -> MaterialTheme.colorScheme.onSurfaceVariant
                                occupancyPct >= 66 -> MaterialTheme.proColors.success
                                occupancyPct >= 33 -> MaterialTheme.colorScheme.secondary
                                else -> MaterialTheme.colorScheme.error
                            }
                        )
                        Text(
                            when {
                                cells.isNotEmpty() -> appString(Res.string.x_of_x_x_booked, rentedCount, cells.size, unitWord)
                                division.pricing.strategyType != RentalStrategyType.MONTHLY && division.pricing.hasRealPrice() ->
                                    appString(Res.string.no_times_next_7_days)
                                else -> appString(Res.string.no_slots_configured)
                            },
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }

                Surface(
                    color = MaterialTheme.colorScheme.surfaceVariant,
                    shape = MaterialTheme.shapes.small,
                    modifier = Modifier.weight(1.3f)
                ) {
                    Column(modifier = Modifier.padding(Spacing.sm)) {
                        Text(appString(Res.string.yield_this_month), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(
                            "$${com.example.util.formatGroupedDeviceLocale(thisMonthYield, 0)}",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.ExtraBold
                        )
                        val delta = thisMonthYield - lastMonthYield
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                if (delta >= 0) Icons.AutoMirrored.Filled.TrendingUp else Icons.AutoMirrored.Filled.TrendingDown,
                                contentDescription = null,
                                tint = if (delta >= 0) MaterialTheme.proColors.success else MaterialTheme.colorScheme.error,
                                modifier = Modifier.size(12.dp)
                            )
                            Spacer(modifier = Modifier.width(Spacing.xs))
                            Text(
                                appString(Res.string.vs_x_last_month, com.example.util.NumberFormats.usdWhole(lastMonthYield)),
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun DivisionAvailabilityTable(
    division: DivisionInfo,
    spaceId: String,
    acceptedBookings: List<RentalBookingRequest>
) {
    when (division.pricing.strategyType) {
        RentalStrategyType.MONTHLY -> MonthlyAvailabilityTable(division, spaceId, acceptedBookings)
        else -> {
            WeeklyAvailabilityTable(division, spaceId, acceptedBookings)
            // The months ahead, date by date: free, fully booked or closed (same engine the booking sheet uses).
            Spacer(modifier = Modifier.height(Spacing.md))
            val isWholePlace = division.id == spaceId
            val held = remember(acceptedBookings, division.id) {
                acceptedBookings.filter { b -> b.spaceId == spaceId && (if (isWholePlace) b.subdivisionId.isNullOrBlank() else b.subdivisionId == division.id) }
            }
            com.example.ui.components.OccupancyMonthCalendar(
                pricing = division.pricing,
                schedule = division.schedule,
                closedDates = division.closedDates,
                bookings = held
            )
        }
    }
}

/** A month the host rents, booked or free. */
data class MonthCell(val label: String, val isRented: Boolean, val priceUsd: Double)

@Composable
private fun MonthlyAvailabilityTable(
    division: DivisionInfo,
    spaceId: String,
    acceptedBookings: List<RentalBookingRequest>
) {
    val config = division.pricing.monthly
    if (config == null) {
        Text(appString(Res.string.no_monthly_pricing_configured), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        return
    }

    val divisionBookings = remember(acceptedBookings, division.id, spaceId) {
        acceptedBookings.filter {
            it.formula.type == RentalFormulaType.FULL_MONTH &&
                (it.subdivisionId ?: spaceId) == division.id
        }
    }

    val monthRows = remember(config, divisionBookings) { monthlyCells(config, divisionBookings) }

    if (monthRows.isEmpty()) {
        Text(appString(Res.string.no_active_or_upcoming_term_configured), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        return
    }
    OccupancyLegend()
    Spacer(modifier = Modifier.height(Spacing.sm))

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(MaterialTheme.colorScheme.surface, Radius.Sm)
            .padding(Spacing.sm),
        verticalArrangement = Arrangement.spacedBy(Spacing.sm)
    ) {
        monthRows.forEach { cell ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(occupancyColor(cell.isRented), MaterialTheme.shapes.small)
                    .padding(horizontal = Spacing.sm, vertical = Spacing.xs),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(cell.label, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold,
                    color = onOccupancyColor(cell.isRented), modifier = Modifier.weight(1f))
                Text("${formatUsd(cell.priceUsd)}${SpaceCalculationUtils.strategyUnitLabel(RentalStrategyType.MONTHLY)}",
                    style = MaterialTheme.typography.labelSmall, color = onOccupancyColor(cell.isRented))
            }
        }
    }
}

/** The months of the monthly term the host rents (a rolling 12 for an open-ended term), booked or free; excluded months are left out. */
fun monthlyCells(config: MonthlyConfig, divisionBookings: List<RentalBookingRequest>): List<MonthCell> {
    val rows = mutableListOf<Pair<Int, Int>>()
    var m = config.fromMonth
    var y = config.fromYear
    if (config.isIndefinite) {
        // A genuinely open-ended term has no natural end to list — show a
        // rolling 12-month window starting from whichever is later: the
        // configured start, or right now (so a term that started long ago
        // doesn't scroll a manager through a year of already-past months).
        val today = IsoDate.todayDate()
        val curM = today.monthNumber
        val curY = today.year
        if (y < curY || (y == curY && m < curM)) {
            m = curM; y = curY
        }
        repeat(12) {
            rows.add(m to y)
            m++; if (m > 12) { m = 1; y++ }
        }
    } else {
        val endM = config.toMonth ?: m
        val endY = config.toYear ?: y
        var guard = 0
        while ((y < endY || (y == endY && m <= endM)) && guard < 36) {
            rows.add(m to y)
            m++; if (m > 12) { m = 1; y++ }
            guard++
        }
    }
    return rows.filter { (mm, yy) -> DateSlots.monthOffered(config, yy, mm) }.map { (mm, yy) ->
        MonthCell(
            label = monthYear(mm, yy),
            isRented = divisionBookings.any { b -> touchesMonth(b, mm, yy) },
            priceUsd = config.rateUsd
        )
    }
}

/**
 * Whether [booking]'s term has at least one day in the calendar month [mm]/[yy]: 15 Dec to 14 Jan takes December and January. A
 * booking with no readable term counts as ongoing, like in the booking sheet (DateSlots.monthlyProblem).
 */
private fun touchesMonth(booking: RentalBookingRequest, mm: Int, yy: Int): Boolean {
    val term = BookingTerms.bookingTerm(booking) ?: return true
    val first = IsoDate.dateOrNull(yy, mm, 1) ?: return false
    return term.first < IsoDate.firstOfNextMonth(first).toString() && term.second > first.toString()
}

/** One upcoming calendar day of a weekly-strategy division: its date, label and slots (each free or taken). */
data class DayRow(val isoDate: String, val label: String, val slots: List<DateSlots.Slot>)

/** This division's own bookings (a whole place's name no division). */
private fun bookingsOf(divisionId: String, spaceId: String, accepted: List<RentalBookingRequest>): List<RentalBookingRequest> =
    accepted.filter { it.spaceId == spaceId && (it.subdivisionId?.takeIf { id -> id.isNotBlank() } ?: spaceId) == divisionId }

/**
 * The next 7 days (today first) with the slots offered on each, by the booking sheet's own rules (DateSlots), so a closed date or an
 * hour without a price never shows as free. Days that offer nothing are left out.
 */
fun upcomingDays(
    pricing: RentalPricingConfig, schedule: SpaceOperatingSchedule, closedDates: List<String>,
    bookings: List<RentalBookingRequest>, today: kotlinx.datetime.LocalDate = IsoDate.todayDate()
): List<DayRow> = (0 until 7).map { IsoDate.plusDays(today, it) }.mapNotNull { date ->
    val slots = DateSlots.dayView(date.toString(), today.toString(), pricing, schedule, closedDates, bookings).slots
    if (slots.isEmpty()) null else DayRow(date.toString(), DateLabels.dayLabel(date), slots.sortedBy { it.startHour })
}

/** Booked/free for every cell the availability table shows (used by the performance card). */
private fun occupancyCells(division: DivisionInfo, spaceId: String, accepted: List<RentalBookingRequest>): List<Boolean> =
    if (division.pricing.strategyType == RentalStrategyType.MONTHLY) {
        val config = division.pricing.monthly
        if (config == null) emptyList() else monthlyCells(config, accepted.filter {
            it.formula.type == RentalFormulaType.FULL_MONTH && (it.subdivisionId ?: spaceId) == division.id
        }).map { it.isRented }
    } else {
        upcomingDays(division.pricing, division.schedule, division.closedDates, bookingsOf(division.id, spaceId, accepted))
            .flatMap { day -> day.slots.map { it.taken } }
    }

@Composable
private fun occupancyColor(booked: Boolean): androidx.compose.ui.graphics.Color =
    if (booked) MaterialTheme.colorScheme.errorContainer else MaterialTheme.proColors.successContainer

@Composable
private fun onOccupancyColor(booked: Boolean): androidx.compose.ui.graphics.Color =
    if (booked) MaterialTheme.colorScheme.onErrorContainer else MaterialTheme.proColors.onSuccessContainer

@Composable
private fun OccupancyLegend() {
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.md), verticalAlignment = Alignment.CenterVertically) {
        listOf(false to sharedText("available"), true to sharedText("booked")).forEach { (booked, label) ->
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(12.dp).background(occupancyColor(booked), Radius.Xs))
                Spacer(Modifier.width(Spacing.xs))
                Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

@Composable
private fun WeeklyAvailabilityTable(
    division: DivisionInfo,
    spaceId: String,
    acceptedBookings: List<RentalBookingRequest>
) {
    val days = remember(division, spaceId, acceptedBookings) {
        upcomingDays(division.pricing, division.schedule, division.closedDates, bookingsOf(division.id, spaceId, acceptedBookings))
    }

    if (days.isEmpty()) {
        // Priced but nothing this week (a closed week): "no slots configured" would be wrong.
        Text(appString(if (division.pricing.hasRealPrice()) Res.string.no_times_next_7_days else Res.string.no_slots_configured_yet), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        return
    }

    OccupancyLegend()
    Spacer(modifier = Modifier.height(Spacing.sm))
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(MaterialTheme.colorScheme.surface, Radius.Sm)
            .padding(Spacing.sm),
        verticalArrangement = Arrangement.spacedBy(Spacing.sm)
    ) {
        days.forEach { day ->
            Row(modifier = Modifier.fillMaxWidth()) {
                Box(
                    modifier = Modifier
                        .width(72.dp)
                        .align(Alignment.CenterVertically)
                ) {
                    Text(day.label, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold)
                }
                Row(
                    modifier = Modifier
                        .weight(1f)
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(Spacing.sm)
                ) {
                    day.slots.forEach { slot ->
                        AvailabilitySlotCell(slot = slot, strategy = division.pricing.strategyType)
                    }
                }
            }
        }
    }
}

/** A slot as one soft-filled cell: green when free, red when booked (no status words). */
@Composable
private fun AvailabilitySlotCell(slot: DateSlots.Slot, strategy: RentalStrategyType) {
    val booked = slot.taken
    val price = slot.priceUsd
    val timingLabel = when (strategy) {
        RentalStrategyType.SHIFT_BASED ->
            localizedLabel(ShiftName.entries.firstOrNull { it.name == slot.shiftName }?.displayName ?: slot.shiftName.orEmpty())
        RentalStrategyType.DAY_BASED -> sharedText("full_day")
        else -> timeRange(hourLabel(slot.startHour), hourLabel(slot.endHour), "-")
    }
    val stateText = sharedText(if (booked) "booked" else "available")
    // Per-attendee rooms carry a 1.0 availability marker, not a price.
    val showPrice = price > com.example.ui.util.AttendeePricing.AVAILABILITY_MARKER_PRICE

    Surface(
        color = occupancyColor(booked),
        shape = MaterialTheme.shapes.small,
        modifier = Modifier
            .width(84.dp)
            .semantics { contentDescription = "$timingLabel $stateText" }
    ) {
        Column(
            modifier = Modifier.padding(vertical = 10.dp, horizontal = 6.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(timingLabel, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.SemiBold,
                color = onOccupancyColor(booked), maxLines = 1, overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis)
            if (showPrice) {
                Text(formatUsd(price), style = MaterialTheme.typography.labelSmall, color = onOccupancyColor(booked))
            }
        }
    }
}

private fun hourLabel(hour: Int): String = com.example.ui.util.DateSlots.clock(hour)
