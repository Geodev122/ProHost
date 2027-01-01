@file:OptIn(androidx.compose.foundation.layout.ExperimentalLayoutApi::class)

package com.example.ui.screens

import com.example.ui.util.timeRange
import com.example.ui.util.locationLine
import com.example.ui.util.localizedLabel
import com.example.ui.util.UiMessages
import com.example.util.AppSound
import com.example.util.SoundPlayer
import androidx.compose.foundation.Image
import androidx.compose.foundation.BorderStroke
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.*
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import com.example.ui.components.Button
import com.example.ui.components.ProHostButtonDefaults
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.example.data.model.*
import com.example.ui.components.*
import com.example.ui.theme.*
import com.example.ui.viewmodel.ListingCreateResult
import com.example.ui.viewmodel.ProHostViewModel
import kotlinx.coroutines.launch
import com.example.shared.resources.Res
import com.example.shared.resources.account_suspended_this_listing_is_hidden_f
import com.example.shared.resources.add_listing
import com.example.shared.resources.are_you_sure_you_want_to_permanently_remov
import com.example.shared.resources.cancel
import com.example.shared.resources.closed_xh
import com.example.shared.resources.continue_editing
import com.example.shared.resources.delete
import com.example.shared.resources.delete_draft
import com.example.shared.resources.delete_listing
import com.example.shared.resources.delete_listing_2
import com.example.shared.resources.details
import com.example.shared.resources.edit_listing
import com.example.shared.resources.manage
import com.example.shared.resources.my_listings_x
import com.example.shared.resources.no_listings_published
import com.example.shared.resources.no_package_or_subscription_applies_to_your
import com.example.shared.resources.open_xh
import com.example.shared.resources.owner_dashboard_banner
import com.example.shared.resources.pause_listing
import com.example.shared.resources.prohost_portal
import com.example.shared.resources.rented_xh
import com.example.shared.resources.resume_listing
import com.example.shared.resources.reverted_from_active
import com.example.shared.resources.tap_to_re_submit
import com.example.shared.resources.tap_to_submit_proof
import com.example.shared.resources.unlimited_listings_admin_access
import com.example.shared.resources.x_inquiries
import com.example.shared.resources.x_saved
import com.example.shared.resources.x_views
import com.example.shared.resources.you_don_t_have_any_workspace_listings_yet
import com.example.shared.resources.your_listings_availability
import com.example.ui.util.appString
import com.example.ui.util.sharedPlural
import com.example.ui.util.sharedText
import com.example.ui.util.AppImage
import com.example.ui.util.appPainter

@Composable
fun OwnerHubScreen(
    viewModel: ProHostViewModel,
    onSelectSpace: (SpaceListing) -> Unit,
    onManageSpace: (SpaceListing) -> Unit = onSelectSpace,
    onOpenSubscriptions: (() -> Unit)? = null
) {
    val isLoading by viewModel.isRestoringSession.collectAsState()
    val currentUser by viewModel.currentUser.collectAsState()
    val spaces by viewModel.spaces.collectAsState()
    val allBookingRequests by viewModel.bookingRequests.collectAsState()
    val architectureSchema by viewModel.spaceArchitectureSchema.collectAsState()
    val availableFacilities = remember(architectureSchema) {
        // Falls back to the old hardcoded catalog only if Firestore hasn't delivered
        // a real schema yet — never leaves the facility picker with zero options.
        architectureSchema.facilities.filter { it.isEnabled }.map { it.name }
            .ifEmpty { FacilityCatalog.standard }
    }

    // ownerId is the sole, authoritative match — a substring "ownerName contains
    // fullName" fallback used to sit here too, which is a real cross-tenant
    // privacy bug: any host whose name is a substring of another host's listed
    // owner name (e.g. "Sara" inside "Sara Khalil Clinic") would see that other
    // host's real listings merged into their own dashboard.
    val ownerSpaces = remember(spaces, currentUser) {
        val user = currentUser
        if (user != null) {
            spaces.filter { it.ownerId == user.id || user.role == UserRole.ADMIN }
                .sortedByDescending { it.createdAtMillis ?: 0L }
        } else {
            emptyList()
        }
    }

    var showCreateListingDialog by remember { mutableStateOf(false) }
    var editingSpace by remember { mutableStateOf<SpaceListing?>(null) }
    var deletingSpace by remember { mutableStateOf<SpaceListing?>(null) }
    var verifyingSpace by remember { mutableStateOf<SpaceListing?>(null) }
    var draftToEdit by remember { mutableStateOf<SpaceListing?>(null) }
    val coroutineScope = rememberCoroutineScope()


    // SO1: Branded chime when any owned listing transitions to ACTIVE (published).
    val prevSpaceStatuses = remember { mutableStateMapOf<String, ListingStatus>() }
    LaunchedEffect(ownerSpaces) {
        ownerSpaces.forEach { space ->
            val prev = prevSpaceStatuses[space.id]
            if (prev != null && prev != space.status && space.status == ListingStatus.ACTIVE) {
                SoundPlayer.require().play(AppSound.LISTING_PUBLISHED)
            }
            prevSpaceStatuses[space.id] = space.status
        }
    }

    // SO4: Branded ping when a new PENDING booking request arrives for this host.
    val prevPendingIds = remember { mutableSetOf<String>() }
    val pendingInitialized = remember { mutableStateOf(false) }
    LaunchedEffect(allBookingRequests) {
        val ownedIds = ownerSpaces.map { it.id }.toSet()
        val currentPending = allBookingRequests
            .filter { it.status == BookingRequestStatus.PENDING && ownedIds.contains(it.spaceId) }
            .map { it.id }.toSet()
        if (pendingInitialized.value && (currentPending - prevPendingIds).isNotEmpty()) {
            SoundPlayer.require().play(AppSound.BOOKING_REQUEST_IN)
        }
        prevPendingIds.clear()
        prevPendingIds.addAll(currentPending)
        pendingInitialized.value = true
    }

    if (isLoading) {
        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            CircularProgressIndicator()
        }
        return
    }

    val purchaseHost = rememberPurchaseHost()
    OwnerHubScreenContent(
        ownerSpaces = ownerSpaces,
        allBookingRequests = allBookingRequests,
        currentPlanId = currentUser?.ownerPackageId,
        ownerPackageExpiryMillis = currentUser?.ownerPackageExpiryMillis,
        planRenews = currentUser?.billingStatus != "CANCELED",
        // Admin's listing/booking capability is unconditional — never a purchased
        // package (see ProHostNavGraph excluding OwnerSubscriptions from Admin's
        // allowed tabs) — so the package/renewal banner never shows for Admin.
        isAdminUnlimited = currentUser?.role == UserRole.ADMIN,
        onSelectSpace = onSelectSpace,
        onManageSpace = onManageSpace,
        onOpenRenewal = {
            val expiry = currentUser?.ownerPackageExpiryMillis
            val planId = currentUser?.ownerPackageId
            if (expiry != null && expiry > com.example.util.nowMillis() && purchaseHost != null &&
                !com.example.data.billing.PlayCatalog.isForcedUpgrade(planId)
            ) {
                // A live subscription: the same route as Premium and Profile, to the store the plan was bought in.
                viewModel.platformBilling.openManageSubscriptions(
                    purchaseHost, com.example.data.billing.PlayCatalog.productOf(com.example.data.billing.PlayCatalog.tierOf(planId))
                )
            } else {
                // Expired, no subscription, or a plan given by ProHost (no store bills it): the Premium page.
                onOpenSubscriptions?.invoke()
            }
        },
        onOpenCreateListing = {
            viewModel.refreshTopHashtags()
            showCreateListingDialog = true
        },
        onOpenPackageSelection = { onOpenSubscriptions?.invoke() },
        onEditSpace = { space -> viewModel.refreshTopHashtags(); editingSpace = space },
        onDeleteSpace = { space -> deletingSpace = space },
        onOpenListingVerification = { space -> verifyingSpace = space },
        onContinueDraft = { space -> viewModel.refreshTopHashtags(); draftToEdit = space },
        onToggleListingStatus = { space ->
            val next = if (space.status == ListingStatus.PAUSED) ListingStatus.ACTIVE else ListingStatus.PAUSED
            viewModel.setListingStatus(space.id, next)
        }
    )

    // Get Listing Verified — optional, not part of the create/publish flow. See
    // ListingVerificationDialog.kt.
    verifyingSpace?.let { space ->
        ListingVerificationDialog(
            space = space,
            viewModel = viewModel,
            onDismiss = { verifyingSpace = null }
        )
    }

    // Used by the package-limit rejection branch below: save exactly what the host
    // built as a Draft (reusing the same listingId Publish would have used) instead
    // of losing the whole wizard, then send them straight to whatever purchase
    // unblocks it — entitlements.ts auto-publishes this same Draft the moment that
    // payment settles (see ProHostViewModel.pendingAutoPublishDraftId).
    // Only actually redirects/arms the correlation once the Draft save is confirmed
    // persisted — a failed save here would otherwise point the correlation at a
    // Draft that doesn't exist yet.
    suspend fun redirectBlockedListingToPayment(newListing: SpaceListing, successMessage: String, failureMessage: String) {
        val saved = viewModel.saveListingDraft(newListing.copy(status = ListingStatus.DRAFT))
        showCreateListingDialog = false
        draftToEdit = null
        UiMessages.show(if (saved) successMessage else failureMessage, long = true)
        if (saved) {
            viewModel.setPendingAutoPublishDraft(newListing.id)
            onOpenSubscriptions?.invoke()
        }
    }

    // Create Granular Space Listing Dialog — also reused for "Continue Editing" a
    // Draft (draftToEdit), since both are the same multi-step wizard pre-populated
    // from an existing SpaceListing or not.
    if (showCreateListingDialog || draftToEdit != null) {
        val draft = draftToEdit
        val topHashtags by viewModel.topHashtags.collectAsState()
        CreateListingDialog(
            currentUser = currentUser,
            existingDraft = draft,
            suggestedHashtags = topHashtags,
            availableFacilities = availableFacilities,
            spaceCategories = architectureSchema.spaceTypes,
            availableAmenities = architectureSchema.amenities.filter { it.isEnabled },
            attendeeTemplates = architectureSchema.attendeePackages.filter { it.isEnabled },
            onAddCustomSchemaItem = { category, name, scopedToIds -> viewModel.addUserSuggestedSchemaItem(category, name, scopedToIds) },
            onDismiss = { showCreateListingDialog = false; draftToEdit = null },
            onSaveDraft = { updatedDraft ->
                coroutineScope.launch {
                    val success = viewModel.saveListingDraft(updatedDraft)
                    showCreateListingDialog = false
                    draftToEdit = null
                    UiMessages.show(if (success) sharedText("draft_saved_continue_it_anytime_from_my_li") else sharedText("couldn_t_save_this_draft_please_try_again"),
                        long = false)
                }
            },
            // Silent — unlike onSaveDraft above, never closes the dialog or toasts;
            // just persists progress in the background while the host keeps typing.
            onAutoSaveDraft = { draft ->
                coroutineScope.launch { viewModel.saveListingDraft(draft, autosave = true) }
            },
            onListingCreated = { newListing ->
                coroutineScope.launch {
                    when (viewModel.createNewSpaceListing(newListing)) {
                        is ListingCreateResult.Success -> {
                            showCreateListingDialog = false
                            draftToEdit = null
                            UiMessages.show(sharedText("workspace_listing_published_successfully"))
                        }
                        is ListingCreateResult.NoActivePackage -> {
                            redirectBlockedListingToPayment(
                                newListing,
                                sharedText("saved_as_a_draft_you_need_an_active_subscr"),
                                sharedText("couldn_t_save_this_as_a_draft_check_your_c")
                            )
                        }
                        is ListingCreateResult.PlanLimitReached -> {
                            redirectBlockedListingToPayment(
                                newListing,
                                sharedText("saved_as_draft_plan_publishes_one_listing"),
                                sharedText("couldn_t_save_this_as_a_draft_check_your_c")
                            )
                        }
                        is ListingCreateResult.Failed -> {
                            UiMessages.show(sharedText("couldn_t_publish_this_listing_check_your_c"),
                                long = true)
                        }
                    }
                }
            }
        )
    }

    // Edit Listing Dialog — reuses the real wizard (photos, subdivisions, pricing
    // config, ownership doc, everything), the same "existingDraft + onListingUpdated"
    // admin-edit mode CreateListingDialog already supports for the Admin Console's
    // own Edit action (AdminConsoleScreen.kt). This replaces the bare six-field
    // OwnerEditListingDialog (title/district/street/floor/price/phone only) that
    // used to be a host's sole edit path once a listing was past Draft — subdivisions,
    // pricing strategies, photos, facilities, description, house rules, and equipment
    // were all simply unreachable on a host's own published listing.
    editingSpace?.let { space ->
        EditListingDialog(space = space, viewModel = viewModel, onDone = { editingSpace = null })
    }

    // Delete Listing Confirmation Dialog
    deletingSpace?.let { space ->
        OwnerDeleteListingDialog(
            listing = space,
            onDismiss = { deletingSpace = null },
            onConfirm = {
                coroutineScope.launch {
                    val success = viewModel.deleteOwnerListing(space.id)
                    deletingSpace = null
                    UiMessages.show(if (success) sharedText("listing_removed") else sharedText("failed_to_remove_listing_please_try_again"),
                        long = false)
                }
            }
        )
    }
}

@Composable
private fun OwnerDeleteListingDialog(
    listing: SpaceListing,
    onDismiss: () -> Unit,
    onConfirm: () -> Unit
) {
    ProHostDialog(
        onDismissRequest = onDismiss,
        icon = { Icon(Icons.Default.Warning, contentDescription = null, tint = MaterialTheme.colorScheme.error) },
        title = { Text(appString(Res.string.delete_listing)) },
        text = {
            Text(appString(Res.string.are_you_sure_you_want_to_permanently_remov, listing.title))
        },
        confirmButton = {
            CustomButton(
                text = appString(Res.string.delete),
                onClick = onConfirm,
                variant = CustomButtonVariant.DANGER,
                icon = Icons.Default.DeleteForever,
                compact = true
            )
        },
        dismissButton = {
            CustomButton(
                text = appString(Res.string.cancel),
                onClick = onDismiss,
                variant = CustomButtonVariant.OUTLINED,
                compact = true
            )
        }
    )
}

@Composable
fun OwnerHubScreenContent(
    ownerSpaces: List<SpaceListing>,
    allBookingRequests: List<BookingRequest>,
    /** ownerPackageId: a Google Play base plan or an admin forced upgrade; null = none. */
    currentPlanId: String?,
    ownerPackageExpiryMillis: Long?,
    onSelectSpace: (SpaceListing) -> Unit,
    onManageSpace: (SpaceListing) -> Unit = onSelectSpace,
    onOpenRenewal: () -> Unit,
    onOpenCreateListing: () -> Unit,
    onOpenPackageSelection: () -> Unit,
    isAdminUnlimited: Boolean = false,
    onEditSpace: (SpaceListing) -> Unit = {},
    onDeleteSpace: (SpaceListing) -> Unit = {},
    onOpenListingVerification: (SpaceListing) -> Unit = {},
    onContinueDraft: (SpaceListing) -> Unit = {},
    onToggleListingStatus: (SpaceListing) -> Unit = {},
    /** False once the subscription is cancelled: the plan then ends on its date instead of renewing. */
    planRenews: Boolean = true,
    modifier: Modifier = Modifier
) {
    val hubHaptic = LocalHapticFeedback.current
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
        // Top Space Owner Subscription & Entitlement Banner
        item {
            Card(
                modifier = Modifier
                    .fillMaxWidth()
                    .shadow(4.dp, MaterialTheme.shapes.extraLarge),
                shape = MaterialTheme.shapes.extraLarge,
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
            ) {
                Box(
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Image(
                        painter = appPainter(AppImage.OWNER_HERO),
                        contentDescription = appString(Res.string.owner_dashboard_banner),
                        modifier = Modifier.matchParentSize(),
                        contentScale = ContentScale.Crop
                    )
                    Box(
                        modifier = Modifier
                            .matchParentSize()
                            .background(
                                Brush.horizontalGradient(
                                    colors = listOf(
                                        MaterialTheme.proColors.brandHeaderStart.copy(alpha = 0.92f),
                                        MaterialTheme.proColors.brandHeaderEnd.copy(alpha = 0.88f)
                                    )
                                )
                            )
                    )
                    Column(
                        modifier = Modifier.padding(20.dp),
                        verticalArrangement = Arrangement.spacedBy(Spacing.md)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Surface(
                                color = MaterialTheme.proColors.onBrandHeader.copy(alpha = 0.2f),
                                shape = MaterialTheme.shapes.small
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = Spacing.sm, vertical = Spacing.xs),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Icon(Icons.Default.Verified, contentDescription = null, tint = MaterialTheme.proColors.onBrandHeader, modifier = Modifier.size(14.dp))
                                    Spacer(modifier = Modifier.width(Spacing.xs))
                                    Text(appString(Res.string.prohost_portal), color = MaterialTheme.proColors.onBrandHeader, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                                }
                            }

                            if (!isAdminUnlimited) {
                                Surface(
                                    color = MaterialTheme.colorScheme.secondary,
                                    shape = MaterialTheme.shapes.small
                                ) {
                                    Text(
                                        text = if (currentPlanId == null) {
                                            sharedText("no_active_package")
                                        } else {
                                            localizedLabel(com.example.data.billing.PlayCatalog.planBadge(currentPlanId))
                                        },
                                        color = MaterialTheme.colorScheme.onSecondary,
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = FontWeight.ExtraBold,
                                        modifier = Modifier.padding(horizontal = Spacing.sm, vertical = Spacing.xs)
                                    )
                                }
                            }
                        }

                        if (isAdminUnlimited) {
                            Text(
                                text = appString(Res.string.unlimited_listings_admin_access),
                                style = MaterialTheme.typography.titleLarge,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.proColors.onBrandHeader
                            )
                            Text(
                                text = appString(Res.string.no_package_or_subscription_applies_to_your),
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.proColors.onBrandHeader.copy(alpha = 0.8f),
                                lineHeight = 16.sp
                            )
                        } else {
                            val daysRemaining = ownerPackageExpiryMillis?.let {
                                ((it - com.example.util.nowMillis()) / (24L * 60 * 60 * 1000)).coerceAtLeast(0)
                            }
                            Text(
                                text = if (currentPlanId == null) {
                                    sharedText("no_active_package")
                                } else if (com.example.data.billing.PlayCatalog.isLifetimeExpiry(ownerPackageExpiryMillis)) {
                                    sharedText("x_never_expires", localizedLabel(com.example.data.billing.PlayCatalog.planLabel(currentPlanId)))
                                } else if (daysRemaining != null) {
                                    com.example.ui.util.sharedPlural(
                                        if (planRenews) "plan_x_renews_in_days" else "plan_x_ends_in_days", daysRemaining.toInt(),
                                        localizedLabel(com.example.data.billing.PlayCatalog.planLabel(currentPlanId)), daysRemaining.toInt()
                                    )
                                } else {
                                    localizedLabel(com.example.data.billing.PlayCatalog.planLabel(currentPlanId))
                                },
                                style = MaterialTheme.typography.titleLarge,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.proColors.onBrandHeader
                            )
                            Text(
                                text = if (currentPlanId == null) {
                                    sharedText("choose_a_package_to_start_publishing_works")
                                } else {
                                    sharedText("list_your_space_set_subdivisions_choose_re")
                                },
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.proColors.onBrandHeader.copy(alpha = 0.8f),
                                lineHeight = 16.sp
                            )

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(Spacing.md),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                val isActiveSubscription = ownerPackageExpiryMillis != null && ownerPackageExpiryMillis > com.example.util.nowMillis()
                                Button(
                                    onClick = if (currentPlanId == null) onOpenPackageSelection else onOpenRenewal,
                                    modifier = Modifier.weight(1f),
                                    shape = MaterialTheme.shapes.medium,
                                    colors = ProHostButtonDefaults.buttonColors(
                                        containerColor = MaterialTheme.colorScheme.secondary,
                                        contentColor = MaterialTheme.colorScheme.onSecondary
                                    )
                                ) {
                                    Icon(
                                        when {
                                            currentPlanId == null -> Icons.Default.WorkspacePremium
                                            isActiveSubscription -> Icons.Default.Settings
                                            else -> Icons.Default.Refresh
                                        },
                                        contentDescription = null,
                                        tint = MaterialTheme.colorScheme.onSecondary,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Spacer(modifier = Modifier.width(Spacing.sm))
                                    Text(
                                        when {
                                            currentPlanId == null -> sharedText("choose_plan")
                                            isActiveSubscription -> sharedText("manage")
                                            else -> sharedText("renew")
                                        },
                                        color = MaterialTheme.colorScheme.onSecondary,
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = FontWeight.Bold
                                    )
                                }

                                val activeCount = ownerSpaces.count { it.status == ListingStatus.ACTIVE }
                                val limitText = sharedText("x_active", activeCount)
                                Surface(
                                    color = MaterialTheme.proColors.onBrandHeader.copy(alpha = 0.2f),
                                    shape = MaterialTheme.shapes.medium,
                                    modifier = Modifier.weight(1f).heightIn(min = 40.dp)
                                ) {
                                    Box(contentAlignment = Alignment.Center, modifier = Modifier.fillMaxSize()) {
                                        Text(
                                            text = limitText,
                                            style = MaterialTheme.typography.labelSmall,
                                            fontWeight = FontWeight.Bold,
                                            color = MaterialTheme.proColors.onBrandHeader
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // Section Title: Owner's Workspace Listings
        item {
            ProSectionHeader(
                title = appString(Res.string.my_listings_x, ownerSpaces.size),
                subtitle = appString(Res.string.your_listings_availability),
                icon = Icons.Default.HomeWork
            )
        }

        if (ownerSpaces.isEmpty()) {
            item {
                ProEmptyState(
                    title = appString(Res.string.no_listings_published),
                    description = appString(Res.string.you_don_t_have_any_workspace_listings_yet),
                    icon = Icons.Default.HomeWork
                )
            }
        } else {
            // Listings List
            items(ownerSpaces, key = { it.id }) { space ->
                // Utilisation counts only bookings still running — a finished term frees its hours.
                val spaceAcceptedBookings = allBookingRequests.filter {
                    it.spaceId == space.id && it.status == BookingRequestStatus.ACCEPTED &&
                        !com.example.ui.util.SpaceCalculationUtils.hasEnded(it)
                }
                // The hours really booked in the coming 7 days (a stored request always says 30 a week).
                val rentedH = com.example.ui.util.HostStats.rentedHoursNextWeek(spaceAcceptedBookings, space.schedule)
                val blackoutH = space.schedule.blackoutSlots.sumOf { slot ->
                    val start = slot.startTime.substringBefore(":").toIntOrNull() ?: 18
                    val end = slot.endTime.substringBefore(":").toIntOrNull() ?: 22
                    (end - start).coerceAtLeast(0)
                }
                val totalOperatingDays = space.schedule.operatingDays.size
                val dailyH = (space.schedule.closingHour.substringBefore(":").toIntOrNull() ?: 20) -
                    (space.schedule.openingHour.substringBefore(":").toIntOrNull() ?: 8)
                val totalH = dailyH * totalOperatingDays
                val openH = (totalH - rentedH - blackoutH).coerceAtLeast(0)

                val statusAccent = when (space.status) {
                    ListingStatus.ACTIVE -> MaterialTheme.proColors.success
                    ListingStatus.DRAFT -> MaterialTheme.colorScheme.onSurfaceVariant
                    ListingStatus.PAUSED -> MaterialTheme.proColors.warning
                }
                ProSurfaceCard(contentPadding = PaddingValues(0.dp)) {
                    Row(modifier = Modifier.fillMaxWidth()) {
                        Box(
                            modifier = Modifier
                                .width(4.dp)
                                .fillMaxHeight()
                                .background(statusAccent, RoundedCornerShape(topStart = 18.dp, bottomStart = 18.dp))
                        )
                        Column(
                            modifier = Modifier.weight(1f).padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(Spacing.md)
                        ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            when (space.status) {
                                ListingStatus.ACTIVE -> ProStatusBadge(ProBadgeType.CUSTOM_SUCCESS, customText = sharedText("available"))
                                ListingStatus.DRAFT -> ProStatusBadge(ProBadgeType.CUSTOM_INFO, customText = sharedText("draft"))
                                ListingStatus.PAUSED -> ProStatusBadge(ProBadgeType.CUSTOM_WARNING, customText = sharedText("paused"))
                            }

                            val lowestPrice = com.example.ui.util.SpaceCalculationUtils.findLowestConfiguredPrice(space)
                            ProCurrencyTag(rateUsd = lowestPrice.amount, unitLabel = lowestPrice.unitLabel)
                        }

                        Column {
                            Text(
                                text = space.title,
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Text(
                                text = space.locationLine(),
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }

                        // The host's own lifecycle status — Active listings show no extra
                        // badge here (the subscription badge above already covers that
                        // case); Draft and Paused are the two states worth calling out.
                        if (space.status != ListingStatus.ACTIVE) {
                            Surface(
                                color = if (space.status == ListingStatus.DRAFT) MaterialTheme.colorScheme.surfaceVariant else MaterialTheme.proColors.warningContainer,
                                shape = MaterialTheme.shapes.small,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Icon(
                                        if (space.status == ListingStatus.DRAFT) Icons.Default.EditNote else Icons.Default.PauseCircle,
                                        contentDescription = null,
                                        tint = if (space.status == ListingStatus.DRAFT) {
                                            MaterialTheme.colorScheme.onSurfaceVariant
                                        } else {
                                            MaterialTheme.proColors.onWarningContainer
                                        },
                                        modifier = Modifier.size(14.dp)
                                    )
                                    Spacer(modifier = Modifier.width(Spacing.sm))
                                    Column {
                                        Text(
                                            text = if (space.status == ListingStatus.DRAFT) {
                                                sharedText("draft_not_published_yet")
                                            } else {
                                                sharedText("paused_hidden_from_discovery")
                                            },
                                            style = MaterialTheme.typography.labelSmall,
                                            fontWeight = FontWeight.SemiBold,
                                            color = if (space.status == ListingStatus.DRAFT) {
                                                MaterialTheme.colorScheme.onSurfaceVariant
                                            } else {
                                                MaterialTheme.proColors.onWarningContainer
                                            }
                                        )
                                        // Set only when the server moved this back to Draft on its
                                        // own (onWorkspaceListingPublishValidation) — e.g. it was
                                        // auto-published after payment but never actually had real
                                        // pricing configured. Cleared automatically the next time
                                        // this listing is saved.
                                        if (space.status == ListingStatus.DRAFT && space.publishBlockedReasons.isNotEmpty()) {
                                            Text(
                                                text = appString(Res.string.reverted_from_active) + space.publishBlockedReasons.joinToString(" "),
                                                style = MaterialTheme.typography.labelSmall,
                                                color = MaterialTheme.colorScheme.error
                                            )
                                        }
                                    }
                                }
                            }
                        }

                        // Listing Verified is genuinely earned now — see
                        // SpaceListing.isVerified's doc comment — so this is either a
                        // static confirmation or a tappable entry point, never a badge
                        // shown unconditionally.
                        val verificationPending = !space.isVerified && !space.verificationDocUrl.isNullOrBlank()
                        Surface(
                            color = when {
                                space.isVerified -> MaterialTheme.proColors.successContainer
                                verificationPending -> MaterialTheme.colorScheme.secondaryContainer.copy(alpha = 0.6f)
                                else -> MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.6f)
                            },
                            shape = MaterialTheme.shapes.small,
                            border = if (space.isVerified) null else BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.5f)),
                            modifier = Modifier
                                .fillMaxWidth()
                                // Still tappable while pending, in case the host wants to
                                // re-submit a better document before Admin reviews it.
                                .let { if (space.isVerified) it else it.clickable { onOpenListingVerification(space) } }
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(Spacing.sm)
                                ) {
                                    Icon(
                                        when {
                                            space.isVerified -> Icons.Default.Verified
                                            verificationPending -> Icons.Default.HourglassTop
                                            else -> Icons.Default.VerifiedUser
                                        },
                                        contentDescription = null,
                                        tint = if (space.isVerified) MaterialTheme.proColors.success else MaterialTheme.colorScheme.primary,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Text(
                                        text = when {
                                            space.isVerified -> sharedText("verified_listing")
                                            verificationPending -> sharedText("pending_admin_review")
                                            else -> sharedText("earn_verified_badge")
                                        },
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = FontWeight.Bold,
                                        color = if (space.isVerified) MaterialTheme.proColors.onSuccessContainer else MaterialTheme.colorScheme.onPrimaryContainer
                                    )
                                }
                                if (!space.isVerified) {
                                    Text(
                                        text = if (verificationPending) appString(Res.string.tap_to_re_submit) else appString(Res.string.tap_to_submit_proof),
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = FontWeight.SemiBold,
                                        color = MaterialTheme.colorScheme.primary
                                    )
                                }
                            }
                        }

                        if (space.isOwnerSuspended) {
                            Surface(
                                color = MaterialTheme.colorScheme.errorContainer,
                                shape = MaterialTheme.shapes.small,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(
                                    text = appString(Res.string.account_suspended_this_listing_is_hidden_f),
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.onErrorContainer,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                                )
                            }
                        }

                        // Smart Availability summary badges — 2 rows of 2 so the 4
                        // values wrap instead of squeezing into one line.
                        Surface(
                            color = MaterialTheme.colorScheme.surfaceVariant,
                            shape = MaterialTheme.shapes.small,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 10.dp, vertical = 8.dp),
                                verticalArrangement = Arrangement.spacedBy(Spacing.xs)
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                                        Icon(
                                            Icons.Default.Schedule,
                                            contentDescription = null,
                                            modifier = Modifier.size(12.dp),
                                            tint = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                        Text(timeRange(space.schedule.openingHour, space.schedule.closingHour, "-"), style = MaterialTheme.typography.labelSmall)
                                    }
                                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                                        Icon(
                                            Icons.Default.Lock,
                                            contentDescription = null,
                                            modifier = Modifier.size(12.dp),
                                            tint = MaterialTheme.colorScheme.primary
                                        )
                                        Text(
                                            appString(Res.string.rented_xh, rentedH),
                                            style = MaterialTheme.typography.labelSmall,
                                            fontWeight = FontWeight.Bold,
                                            color = MaterialTheme.colorScheme.primary
                                        )
                                    }
                                }
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                                        Icon(Icons.Default.Block, contentDescription = null, modifier = Modifier.size(12.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                                        Text(appString(Res.string.closed_xh, blackoutH), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    }
                                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                                        Box(modifier = Modifier.size(8.dp).background(MaterialTheme.proColors.success, CircleShape))
                                        Text(
                                            appString(Res.string.open_xh, openH),
                                            style = MaterialTheme.typography.labelSmall,
                                            fontWeight = FontWeight.Bold,
                                            color = MaterialTheme.proColors.success
                                        )
                                    }
                                }
                            }
                        }

                        // Engagement metrics snapshot
                        FlowRow(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(Spacing.sm),
                            verticalArrangement = Arrangement.spacedBy(Spacing.xs)
                        ) {
                            Surface(
                                color = MaterialTheme.colorScheme.surfaceVariant,
                                shape = MaterialTheme.shapes.small
                            ) {
                                Row(
                                    modifier = Modifier.padding(Spacing.sm),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Icon(
                                        Icons.Default.RemoveRedEye,
                                        contentDescription = null,
                                        modifier = Modifier.size(14.dp),
                                        tint = MaterialTheme.colorScheme.primary
                                    )
                                    Spacer(modifier = Modifier.width(Spacing.sm))
                                    Text(appString(Res.string.x_views, space.avatarEngagementViews), style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.SemiBold)
                                }
                            }

                            Surface(
                                color = MaterialTheme.colorScheme.surfaceVariant,
                                shape = MaterialTheme.shapes.small
                            ) {
                                Row(
                                    modifier = Modifier.padding(Spacing.sm),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Icon(Icons.AutoMirrored.Filled.Chat, contentDescription = null, modifier = Modifier.size(14.dp), tint = WhatsAppGreen)
                                    Spacer(modifier = Modifier.width(Spacing.sm))
                                    Text(
                                        appString(Res.string.x_inquiries, space.avatarInquiryClicks),
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                }
                            }

                            // People who have it saved now (server count, the owner's own save excluded).
                            Surface(
                                color = MaterialTheme.colorScheme.surfaceVariant,
                                shape = MaterialTheme.shapes.small
                            ) {
                                Row(
                                    modifier = Modifier.padding(Spacing.sm),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Icon(Icons.Default.Favorite, contentDescription = null, modifier = Modifier.size(14.dp), tint = MaterialTheme.colorScheme.error)
                                    Spacer(modifier = Modifier.width(Spacing.sm))
                                    Text(
                                        appString(Res.string.x_saved, space.favoriteCount),
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = FontWeight.SemiBold,
                                        maxLines = 1
                                    )
                                }
                            }
                        }

                        // Action buttons — a Draft has no live schedule to manage yet, so
                        // its row leads with "Continue Editing" (the same wizard, pre-
                        // populated) instead of Availability/Edit.
                        if (space.status == ListingStatus.DRAFT) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(Spacing.sm)
                            ) {
                                CustomButton(
                                    text = appString(Res.string.details),
                                    onClick = { onSelectSpace(space) },
                                    variant = CustomButtonVariant.OUTLINED,
                                    icon = Icons.Default.Info,
                                    compact = true,
                                    modifier = Modifier.weight(1f)
                                )

                                CustomButton(
                                    text = appString(Res.string.continue_editing),
                                    onClick = { onContinueDraft(space) },
                                    variant = CustomButtonVariant.PRIMARY,
                                    icon = Icons.Default.EditNote,
                                    compact = true,
                                    modifier = Modifier.weight(1.5f)
                                )

                                IconButton(
                                    onClick = { onDeleteSpace(space) },
                                    modifier = Modifier.weight(0.6f)
                                ) {
                                    Icon(Icons.Default.DeleteOutline, contentDescription = appString(Res.string.delete_draft), tint = MaterialTheme.colorScheme.error)
                                }
                            }
                        } else {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(Spacing.sm)
                            ) {
                                // Manage Button — opens the real performance + availability
                                // page (ManageListingScreen) for this listing: per-division
                                // occupancy, this-month-vs-last-month yield, and a calendar-
                                // style availability table, replacing the old read-only
                                // "Details" entry point.
                                CustomButton(
                                    text = appString(Res.string.manage),
                                    onClick = { onManageSpace(space) },
                                    variant = CustomButtonVariant.PRIMARY,
                                    icon = Icons.Default.Dashboard,
                                    compact = true,
                                    modifier = Modifier.weight(1.6f)
                                )

                                // Edit Listing Button — the sole entry point into the wizard
                                // for an already-published listing now (item 1): availability
                                // (operating hours/days, blackout slots, rental formulas,
                                // subdivisions) is entirely configured here, so there's no
                                // separate "Availability" control anymore. Icon-only, matching
                                // the Pause/Resume and Delete controls beside it.
                                IconButton(
                                    onClick = { onEditSpace(space) },
                                    modifier = Modifier.weight(0.6f)
                                ) {
                                    Icon(Icons.Default.Edit, contentDescription = appString(Res.string.edit_listing), tint = MaterialTheme.colorScheme.primary)
                                }

                                // Pause/Resume Button — the host's own lifecycle control,
                                // distinct from isActiveSubscription (billing), which the
                                // host doesn't control directly.
                                IconButton(
                                    onClick = { onToggleListingStatus(space) },
                                    modifier = Modifier.weight(0.6f)
                                ) {
                                    Icon(
                                        if (space.status == ListingStatus.PAUSED) Icons.Default.PlayCircle else Icons.Default.PauseCircle,
                                        contentDescription = if (space.status == ListingStatus.PAUSED) appString(Res.string.resume_listing) else appString(Res.string.pause_listing),
                                        tint = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }

                                // Delete Listing Button — weighted like the other controls
                                // so they all divide the row's width predictably instead of
                                // this one's intrinsic size squeezing the rest.
                                IconButton(
                                    onClick = { onDeleteSpace(space) },
                                    modifier = Modifier.weight(0.6f)
                                ) {
                                    Icon(Icons.Default.DeleteOutline, contentDescription = appString(Res.string.delete_listing_2), tint = MaterialTheme.colorScheme.error)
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
        FloatingActionButton(
            onClick = {
                hubHaptic.performHapticFeedback(HapticFeedbackType.LongPress)
                onOpenCreateListing()
            },
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .padding(bottom = 72.dp, end = 16.dp),
            containerColor = MaterialTheme.colorScheme.secondary,
            contentColor = MaterialTheme.colorScheme.onSecondary
        ) {
            Box(contentAlignment = Alignment.Center) {
                Image(
                    painter = appPainter(AppImage.CHECKMARK_LOGO),
                    contentDescription = appString(Res.string.add_listing),
                    modifier = Modifier.size(26.dp),
                    colorFilter = ColorFilter.tint(MaterialTheme.colorScheme.onSecondary)
                )
                Box(
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .offset(x = 6.dp, y = (-6).dp)
                        .size(14.dp)
                        .background(MaterialTheme.colorScheme.onSecondary, CircleShape),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        Icons.Default.Add,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.secondary,
                        modifier = Modifier.size(10.dp)
                    )
                }
            }
        }
}
}
