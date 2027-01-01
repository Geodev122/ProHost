package com.example.ui.components

import com.example.ui.util.localizedLabel
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.*
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.Saver
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import com.example.data.model.*
import com.example.ui.theme.Spacing
import com.example.ui.theme.proColors
import com.example.ui.util.AttendeePricing
import com.example.ui.util.Bookability
import com.example.ui.util.FloorInfo
import com.example.ui.util.IsoDate
import com.example.ui.util.ListingBuilder
import com.example.ui.util.chipDays
import com.example.shared.resources.uploading
import com.example.ui.util.ListingDefaults
import com.example.ui.util.ListingDivisions
import com.example.ui.util.ListingForm
import com.example.ui.util.OpenTimes
import com.example.ui.util.PinAddress
import com.example.ui.util.QuickPrice
import com.example.ui.util.RentMode
import com.example.ui.util.UiMessages
import com.example.util.GeoPoint
import com.example.util.GeoPointSaver
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.debounce
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import com.example.shared.resources.Res
import com.example.shared.resources.about_the_space
import com.example.shared.resources.add
import com.example.shared.resources.add_new
import com.example.shared.resources.add_new_to_master_list
import com.example.shared.resources.back
import com.example.shared.resources.booking_requests_whatsapp_x
import com.example.shared.resources.change
import com.example.shared.resources.change_price
import com.example.shared.resources.city
import com.example.shared.resources.close
import com.example.shared.resources.closed_dates
import com.example.shared.resources.closed_dates_count
import com.example.shared.resources.closed_dates_hint
import com.example.shared.resources.closed_dates_none
import com.example.shared.resources.continue_draft_listing
import com.example.shared.resources.country
import com.example.shared.resources.create_listing
import com.example.shared.resources.decrease_floor
import com.example.shared.resources.description_x_100
import com.example.shared.resources.discard
import com.example.shared.resources.discard_changes_body
import com.example.shared.resources.discard_changes_title
import com.example.shared.resources.discipline
import com.example.shared.resources.max_capacity
import com.example.shared.resources.max_capacity_hint
import com.example.shared.resources.publish_needs_capacity
import com.example.shared.resources.publish_needs_capacity_of
import com.example.shared.resources.division_how_rented
import com.example.shared.resources.division_how_rented_hint
import com.example.shared.resources.division_photos_hint
import com.example.shared.resources.done
import com.example.shared.resources.draft_auto_saved
import com.example.shared.resources.edit_address
import com.example.shared.resources.edit_listing_title
import com.example.shared.resources.end_hour_after_start
import com.example.shared.resources.facility_operating_hours_days
import com.example.shared.resources.floor
import com.example.shared.resources.floor_x
import com.example.shared.resources.food_allowed
import com.example.shared.resources.ground_floor
import com.example.shared.resources.increase_floor
import com.example.shared.resources.location
import com.example.shared.resources.more_details
import com.example.shared.resources.more_details_hint
import com.example.shared.resources.n_dates
import com.example.shared.resources.next
import com.example.shared.resources.off_hours_access
import com.example.shared.resources.one_or_two_lines_a_specialist_sees_before
import com.example.shared.resources.pets_allowed
import com.example.shared.resources.pin_drag_hint
import com.example.shared.resources.premises_rules_and_policy
import com.example.shared.resources.price_locked_booked
import com.example.shared.resources.publish_listing
import com.example.shared.resources.publish_needs_division
import com.example.shared.resources.publish_needs_photo
import com.example.shared.resources.publish_needs_pin
import com.example.shared.resources.publish_needs_price
import com.example.shared.resources.remove
import com.example.shared.resources.rent_how_title
import com.example.shared.resources.rent_in_divisions
import com.example.shared.resources.rent_in_divisions_hint
import com.example.shared.resources.rent_whole_place
import com.example.shared.resources.rent_whole_place_hint
import com.example.shared.resources.room_photos
import com.example.shared.resources.save
import com.example.shared.resources.save_apply_x_selected
import com.example.shared.resources.save_changes
import com.example.shared.resources.save_draft_short
import com.example.shared.resources.search_facilities
import com.example.shared.resources.see_more
import com.example.shared.resources.select_shared_essential_facilities
import com.example.shared.resources.shared_essential_facilities
import com.example.shared.resources.sign_in_required
import com.example.shared.resources.smoking_allowed
import com.example.shared.resources.space_category
import com.example.shared.resources.space_name
import com.example.shared.resources.space_name_placeholder
import com.example.shared.resources.step1_needs_name
import com.example.shared.resources.step1_needs_pin
import com.example.shared.resources.street_address_building_name
import com.example.shared.resources.switch_to_whole_body
import com.example.shared.resources.switch_to_whole_confirm
import com.example.shared.resources.switch_to_whole_title
import com.example.shared.resources.target_disciplines
import com.example.shared.resources.whatsapp_number_for_booking_requests
import com.example.shared.resources.wizard_step_availability
import com.example.shared.resources.wizard_step_place
import com.example.shared.resources.wizard_step_x_of_x
import com.example.shared.resources.your_account_couldn_t_be_loaded_please_sig
import com.example.ui.util.appPlural
import com.example.ui.util.appString
import com.example.ui.util.sharedText

// Savers for rememberSaveable: process death mid-wizard would otherwise lose the work typed in the last few seconds
// (the debounced 3 s draft auto-save covers anything older).
private val CategoryEnumSaver = Saver<SpaceType, String>(
    save = { it.name },
    restore = { runCatching { SpaceType.valueOf(it) }.getOrDefault(SpaceType.PRIVATE_OFFICE) }
)

private val GovernorateSaver = Saver<Governorate, String>(
    save = { it.name },
    restore = { runCatching { Governorate.valueOf(it) }.getOrDefault(Governorate.BEIRUT) }
)

private val PhoneCountrySaver = Saver<Country, String>(
    save = { it.name },
    restore = { findCountryByName(it) }
)

private val RentModeSaver = Saver<RentMode, String>(
    save = { it.name },
    restore = { runCatching { RentMode.valueOf(it) }.getOrDefault(RentMode.WHOLE) }
)

private val StringSetSaver = listSaver<Set<String>, String>(
    save = { it.toList() },
    restore = { it.toSet() }
)

/** The cards as the maps a listing is stored with, in plain lists and maps (what Android can keep across a rebuilt screen). */
private val DivisionsSaver = Saver<List<Subdivision>, Any>(
    save = { ListingDivisions.toSavedState(it) },
    restore = { ListingDivisions.fromSavedState(it) }
)

/** The card type the whole place gets (it matters only once the place is split into divisions). */
private fun wholePlaceTypeFor(type: SpaceType): Level2Type = if (type == SpaceType.PRIVATE_OFFICE) Level2Type.OFFICE else Level2Type.ROOMS

/**
 * Create a listing, continue a draft, or edit a listing: one full-screen modal in two steps.
 *
 * 1. **Your place**: category, name, the pin (set where the map stops) and the address, with the rest (WhatsApp, hours,
 *    closed dates, facilities, house rules, floor, description, disciplines) folded under "More details".
 * 2. **Divisions** (the core, where Publish is): the whole place (its photos and price, right here) or its divisions (one
 *    card each, edited in [DivisionSheet]). There is no separate cover photo: the listing's photos come from the whole
 *    place or from each division (see ListingDivisions).
 *
 * Editing (`onListingUpdated` set) opens on Divisions with every step reachable. A booked division or booked whole place
 * shows its price read-only with Change price ([onChangeBookedPrice]), so a price under live bookings only changes through
 * the `changeSlotPrice` callable.
 */
@OptIn(ExperimentalMaterial3Api::class, kotlinx.coroutines.FlowPreview::class)
@Composable
fun CreateListingDialog(
    currentUser: AppUser?,
    onDismiss: () -> Unit,
    // Publish, Save draft and Save changes wait for these to return (the buttons are busy meanwhile, so a second tap does nothing).
    onListingCreated: suspend (SpaceListing) -> Unit,
    existingDraft: SpaceListing? = null,
    onSaveDraft: suspend (SpaceListing) -> Unit = {},
    // Edit mode: set when an existing (non-draft) listing is edited. The primary button reads "Save changes" and calls
    // this instead of onListingCreated (a straight update, not a new publish: it must not re-run the create flow's
    // package-limit gate), "Save draft" is hidden (an edit never demotes a live listing to a draft) and the listing's
    // own status is kept.
    onListingUpdated: (suspend (SpaceListing) -> Unit)? = null,
    // Silent, debounced auto-save while the wizard is open (never closes the dialog or shows a message); true once it is saved.
    onAutoSaveDraft: suspend (SpaceListing) -> Boolean = { false },
    // Top-used hashtags across the platform, fetched once by the caller (ProHostViewModel.topHashtags) and filtered here
    // by prefix as the host types, so there is no per-keystroke query.
    suggestedHashtags: List<String> = emptyList(),
    // Admin-managed facility catalog (enabled SchemaItems, category "AMENITY").
    availableFacilities: List<String> = FacilityCatalog.standard,
    // Admin-managed Space Category catalog (enabled SchemaItems, category "SPACE_TYPE"); empty falls back to the 4
    // legacy types.
    spaceCategories: List<SchemaItem> = emptyList(),
    // Admin-managed amenity catalog, passed to the division sheet (filtered there by division type).
    availableAmenities: List<SchemaItem> = emptyList(),
    // Admin attendee packages, offered to hosts as starting templates for a per-attendee room's own tiers.
    attendeeTemplates: List<AttendeePackage> = emptyList(),
    // Live (pending/accepted, not ended) bookings of the listing being edited — see activeBookingsFor(). The wizard never
    // deletes a booked division or reshapes a booked listing between "whole place" and "divisions".
    activeBookings: List<BookingRequest> = emptyList(),
    // Write-back: a custom facility or amenity the host typed, saved to the global schema catalog
    // (category FACILITY or AMENITY, name, scopedToIds).
    onAddCustomSchemaItem: (category: String, name: String, scopedToIds: List<String>) -> Unit = { _, _, _ -> },
    // The host's own edit of a listing with bookings: opens Change price (changeSlotPrice) for a booked division or
    // whole place. Null (create, admin edits) keeps the old behaviour: prices stay editable, the rental type is locked.
    onChangeBookedPrice: (() -> Unit)? = null
) {
    LaunchedEffect(Unit) {
        if (existingDraft == null && onListingUpdated == null) {
            com.example.analytics.AnalyticsTracker.listingCreateStart()
        }
    }
    if (currentUser == null) {
        Dialog(onDismissRequest = onDismiss) {
            Card(shape = MaterialTheme.shapes.extraLarge, colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainerHigh)) {
                Column {
                    ProHostSheetHeader(title = appString(Res.string.sign_in_required), inDialog = true)
                    Column(modifier = Modifier.padding(Spacing.xl), verticalArrangement = Arrangement.spacedBy(Spacing.md)) {
                        Text(
                            appString(Res.string.your_account_couldn_t_be_loaded_please_sig),
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        CustomButton(text = appString(Res.string.close), onClick = onDismiss, modifier = Modifier.align(Alignment.End), variant = CustomButtonVariant.TEXT)
                    }
                }
            }
        }
        return
    }
    val activeUser = currentUser

    val coroutineScope = rememberCoroutineScope()
    // "Save draft" sits in the header; its action is built further down, next to buildListing, and read only when tapped.
    val saveDraftAction = remember { arrayOf<() -> Unit>({}) }
    val saveChangesAction = remember { arrayOf<() -> Unit>({}) }
    // Divisions someone has booked, and whether the undivided place itself is booked.
    val bookedDivisionIds = remember(activeBookings) { activeBookings.mapNotNull { it.subdivisionId?.takeIf { id -> id.isNotBlank() } }.toSet() }
    val wholePlaceBooked = existingDraft?.subdivisions?.isEmpty() == true && activeBookings.any { it.subdivisionId.isNullOrBlank() }
    // Bookings point at a division id: a booked divided listing stays divided.
    val dividedBooked = existingDraft?.subdivisions?.isNotEmpty() == true && bookedDivisionIds.isNotEmpty()
    val storageService = remember { com.example.data.repository.RepositoryDefaults.storage() }

    // Generated up front so photos upload to their final listings/{listingId}/ path as soon as they are picked. A draft
    // keeps its own id, so "Save draft" → "Continue" → "Publish" all write the same document. Internal key only: people see
    // the server-assigned L- display code.
    // Saveable with the rest: a wizard restored by Android must go on writing the same document.
    val listingId = rememberSaveable { existingDraft?.id ?: ("SPC-" + com.example.util.Ids.uuid().replace("-", "").take(10).uppercase()) }
    var hasUserTyped by rememberSaveable { mutableStateOf(existingDraft != null) }
    // Set when the host taps Publish / Save / Save draft: a draft auto-save started after that could land after the
    // publish and turn the new listing back into a Draft. The next change clears it (a failed publish keeps the wizard open).
    var isSubmitting by remember { mutableStateOf(false) }
    // A Publish / Save / Save draft is on its way: shown on the button, and a second tap or Close waits for it.
    var isSaving by remember { mutableStateOf(false) }
    fun runSave(save: suspend () -> Unit) {
        if (isSaving) return
        isSaving = true
        isSubmitting = true
        coroutineScope.launch { try { save() } finally { isSaving = false } }
    }
    val isEditing = onListingUpdated != null
    // Anything changed since the wizard opened (set by the snapshot watcher below): closing then keeps the work (a new
    // listing or draft is saved as a draft, an edit asks before discarding).
    var hasChanges by rememberSaveable { mutableStateOf(false) }
    var showDiscardDialog by remember { mutableStateOf(false) }
    // Drives the small "Draft auto-saved" caption: set only once the auto-save below has really fired.
    var lastAutoSavedAtMillis by rememberSaveable { mutableStateOf<Long?>(null) }

    var title by rememberSaveable { mutableStateOf(existingDraft?.title ?: "") }
    var selectedSpaceType by rememberSaveable(stateSaver = CategoryEnumSaver) { mutableStateOf(existingDraft?.spaceType ?: SpaceType.PRIVATE_OFFICE) }

    // Admin-defined Space Category catalog; a synthetic list of the 4 legacy SpaceType values when it is empty.
    val categoryOptions = remember(spaceCategories) {
        spaceCategories.filter { it.isEnabled }.ifEmpty {
            SpaceType.values().map { legacy ->
                SchemaItem(id = legacy.name, name = legacy.displayName, category = "SPACE_TYPE")
            }
        }
    }
    // Best-effort mapping onto the legacy enum, for readers that still key off SpaceListing.spaceType (filters, badges).
    fun legacyTypeFor(categoryId: String?): SpaceType = when (categoryId) {
        "ST-01", SpaceType.PRIVATE_OFFICE.name -> SpaceType.PRIVATE_OFFICE
        "ST-02", SpaceType.CENTER.name -> SpaceType.CENTER
        "ST-03", SpaceType.POLYCLINIC.name -> SpaceType.POLYCLINIC
        "ST-04", SpaceType.COWORKING_SPACE.name -> SpaceType.COWORKING_SPACE
        else -> SpaceType.PRIVATE_OFFICE
    }
    var selectedCategoryId by rememberSaveable {
        mutableStateOf(
            existingDraft?.spaceCategoryId
                ?: categoryOptions.firstOrNull { legacyTypeFor(it.id) == selectedSpaceType }?.id
                ?: categoryOptions.firstOrNull()?.id
        )
    }
    var selectedCategoryName by rememberSaveable {
        mutableStateOf(existingDraft?.spaceCategoryName ?: categoryOptions.firstOrNull { it.id == selectedCategoryId }?.name)
    }
    // Not asked: derived from the pin (Lebanon only) to keep the governorate-keyed fields working.
    var derivedGovernorate by rememberSaveable(stateSaver = GovernorateSaver) { mutableStateOf(existingDraft?.governorate ?: Governorate.BEIRUT) }
    var description by rememberSaveable { mutableStateOf(existingDraft?.description ?: "") }
    var country by rememberSaveable { mutableStateOf(existingDraft?.country ?: "") }
    var city by rememberSaveable { mutableStateOf(existingDraft?.city ?: "") }
    var streetAddress by rememberSaveable { mutableStateOf(existingDraft?.streetAddress ?: "") }
    // Filled from the pin: the area (district) in the app's language and an English copy of the city for search.
    var district by rememberSaveable { mutableStateOf(existingDraft?.district ?: "") }
    var cityEn by rememberSaveable { mutableStateOf(existingDraft?.cityEn ?: "") }
    // The pin, required to publish. A resumed draft or an edit starts from its saved pin.
    var pickedLatLng by rememberSaveable(stateSaver = GeoPointSaver) { mutableStateOf(existingDraft?.takeIf { it.locationPinned }?.let { GeoPoint(it.lat, it.lng) }) }

    // Floor -5..30, stored as English "Floor n" / "Ground floor" (FloorInfo). An older listing keeps its own floor text
    // until the host changes the floor.
    var floorNumber by rememberSaveable { mutableIntStateOf(FloorInfo.parse(existingDraft?.floorInfo) ?: 1) }
    var floorEdited by rememberSaveable { mutableStateOf(existingDraft == null) }

    var ownerPhone by rememberSaveable { mutableStateOf(existingDraft?.ownerPhone ?: activeUser.phone) }
    // A country-code picker + local digits; a saved number is split on its longest known dial code (Lebanon by default).
    var ownerPhoneCountry by rememberSaveable(stateSaver = PhoneCountrySaver) {
        mutableStateOf(
            COUNTRIES.filter { ownerPhone.trim().startsWith(it.dialCode) }
                .maxByOrNull { it.dialCode.length }
                ?: COUNTRIES.first { it.isoCode == "LB" }
        )
    }
    var ownerPhoneLocal by rememberSaveable {
        mutableStateOf(ownerPhone.trim().removePrefix(ownerPhoneCountry.dialCode).trim())
    }

    // Target disciplines (hashtags), free-typed with suggestions from real prior use.
    var hashtagInput by rememberSaveable { mutableStateOf("") }
    var selectedSpecialties by rememberSaveable(stateSaver = StringSetSaver) { mutableStateOf(existingDraft?.complementarySpecialties?.toSet() ?: emptySet()) }

    // Opening hours and days: the pricing tables key off them.
    val weekDayOptions = listOf("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")
    var operatingDays by rememberSaveable(stateSaver = StringSetSaver) {
        mutableStateOf(existingDraft?.schedule?.chipDays() ?: setOf("Mon", "Tue", "Wed", "Thu", "Fri", "Sat"))
    }
    var openingHour by rememberSaveable { mutableStateOf(existingDraft?.schedule?.openingHour ?: "08:00") }
    var closingHour by rememberSaveable { mutableStateOf(existingDraft?.schedule?.closingHour ?: "20:00") }
    // Dates the whole place takes no bookings on.
    var closedDates by rememberSaveable(stateSaver = StringSetSaver) { mutableStateOf(existingDraft?.schedule?.closedDates?.toSet() ?: emptySet()) }

    // Facilities: none ticked for a new listing (the host picks what the place really has).
    var masterFacilities by remember { mutableStateOf(availableFacilities) }
    var selectedFacilities by rememberSaveable(stateSaver = StringSetSaver) { mutableStateOf(existingDraft?.essentialFacilities?.toSet() ?: emptySet()) }
    var showFacilityDialog by remember { mutableStateOf(false) }

    var smokingAllowed by rememberSaveable { mutableStateOf(existingDraft?.rules?.smokingAllowed ?: false) }
    var foodAllowed by rememberSaveable { mutableStateOf(existingDraft?.rules?.foodAllowed ?: true) }
    var petsAllowed by rememberSaveable { mutableStateOf(existingDraft?.rules?.petsAllowed ?: false) }
    var offHoursAccess by rememberSaveable { mutableStateOf(existingDraft?.rules?.offHoursAccess ?: true) }

    // How the place is rented, and its cards: one card for the whole place, or one per division (ListingDivisions). Saved like the
    // rest (as the maps a listing is stored with): a wizard restored without them would auto-save an empty price over the draft.
    var rentMode by rememberSaveable(stateSaver = RentModeSaver) { mutableStateOf(ListingDivisions.modeOf(existingDraft)) }
    var divisions by rememberSaveable(stateSaver = DivisionsSaver) {
        mutableStateOf(
            existingDraft?.let { ListingDivisions.openForEditing(it, wholePlaceTypeFor(it.spaceType)) }
                ?: listOf(
                    ListingDivisions.wholePlace(
                        name = "",
                        type = wholePlaceTypeFor(selectedSpaceType),
                        pricing = ListingDefaults.forStrategy(RentalStrategyType.MONTHLY, IsoDate.todayDate())
                    )
                )
        )
    }
    // The division open in the sheet: null = closed, -1 = a new one, else its index.
    var editingDivision by remember { mutableStateOf<Int?>(null) }
    var confirmSwitchToWhole by remember { mutableStateOf(false) }

    // The whole place's own photos and capacity (WHOLE mode).
    var isUploadingPhoto by remember { mutableStateOf(false) }
    var photoUploadError by remember { mutableStateOf<String?>(null) }
    var wholeCapacityInput by rememberSaveable { mutableStateOf(divisions.firstOrNull()?.capacity?.toString() ?: "") }
    fun updateWholePlace(transform: (Subdivision) -> Subdivision) {
        val card = divisions.firstOrNull() ?: ListingDivisions.wholePlace(title, wholePlaceTypeFor(selectedSpaceType))
        divisions = listOf(transform(card))
        hasUserTyped = true
    }
    val pickWholePlacePhotos = rememberImagesPicker { files ->
        coroutineScope.launch {
            isUploadingPhoto = true
            photoUploadError = null
            val (urls, error) = uploadPickedPhotos(files, storageService) { imageId, bytes ->
                storageService.uploadListingImageBytes(spaceId = listingId, imageId = imageId, rawBytes = bytes, fileExtension = "jpg")
            }
            if (urls.isNotEmpty()) updateWholePlace { it.copy(imageUrls = (it.imageUrls + urls).distinct()) }
            photoUploadError = error
            isUploadingPhoto = false
        }
    }

    // Save draft or Close while photos upload: the save waits for them, or they would be left out of it.
    var saveAfterUpload by remember { mutableStateOf(false) }
    LaunchedEffect(isUploadingPhoto) {
        if (!isUploadingPhoto && saveAfterUpload) {
            saveAfterUpload = false
            val error = photoUploadError
            // A photo that failed is the host's to know before the wizard closes; the next tap saves without it.
            if (error == null) saveDraftAction[0]() else UiMessages.show(error, long = true)
        }
    }

    // Days or hours that open now get the place's one price, in every division that follows the place's hours.
    fun changeOpenTimes(days: Set<String> = operatingDays, opens: String = openingHour, closes: String = closingHour) {
        val before = OpenTimes(operatingDays.toList(), openingHour, closingHour)
        val after = OpenTimes(days.toList(), opens, closes)
        divisions = divisions.map { d ->
            if (d.scheduleOverride != null || AttendeePricing.isPerAttendee(d)) d
            else d.copy(pricing = QuickPrice.followOpenTimes(d.pricing, before, after))
        }
        operatingDays = days
        openingHour = opens
        closingHour = closes
    }

    fun applySwitchToWhole() {
        divisions = ListingDivisions.toWhole(divisions, title, wholePlaceTypeFor(selectedSpaceType))
        wholeCapacityInput = divisions.firstOrNull()?.capacity?.toString() ?: ""
        rentMode = RentMode.WHOLE
        hasUserTyped = true
    }
    fun selectRentMode(target: RentMode) {
        if (target == rentMode) return
        if (isUploadingPhoto) {
            // The photos land on the card they were picked for; switching now would drop the divisions or the photos.
            UiMessages.show(sharedText("wait_for_photos"))
            return
        }
        when (target) {
            RentMode.DIVIDED -> if (wholePlaceBooked) {
                // A booked whole place can't be split: its bookings are for the place.
                UiMessages.show(sharedText("whole_place_has_bookings"), long = true)
            } else {
                val whole = divisions.firstOrNull()
                val named = whole?.let { listOf(it.copy(name = it.name.ifBlank { title })) } ?: emptyList()
                divisions = ListingDivisions.toDivided(named, "SUB-" + com.example.util.Ids.uuid().take(6).uppercase())
                rentMode = RentMode.DIVIDED
                hasUserTyped = true
            }
            RentMode.WHOLE -> when {
                dividedBooked -> UiMessages.show(sharedText("divided_has_bookings"), long = true)
                divisions.size >= 2 -> confirmSwitchToWhole = true
                else -> applySwitchToWhole()
            }
        }
    }

    // Edit mode opens on Divisions (what hosts change most); a new listing or draft starts on Your place.
    var currentStep by rememberSaveable { mutableIntStateOf(if (isEditing) 1 else 0) }
    // Each wizard step is a GA4 screen; leaving before publishing shows up as the last step viewed.
    com.example.ui.components.TrackScreen("listing_wizard_step_${currentStep + 1}", "CreateListingDialog")
    val totalSteps = 2

    // The one thing still missing before Publish (and before an edit can be saved) — never a silently greyed-out button.
    val roomMissingCapacity = ListingDivisions.missingCapacity(divisions)
    val isBooked = wholePlaceBooked || dividedBooked
    val placeSchedule = SpaceOperatingSchedule(
        openingHour = openingHour, closingHour = closingHour, operatingDays = operatingDays.toList(), closedDates = closedDates.toList()
    )
    // A price nobody can book (no open day, a shift that ends before it starts, months that are over) isn't ready to publish. A
    // booked price is read-only here, so its months can't be a reason to refuse the rest of the edit.
    val notBookable = remember(divisions, placeSchedule, isBooked) {
        Bookability.listingProblem(divisions, placeSchedule, IsoDate.todayIso())
            ?.takeIf { !isBooked || (it.second != Bookability.Problem.MONTHS_PAST && it.second != Bookability.Problem.MONTHS_REVERSED) }
    }
    val shiftEndsBeforeStart = rentMode == RentMode.WHOLE && !wholePlaceBooked &&
        divisions.firstOrNull()?.let { Bookability.endsBeforeStart(it.pricing, placeSchedule) } == true
    val publishBlocker: String? = when {
        // A save while photos upload would leave them out (the upload finishes after the listing is written).
        isUploadingPhoto -> appString(Res.string.uploading)
        pickedLatLng == null -> appString(Res.string.publish_needs_pin)
        rentMode == RentMode.DIVIDED && divisions.isEmpty() -> appString(Res.string.publish_needs_division)
        !ListingDivisions.hasRealPricing(divisions) -> appString(Res.string.publish_needs_price)
        shiftEndsBeforeStart -> appString(Res.string.end_hour_after_start)
        notBookable != null -> {
            val why = sharedText(notBookable.second.textKey)
            if (rentMode == RentMode.DIVIDED && notBookable.first.name.isNotBlank()) "${notBookable.first.name}: $why" else why
        }
        // Owner, 21 Dec 2026: every space that is not rented per attendee states its maximum capacity.
        roomMissingCapacity != null ->
            if (rentMode == RentMode.DIVIDED && roomMissingCapacity.name.isNotBlank()) appString(Res.string.publish_needs_capacity_of, roomMissingCapacity.name)
            else appString(Res.string.publish_needs_capacity)
        ListingDivisions.photosOf(rentMode, divisions).isEmpty() -> appString(Res.string.publish_needs_photo)
        else -> null
    }
    fun requestClose() {
        when {
            isSaving -> Unit // the running save closes the wizard, or says why it couldn't
            isEditing && (hasChanges || isUploadingPhoto) -> showDiscardDialog = true
            isUploadingPhoto -> saveDraftAction[0]()
            !hasChanges -> onDismiss()
            // A new listing with neither a name nor an address has nothing worth a draft (the auto-save's own rule).
            existingDraft == null && title.isBlank() && streetAddress.isBlank() -> onDismiss()
            else -> saveDraftAction[0]() // a new listing or draft keeps the work as a draft (saved, then closed)
        }
    }

    // The Activity's system-bar insets, read before entering the Dialog: on some phones the dialog window gets no insets
    // of its own, which left the Back/Next footer under the navigation bar. The page pads by the larger of the two.
    val outerTop = WindowInsets.statusBars.asPaddingValues().calculateTopPadding()
    val outerBottom = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()

    // A full-screen page (not a floating card): edge-to-edge window, its own top bar with Close, a step bar, and system
    // Back stepping back through the wizard before it closes.
    Dialog(
        onDismissRequest = { requestClose() },
        properties = fullScreenDialogProperties()
    ) {
        PlatformBackHandler { if (currentStep > 0 && !isEditing) currentStep-- else requestClose() }
        // The dialog window draws under the system bars, so it sets their icon colour for its own surface.
        val lightBars = MaterialTheme.colorScheme.surface.luminance() > 0.5f
        FullScreenDialogWindowSetup(lightBars)
        Surface(
            modifier = Modifier.fillMaxSize(),
            color = MaterialTheme.colorScheme.surface
        ) {
            Box(modifier = Modifier.fillMaxSize()) {
              Column(
                  modifier = Modifier
                      .fillMaxSize()
                      .windowInsetsPadding(WindowInsets.safeDrawing.union(WindowInsets(top = outerTop, bottom = outerBottom)))
                      // Tablets (owner, 19 Dec 2026): the page stays full screen; its steps sit in a centred column.
                      .readingWidth()
                      .padding(horizontal = Spacing.lg, vertical = Spacing.sm)
              ) {
                  // Header
                  Row(
                      modifier = Modifier.fillMaxWidth(),
                      verticalAlignment = Alignment.CenterVertically
                  ) {
                      IconButton(onClick = { requestClose() }) {
                          Icon(Icons.Default.Close, contentDescription = appString(Res.string.close))
                      }
                      Spacer(modifier = Modifier.width(Spacing.xs))
                      Column(modifier = Modifier.weight(1f)) {
                          Text(
                              text = when {
                                  isEditing -> appString(Res.string.edit_listing_title)
                                  existingDraft != null -> appString(Res.string.continue_draft_listing)
                                  else -> appString(Res.string.create_listing)
                              },
                              style = MaterialTheme.typography.titleLarge,
                              color = MaterialTheme.colorScheme.onSurface,
                              maxLines = 2,
                              overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis,
                              modifier = Modifier.semantics { heading() }
                          )
                          // Only true once the auto-save below has really fired — never claims a save that didn't happen.
                          Text(
                              text = if (lastAutoSavedAtMillis != null) {
                                  appString(Res.string.wizard_step_x_of_x, currentStep + 1, totalSteps) + " · " + appString(Res.string.draft_auto_saved)
                              } else {
                                  appString(Res.string.wizard_step_x_of_x, currentStep + 1, totalSteps)
                              },
                              style = MaterialTheme.typography.labelMedium,
                              color = MaterialTheme.colorScheme.onSurfaceVariant
                          )
                      }
                      if (isEditing) {
                          // Edits save from either step, as soon as the listing is still publishable.
                          TextButton(onClick = { saveChangesAction[0]() }, enabled = publishBlocker == null && !isSaving) {
                              Text(appString(Res.string.save), style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold)
                          }
                      } else {
                          // Save draft: no publish gate, on either step, so a host can stop and come back.
                          TextButton(onClick = { saveDraftAction[0]() }, enabled = !isSaving) {
                              Text(appString(Res.string.save_draft_short), style = MaterialTheme.typography.labelLarge)
                          }
                      }
                  }

                  Spacer(modifier = Modifier.height(Spacing.md))
                  WizardStepBar(
                      steps = listOf(
                          appString(Res.string.wizard_step_place),
                          appString(Res.string.wizard_step_availability)
                      ),
                      current = currentStep,
                      allReachable = isEditing,
                      onStepClick = { target -> if (isEditing || target < currentStep) currentStep = target }
                  )

                  Spacer(modifier = Modifier.height(Spacing.md))

                  val scrollState = rememberScrollState()
                  LaunchedEffect(currentStep) {
                      scrollState.scrollTo(0)
                  }

                  Box(
                      modifier = Modifier
                          .weight(1f)
                          .verticalScroll(scrollState)
                  ) {
                      when (currentStep) {
                          0 -> {
                              // Step 1 "Your place": what it is and where it is; the rest is folded under More details.
                              Column(verticalArrangement = Arrangement.spacedBy(Spacing.md)) {
                                  SelectField(
                                      label = appString(Res.string.space_category),
                                      options = categoryOptions,
                                      selected = categoryOptions.firstOrNull { it.id == selectedCategoryId },
                                      optionLabel = { localizedLabel(it.name) },
                                      onSelect = { category ->
                                          selectedCategoryId = category.id
                                          selectedCategoryName = category.name
                                          selectedSpaceType = legacyTypeFor(category.id)
                                          hasUserTyped = true
                                      },
                                      modifier = Modifier.fillMaxWidth()
                                  )
                                  InputField(
                                      value = title,
                                      onValueChange = { title = it; hasUserTyped = true },
                                      label = appString(Res.string.space_name),
                                      placeholder = appString(Res.string.space_name_placeholder),
                                      modifier = Modifier.fillMaxWidth(),
                                      singleLine = true
                                  )

                                  WizardSectionLabel(appString(Res.string.location))
                                  ListingLocationMapPicker(
                                      initialLat = pickedLatLng?.latitude ?: existingDraft?.lat,
                                      initialLng = pickedLatLng?.longitude ?: existingDraft?.lng,
                                      modifier = Modifier
                                          .fillMaxWidth()
                                          .height(240.dp)
                                          .clip(MaterialTheme.shapes.medium),
                                      onPinMoved = { point -> pickedLatLng = point; hasUserTyped = true },
                                      lookupScope = coroutineScope,
                                      onLocationConfirmed = { address ->
                                          pickedLatLng = GeoPoint(address.lat, address.lng)
                                          // A resolved pin replaces the whole place (a city or street left from an earlier pin
                                          // would be wrong); a failed lookup keeps what the host typed.
                                          val moved = PinAddress(streetAddress, district, city, cityEn, country).movedTo(address)
                                          streetAddress = moved.street
                                          district = moved.district
                                          city = moved.city
                                          cityEn = moved.cityEn
                                          country = moved.country
                                          if (address.countryCode == "LB") derivedGovernorate = nearestGovernorate(address.lat, address.lng)
                                          hasUserTyped = true
                                      }
                                  )
                                  Text(
                                      appString(Res.string.pin_drag_hint),
                                      style = MaterialTheme.typography.labelMedium,
                                      color = MaterialTheme.colorScheme.onSurfaceVariant
                                  )
                                  // The address the pin found, on one line; Edit address opens the fields.
                                  var showAddressFields by rememberSaveable { mutableStateOf(false) }
                                  val addressLine = listOf(streetAddress, city, country).map { it.trim() }.filter { it.isNotBlank() }.joinToString(", ")
                                  Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                                      Icon(Icons.Default.Place, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(18.dp))
                                      Spacer(modifier = Modifier.width(Spacing.xs))
                                      Text(
                                          addressLine,
                                          style = MaterialTheme.typography.bodyMedium,
                                          modifier = Modifier.weight(1f),
                                          maxLines = 2,
                                          overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                                      )
                                      TextButton(onClick = { showAddressFields = !showAddressFields }) {
                                          Text(appString(if (showAddressFields) Res.string.done else Res.string.edit_address))
                                      }
                                  }
                                  if (showAddressFields) {
                                      InputField(
                                          value = streetAddress,
                                          onValueChange = { streetAddress = it; hasUserTyped = true },
                                          label = appString(Res.string.street_address_building_name),
                                          modifier = Modifier.fillMaxWidth(),
                                          singleLine = true
                                      )
                                      Row(horizontalArrangement = Arrangement.spacedBy(Spacing.sm)) {
                                          InputField(
                                              value = city,
                                              // A hand-typed city replaces the pin's, so its English copy no longer applies.
                                              onValueChange = { city = it; cityEn = ""; hasUserTyped = true },
                                              label = appString(Res.string.city),
                                              modifier = Modifier.weight(1f),
                                              singleLine = true
                                          )
                                          InputField(
                                              value = country,
                                              onValueChange = { country = it; hasUserTyped = true },
                                              label = appString(Res.string.country),
                                              modifier = Modifier.weight(1f),
                                              singleLine = true
                                          )
                                      }
                                  }

                                  // Everything else a guest may want to know, folded: most hosts keep the defaults.
                                  var showMoreDetails by rememberSaveable { mutableStateOf(false) }
                                  Surface(
                                      color = MaterialTheme.colorScheme.surfaceVariant,
                                      shape = MaterialTheme.shapes.medium,
                                      onClick = { showMoreDetails = !showMoreDetails },
                                      modifier = Modifier.fillMaxWidth()
                                  ) {
                                      Row(modifier = Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                                          Column(modifier = Modifier.weight(1f)) {
                                              Text(appString(Res.string.more_details), style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold)
                                              Text(
                                                  appString(Res.string.more_details_hint),
                                                  style = MaterialTheme.typography.labelMedium,
                                                  color = MaterialTheme.colorScheme.onSurfaceVariant
                                              )
                                          }
                                          Icon(if (showMoreDetails) Icons.Default.ExpandLess else Icons.Default.ExpandMore, contentDescription = null)
                                      }
                                  }
                                  if (showMoreDetails) {
                                      // WhatsApp for booking requests: the profile's number, changed only when the host asks.
                                      WizardSectionLabel(appString(Res.string.whatsapp_number_for_booking_requests))
                                      var showPhoneField by rememberSaveable { mutableStateOf(ownerPhoneLocal.isBlank()) }
                                      if (showPhoneField) {
                                          PhoneNumberField(
                                              country = ownerPhoneCountry,
                                              onCountryChange = {
                                                  ownerPhoneCountry = it
                                                  ownerPhone = "${it.dialCode} $ownerPhoneLocal"
                                              },
                                              number = ownerPhoneLocal,
                                              onNumberChange = {
                                                  ownerPhoneLocal = it
                                                  ownerPhone = "${ownerPhoneCountry.dialCode} $it"
                                              },
                                              label = appString(Res.string.whatsapp_number_for_booking_requests),
                                              modifier = Modifier.fillMaxWidth()
                                          )
                                      } else {
                                          Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                                              Text(
                                                  appString(Res.string.booking_requests_whatsapp_x, "${ownerPhoneCountry.dialCode} $ownerPhoneLocal"),
                                                  style = MaterialTheme.typography.bodyMedium,
                                                  modifier = Modifier.weight(1f)
                                              )
                                              TextButton(onClick = { showPhoneField = true }) { Text(appString(Res.string.change)) }
                                          }
                                      }

                                      WizardSectionLabel(appString(Res.string.facility_operating_hours_days))
                                      OperatingScheduleEditorSection(
                                          openingHour = openingHour,
                                          onOpeningHourChange = { changeOpenTimes(opens = it) },
                                          closingHour = closingHour,
                                          onClosingHourChange = { changeOpenTimes(closes = it) },
                                          selectedDays = operatingDays,
                                          onDaysChange = { changeOpenTimes(days = it) },
                                          weekDayOptions = weekDayOptions
                                      )

                                      WizardSectionLabel(appString(Res.string.closed_dates))
                                      Text(
                                          appString(Res.string.closed_dates_hint),
                                          style = MaterialTheme.typography.bodySmall,
                                          color = MaterialTheme.colorScheme.onSurfaceVariant
                                      )
                                      // Folded: the calendar is tall and most hosts never need it.
                                      var showClosedDates by rememberSaveable { mutableStateOf(false) }
                                      val upcomingClosed = closedDates.count { it >= IsoDate.todayIso() }
                                      Row(
                                          modifier = Modifier.fillMaxWidth(),
                                          verticalAlignment = Alignment.CenterVertically
                                      ) {
                                          Text(
                                              if (upcomingClosed == 0) appString(Res.string.closed_dates_none)
                                              else appString(Res.string.closed_dates_count, appPlural(Res.plurals.n_dates, upcomingClosed, upcomingClosed)),
                                              style = MaterialTheme.typography.bodyMedium,
                                              modifier = Modifier.weight(1f)
                                          )
                                          TextButton(onClick = { showClosedDates = !showClosedDates }) {
                                              Text(appString(if (showClosedDates) Res.string.done else Res.string.see_more))
                                          }
                                      }
                                      if (showClosedDates) {
                                          ClosedDatesEditor(
                                              closedDates = closedDates.sorted(),
                                              onChange = { closedDates = it.toSet(); hasUserTyped = true },
                                              showCount = false
                                          )
                                      }

                                      WizardSectionLabel(appString(Res.string.shared_essential_facilities))
                                      // The chosen utilities and benefits, as guests see them on the listing.
                                      if (selectedFacilities.isNotEmpty()) FacilityChipRow(selectedFacilities.toList())
                                      val firstFacility = selectedFacilities.firstOrNull()
                                      val facilitySummary = when {
                                          firstFacility == null -> sharedText("no_facilities_selected")
                                          selectedFacilities.size > 1 -> sharedText("x_x_more_selected", localizedLabel(firstFacility), selectedFacilities.size - 1)
                                          else -> localizedLabel(firstFacility)
                                      }
                                      Surface(
                                          color = MaterialTheme.colorScheme.surfaceVariant,
                                          shape = MaterialTheme.shapes.medium,
                                          onClick = { showFacilityDialog = true },
                                          modifier = Modifier.fillMaxWidth()
                                      ) {
                                          Row(
                                              modifier = Modifier.padding(12.dp),
                                              horizontalArrangement = Arrangement.SpaceBetween,
                                              verticalAlignment = Alignment.CenterVertically
                                          ) {
                                              Text(
                                                  facilitySummary,
                                                  style = MaterialTheme.typography.bodyMedium,
                                                  fontWeight = FontWeight.SemiBold,
                                                  modifier = Modifier.weight(1f)
                                              )
                                              Text(
                                                  appString(Res.string.see_more),
                                                  style = MaterialTheme.typography.labelMedium,
                                                  fontWeight = FontWeight.Bold,
                                                  color = MaterialTheme.colorScheme.primary
                                              )
                                          }
                                      }

                                      WizardSectionLabel(appString(Res.string.premises_rules_and_policy))
                                      RuleSwitch(appString(Res.string.smoking_allowed), smokingAllowed) { smokingAllowed = it }
                                      RuleSwitch(appString(Res.string.food_allowed), foodAllowed) { foodAllowed = it }
                                      RuleSwitch(appString(Res.string.pets_allowed), petsAllowed) { petsAllowed = it }
                                      RuleSwitch(appString(Res.string.off_hours_access), offHoursAccess) { offHoursAccess = it }

                                      Row(
                                          modifier = Modifier.fillMaxWidth(),
                                          verticalAlignment = Alignment.CenterVertically,
                                          horizontalArrangement = Arrangement.SpaceBetween
                                      ) {
                                          Text(appString(Res.string.floor), style = MaterialTheme.typography.bodyMedium)
                                          Row(verticalAlignment = Alignment.CenterVertically) {
                                              IconButton(onClick = { if (floorNumber > FloorInfo.LOWEST) { floorNumber--; floorEdited = true; hasUserTyped = true } }) {
                                                  Icon(Icons.Default.Remove, contentDescription = appString(Res.string.decrease_floor))
                                              }
                                              Text(
                                                  text = if (floorNumber == 0) appString(Res.string.ground_floor) else appString(Res.string.floor_x, floorNumber),
                                                  style = MaterialTheme.typography.bodyMedium,
                                                  fontWeight = FontWeight.SemiBold
                                              )
                                              IconButton(onClick = { if (floorNumber < FloorInfo.HIGHEST) { floorNumber++; floorEdited = true; hasUserTyped = true } }) {
                                                  Icon(Icons.Default.Add, contentDescription = appString(Res.string.increase_floor))
                                              }
                                          }
                                      }

                                      WizardSectionLabel(appString(Res.string.about_the_space))
                                      InputField(
                                          value = description,
                                          onValueChange = { if (it.length <= 100) { description = it; hasUserTyped = true } },
                                          label = appString(Res.string.description_x_100, description.length),
                                          placeholder = appString(Res.string.one_or_two_lines_a_specialist_sees_before),
                                          modifier = Modifier.fillMaxWidth(),
                                          singleLine = false,
                                          maxLines = 3
                                      )
                                      Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.sm)) {
                                          InputField(
                                              value = hashtagInput,
                                              onValueChange = { hashtagInput = it },
                                              label = appString(Res.string.target_disciplines),
                                              placeholder = appString(Res.string.discipline),
                                              prefix = "#",
                                              modifier = Modifier.weight(1f),
                                              singleLine = true
                                          )
                                          IconButton(
                                              onClick = {
                                                  val tag = hashtagInput.trim().trimStart('#')
                                                  if (tag.isNotBlank()) {
                                                      selectedSpecialties = selectedSpecialties + tag
                                                      hashtagInput = ""
                                                      hasUserTyped = true
                                                  }
                                              },
                                              enabled = hashtagInput.isNotBlank()
                                          ) {
                                              Icon(Icons.Default.Add, contentDescription = appString(Res.string.add), tint = MaterialTheme.colorScheme.primary)
                                          }
                                      }
                                      val matchingSuggestions = suggestedHashtags.filter {
                                          hashtagInput.isNotBlank() && it.contains(hashtagInput.trim().trimStart('#'), ignoreCase = true) &&
                                              !selectedSpecialties.contains(it)
                                      }.take(6)
                                      if (matchingSuggestions.isNotEmpty()) {
                                          LazyRow(horizontalArrangement = Arrangement.spacedBy(Spacing.sm)) {
                                              items(matchingSuggestions) { suggestion ->
                                                  AssistChip(
                                                      onClick = { selectedSpecialties = selectedSpecialties + suggestion; hashtagInput = ""; hasUserTyped = true },
                                                      label = { Text("#$suggestion", style = MaterialTheme.typography.labelMedium) }
                                                  )
                                              }
                                          }
                                      }
                                      if (selectedSpecialties.isNotEmpty()) {
                                          LazyRow(horizontalArrangement = Arrangement.spacedBy(Spacing.sm)) {
                                              items(selectedSpecialties.toList()) { tag ->
                                                  InputChip(
                                                      selected = true,
                                                      onClick = { selectedSpecialties = selectedSpecialties - tag; hasUserTyped = true },
                                                      label = { Text("#$tag", style = MaterialTheme.typography.labelMedium) },
                                                      trailingIcon = { Icon(Icons.Default.Close, contentDescription = appString(Res.string.remove), modifier = Modifier.size(14.dp)) }
                                                  )
                                              }
                                          }
                                      }
                                  }
                              }
                          }

                          1 -> {
                              // Step 2 "Divisions": the whole place, or one card per division.
                              Column(verticalArrangement = Arrangement.spacedBy(Spacing.md)) {
                                  WizardSectionLabel(appString(Res.string.rent_how_title))
                                  ChoiceGrid(
                                      choices = listOf(
                                          Choice(RentMode.WHOLE, Icons.Default.Apartment, appString(Res.string.rent_whole_place), appString(Res.string.rent_whole_place_hint)),
                                          Choice(RentMode.DIVIDED, Icons.Default.MeetingRoom, appString(Res.string.rent_in_divisions), appString(Res.string.rent_in_divisions_hint))
                                      ),
                                      selected = rentMode,
                                      onSelect = { selectRentMode(it) }
                                  )
                                  if (rentMode == RentMode.WHOLE) {
                                      val whole = divisions.firstOrNull() ?: ListingDivisions.wholePlace(title, wholePlaceTypeFor(selectedSpaceType))
                                      WizardSectionLabel(appString(Res.string.room_photos))
                                      Text(
                                          appString(Res.string.division_photos_hint),
                                          style = MaterialTheme.typography.bodySmall,
                                          color = MaterialTheme.colorScheme.onSurfaceVariant
                                      )
                                      ListingPhotoStrip(
                                          urls = whole.imageUrls,
                                          isUploading = isUploadingPhoto,
                                          error = photoUploadError,
                                          onAdd = { pickWholePlacePhotos() },
                                          onRemove = { url -> updateWholePlace { it.copy(imageUrls = it.imageUrls - url) } }
                                      )

                                      WizardSectionLabel(appString(Res.string.division_how_rented))
                                      if (wholePlaceBooked && onChangeBookedPrice != null) {
                                          // Booked: the price changes only through Change price, which tells the renters.
                                          Text(
                                              appString(Res.string.price_locked_booked),
                                              style = MaterialTheme.typography.bodyMedium,
                                              color = MaterialTheme.colorScheme.onSurfaceVariant
                                          )
                                          CustomButton(text = appString(Res.string.change_price), onClick = onChangeBookedPrice, variant = CustomButtonVariant.OUTLINED)
                                      } else {
                                          Text(
                                              appString(Res.string.division_how_rented_hint),
                                              style = MaterialTheme.typography.bodySmall,
                                              color = MaterialTheme.colorScheme.onSurfaceVariant
                                          )
                                          RentalPricingConfigEditor(
                                              config = whole.pricing,
                                              operatingDays = operatingDays.toList(),
                                              openingHour = openingHour,
                                              closingHour = closingHour,
                                              onConfigChange = { pricing -> updateWholePlace { it.copy(pricing = pricing) } },
                                              // Bookings keep their rental type (hourly bookings cannot become monthly ones).
                                              strategyLocked = wholePlaceBooked
                                          )
                                      }
                                      InputField(
                                          value = wholeCapacityInput,
                                          onValueChange = { raw ->
                                              val digits = raw.filter { it.isDigit() }.take(4)
                                              wholeCapacityInput = digits
                                              updateWholePlace { it.copy(capacity = digits.toIntOrNull()?.takeIf { n -> n > 0 }) }
                                          },
                                          label = appString(Res.string.max_capacity),
                                          helperText = appString(Res.string.max_capacity_hint),
                                          leadingIcon = Icons.Default.People,
                                          singleLine = true,
                                          keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                          modifier = Modifier.fillMaxWidth()
                                      )
                                  } else {
                                      DivisionCards(
                                          divisions = divisions,
                                          onAdd = { editingDivision = -1 },
                                          onEdit = { editingDivision = it },
                                          onDelete = delete@{ index ->
                                              val removed = divisions[index]
                                              if (removed.id in bookedDivisionIds) {
                                                  UiMessages.show(sharedText("division_has_bookings"), long = true)
                                                  return@delete
                                              }
                                              divisions = divisions.filterIndexed { i, _ -> i != index }
                                              hasUserTyped = true
                                              UiMessages.show(sharedText("division_deleted", removed.name),
                                                  actionLabel = sharedText("undo"),
                                                  onAction = {
                                                      divisions = divisions.toMutableList().apply { add(index.coerceAtMost(size), removed) }
                                                  }
                                              )
                                          }
                                      )
                                  }
                              }
                          }
                      }
                  }

                  Spacer(modifier = Modifier.height(Spacing.lg))

                  // The form as plain values; ListingBuilder turns it into the listing (Publish, Save draft, auto-save and an
                  // edit's Save all build it the same way).
                  fun currentForm(): ListingForm = ListingForm(
                      listingId = listingId,
                      title = title,
                      description = description,
                      spaceType = selectedSpaceType,
                      categoryId = selectedCategoryId,
                      categoryName = selectedCategoryName,
                      governorate = derivedGovernorate,
                      district = district,
                      streetAddress = streetAddress,
                      country = country,
                      city = city,
                      cityEn = cityEn,
                      floorText = if (floorEdited) FloorInfo.stored(floorNumber) else existingDraft?.floorInfo?.takeIf { it.isNotBlank() } ?: FloorInfo.stored(floorNumber),
                      pin = pickedLatLng,
                      ownerPhone = ownerPhone,
                      specialties = selectedSpecialties.toList(),
                      operatingDays = operatingDays.toList(),
                      openingHour = openingHour,
                      closingHour = closingHour,
                      closedDates = closedDates.toList(),
                      facilities = selectedFacilities.toList(),
                      smokingAllowed = smokingAllowed,
                      foodAllowed = foodAllowed,
                      petsAllowed = petsAllowed,
                      offHoursAccess = offHoursAccess,
                      mode = rentMode,
                      divisions = divisions
                  )
                  // Never geocodes, so it stays main-thread-safe when snapshotFlow's auto-save calls it.
                  fun buildListing(status: ListingStatus, fallbackLatLng: GeoPoint? = null): SpaceListing =
                      ListingBuilder.build(currentForm(), existingDraft, activeUser, status, fallbackLatLng)

                  // A fallback pin when the host typed an address but no pin was set, resolved off the main thread at each
                  // button's tap (null when a pin exists or there is nothing to look up).
                  suspend fun resolveFallbackGeocode(): GeoPoint? {
                      if (pickedLatLng != null) return null
                      if (streetAddress.isBlank()) return null
                      val fullAddress = listOf(streetAddress, city, country).filter { it.isNotBlank() }.joinToString(", ")
                      // Without internet some phones never answer: the save must not wait for it.
                      return withTimeoutOrNull(6_000L) { com.example.util.Geocoding.require().forward(fullAddress, "en") }
                          ?.let { GeoPoint(it.latitude, it.longitude) }
                  }

                  // Any change to what would be saved marks the wizard changed. drop(1) skips the first snapshot (reopening a
                  // draft must not re-save it before anything changed).
                  LaunchedEffect(Unit) {
                      snapshotFlow { buildListing(ListingStatus.DRAFT) }
                          .drop(1)
                          .collect { hasChanges = true; hasUserTyped = true; isSubmitting = false }
                  }
                  // Silent draft auto-save, 3 s after the last change, once there is something worth keeping.
                  // An edit is never saved by itself, so it gets no caption either.
                  if (!isEditing) LaunchedEffect(Unit) {
                      snapshotFlow { buildListing(ListingStatus.DRAFT) }
                          .drop(1)
                          .debounce(3000)
                          .distinctUntilChanged()
                          .collectLatest { draft ->
                              // The host's own name or address, not the built title (that falls back to "<city> <category>",
                              // so a category tap alone used to save a junk draft).
                              if (!isSubmitting && !isSaving && hasUserTyped && (title.isNotBlank() || streetAddress.isNotBlank())) {
                                  // The caption says what the save answered, not that it was started.
                                  lastAutoSavedAtMillis = if (onAutoSaveDraft(draft)) com.example.util.nowMillis() else null
                              }
                          }
                  }

                  // Why Next/Publish is greyed out, right above it — never a silently disabled button.
                  val nextBlocker: String? = when {
                      currentStep == totalSteps - 1 -> publishBlocker
                      title.isBlank() && streetAddress.isBlank() -> appString(Res.string.step1_needs_name)
                      pickedLatLng == null -> appString(Res.string.step1_needs_pin)
                      else -> null
                  }
                  HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f))
                  if (nextBlocker != null) {
                      Text(
                          nextBlocker,
                          style = MaterialTheme.typography.labelMedium,
                          color = MaterialTheme.colorScheme.onSurfaceVariant,
                          modifier = Modifier.padding(top = Spacing.sm)
                      )
                  }

                  Row(
                      modifier = Modifier.fillMaxWidth().padding(top = Spacing.sm),
                      horizontalArrangement = Arrangement.spacedBy(Spacing.md)
                  ) {
                      if (currentStep > 0) {
                          // A compact arrow: Back only needs to be reachable, not weighted like Publish.
                          OutlinedIconButton(
                              onClick = { currentStep-- },
                              modifier = Modifier.size(48.dp)
                          ) {
                              Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = appString(Res.string.back))
                          }
                      }

                      // The header's "Save" (edit mode) runs this.
                      saveChangesAction[0] = {
                          runSave {
                              val fallback = resolveFallbackGeocode()
                              onListingUpdated?.invoke(buildListing(existingDraft?.status ?: ListingStatus.ACTIVE, fallback))
                          }
                      }
                      // The header's "Save draft" runs this.
                      saveDraftAction[0] = {
                          if (isUploadingPhoto) {
                              saveAfterUpload = true
                              UiMessages.show(sharedText("save_waits_for_photos"), long = true)
                          } else runSave {
                              val fallback = resolveFallbackGeocode()
                              onSaveDraft(buildListing(ListingStatus.DRAFT, fallback))
                          }
                      }

                      ProPrimaryButton(
                          text = if (currentStep < totalSteps - 1) appString(Res.string.next) else if (onListingUpdated != null) appString(Res.string.save_changes) else appString(Res.string.publish_listing),
                          onClick = {
                              if (currentStep < totalSteps - 1) {
                                  currentStep++
                              } else if (onListingUpdated != null) {
                                  saveChangesAction[0]()
                              } else {
                                  runSave {
                                      val fallback = resolveFallbackGeocode()
                                      onListingCreated(buildListing(ListingStatus.ACTIVE, fallback))
                                  }
                              }
                          },
                          modifier = Modifier.weight(1f),
                          isLoading = isSaving && currentStep == totalSteps - 1,
                          enabled = if (isSaving) false else if (currentStep < totalSteps - 1) {
                              // The pin is needed before Divisions too: otherwise a host could price everything and only then
                              // find Publish blocked by step 1.
                              (title.isNotBlank() || streetAddress.isNotBlank()) && pickedLatLng != null
                          } else {
                              publishBlocker == null
                          }
                      )
                  }
              }
              // Messages (Undo after deleting a division, upload errors) show over the wizard: the shell's host is behind it.
              ProHostSnackbarHost(
                  modifier = Modifier
                      .align(Alignment.BottomCenter)
                      .windowInsetsPadding(WindowInsets.safeDrawing.union(WindowInsets(bottom = outerBottom)))
                      .padding(bottom = 72.dp)
              )
            }
        }

          if (showDiscardDialog) {
              ProHostDialog(
                  onDismissRequest = { showDiscardDialog = false },
                  title = { Text(appString(Res.string.discard_changes_title)) },
                  text = { Text(appString(Res.string.discard_changes_body)) },
                  confirmButton = {
                      CustomButton(
                          text = appString(Res.string.save),
                          onClick = { showDiscardDialog = false; saveChangesAction[0]() },
                          enabled = publishBlocker == null,
                          compact = true
                      )
                  },
                  dismissButton = {
                      CustomButton(
                          text = appString(Res.string.discard),
                          onClick = { showDiscardDialog = false; onDismiss() },
                          variant = CustomButtonVariant.OUTLINED,
                          compact = true
                      )
                  }
              )
          }

          if (confirmSwitchToWhole) {
              ProHostDialog(
                  onDismissRequest = { confirmSwitchToWhole = false },
                  title = { Text(appString(Res.string.switch_to_whole_title)) },
                  text = { Text(appString(Res.string.switch_to_whole_body)) },
                  confirmButton = {
                      CustomButton(
                          text = appString(Res.string.switch_to_whole_confirm),
                          onClick = { confirmSwitchToWhole = false; applySwitchToWhole() },
                          compact = true
                      )
                  },
                  dismissButton = {
                      CustomButton(
                          text = appString(Res.string.close),
                          onClick = { confirmSwitchToWhole = false },
                          variant = CustomButtonVariant.OUTLINED,
                          compact = true
                      )
                  }
              )
          }

        editingDivision?.let { index ->
            val booked = divisions.getOrNull(index)?.let { it.id in bookedDivisionIds } == true
            DivisionSheet(
                spaceId = listingId,
                initial = divisions.getOrNull(index),
                hasBookings = booked,
                onChangePrice = if (booked) onChangeBookedPrice else null,
                onSave = { saved ->
                    divisions = if (index in divisions.indices) {
                        divisions.mapIndexed { i, existing -> if (i == index) saved else existing }
                    } else divisions + saved
                    editingDivision = null
                    hasUserTyped = true
                },
                onDismiss = { editingDivision = null },
                operatingDays = operatingDays.toList(),
                openingHour = openingHour,
                closingHour = closingHour,
                availableAmenities = availableAmenities,
                onAddCustomAmenity = { name, divisionTypeId -> onAddCustomSchemaItem("AMENITY", name, listOf(divisionTypeId)) },
                attendeeTemplates = attendeeTemplates
            )
        }

        if (showFacilityDialog) {
            FacilityPickerDialog(
                facilities = masterFacilities,
                selectedFacilities = selectedFacilities,
                onDismiss = { showFacilityDialog = false },
                onSave = { selectedFacilities = it },
                onAddNewFacility = { newFac ->
                    masterFacilities = masterFacilities + newFac
                    onAddCustomSchemaItem("FACILITY", newFac, emptyList())
                }
            )
        }

    }
}

/** One house rule as a label and a switch. */
@Composable
private fun RuleSwitch(label: String, checked: Boolean, onCheckedChange: (Boolean) -> Unit) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
        modifier = Modifier.fillMaxWidth()
    ) {
        Text(label, style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f))
        Switch(checked = checked, onCheckedChange = onCheckedChange)
    }
}

/**
 * The wizard's progress: one segment per step (filled up to the current one) with its name under it. Finished steps are
 * tappable to go back; later ones are not (each step's gate decides when Next unlocks).
 */
@Composable
private fun WizardStepBar(steps: List<String>, current: Int, onStepClick: (Int) -> Unit, allReachable: Boolean = false) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(Spacing.sm)
    ) {
        steps.forEachIndexed { index, name ->
            val done = index < current
            val active = index == current
            Column(
                modifier = Modifier
                    .weight(1f)
                    .clip(MaterialTheme.shapes.extraSmall)
                    .then(if (done || (allReachable && !active)) Modifier.clickable(role = androidx.compose.ui.semantics.Role.Tab) { onStepClick(index) } else Modifier)
                    .semantics {
                        selected = active
                        stateDescription = name
                    }
                    .padding(vertical = Spacing.xs),
                verticalArrangement = Arrangement.spacedBy(Spacing.sm)
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(4.dp)
                        .clip(CircleShape)
                        .background(
                            if (done || active) MaterialTheme.colorScheme.primary
                            else MaterialTheme.colorScheme.surfaceContainerHighest
                        )
                )
                Text(
                    text = name,
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = if (active) FontWeight.Bold else FontWeight.Normal,
                    color = if (active) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                )
            }
        }
    }
}

@Composable
private fun FacilityPickerDialog(
    facilities: List<String>,
    selectedFacilities: Set<String>,
    onDismiss: () -> Unit,
    onSave: (Set<String>) -> Unit,
    onAddNewFacility: (String) -> Unit
) {
    var query by remember { mutableStateOf("") }
    var currentSelected by remember { mutableStateOf(selectedFacilities) }
    var newFacilityInput by remember { mutableStateOf("") }

    val filtered = remember(facilities, query) {
        // Shown in the app's language, so a host may search in either.
        facilities.filter { it.contains(query, ignoreCase = true) || localizedLabel(it).contains(query, ignoreCase = true) }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            shape = MaterialTheme.shapes.extraLarge,
            color = MaterialTheme.colorScheme.surfaceContainerHigh,
            modifier = Modifier.tabletMaxWidth().fillMaxWidth(0.95f).fillMaxHeight(0.88f).padding(8.dp)
        ) {
            Column {
                ProHostSheetHeader(
                    title = appString(Res.string.select_shared_essential_facilities),
                    inDialog = true,
                    trailing = {
                        IconButton(onClick = onDismiss) { Icon(Icons.Default.Close, contentDescription = appString(Res.string.close)) }
                    }
                )
                Column(
                    modifier = Modifier.fillMaxSize().padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(Spacing.md)
                ) {
                    InputField(
                        value = query,
                        onValueChange = { query = it },
                        label = "",
                        placeholder = appString(Res.string.search_facilities),
                        leadingIcon = Icons.Default.Search,
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true
                    )

                    LazyColumn(
                        modifier = Modifier.weight(1f).fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(Spacing.xs)
                    ) {
                        items(filtered, key = { it }) { facility ->
                            val isChecked = currentSelected.contains(facility)
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(MaterialTheme.shapes.small)
                                    .clickable {
                                        currentSelected = if (isChecked) currentSelected - facility else currentSelected + facility
                                    }
                                    .padding(horizontal = 8.dp, vertical = 6.dp)
                            ) {
                                Checkbox(
                                    checked = isChecked,
                                    onCheckedChange = { checked ->
                                        currentSelected = if (checked) currentSelected + facility else currentSelected - facility
                                    }
                                )
                                Spacer(modifier = Modifier.width(Spacing.sm))
                                Text(localizedLabel(facility), style = MaterialTheme.typography.bodyMedium)
                            }
                        }
                    }

                    HorizontalDivider()

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(Spacing.sm),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        InputField(
                            value = newFacilityInput,
                            onValueChange = { newFacilityInput = it },
                            label = "",
                            placeholder = appString(Res.string.add_new_to_master_list),
                            modifier = Modifier.weight(1f),
                            singleLine = true
                        )
                        CustomButton(
                            text = appString(Res.string.add_new),
                            onClick = {
                                val trimmed = newFacilityInput.trim()
                                if (trimmed.isNotBlank() && !facilities.contains(trimmed)) {
                                    onAddNewFacility(trimmed)
                                    currentSelected = currentSelected + trimmed
                                    newFacilityInput = ""
                                }
                            }
                        )
                    }

                    CustomButton(
                        text = appString(Res.string.save_apply_x_selected, currentSelected.size),
                        onClick = { onSave(currentSelected); onDismiss() },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
        }
    }
}

/** A small section title inside a wizard step. */
@Composable
private fun WizardSectionLabel(text: String) {
    Text(
        text,
        style = MaterialTheme.typography.titleSmall,
        fontWeight = FontWeight.Bold,
        color = MaterialTheme.colorScheme.onSurface,
        modifier = Modifier
            .padding(top = Spacing.sm)
            .semantics { heading() }
    )
}

/** The Lebanese governorate whose centre is closest to a pin (legacy governorate-keyed fields). */
private fun nearestGovernorate(lat: Double, lng: Double): Governorate =
    Governorate.values().minBy { (it.centerLat - lat) * (it.centerLat - lat) + (it.centerLng - lng) * (it.centerLng - lng) }


/** The listing's facilities as small chips (wizard step 2 and the listing page use the same look). */
@OptIn(androidx.compose.foundation.layout.ExperimentalLayoutApi::class)
@Composable
fun FacilityChipRow(facilities: List<String>) {
    androidx.compose.foundation.layout.FlowRow(
        horizontalArrangement = Arrangement.spacedBy(com.example.ui.theme.Spacing.xs),
        verticalArrangement = Arrangement.spacedBy(com.example.ui.theme.Spacing.xs)
    ) {
        facilities.forEach { facility ->
            Surface(shape = com.example.ui.theme.Radius.Full, color = MaterialTheme.colorScheme.secondaryContainer.copy(alpha = 0.6f)) {
                Row(modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.CheckCircle, contentDescription = null, tint = MaterialTheme.proColors.success, modifier = Modifier.size(14.dp))
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(com.example.ui.util.localizedLabel(facility), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurface)
                }
            }
        }
    }
}
