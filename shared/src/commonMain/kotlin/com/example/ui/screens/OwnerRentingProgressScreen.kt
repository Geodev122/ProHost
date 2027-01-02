package com.example.ui.screens

import com.example.ui.util.localizedLabel
import com.example.ui.util.timeRange
import com.example.ui.theme.Radius
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.*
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
import com.example.ui.components.*
import com.example.ui.theme.*
import com.example.ui.viewmodel.ProHostViewModel
import com.example.shared.resources.Res
import com.example.shared.resources.active_leases_count
import com.example.shared.resources.active_tenancies_empty_description
import com.example.shared.resources.active_tenancies_x
import com.example.shared.resources.agreement_x_usd
import com.example.shared.resources.alerts
import com.example.shared.resources.can_t_reach_server
import com.example.shared.resources.cancel_booking
import com.example.shared.resources.change_price
import com.example.shared.resources.check_your_connection_cached_data_may_be_s
import com.example.shared.resources.contract_timeline_elapsed_days_and_practit
import com.example.shared.resources.duration_x_xd_elapsed
import com.example.shared.resources.mark_as_paid
import com.example.shared.resources.no_active_tenancies_yet
import com.example.shared.resources.not_marked_paid_yet
import com.example.shared.resources.rate_x_usdx
import com.example.shared.resources.real_time_alerts_for_contracts_schedules_d
import com.example.shared.resources.remind_dues
import com.example.shared.resources.shift_x_x
import com.example.shared.resources.space_x
import com.example.shared.resources.view_requests
import com.example.shared.resources.whatsapp
import com.example.shared.resources.x_elapsed
import com.example.shared.resources.you_marked_this_paid_2
import com.example.ui.util.BookingTiming
import com.example.ui.util.HostStats
import com.example.ui.util.appPlural
import com.example.ui.util.appString
import com.example.ui.util.sharedPlural
import com.example.ui.util.sharedText

/** One line of the Alerts card; [markPaid]: a finished rental, which has no card of its own any more, can be marked paid here. */
private data class HostReminder(val isUrgent: Boolean, val text: String, val markPaid: BookingRequest? = null)

@Composable
fun OwnerRentingProgressScreen(
    viewModel: ProHostViewModel,
    onOpenRequests: () -> Unit = {}
) {
    val currentUser by viewModel.currentUser.collectAsState()
    val spaces by viewModel.spaces.collectAsState()
    val allBookingRequests by viewModel.bookingRequests.collectAsState()
    val hasLoadedBookingsOnce by viewModel.hasLoadedBookingsOnce.collectAsState()
    val isOffline by viewModel.isOfflineMode.collectAsState()

    // ownerId is the sole, authoritative match — see ProHostViewModel.ownerSpaces'
    // doc comment for why the "ownerName contains fullName" fallback that used to
    // sit here was a real cross-tenant privacy bug.
    val ownerSpaces = remember(spaces, currentUser) {
        val user = currentUser
        if (user != null) {
            spaces.filter { it.ownerId == user.id || user.role == UserRole.ADMIN }
        } else {
            emptyList()
        }
    }

    val hostBookings = remember(allBookingRequests, currentUser) {
        val user = currentUser
        if (user != null) {
            allBookingRequests.filter { it.ownerId == user.id || user.role == UserRole.ADMIN }
        } else {
            emptyList()
        }
    }
    val activeBookings = remember(hostBookings) { HostStats.running(hostBookings) }
    val endedUnpaidBookings = remember(hostBookings) { HostStats.endedUnpaid(hostBookings) }

    var cancelTargetBooking by remember { mutableStateOf<BookingRequest?>(null) }
    var changePriceFor by remember { mutableStateOf<BookingRequest?>(null) }
    changePriceFor?.let { bkg ->
        ChangePriceSheet(viewModel = viewModel, onDismiss = { changePriceFor = null }, booking = bkg)
    }
    cancelTargetBooking?.let { bkg ->
        com.example.ui.components.CancelAcceptedBookingDialog(
            spaceTitle = bkg.spaceTitle,
            partyLabel = bkg.practitionerName,
            onDismiss = { cancelTargetBooking = null },
            onConfirm = { reasonCode, note ->
                viewModel.cancelAcceptedBooking(bkg.id, reasonCode, note)
                cancelTargetBooking = null
            }
        )
    }

    OwnerRentingProgressScreenContent(
        ownerSpaces = ownerSpaces,
        activeBookings = activeBookings,
        endedUnpaidBookings = endedUnpaidBookings,
        currentPlanId = currentUser?.ownerPackageId,
        ownerPackageExpiryMillis = currentUser?.ownerPackageExpiryMillis,
        planRenews = currentUser?.billingStatus != "CANCELED",
        hasLoadedBookingsOnce = hasLoadedBookingsOnce,
        isOffline = isOffline,
        onWhatsAppPractitioner = { booking ->
            viewModel.launchWhatsAppToPractitioner(booking)
        },
        onSendPaymentReminder = { booking ->
            // Real cross-device FCM push (sendPaymentReminder Cloud Function) — the same
            // path Renting Requests' "Send Payment Reminder" already uses, consolidating
            // what used to be a second, same-device-only local alert here.
            viewModel.sendPaymentReminder(booking.id, booking.practitionerName)
        },
        onCancelAcceptedBooking = { booking ->
            cancelTargetBooking = booking
        },
        onMarkPaid = { booking ->
            viewModel.acknowledgePayment(booking.id, asHost = true, paid = !booking.paymentAcknowledgedByHost)
        },
        onOpenRequests = onOpenRequests,
        onChangePrice = { booking -> changePriceFor = booking }
    )
}

@Composable
fun OwnerRentingProgressScreenContent(
    ownerSpaces: List<SpaceListing>,
    activeBookings: List<BookingRequest>,
    currentPlanId: String?,
    ownerPackageExpiryMillis: Long?,
    hasLoadedBookingsOnce: Boolean = true,
    isOffline: Boolean = false,
    onWhatsAppPractitioner: (BookingRequest) -> Unit,
    onSendPaymentReminder: (BookingRequest) -> Unit,
    onCancelAcceptedBooking: (BookingRequest) -> Unit = {},
    onMarkPaid: (BookingRequest) -> Unit = {},
    onOpenRequests: () -> Unit = {},
    onChangePrice: (BookingRequest) -> Unit = {},
    /** Finished rentals the host hasn't marked as paid: only their "rent due" line stays. */
    endedUnpaidBookings: List<BookingRequest> = emptyList(),
    /** False once the subscription is cancelled: the plan then ends on its date instead of renewing. */
    planRenews: Boolean = true,
    modifier: Modifier = Modifier
) {
    // Generate Dynamic Reminders & Alerts
    // isUrgent drives icon and tint selection.
    val reminders = remember(ownerSpaces, activeBookings, endedUnpaidBookings, currentPlanId, ownerPackageExpiryMillis, planRenews) {
        val list = mutableListOf<HostReminder>()

        // 1. Package renewal reminder — host-level (currentPlanId/ownerPackageExpiryMillis),
        // not per-listing. The old per-listing SpaceListing.subscriptionExpiryMillis this
        // used to read is a dead field (set once at creation, never updated by any real
        // renewal since packages replaced the flat per-listing subscription fee).
        val daysLeft = ownerPackageExpiryMillis?.let {
            ((it - com.example.util.nowMillis() + 86399999L) / (24 * 60 * 60 * 1000)).coerceAtLeast(1)
        }
        val daysLabel = if (daysLeft == 1L) sharedText("t_1_day") else (daysLeft ?: 0L).toInt().let { sharedPlural("plan_n_days", it, it) }
        val planName = localizedLabel(com.example.data.billing.PlayCatalog.planLabel(currentPlanId))
        if (currentPlanId != null && daysLeft != null &&
            !com.example.data.billing.PlayCatalog.isLifetimeExpiry(ownerPackageExpiryMillis)) {
            if (!planRenews) {
                list.add(HostReminder(daysLeft <= 7, sharedText("plan_x_ends_in_x", planName, daysLabel)))
            } else if (daysLeft <= 7) {
                list.add(HostReminder(true, sharedText("x_renews_in_x_google_play_renews_it_automa", planName, daysLabel)))
            } else {
                list.add(HostReminder(false, sharedText("x_is_active_renews_in_x", planName, daysLabel)))
            }
        }

        // 2. Outside payment reminders — only for bookings not yet acknowledged as paid
        fun rentDue(booking: BookingRequest) = sharedText("outside_rent_due_x_slot_x_amount_x", booking.practitionerName,
            BookingTiming.lines(booking).joinToString("; "), com.example.util.NumberFormats.plainAmount(booking.totalAmountUsd)
        )
        endedUnpaidBookings.forEach { list.add(HostReminder(true, rentDue(it), markPaid = it)) }
        activeBookings.filter { !it.paymentAcknowledgedByHost }.forEach { list.add(HostReminder(true, rentDue(it))) }

        // 3. Scheduling checklist reminder
        activeBookings.forEach { booking ->
            val daysOfWeek = booking.selectedDays.ifEmpty { booking.formula.daysOfWeek }
            // A month or single dates have no weekdays: say the booked time itself, never "on" and nothing.
            val on = daysOfWeek.joinToString { localizedLabel(it) }.ifBlank { BookingTiming.lines(booking).joinToString("; ") }
            list.add(HostReminder(false, sharedText("practice_schedule_x_has_an_upcoming_shift", booking.practitionerName, on) +
                sharedText("at_x", booking.spaceTitle)))
        }

        if (list.isEmpty()) {
            list.add(HostReminder(false, sharedText("all_clear_no_pending_payments_or_active_co")))
        }
        list
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .proHostScreenBackground(),
        contentAlignment = Alignment.TopCenter
    ) {
        // Tablets (owner, 19 Dec 2026): the list stays full width (it scrolls from anywhere); its items sit in a centred column.
        WithReadingGutter { gutter ->
        LazyColumn(
            modifier = Modifier
                .fillMaxWidth()
                .widthIn(max = 840.dp),
            contentPadding = PaddingValues(start = 16.dp + gutter, end = 16.dp + gutter, top = 16.dp, bottom = 16.dp),
            verticalArrangement = Arrangement.spacedBy(Spacing.lg)
        ) {
            item {
                Surface(
                    color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.45f),
                    shape = MaterialTheme.shapes.medium,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.3f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = Spacing.md, vertical = Spacing.sm),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(Spacing.sm)
                        ) {
                            Icon(
                                Icons.Default.EventAvailable,
                                contentDescription = null,
                                tint = MaterialTheme.colorScheme.primary,
                                modifier = Modifier.size(18.dp)
                            )
                            Text(
                                text = appPlural(Res.plurals.active_leases_count, activeBookings.size, activeBookings.size),
                                fontWeight = FontWeight.Bold,
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.onPrimaryContainer
                            )
                        }

                        CustomButton(
                            text = appString(Res.string.view_requests),
                            onClick = onOpenRequests,
                            variant = CustomButtonVariant.PRIMARY,
                            icon = Icons.Default.Inbox,
                            compact = true
                        )
                    }
                }
            }

        // Top Reminders Card
        item {
            ProSurfaceCard {
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(Spacing.md)
                ) {
                    ProSectionHeader(
                        title = appString(Res.string.alerts),
                        subtitle = appString(Res.string.real_time_alerts_for_contracts_schedules_d),
                        icon = Icons.Default.NotificationsActive
                    )

                    Column(verticalArrangement = Arrangement.spacedBy(Spacing.sm)) {
                        reminders.forEach { (isUrgent, reminderText, finishedUnpaid) ->
                            Surface(
                                color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
                                shape = MaterialTheme.shapes.medium,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(
                                    modifier = Modifier.padding(10.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Icon(
                                        imageVector = if (isUrgent) Icons.Default.PriorityHigh else Icons.Default.Info,
                                        contentDescription = null,
                                        tint = if (isUrgent) MaterialTheme.proColors.warning else MaterialTheme.colorScheme.primary,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Spacer(modifier = Modifier.width(Spacing.md))
                                    Text(
                                        text = reminderText,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        lineHeight = 16.sp,
                                        modifier = Modifier.weight(1f)
                                    )
                                    if (finishedUnpaid != null) {
                                        TextButton(onClick = { onMarkPaid(finishedUnpaid) }) {
                                            Text(appString(Res.string.mark_as_paid), style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // Active Tenancies Section Header
        item {
            ProSectionHeader(
                title = appString(Res.string.active_tenancies_x, activeBookings.size),
                subtitle = appString(Res.string.contract_timeline_elapsed_days_and_practit),
                icon = Icons.Default.Schedule
            )
        }

        if (!hasLoadedBookingsOnce && !isOffline) {
            // The first Firestore snapshot hasn't arrived yet — without this, a
            // host with real active tenancies briefly saw "No Active Tenancies"
            // before the real list streamed in.
            item {
                Box(
                    modifier = Modifier.fillMaxWidth().padding(vertical = Spacing.lg),
                    contentAlignment = Alignment.Center
                ) {
                    CircularProgressIndicator(color = MaterialTheme.colorScheme.secondary)
                }
            }
        } else if (!hasLoadedBookingsOnce && isOffline) {
            item {
                Box(
                    modifier = Modifier.fillMaxWidth().padding(vertical = Spacing.xl),
                    contentAlignment = Alignment.Center
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(Spacing.sm)
                    ) {
                        Icon(
                            Icons.Default.WifiOff,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(40.dp)
                        )
                        Text(
                            appString(Res.string.can_t_reach_server),
                            style = MaterialTheme.typography.titleSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Text(
                            appString(Res.string.check_your_connection_cached_data_may_be_s),
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            textAlign = androidx.compose.ui.text.style.TextAlign.Center
                        )
                    }
                }
            }
        } else if (activeBookings.isEmpty()) {
            item {
                ProEmptyState(
                    title = appString(Res.string.no_active_tenancies_yet),
                    description = appString(Res.string.active_tenancies_empty_description),
                    icon = Icons.AutoMirrored.Filled.ReceiptLong
                )
            }
        } else {
            items(activeBookings, key = { it.id }) { booking ->
                // Progress through the booking's real term (its booked dates, or its months), not createdAt + 30 days a month.
                val progress = com.example.ui.util.BookingTiming.progress(booking)
                val elapsedDays = progress.elapsedDays
                val progressFraction = progress.fraction
                val remainingDays = progress.remainingDays

                Card(
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                    shape = MaterialTheme.shapes.large,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(Spacing.md)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = booking.practitionerName,
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.onSurface
                                )
                                Text(
                                    text = localizedLabel(booking.practitionerSpecialty),
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.primary,
                                    fontWeight = FontWeight.SemiBold
                                )
                                Text(
                                    text = appString(Res.string.space_x, booking.spaceTitle),
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            ProStatusBadge(type = ProBadgeType.CUSTOM_SUCCESS, customText = sharedPlural("days_left_count", remainingDays, remainingDays))
                        }

                        // Shift details badge
                        Surface(
                            color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.4f),
                            shape = MaterialTheme.shapes.small,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.padding(Spacing.sm), verticalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                                val chosenDaysStr = booking.selectedDays.ifEmpty { booking.formula.daysOfWeek }.joinToString(", ") { localizedLabel(it) }
                                val chosenHoursStr = if (booking.selectedStartHour.isNotBlank() && booking.selectedEndHour.isNotBlank()) {
                                    timeRange(booking.selectedStartHour, booking.selectedEndHour)
                                } else {
                                    timeRange(booking.formula.startHour, booking.formula.endHour)
                                }

                                Text(
                                    text = if (booking.dateModel == 2 && booking.selectedDateTimeRange.isNotBlank()) {
                                        BookingTiming.lines(booking).joinToString("\n")
                                    } else {
                                        appString(Res.string.shift_x_x, chosenDaysStr, chosenHoursStr)
                                    },
                                    style = MaterialTheme.typography.bodySmall,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.onSurface
                                )
                                Text(
                                    text = (com.example.ui.util.AttendeePricing.bookingSummary(booking)
                                        ?: appString(Res.string.rate_x_usdx, com.example.util.NumberFormats.plainAmount(booking.formula.rateUsd), com.example.ui.util.SpaceCalculationUtils.rateUnitLabel(booking.formula.type))) +
                                        appString(Res.string.agreement_x_usd, formatUsd(booking.totalAmountUsd)),
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }

                        // Mutual, independent "Mark as Paid" acknowledgment — record-keeping
                        // only (rent settlement itself happens entirely outside the app).
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = if (booking.paymentAcknowledgedByHost) appString(Res.string.you_marked_this_paid_2) else appString(Res.string.not_marked_paid_yet),
                                style = MaterialTheme.typography.labelSmall,
                                color = if (booking.paymentAcknowledgedByHost) MaterialTheme.proColors.success else MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                TextButton(onClick = { onChangePrice(booking) }) {
                                    Text(appString(Res.string.change_price), style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                                }
                                // Marked by mistake: the same place takes it back (owner, 2 Jan 2027).
                                TextButton(onClick = { onMarkPaid(booking) }) {
                                    Text(sharedText(if (booking.paymentAcknowledgedByHost) "undo" else "mark_as_paid"), style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                                }
                            }
                        }
                        booking.lastPriceChange?.let { PriceChangeNote(it, Modifier.fillMaxWidth()) }

                        // Progress Bar & Percentage
                        Column(verticalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                            LinearProgressIndicator(
                                progress = { progressFraction },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(6.dp)
                                    .clip(Radius.Xs),
                                color = MaterialTheme.colorScheme.primary,
                                trackColor = MaterialTheme.colorScheme.surfaceVariant
                            )
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = appString(Res.string.duration_x_xd_elapsed, com.example.ui.util.BookingTiming.duration(booking), elapsedDays),
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier
                                        .weight(1f, fill = false)
                                        .padding(end = 6.dp)
                                )
                                Text(
                                    text = appString(Res.string.x_elapsed, (progressFraction * 100).toInt()),
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.primary,
                                    maxLines = 1, overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                                )
                            }
                        }

                        // Action Buttons
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(Spacing.sm),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            CustomButton(
                                text = appString(Res.string.whatsapp),
                                onClick = { onWhatsAppPractitioner(booking) },
                                variant = CustomButtonVariant.WHATSAPP,
                                icon = Icons.AutoMirrored.Filled.Chat,
                                compact = true,
                                modifier = Modifier.weight(1f)
                            )

                            CustomButton(
                                text = appString(Res.string.remind_dues),
                                onClick = { onSendPaymentReminder(booking) },
                                variant = CustomButtonVariant.SECONDARY,
                                icon = Icons.Default.NotificationsActive,
                                compact = true,
                                modifier = Modifier.weight(1.3f)
                            )

                            // Early termination — previously the only way to end an
                            // active lease was outside the app entirely.
                            IconButton(
                                onClick = { onCancelAcceptedBooking(booking) },
                                modifier = Modifier
                                    .size(40.dp)
                                    .background(MaterialTheme.colorScheme.errorContainer.copy(alpha = 0.4f), MaterialTheme.shapes.medium)
                            ) {
                                Icon(
                                    Icons.Default.EventBusy,
                                    contentDescription = appString(Res.string.cancel_booking),
                                    tint = MaterialTheme.colorScheme.error,
                                    modifier = Modifier.size(18.dp)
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
}
