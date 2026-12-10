package com.example.ui.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import com.example.data.model.BookingRequestStatus
import com.example.data.model.FacilityCatalog
import com.example.data.model.SpaceListing
import com.example.ui.util.ListingDivisions
import com.example.ui.util.SlotUsage
import com.example.ui.util.SpaceCalculationUtils
import com.example.ui.util.UiMessages
import com.example.ui.viewmodel.ProHostViewModel
import kotlinx.coroutines.launch
import com.example.ui.util.sharedText

/**
 * The one way a host edits a published listing — the Create listing wizard in edit mode, opened from My Listings (Edit)
 * and from the Manage page. Saves straight to the listing (status kept) and passes the listing's live bookings so the
 * wizard never deletes or reshapes a division someone has booked. A booked division's price is read-only in the wizard and
 * changes only through Change price (the `changeSlotPrice` callable), which writes the listing while the wizard is open:
 * the save keeps those live prices (ListingDivisions.withLivePrices).
 */
@Composable
fun EditListingDialog(space: SpaceListing, viewModel: ProHostViewModel, onDone: () -> Unit) {
    val coroutineScope = rememberCoroutineScope()
    val currentUser by viewModel.currentUser.collectAsState()
    val schema by viewModel.spaceArchitectureSchema.collectAsState()
    val topHashtags by viewModel.topHashtags.collectAsState()
    val allBookings by viewModel.bookingRequests.collectAsState()
    val ownerSpaces by viewModel.ownerSpaces.collectAsState()
    var showChangePrice by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { viewModel.refreshTopHashtags() }
    val facilities = remember(schema) {
        schema.facilities.filter { it.isEnabled }.map { it.name }.ifEmpty { FacilityCatalog.standard }
    }
    CreateListingDialog(
        currentUser = currentUser,
        existingDraft = space,
        suggestedHashtags = topHashtags,
        availableFacilities = facilities,
        spaceCategories = schema.spaceTypes,
        availableAmenities = schema.amenities.filter { it.isEnabled },
        attendeeTemplates = schema.attendeePackages.filter { it.isEnabled },
        activeBookings = activeBookingsFor(space.id, allBookings),
        onAddCustomSchemaItem = { category, name, scopedToIds -> viewModel.addUserSuggestedSchemaItem(category, name, scopedToIds) },
        onDismiss = onDone,
        onListingCreated = {},
        onChangeBookedPrice = { showChangePrice = true },
        onListingUpdated = { updated ->
            coroutineScope.launch {
                // The listing as it is now (Change price may have written it while the wizard was open).
                val live = ownerSpaces.firstOrNull { it.id == space.id } ?: space
                val lockedIds = activeBookingsFor(space.id, allBookings)
                    .map { it.subdivisionId?.takeIf { id -> id.isNotBlank() } ?: ListingDivisions.WHOLE_PLACE_ID }
                    .toSet()
                val withLivePrices = ListingDivisions.withLivePrices(updated, live, lockedIds)
                // A slot a pending or accepted booking still uses can't be switched off: put such slots back before saving.
                val checked = SlotUsage.keepUsedSlots(live, withLivePrices, allBookings)
                val success = viewModel.updateOwnerListing(checked.listing)
                // A failed save keeps the edit open (the message shows over it), so the host's changes are not lost.
                if (success) onDone()
                UiMessages.show(
                    when {
                        !success -> sharedText("failed_to_update_listing_please_try_again")
                        checked.kept.isNotEmpty() -> sharedText("listing_saved_booked_slots_kept", checked.kept.joinToString(", "))
                        else -> sharedText("listing_updated_successfully")
                    }
                )
            }
        }
    )
    if (showChangePrice) {
        ChangePriceSheet(viewModel = viewModel, onDismiss = { showChangePrice = false }, initialSpaceId = space.id)
    }
}

/** Pending and accepted bookings of a listing whose term hasn't ended — the ones a listing edit must not break. */
fun activeBookingsFor(spaceId: String, bookings: List<com.example.data.model.BookingRequest>) = bookings.filter {
    it.spaceId == spaceId &&
        (it.status == BookingRequestStatus.PENDING || it.status == BookingRequestStatus.ACCEPTED) &&
        !SpaceCalculationUtils.hasEnded(it)
}
