package com.example.ui.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import com.example.data.model.BookingRequestStatus
import com.example.data.model.FacilityCatalog
import com.example.data.model.ListingStatus
import com.example.data.model.SpaceArchitectureSchema
import com.example.data.model.SpaceListing
import com.example.ui.util.ListingDivisions
import com.example.ui.util.SlotUsage
import com.example.ui.util.SpaceCalculationUtils
import com.example.ui.util.UiMessages
import com.example.ui.viewmodel.ListingCreateResult
import com.example.ui.viewmodel.ProHostViewModel
import com.example.ui.util.sharedText

/**
 * The one way a host edits a listing — the Create listing wizard in edit mode, opened from My Listings (Edit)
 * and from the Manage page. Saves straight to the listing (status kept) and passes the listing's live bookings so the
 * wizard never deletes or reshapes a division someone has booked. A booked division's price is read-only in the wizard and
 * changes only through Change price (the `changeSlotPrice` callable), which writes the listing while the wizard is open:
 * the save keeps those live prices (ListingDivisions.withLivePrices). A draft (a sales agent's, opened from the banner through
 * Manage) opens as a draft instead, with Publish: an edit keeps the status, so it could never go live from there.
 */
@Composable
fun EditListingDialog(space: SpaceListing, viewModel: ProHostViewModel, onDone: () -> Unit, onOpenSubscriptions: (() -> Unit)? = null) {
    // As it was opened: publishing flips the live status before the wizard closes, which must not swap the wizard for an edit.
    val openedAsDraft = rememberSaveable { space.status == ListingStatus.DRAFT }
    if (openedAsDraft) {
        DraftListingDialog(draft = space, viewModel = viewModel, onDone = onDone, onOpenSubscriptions = onOpenSubscriptions)
        return
    }
    val currentUser by viewModel.currentUser.collectAsState()
    val schema by viewModel.spaceArchitectureSchema.collectAsState()
    val topHashtags by viewModel.topHashtags.collectAsState()
    val allBookings by viewModel.bookingRequests.collectAsState()
    var showChangePrice by remember { mutableStateOf(false) }
    val opened = remember { space }
    LaunchedEffect(Unit) { viewModel.refreshTopHashtags() }
    CreateListingDialog(
        currentUser = currentUser,
        existingDraft = space,
        suggestedHashtags = topHashtags,
        availableFacilities = facilityNames(schema),
        spaceCategories = schema.spaceTypes,
        availableAmenities = schema.amenities.filter { it.isEnabled },
        attendeeTemplates = schema.attendeePackages.filter { it.isEnabled },
        activeBookings = activeBookingsFor(space.id, allBookings),
        onAddCustomSchemaItem = { category, name, scopedToIds -> viewModel.addUserSuggestedSchemaItem(category, name, scopedToIds) },
        onDismiss = onDone,
        onListingCreated = {},
        onChangeBookedPrice = { showChangePrice = true },
        onListingUpdated = { updated ->
            val checked = respectingBookings(updated, space.id, viewModel, opened)
            // No answer in time = no internet: the write is queued on the phone, so the wizard closes instead of waiting for ever.
            val success = viewModel.updateListingConfirmed(checked.listing)
            // A failed save keeps the edit open (the message shows over it), so the host's changes are not lost.
            if (success != false) onDone()
            UiMessages.show(
                when {
                    success == null -> sharedText("saved_will_send_when_online")
                    !success -> sharedText(viewModel.listingSaveFailureKey("failed_to_update_listing_please_try_again"))
                    checked.kept.isNotEmpty() -> sharedText("listing_saved_booked_slots_kept", checked.kept.joinToString(", "))
                    else -> sharedText("listing_updated_successfully")
                },
                long = success == null
            )
        }
    )
    if (showChangePrice) {
        ChangePriceSheet(viewModel = viewModel, onDismiss = { showChangePrice = false }, initialSpaceId = space.id)
    }
}

/**
 * The wizard for a listing that isn't published: a new one ([draft] null) or a draft being continued, from My Listings or the
 * Manage page. Publish checks the plan (ProHostViewModel.createNewSpaceListing); without one, or with the 1 listing plan full, the
 * work is kept as a draft and [onOpenSubscriptions] opens the plans. A draft can have bookings (the server moves a live listing
 * back to Draft when a plan shrinks), so it is protected like an edit.
 */
@Composable
fun DraftListingDialog(draft: SpaceListing?, viewModel: ProHostViewModel, onDone: () -> Unit, onOpenSubscriptions: (() -> Unit)? = null) {
    val currentUser by viewModel.currentUser.collectAsState()
    val schema by viewModel.spaceArchitectureSchema.collectAsState()
    val topHashtags by viewModel.topHashtags.collectAsState()
    val allBookings by viewModel.bookingRequests.collectAsState()
    val bookings = draft?.let { activeBookingsFor(it.id, allBookings) }.orEmpty()
    var showChangePrice by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { viewModel.refreshTopHashtags() }
    // A new place was started. A draft exists only once it has a name or an address; a host who leaves before that is known by this.
    var startNoted by rememberSaveable { mutableStateOf(false) }
    LaunchedEffect(Unit) { if (draft == null && !startNoted) { startNoted = true; viewModel.noteListingStarted() } }

    // Saves exactly what the host built as a Draft (the listing id Publish would have used) instead of losing the whole wizard,
    // then opens the plans: entitlements.ts publishes this same Draft the moment the payment settles (see
    // ProHostViewModel.pendingAutoPublishDraftId). Only once the save is confirmed: a failed one would leave nothing to publish.
    suspend fun keepAsDraftAndOpenPlans(listing: SpaceListing, savedKey: String) {
        val saved = viewModel.saveDraftConfirmed(listing.copy(status = ListingStatus.DRAFT))
        if (saved != false) onDone()
        UiMessages.show(
            sharedText(
                when (saved) {
                    null -> "saved_will_send_when_online"
                    true -> savedKey
                    false -> viewModel.listingSaveFailureKey("couldn_t_save_this_as_a_draft_check_your_c")
                }
            ),
            long = true
        )
        if (saved == true) {
            viewModel.setPendingAutoPublishDraft(listing.id)
            onOpenSubscriptions?.invoke()
        }
    }

    CreateListingDialog(
        currentUser = currentUser,
        existingDraft = draft,
        suggestedHashtags = topHashtags,
        availableFacilities = facilityNames(schema),
        spaceCategories = schema.spaceTypes,
        availableAmenities = schema.amenities.filter { it.isEnabled },
        attendeeTemplates = schema.attendeePackages.filter { it.isEnabled },
        activeBookings = bookings,
        onAddCustomSchemaItem = { category, name, scopedToIds -> viewModel.addUserSuggestedSchemaItem(category, name, scopedToIds) },
        onChangeBookedPrice = if (bookings.isEmpty()) null else { { showChangePrice = true } },
        onDismiss = onDone,
        onSaveDraft = { updated ->
            val saved = viewModel.saveDraftConfirmed(respectingBookings(updated, draft?.id, viewModel).listing)
            // A refused save keeps the wizard open, so nothing the host typed is lost.
            if (saved != false) onDone()
            UiMessages.show(
                sharedText(
                    when (saved) {
                        null -> "saved_will_send_when_online"
                        true -> "draft_saved_continue_it_anytime_from_my_li"
                        false -> viewModel.listingSaveFailureKey("couldn_t_save_this_draft_please_try_again")
                    }
                ),
                long = saved != true
            )
        },
        // Silent, unlike onSaveDraft above: never closes the wizard or shows a message, only keeps the work while the host types.
        onAutoSaveDraft = { updated ->
            viewModel.saveDraftConfirmed(respectingBookings(updated, draft?.id, viewModel).listing, autosave = true) == true
        },
        onListingCreated = { created ->
            val listing = respectingBookings(created, draft?.id, viewModel).listing
            when (viewModel.createListingConfirmed(listing)) {
                null -> {
                    onDone()
                    UiMessages.show(sharedText("saved_will_send_when_online"), long = true)
                }
                is ListingCreateResult.Success -> {
                    onDone()
                    UiMessages.show(sharedText("workspace_listing_published_successfully"))
                }
                is ListingCreateResult.NoActivePackage -> keepAsDraftAndOpenPlans(listing, "saved_as_a_draft_you_need_an_active_subscr")
                is ListingCreateResult.PlanLimitReached -> keepAsDraftAndOpenPlans(listing, "saved_as_draft_plan_publishes_one_listing")
                is ListingCreateResult.Refused -> UiMessages.show(sharedText("listing_save_refused"), long = true)
                is ListingCreateResult.Failed -> UiMessages.show(sharedText("couldn_t_publish_this_listing_check_your_c"), long = true)
            }
        }
    )
    if (showChangePrice && draft != null) {
        ChangePriceSheet(viewModel = viewModel, onDismiss = { showChangePrice = false }, initialSpaceId = draft.id)
    }
}

/** Falls back to the built-in names until the admin's schema has loaded, so the facility picker is never empty. */
@Composable
private fun facilityNames(schema: SpaceArchitectureSchema): List<String> = remember(schema) {
    schema.facilities.filter { it.isEnabled }.map { it.name }.ifEmpty { FacilityCatalog.standard }
}

/**
 * [updated] as it may be saved over the listing as it is now: live prices that Change price wrote while the wizard was open stay, and
 * a slot a pending or accepted booking still uses can't be switched off (put back, named in `kept`). [listingId] is null for a new
 * listing. [opened] is the listing when an edit opened; a draft passes none, because its own auto-saves change the live copy.
 */
private fun respectingBookings(
    updated: SpaceListing,
    listingId: String?,
    viewModel: ProHostViewModel,
    opened: SpaceListing? = null
): SlotUsage.Result {
    val live = viewModel.spaces.value.firstOrNull { it.id == listingId } ?: opened ?: return SlotUsage.Result(updated, emptyList())
    val bookings = viewModel.bookingRequests.value
    val lockedIds = activeBookingsFor(live.id, bookings)
        .map { it.subdivisionId?.takeIf { id -> id.isNotBlank() } ?: ListingDivisions.WHOLE_PLACE_ID }
        .toSet()
    return SlotUsage.keepUsedSlots(live, ListingDivisions.withLivePrices(updated, live, lockedIds, opened), bookings)
}

/** Pending and accepted bookings of a listing whose term hasn't ended — the ones a listing edit must not break. */
fun activeBookingsFor(spaceId: String, bookings: List<com.example.data.model.BookingRequest>) = bookings.filter {
    it.spaceId == spaceId &&
        (it.status == BookingRequestStatus.PENDING || it.status == BookingRequestStatus.ACCEPTED) &&
        !SpaceCalculationUtils.hasEnded(it)
}
