package com.example.ui.screens

import com.example.ui.util.locationLine
import com.example.ui.util.localizedLabel
import com.example.ui.theme.Elevation
import com.example.ui.util.UiMessages
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.*
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import com.example.ui.components.Button
import com.example.ui.components.ProHostButtonDefaults
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.testTag
import com.example.util.AppSound
import com.example.util.SoundPlayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.model.*
import com.example.ui.components.*
import com.example.ui.theme.*
import com.example.ui.util.RentalsTab
import com.example.ui.viewmodel.ProHostViewModel
import com.example.shared.resources.Res
import com.example.shared.resources.active_x
import com.example.shared.resources.add_payment_reminders
import com.example.shared.resources.block_this_host
import com.example.shared.resources.can_t_reach_server
import com.example.shared.resources.cancel_booking
import com.example.shared.resources.cancel_request
import com.example.shared.resources.cancel_this_request
import com.example.shared.resources.check_your_connection_and_try_again
import com.example.shared.resources.duration_lease
import com.example.shared.resources.edit_booking
import com.example.shared.resources.explore_spaces
import com.example.shared.resources.extend_re_book
import com.example.shared.resources.find_a_space_and_send_a_booking_request_it
import com.example.shared.resources.formula_timing
import com.example.shared.resources.keep_request
import com.example.shared.resources.more_actions
import com.example.shared.resources.no_space_rules_or_access_guidance_provided
import com.example.shared.resources.not_marked_paid_yet
import com.example.shared.resources.past_x
import com.example.shared.resources.pending_x
import com.example.shared.resources.re_book_space
import com.example.shared.resources.report_this_listing
import com.example.shared.resources.space_rules_on_file
import com.example.shared.resources.start_immediate
import com.example.shared.resources.start_x
import com.example.shared.resources.total_commitment
import com.example.shared.resources.verified_space
import com.example.shared.resources.view_space_rules_access
import com.example.shared.resources.whatsapp_host
import com.example.shared.resources.x_ref_x
import com.example.shared.resources.x_usd_2
import com.example.shared.resources.you_marked_this_paid
import com.example.shared.resources.your_rental_request_for_x_will_be_withdraw
import com.example.ui.util.appString
import com.example.ui.util.sharedText

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MyBookingsScreen(
    viewModel: ProHostViewModel,
    onNavigateToDiscovery: () -> Unit,
    onSelectSpace: (SpaceListing) -> Unit,
    // Opens on this booking: its tab is selected and the list scrolls to it ("View request"
    // after sending one, or a booking push). [onHighlightShown] clears it once done.
    highlightBookingId: String? = null,
    onHighlightShown: () -> Unit = {}
) {
    val haptic = LocalHapticFeedback.current
    val currentUser by viewModel.currentUser.collectAsState()
    val liveSpaces by viewModel.spaces.collectAsState()
    val allBookingRequests by viewModel.bookingRequests.collectAsState()
    // Explore loads public listings a page at a time: a booking's space may not be in that
    // page, so fetch the missing ones by id (Re-book/Edit must never refuse a live listing).
    val fetchedSpaces = remember { androidx.compose.runtime.mutableStateMapOf<String, SpaceListing>() }
    val missingSpaceIds = allBookingRequests.filter { it.practitionerId == currentUser?.id }.map { it.spaceId }.filter { id -> id.isNotBlank() && liveSpaces.none { it.id == id } }.toSet()
    LaunchedEffect(missingSpaceIds) {
        missingSpaceIds.filter { it !in fetchedSpaces }.forEach { id ->
            viewModel.repository.fetchListing(id)?.let { fetchedSpaces[id] = it }
        }
    }
    val allSpaces = liveSpaces + fetchedSpaces.values.filter { f -> liveSpaces.none { it.id == f.id } }
    val hasLoadedBookingsOnce by viewModel.hasLoadedBookingsOnce.collectAsState()
    // Report / Block the host of a booking: the booking the menu was opened on, and which flow is showing.
    var reportTarget by remember { mutableStateOf<BookingRequest?>(null) }
    var reportShown by remember { mutableStateOf(false) }
    var blockShown by remember { mutableStateOf(false) }
    reportTarget?.let { b ->
        com.example.ui.components.ReportBlockFlows(
            viewModel = viewModel,
            target = ProHostViewModel.ReportTarget(listingId = b.spaceId, bookingId = b.id, name = b.ownerName),
            showReport = reportShown, onReportClose = { reportShown = false },
            showBlock = blockShown, onBlockClose = { blockShown = false }
        )
    }
    val isOffline by viewModel.isOfflineMode.collectAsState()
    val architectureSchema by viewModel.spaceArchitectureSchema.collectAsState()

    // Filter reservations belonging to the current logged-in user
    val userBookings = remember(allBookingRequests, currentUser) {
        val user = currentUser
        if (user == null) {
            emptyList()
        } else if (user.role == UserRole.ADMIN) {
            allBookingRequests
        } else {
            allBookingRequests.filter {
                it.practitionerId == user.id ||
                it.practitionerEmail.equals(user.email, ignoreCase = true)
            }
        }
    }

    // A booking whose term has ended is history (Past): no Edit or Cancel on something that already happened.
    val byTab = remember(userBookings) { userBookings.groupBy { RentalsTab.of(it) } }
    val activeBookings = byTab[RentalsTab.ACTIVE].orEmpty()
    val pendingBookings = byTab[RentalsTab.PENDING].orEmpty()
    val pastBookings = byTab[RentalsTab.PAST].orEmpty()

    // SO2: Play branded notification sound when booking transitions to ACCEPTED or REJECTED.
    val prevBookingStatuses = remember { mutableStateMapOf<String, BookingRequestStatus>() }
    LaunchedEffect(allBookingRequests) {
        allBookingRequests.forEach { booking ->
            val prev = prevBookingStatuses[booking.id]
            if (prev != null && prev != booking.status &&
                (booking.status == BookingRequestStatus.ACCEPTED || booking.status == BookingRequestStatus.REJECTED)) {
                SoundPlayer.require().play(AppSound.BOOKING_UPDATE)
            }
            prevBookingStatuses[booking.id] = booking.status
        }
    }

    // State — 0: Active, 1: Pending, 2: Past
    var selectedMainTab by remember { mutableStateOf(0) }

    // Dialog state for Re-booking with interactive calendar. Stores just the
    // space's id, not the SpaceListing itself — RentalBookingDialog's own slot/
    // price computation is already correctly live (derived from the real
    // bookingRequests StateFlow), but a frozen SpaceListing captured once at tap
    // time would freeze the space's own pricing/schedule shape for as long as the
    // dialog stayed open, missing e.g. a host editing the listing's pricing while
    // a specialist has this dialog open. Re-deriving from the live allSpaces list
    // below every recomposition closes that gap.
    var rebookTargetSpaceId by remember { mutableStateOf<String?>(null) }
    var rebookSourceBooking by remember { mutableStateOf<BookingRequest?>(null) }
    // Editing an already-accepted booking is a separate flow from Re-book/Extend:
    // the submitted request references the booking it would replace (replacesBookingId)
    // and, if the host accepts it, actually replaces it (see ProHostRepository.acceptBookingRequest)
    // instead of coexisting alongside it as an independent new lease.
    var editTargetSpaceId by remember { mutableStateOf<String?>(null) }
    var editSourceBooking by remember { mutableStateOf<BookingRequest?>(null) }
    var cancelTargetBooking by remember { mutableStateOf<BookingRequest?>(null) }
    var pendingCancelTarget by remember { mutableStateOf<BookingRequest?>(null) }

    val filteredBookings = when (selectedMainTab) {
        0 -> activeBookings
        1 -> pendingBookings
        else -> pastBookings
    }

    val bookingsListState = androidx.compose.foundation.lazy.rememberLazyListState()
    var flashBookingId by remember { mutableStateOf<String?>(null) }
    val latestBookings by rememberUpdatedState(userBookings)
    // Keyed on the id and on "bookings have loaded", not on every list change, so a live
    // update doesn't restart (and cancel) the scroll.
    LaunchedEffect(highlightBookingId, userBookings.isNotEmpty()) {
        val id = highlightBookingId ?: return@LaunchedEffect
        val target = latestBookings.firstOrNull { it.id == id } ?: return@LaunchedEffect
        // The same rule as the three lists: an accepted booking whose dates are over is in Past.
        val tab = RentalsTab.of(target)
        selectedMainTab = tab.ordinal
        flashBookingId = target.id
        kotlinx.coroutines.delay(150) // let the selected tab's list compose
        val list = latestBookings.filter { RentalsTab.of(it) == tab }
        val index = list.indexOfFirst { it.id == target.id }
        if (index >= 0) runCatching { bookingsListState.animateScrollToItem(index) }
        kotlinx.coroutines.delay(2_500)
        flashBookingId = null
        onHighlightShown()
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .proHostScreenBackground()
            .testTag("my_bookings_screen")
    ) {
        // 3-tab segmented toggle: Active / Pending / Past
        Surface(
            color = MaterialTheme.colorScheme.surface,
            tonalElevation = Elevation.level2,
            modifier = Modifier.fillMaxWidth()
        ) {
            SingleChoiceSegmentedButtonRow(
                modifier = Modifier
                    .fillMaxWidth()
                    // Tablets: the Active / Pending / Past switch keeps the list's reading width instead of the whole screen.
                    .readingWidth()
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 12.dp)
            ) {
                SegmentedButton(
                    selected = selectedMainTab == 0,
                    onClick = { selectedMainTab = 0 },
                    shape = SegmentedButtonDefaults.itemShape(index = 0, count = 3),
                    label = { Text(appString(Res.string.active_x, activeBookings.size), style = MaterialTheme.typography.labelSmall) }
                )
                SegmentedButton(
                    selected = selectedMainTab == 1,
                    onClick = { selectedMainTab = 1 },
                    shape = SegmentedButtonDefaults.itemShape(index = 1, count = 3),
                    label = { Text(appString(Res.string.pending_x, pendingBookings.size), style = MaterialTheme.typography.labelSmall) }
                )
                SegmentedButton(
                    selected = selectedMainTab == 2,
                    onClick = { selectedMainTab = 2 },
                    shape = SegmentedButtonDefaults.itemShape(index = 2, count = 3),
                    label = { Text(appString(Res.string.past_x, pastBookings.size), style = MaterialTheme.typography.labelSmall) }
                )
            }
        }

        // Main Bookings Content List
        val roleAccent = when (currentUser?.role) {
            UserRole.PRO_HOST -> MaterialTheme.colorScheme.secondary
            UserRole.ADMIN -> MaterialTheme.proColors.warning
            else -> MaterialTheme.colorScheme.primary
        }
        // Loading fades into the content instead of popping.
        androidx.compose.animation.Crossfade(targetState = !hasLoadedBookingsOnce && !isOffline, label = "rentalsLoading") { loadingNow ->
        if (loadingNow) {
            // The first Firestore snapshot hasn't arrived yet — without this, an
            // account with real bookings briefly showed "No bookings" before the
            // real list streamed in, indistinguishable from actually having none.
            ShimmerLoadingList(itemHeight = 140.dp)
        } else if (!hasLoadedBookingsOnce && isOffline) {
            Box(
                modifier = Modifier.fillMaxSize().padding(32.dp),
                contentAlignment = Alignment.Center
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(Spacing.md)
                ) {
                    Icon(
                        Icons.Default.WifiOff,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(48.dp)
                    )
                    Text(
                        appString(Res.string.can_t_reach_server),
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        appString(Res.string.check_your_connection_and_try_again),
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        textAlign = androidx.compose.ui.text.style.TextAlign.Center
                    )
                }
            }
        } else if (filteredBookings.isEmpty()) {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                ProEmptyState(
                    title = when (selectedMainTab) {
                        0 -> sharedText("no_active_bookings")
                        1 -> sharedText("no_pending_requests")
                        else -> sharedText("no_past_bookings")
                    },
                    description = appString(Res.string.find_a_space_and_send_a_booking_request_it),
                    icon = Icons.AutoMirrored.Filled.ReceiptLong,
                    actionButtonText = appString(Res.string.explore_spaces),
                    onActionClick = onNavigateToDiscovery,
                    modifier = Modifier.testTag("empty_state_browse_button")
                )
            }
        } else {
            // Tablets (owner, 19 Dec 2026): the list stays full width (it scrolls from anywhere); its items sit in a centred column.
            WithReadingGutter { gutter ->
            LazyColumn(
                state = bookingsListState,
                modifier = Modifier.fillMaxSize(),
                // bottom = 24.dp (rather than Spacing.md) so the last card always
                // clears the bottom nav bar with real breathing room.
                contentPadding = PaddingValues(start = Spacing.lg + gutter, end = Spacing.lg + gutter, top = Spacing.md, bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(Spacing.lg)
            ) {
                items(filteredBookings, key = { it.id }) { booking ->
                    // Inserted/removed rows slide and fade instead of jumping.
                    Box(Modifier.animateItem()) {
                    val space = allSpaces.find { it.id == booking.spaceId }

                    BookingReservationCard(
                        booking = booking,
                        space = space,
                        onSelectSpace = {
                            if (space != null) onSelectSpace(space)
                        },
                        canCreateBookings = currentUser?.role != UserRole.PRO_HOST,
                        modifier = if (booking.id == flashBookingId) {
                            Modifier.border(2.dp, MaterialTheme.colorScheme.primary, MaterialTheme.shapes.large)
                        } else Modifier,
                        onRebook = {
                            // Only the booking's own workspace — never another listing (which
                            // would send the request to a different host).
                            if (space == null) {
                                UiMessages.show(sharedText("this_workspace_is_no_longer_available_to_b"),
                                    long = false)
                            } else {
                                rebookTargetSpaceId = space.id
                                rebookSourceBooking = booking
                            }
                        },
                        onEditBooking = {
                            // Never fall back to firstOrNull: an edit request must reference
                            // the booking's own space (replacesBookingId ties them together),
                            // so opening the dialog for a different space is wrong.
                            if (space == null) {
                                // Paused or removed by the host since: say so, as Re-book does.
                                UiMessages.show(sharedText("this_space_is_no_longer_available_to_edit"))
                            } else {
                                editTargetSpaceId = space.id
                                editSourceBooking = booking
                            }
                        },
                        onAddPaymentReminders = {
                            com.example.ui.util.PaymentReminders.add(booking, booking.publicCode)
                            com.example.analytics.AnalyticsTracker.calendarReminderAdd()
                        },
                        onViewAgreement = {
                            booking.agreementUrl?.let { url ->
                                try {
                                    com.example.ui.util.PlatformActions.require().openUrl(url)
                                } catch (e: Exception) {
                                    UiMessages.show(sharedText("could_not_open_the_agreement"))
                                }
                            }
                        },
                        onContactWhatsApp = {
                            if (space != null) {
                                viewModel.launchWhatsAppInquiry(space, booking.formula, booking)
                            } else {
                                // A paused listing can't be read by its tenant; the booking still knows the host.
                                viewModel.launchWhatsAppAboutBooking(booking)
                            }
                        },
                        onCancelRequest = {
                            pendingCancelTarget = booking
                        },
                        onReportHost = { reportTarget = booking; reportShown = true },
                        onBlockHost = { reportTarget = booking; blockShown = true },
                        onCancelAcceptedBooking = {
                            cancelTargetBooking = booking
                        },
                        onMarkPaid = {
                            viewModel.acknowledgePayment(booking.id, asHost = false, paid = !booking.paymentAcknowledgedBySpecialist)
                        }
                    )
                }
                }
            }
            }
        }
        }
    }

    // Re-booking dialog — reuses the standard Rental Request flow so a re-book
    // is configured exactly the way a first booking is.
    if (rebookTargetSpaceId != null) {
        // Re-derived from the live allSpaces list on every recomposition, not a
        // snapshot frozen at tap time — see the state declaration's comment above.
        val targetSpace = allSpaces.find { it.id == rebookTargetSpaceId }
        val sourceBooking = rebookSourceBooking

        if (targetSpace != null) {
            RebookDialog(
                space = targetSpace,
                initialFormula = sourceBooking?.formula,
                viewModel = viewModel,
                onDismiss = {
                    rebookTargetSpaceId = null
                    rebookSourceBooking = null
                },
                // submitBookingRequest already confirms the request by toast, so this
                // just closes the dialog.
                onRequestSubmitted = {
                    rebookTargetSpaceId = null
                    rebookSourceBooking = null
                },
                attendeePackages = architectureSchema.attendeePackages.filter { it.isEnabled },
                initialAttendeeCount = sourceBooking?.attendeeCount ?: 0,
                initialSubdivisionId = sourceBooking?.subdivisionId
            )
        }
    }

    // Edit Active Booking dialog — the same Rental Request flow, pre-seeded with the
    // current accepted formula, submitted as a new PENDING request referencing the
    // booking it would replace. If the host accepts it, ProHostRepository.acceptBookingRequest
    // releases the old booking and this one takes its place; availability is always
    // computed live from ACCEPTED bookings, so nothing else needs recalculating by hand.
    if (editTargetSpaceId != null) {
        // Re-derived from the live allSpaces list on every recomposition — see
        // rebookTargetSpaceId's comment above for why. No firstOrNull fallback:
        // if the booking's space is gone from the live list the dialog must not
        // open at all (unlike Rebook, this dialog's replacesBookingId binds it
        // to the original space — submitting it against a different one is wrong).
        val targetSpace = allSpaces.find { it.id == editTargetSpaceId }
        val sourceBooking = editSourceBooking

        // EditBookingDialog requires a real replacesBookingId (non-null) — editSourceBooking
        // is always set alongside editTargetSpaceId by BookingReservationCard's
        // onEditBooking callback, but the type itself doesn't guarantee that, so this
        // guards it explicitly rather than force-unwrapping.
        if (targetSpace == null) {
            LaunchedEffect(editTargetSpaceId) {
                UiMessages.show(sharedText("this_space_is_no_longer_available_to_edit"))
                editTargetSpaceId = null
                editSourceBooking = null
            }
        } else if (sourceBooking != null) {
            EditBookingDialog(
                space = targetSpace,
                initialFormula = sourceBooking.formula,
                replacesBookingId = sourceBooking.id,
                viewModel = viewModel,
                onDismiss = {
                    editTargetSpaceId = null
                    editSourceBooking = null
                },
                // submitBookingRequest already confirms the request by toast, so this
                // just closes the dialog.
                onRequestSubmitted = {
                    editTargetSpaceId = null
                    editSourceBooking = null
                },
                attendeePackages = architectureSchema.attendeePackages.filter { it.isEnabled },
                initialAttendeeCount = sourceBooking.attendeeCount,
                initialSubdivisionId = sourceBooking.subdivisionId
            )
        }
    }

    // Cancel PENDING Request confirmation — this used to fire the moment the button
    // was tapped, with no confirmation at all; a mis-tap silently withdrew a request
    // still awaiting the host's response with no way to undo it.
    pendingCancelTarget?.let { target ->
        ProHostDialog(
            onDismissRequest = { pendingCancelTarget = null },
            icon = { Icon(Icons.Default.Cancel, contentDescription = null, tint = MaterialTheme.colorScheme.error) },
            title = { Text(appString(Res.string.cancel_this_request)) },
            text = { Text(appString(Res.string.your_rental_request_for_x_will_be_withdraw, target.spaceTitle)) },
            confirmButton = {
                TextButton(onClick = {
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    viewModel.cancelBookingRequest(target.id)
                    pendingCancelTarget = null
                }) {
                    Text(appString(Res.string.cancel_request), color = MaterialTheme.colorScheme.error)
                }
            },
            dismissButton = {
                TextButton(onClick = { pendingCancelTarget = null }) {
                    Text(appString(Res.string.keep_request))
                }
            }
        )
    }

    // Cancel Accepted Booking Dialog — early termination, previously not possible
    // at all (only a not-yet-accepted PENDING request could be cancelled).
    cancelTargetBooking?.let { bkg ->
        CancelAcceptedBookingDialog(
            spaceTitle = bkg.spaceTitle,
            partyLabel = bkg.ownerName,
            onDismiss = { cancelTargetBooking = null },
            onConfirm = { reasonCode, note ->
                viewModel.cancelAcceptedBooking(bkg.id, reasonCode, note)
                cancelTargetBooking = null
            }
        )
    }

}

@Composable
fun BookingReservationCard(
    booking: BookingRequest,
    space: SpaceListing?,
    onSelectSpace: () -> Unit,
    onRebook: () -> Unit,
    onEditBooking: () -> Unit,
    onAddPaymentReminders: () -> Unit,
    onViewAgreement: () -> Unit,
    onContactWhatsApp: () -> Unit,
    onCancelRequest: () -> Unit,
    onCancelAcceptedBooking: () -> Unit = {},
    onMarkPaid: () -> Unit = {},
    // Report / Block the host of this booking (App Review 1.2); null hides the two menu items.
    onReportHost: (() -> Unit)? = null,
    onBlockHost: (() -> Unit)? = null,
    // Pro Hosts are landlord-only (firestore.rules booking create), so they can view
    // bookings made before upgrading but not re-book or edit them.
    canCreateBookings: Boolean = true,
    modifier: Modifier = Modifier
) {
    val statusAccent = when (booking.status) {
        BookingRequestStatus.ACCEPTED -> MaterialTheme.proColors.success
        BookingRequestStatus.PENDING -> MaterialTheme.proColors.warning
        BookingRequestStatus.CANCELLED -> MaterialTheme.colorScheme.onSurfaceVariant
        BookingRequestStatus.REJECTED -> MaterialTheme.colorScheme.error
    }
    Card(
        modifier = modifier
            .fillMaxWidth()
            .testTag("booking_card_${booking.id}"),
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        elevation = CardDefaults.cardElevation(defaultElevation = Elevation.level2)
    ) {
        Row(modifier = Modifier.fillMaxWidth()) {
            Box(
                modifier = Modifier
                    .width(4.dp)
                    .fillMaxHeight()
                    .background(statusAccent, RoundedCornerShape(topStart = 18.dp, bottomStart = 18.dp))
            )
        Column(
            modifier = Modifier
                .weight(1f)
                .padding(Spacing.lg),
            verticalArrangement = Arrangement.spacedBy(Spacing.md)
        ) {
            // Header Row: Space Title, District, Status Badge
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            text = booking.spaceTitle,
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSurface,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        if (space?.isVerified == true) {
                            Spacer(modifier = Modifier.width(Spacing.xs))
                            Icon(
                                Icons.Default.Verified,
                                contentDescription = appString(Res.string.verified_space),
                                tint = MaterialTheme.colorScheme.primary,
                                modifier = Modifier.size(16.dp)
                            )
                        }
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            Icons.Default.LocationOn,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(12.dp)
                        )
                        Spacer(modifier = Modifier.width(Spacing.xs))
                        Text(
                            text = appString(Res.string.x_ref_x,
                                space?.locationLine() ?: listOf(booking.spaceDistrict, localizedLabel(booking.governorate.displayName))
                                    .filter { it.isNotBlank() }.joinToString(", "),
                                booking.publicCode
                            ),
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }

                // Status Badge — the shared ProStatusBadge component (already used for
                // this exact status enum on SpecialistProfileScreen's own booking
                // cards) instead of a second, independently hand-rolled Surface+Icon+
                // Text chip with its own separate color mapping.
                when (booking.status) {
                    BookingRequestStatus.ACCEPTED -> ProStatusBadge(ProBadgeType.ACCEPTED_LOCKED)
                    BookingRequestStatus.PENDING -> ProStatusBadge(ProBadgeType.PENDING)
                    BookingRequestStatus.CANCELLED -> ProStatusBadge(ProBadgeType.CUSTOM_INFO, customText = sharedText("cancelled"))
                    BookingRequestStatus.REJECTED -> ProStatusBadge(
                        ProBadgeType.CUSTOM_ERROR,
                        // Closed by the system (price changed, time taken): the host never saw it, so nobody declined it.
                        customText = sharedText(
                            if (com.example.ui.util.DeclineReason.expired(booking)) "expired" else if (booking.rejectedBySystem) "not_sent" else "declined"
                        )
                    )
                }
            }

            // Why it was declined, or never reached the host.
            com.example.ui.util.DeclineReason.line(booking)?.let { reason ->
                Text(
                    reason,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.error,
                    modifier = Modifier.testTag("booking_decline_reason")
                )
            }

            // Step Progress Tracker — only meaningful while a request is still
            // moving toward a live booking; a CANCELLED/REJECTED request has no
            // "progress" left to show.
            if (booking.status == BookingRequestStatus.ACCEPTED || booking.status == BookingRequestStatus.PENDING) {
                BookingStatusProgressStepper(status = booking.status, startDate = booking.startDate)
            }

            // Schedule & Formula Details Box
            Surface(
                color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
                shape = MaterialTheme.shapes.medium,
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(Spacing.md),
                    verticalArrangement = Arrangement.spacedBy(Spacing.sm)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column {
                            Text(appString(Res.string.formula_timing), style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Text(
                                text = localizedLabel(booking.formula.type.displayName),
                                style = MaterialTheme.typography.bodySmall,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                        }

                        // Duration and start follow the booking's own formula: hours / shifts / days for those rooms,
                        // months only for monthly ones (com.example.ui.util.BookingTiming).
                        Column(horizontalAlignment = Alignment.End) {
                            Text(appString(Res.string.duration_lease), style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Text(
                                text = com.example.ui.util.BookingTiming.duration(booking),
                                style = MaterialTheme.typography.bodySmall,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Text(
                                text = appString(Res.string.start_x, com.example.ui.util.BookingTiming.start(booking).ifEmpty { appString(Res.string.start_immediate) }),
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                    // One bullet per booked time (a multi-time request used to print as one run-on line).
                    BookingTimeBullets(booking)
                }
            }

            // The host changed a slot price on this booking (changeSlotPrice): show what it means here.
            if (booking.status == BookingRequestStatus.PENDING || booking.status == BookingRequestStatus.ACCEPTED) {
                booking.lastPriceChange?.let { PriceChangeNote(it, Modifier.fillMaxWidth()) }
            }

            // Total Commitment Row — payment itself is handled entirely outside the
            // app now (see the host's uploaded agreement, not an in-app payment flag,
            // for the record that a real deal was reached).
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(appString(Res.string.total_commitment), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(
                        text = appString(Res.string.x_usd_2, formatUsd(booking.totalAmountUsd)),
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.ExtraBold,
                        color = MaterialTheme.colorScheme.primary
                    )
                    com.example.ui.util.AttendeePricing.bookingSummary(booking)?.let { line ->
                        Text(line, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }

                if (booking.status == BookingRequestStatus.ACCEPTED) {
                    if (booking.agreementUrl != null) {
                        Surface(color = MaterialTheme.proColors.successContainer, shape = MaterialTheme.shapes.small) {
                            Text(
                                appString(Res.string.space_rules_on_file),
                                color = MaterialTheme.proColors.onSuccessContainer,
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }
                    } else {
                        Surface(color = MaterialTheme.colorScheme.surfaceVariant, shape = MaterialTheme.shapes.small) {
                            Text(
                                appString(Res.string.no_space_rules_or_access_guidance_provided),
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                style = MaterialTheme.typography.labelMedium,
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }
                    }
                }
            }

            // Mutual, independent "Mark as Paid" acknowledgment — record-keeping
            // only (rent settlement itself happens entirely outside the app).
            if (booking.status == BookingRequestStatus.ACCEPTED) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        if (booking.paymentAcknowledgedBySpecialist) {
                            Icon(Icons.Default.CheckCircle, contentDescription = null, tint = MaterialTheme.proColors.success, modifier = Modifier.size(14.dp))
                            Spacer(modifier = Modifier.width(Spacing.xs))
                        }
                        Text(
                            text = if (booking.paymentAcknowledgedBySpecialist) appString(Res.string.you_marked_this_paid) else appString(Res.string.not_marked_paid_yet),
                            style = MaterialTheme.typography.labelSmall,
                            color = if (booking.paymentAcknowledgedBySpecialist) MaterialTheme.proColors.success else MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    // Marked by mistake: the same place takes it back (owner, 2 Jan 2027).
                    TextButton(onClick = onMarkPaid) {
                        Text(sharedText(if (booking.paymentAcknowledgedBySpecialist) "undo" else "mark_as_paid"), style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                    }
                }
            }

            HorizontalDivider()

            // Interactive Actions Bar — Re-book and WhatsApp stay directly
            // tappable (the two most common actions); everything else (payment
            // reminders, agreement, Edit Booking, Cancel Request, Cancel Accepted Booking) collapses
            // into one "More" overflow menu so this row never grows past 3 controls
            // regardless of a booking's status.
            var showMoreMenu by remember { mutableStateOf(false) }
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(Spacing.sm),
                verticalAlignment = Alignment.CenterVertically
            ) {
                // Re-book / Extend Button (Prominent)
                if (canCreateBookings) Button(
                    onClick = onRebook,
                    shape = MaterialTheme.shapes.medium,
                    modifier = Modifier
                        .weight(1f)
                        .heightIn(min = 48.dp)
                        .testTag("rebook_button_${booking.id}"),
                    colors = ProHostButtonDefaults.buttonColors(
                        containerColor = MaterialTheme.colorScheme.primaryContainer,
                        contentColor = MaterialTheme.colorScheme.primary
                    )
                ) {
                    Icon(Icons.Default.Repeat, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(Spacing.sm))
                    Text(
                        text = if (booking.status == BookingRequestStatus.ACCEPTED) appString(Res.string.extend_re_book) else appString(Res.string.re_book_space),
                        fontWeight = FontWeight.Bold,
                        style = MaterialTheme.typography.labelMedium
                    )
                }

                // WhatsApp Host
                IconButton(
                    onClick = onContactWhatsApp,
                    modifier = Modifier
                        .size(40.dp)
                        .background(WhatsAppGreen.copy(alpha = 0.15f), MaterialTheme.shapes.medium)
                ) {
                    Icon(Icons.AutoMirrored.Filled.Chat, contentDescription = appString(Res.string.whatsapp_host), tint = WhatsAppDarkGreen, modifier = Modifier.size(18.dp))
                }

                val hasMoreActions = booking.status == BookingRequestStatus.ACCEPTED || booking.status == BookingRequestStatus.PENDING ||
                    onReportHost != null || onBlockHost != null
                if (hasMoreActions) {
                    Box {
                        IconButton(
                            onClick = { showMoreMenu = true },
                            modifier = Modifier
                                .size(40.dp)
                                .background(MaterialTheme.colorScheme.surfaceVariant, MaterialTheme.shapes.medium)
                        ) {
                            Icon(
                                Icons.Default.MoreVert,
                                contentDescription = appString(Res.string.more_actions),
                                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                        DropdownMenu(expanded = showMoreMenu, onDismissRequest = { showMoreMenu = false }) {
                            // An ended booking can't be edited, cancelled or reminded about any more.
                            if (booking.status == BookingRequestStatus.ACCEPTED && !com.example.ui.util.BookingTerms.hasEnded(booking)) {
                                // Due dates go to the user's own calendar app, which
                                // gives local reminders for each payment.
                                DropdownMenuItem(
                                    text = { Text(appString(Res.string.add_payment_reminders)) },
                                    leadingIcon = { Icon(Icons.Default.EventAvailable, contentDescription = null) },
                                    onClick = { showMoreMenu = false; onAddPaymentReminders() }
                                )
                                if (booking.agreementUrl != null) {
                                    DropdownMenuItem(
                                        text = { Text(appString(Res.string.view_space_rules_access)) },
                                        leadingIcon = { Icon(Icons.Default.Description, contentDescription = null) },
                                        onClick = { showMoreMenu = false; onViewAgreement() }
                                    )
                                }
                                // Edit Booking — submits a change for host approval;
                                // replaces this booking if/when accepted, distinct from
                                // Re-book/Extend (which creates an independent new lease).
                                if (canCreateBookings) DropdownMenuItem(
                                    text = { Text(appString(Res.string.edit_booking)) },
                                    leadingIcon = { Icon(Icons.Default.EditCalendar, contentDescription = null) },
                                    modifier = Modifier.testTag("edit_booking_button_${booking.id}"),
                                    onClick = { showMoreMenu = false; onEditBooking() }
                                )
                                // Cancel Accepted Booking (early termination)
                                DropdownMenuItem(
                                    text = { Text(appString(Res.string.cancel_booking), color = MaterialTheme.colorScheme.error) },
                                    leadingIcon = { Icon(Icons.Default.EventBusy, contentDescription = null, tint = MaterialTheme.colorScheme.error) },
                                    onClick = { showMoreMenu = false; onCancelAcceptedBooking() }
                                )
                            }
                            if (booking.status == BookingRequestStatus.PENDING) {
                                // Cancel Request — withdraws a not-yet-accepted request
                                DropdownMenuItem(
                                    text = { Text(appString(Res.string.cancel_request), color = MaterialTheme.colorScheme.error) },
                                    leadingIcon = { Icon(Icons.Default.Close, contentDescription = null, tint = MaterialTheme.colorScheme.error) },
                                    onClick = { showMoreMenu = false; onCancelRequest() }
                                )
                            }
                            if (onReportHost != null) DropdownMenuItem(
                                text = { Text(appString(Res.string.report_this_listing)) },
                                leadingIcon = { Icon(Icons.Default.Flag, contentDescription = null) },
                                onClick = { showMoreMenu = false; onReportHost() }
                            )
                            if (onBlockHost != null) DropdownMenuItem(
                                text = { Text(appString(Res.string.block_this_host)) },
                                leadingIcon = { Icon(Icons.Default.Block, contentDescription = null) },
                                onClick = { showMoreMenu = false; onBlockHost() }
                            )
                        }
                    }
                }
            }
        }
        }
    }
}

@Composable
fun BookingStatusProgressStepper(
    status: BookingRequestStatus,
    startDate: String = "",
    modifier: Modifier = Modifier
) {
    val steps = listOf("step_requested", "step_host_review", "step_confirmed", "step_access_active").map { sharedText(it) }
    // An accepted booking is only "Access Active" once its start date arrives.
    val hasStarted = remember(startDate) {
        // Started once the start date (midnight, local) is no later than now, i.e. the date is today or earlier; anything that is not a date counts as started.
        com.example.ui.util.BookingDates.hasStarted(startDate)
    }
    val currentStepIndex = when (status) {
        BookingRequestStatus.PENDING -> 1
        BookingRequestStatus.ACCEPTED -> if (hasStarted) 3 else 2
        BookingRequestStatus.CANCELLED, BookingRequestStatus.REJECTED -> 0
    }
    val active = status != BookingRequestStatus.CANCELLED && status != BookingRequestStatus.REJECTED

    Row(
        modifier = modifier.fillMaxWidth(),
        verticalAlignment = Alignment.Top
    ) {
        steps.forEachIndexed { index, stepName ->
            val isCompleted = active && index <= currentStepIndex
            val circleColor = if (isCompleted) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surfaceVariant
            val labelColor = if (isCompleted) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.6f)

            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier.weight(1f)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    // Left connector (skip for first step)
                    if (index > 0) {
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .height(2.dp)
                                .background(if (active && index <= currentStepIndex) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surfaceVariant)
                        )
                    }
                    Box(
                        modifier = Modifier
                            .size(20.dp)
                            .clip(CircleShape)
                            .background(circleColor),
                        contentAlignment = Alignment.Center
                    ) {
                        if (isCompleted) {
                            Icon(Icons.Default.Check, contentDescription = null, tint = MaterialTheme.colorScheme.onPrimary, modifier = Modifier.size(10.dp))
                        } else {
                            Text("${index + 1}", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, fontWeight = FontWeight.Bold)
                        }
                    }
                    // Right connector (skip for last step)
                    if (index < steps.lastIndex) {
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .height(2.dp)
                                .background(if (active && index < currentStepIndex) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surfaceVariant)
                        )
                    }
                }
                Spacer(Modifier.height(Spacing.xs))
                Text(
                    text = stepName,
                    style = MaterialTheme.typography.labelSmall,
                    color = labelColor,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    textAlign = androidx.compose.ui.text.style.TextAlign.Center
                )
            }
        }
    }
}

/** Each booked time of [booking] as a bullet row (dates and times, or the monthly term). */
@Composable
fun BookingTimeBullets(
    booking: BookingRequest,
    modifier: Modifier = Modifier,
    maxLines: Int = Int.MAX_VALUE,
) {
    val lines = remember(booking) { com.example.ui.util.BookingTiming.lines(booking) }
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(2.dp)) {
        lines.take(maxLines).forEach { line ->
            Row(verticalAlignment = Alignment.Top) {
                Text("•", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Bold)
                Spacer(modifier = Modifier.width(Spacing.sm))
                Text(line, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary)
            }
        }
        if (lines.size > maxLines) {
            Text(
                "+${lines.size - maxLines}",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(start = Spacing.lg)
            )
        }
    }
}
