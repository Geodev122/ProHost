package com.example.ui.components

import com.example.ui.util.localizedLabel
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.foundation.verticalScroll
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import com.example.data.model.*
import com.example.ui.theme.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import com.example.shared.resources.Res
import com.example.shared.resources.change_price
import com.example.shared.resources.price_locked_booked
import com.example.shared.resources.add
import com.example.shared.resources.add_blocked_time
import com.example.shared.resources.add_division
import com.example.shared.resources.add_hashtag
import com.example.shared.resources.add_tier
import com.example.shared.resources.add_x
import com.example.shared.resources.amenities
import com.example.shared.resources.attendee_tiers
import com.example.shared.resources.back
import com.example.shared.resources.blocked_times_optional
import com.example.shared.resources.booking_window
import com.example.shared.resources.booking_window_hint
import com.example.shared.resources.cancel
import com.example.shared.resources.close
import com.example.shared.resources.custom_hours
import com.example.shared.resources.max_capacity
import com.example.shared.resources.max_capacity_hint
import com.example.shared.resources.publish_needs_capacity
import com.example.shared.resources.discard
import com.example.shared.resources.discard_changes_body
import com.example.shared.resources.discard_changes_title
import com.example.shared.resources.division_hashtags_hint
import com.example.shared.resources.division_how_rented
import com.example.shared.resources.division_how_rented_hint
import com.example.shared.resources.division_name
import com.example.shared.resources.division_name_placeholder
import com.example.shared.resources.division_photos_hint
import com.example.shared.resources.division_pick_times
import com.example.shared.resources.division_set_prices
import com.example.shared.resources.division_what_is_it
import com.example.shared.resources.done_x_selected
import com.example.shared.resources.e_g_1_20_people_at_8_per_person_21_60_at_6
import com.example.shared.resources.e_g_dentalclinic
import com.example.shared.resources.e_g_weekly_maintenance
import com.example.shared.resources.edit_division
import com.example.shared.resources.end_hour_after_start
import com.example.shared.resources.from
import com.example.shared.resources.from_hh_mm
import com.example.shared.resources.hashtags
import com.example.shared.resources.max_attendees
import com.example.shared.resources.min_attendees
import com.example.shared.resources.more_amenities
import com.example.shared.resources.more_options
import com.example.shared.resources.no_limit
import com.example.shared.resources.no_matches
import com.example.shared.resources.off_follows_the_space_s_hours
import com.example.shared.resources.person
import com.example.shared.resources.reason_optional_2
import com.example.shared.resources.remove
import com.example.shared.resources.remove_blocked_time
import com.example.shared.resources.remove_tier
import com.example.shared.resources.rent_mode_fixed
import com.example.shared.resources.rent_mode_fixed_hint
import com.example.shared.resources.rent_mode_per_person
import com.example.shared.resources.rent_mode_per_person_hint
import com.example.shared.resources.room_amenities
import com.example.shared.resources.room_photos
import com.example.shared.resources.save_division
import com.example.shared.resources.search_or_type_new
import com.example.shared.resources.this_room_has_its_own_schedule
import com.example.shared.resources.this_tier_is_turned_off
import com.example.shared.resources.tier_name
import com.example.shared.resources.tiers_are_saved_with_the_room_tap_save_bel
import com.example.shared.resources.to
import com.example.shared.resources.to_hh_mm
import com.example.shared.resources.to_must_be_at_least_from
import com.example.shared.resources.turn_on
import com.example.shared.resources.use_templates
import com.example.ui.util.Bookability
import com.example.ui.util.OpenTimes
import com.example.ui.util.PriceInput
import com.example.ui.util.QuickPrice
import com.example.ui.util.appString
import com.example.ui.util.sharedText
import com.example.ui.util.chipDays
import com.example.shared.resources.division_save_hint
import com.example.shared.resources.monthly_window_invalid

/**
 * One division of a listing (a room, desk, hall…): name, type, amenities, photos, pricing and optional own hours. The
 * Create Listing wizard shows it in [DivisionSheet]; [initial] edits an existing division, null adds a new one, and
 * [onSave] returns the finished division (Save is enabled only once it has a name and a real price).
 *
 * [operatingDays]/[openingHour]/[closingHour] come from the space's own [SpaceOperatingSchedule] — the pricing editor
 * keys its Hourly/Shift/Day tables off these, so a division can never offer a slot outside the space's hours.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun SubdivisionForm(
    spaceId: String,
    initial: Subdivision?,
    onSave: (Subdivision) -> Unit,
    onCancel: () -> Unit,
    operatingDays: List<String> = listOf("Mon", "Tue", "Wed", "Thu", "Fri", "Sat"),
    openingHour: String = "08:00",
    closingHour: String = "20:00",
    modifier: Modifier = Modifier,
    // Schema-driven amenity catalog — if non-empty replaces the hardcoded fallback below.
    availableAmenities: List<SchemaItem> = emptyList(),
    // Write-back: called when the host types a custom amenity; auto-tags to current
    // division type. No-op default so unupdated callers don't crash.
    onAddCustomAmenity: ((name: String, divisionTypeId: String) -> Unit)? = null,
    // Admin attendee packages — host can copy them as a starting point for tiers.
    attendeeTemplates: List<AttendeePackage> = emptyList(),
    // The division has pending or accepted bookings that have not ended: its rental type stays as it is.
    hasBookings: Boolean = false,
    // Booked and editable by its host: prices change only through Change price (changeSlotPrice), which tells the renters.
    onChangePrice: (() -> Unit)? = null,
    // Told when something typed here would be lost by closing the form (DivisionSheet asks before it closes then).
    onUnsavedChange: (Boolean) -> Unit = {}
) {
    val priceLocked = hasBookings && onChangePrice != null
    val coroutineScope = rememberCoroutineScope()
    val storageService = remember { com.example.data.repository.RepositoryDefaults.storage() }
    val initialOverride = initial?.scheduleOverride

    var subName by remember { mutableStateOf(initial?.name ?: "") }
    var subType by remember { mutableStateOf(initial?.type ?: Level2Type.ROOMS) }
    var subAmenitiesSelected by remember { mutableStateOf(initial?.amenities?.toSet() ?: setOf()) }
    var subHashtags by remember { mutableStateOf(initial?.hashtags ?: listOf()) }
    var hashtagInput by remember { mutableStateOf("") }
    var showMoreOptions by remember { mutableStateOf(initial?.scheduleOverride != null || initial?.hashtags?.isNotEmpty() == true || initial?.pricing?.bookingHorizonMonths != null || initial?.capacity != null || initial?.amenities?.isNotEmpty() == true) }
    var showAmenityPicker by remember { mutableStateOf(false) }
    var subImageUrls by remember { mutableStateOf(initial?.imageUrls ?: listOf()) }
    var isUploadingSubImage by remember { mutableStateOf(false) }
    // uploadAndGetUrl already catches its own failures and returns null — this
    // surfaces that instead of letting the picker silently do nothing, same
    // pattern as CreateListingDialog's photoUploadError.
    var subImageUploadError by remember { mutableStateOf<String?>(null) }
    var subPricing by remember { mutableStateOf(initial?.pricing ?: RentalPricingConfig.default()) }
    var subPricingMode by remember { mutableStateOf(initial?.pricingMode ?: SubdivisionPricingMode.STRATEGY_BASED) }
    var subCapacity by remember { mutableStateOf<Int?>(initial?.capacity) }
    var subCapacityInput by remember { mutableStateOf(initial?.capacity?.toString() ?: "") }
    var subMinAttendees by remember { mutableStateOf<Int?>(initial?.minAttendees) }
    var subMinAttendeesInput by remember { mutableStateOf(initial?.minAttendees?.toString() ?: "") }
    var subAttendeeTiers by remember { mutableStateOf(initial?.attendeeTiers ?: listOf()) }

    // Per-division operating-schedule override — off by default, meaning this room
    // just follows the whole space's own SpaceOperatingSchedule (the common case).
    // Turning it on seeds from the space's current hours/days so the host is editing
    // a delta (e.g. "this exam room closes at 17:00, not 20:00"), not starting blank.
    var subScheduleOverrideEnabled by remember { mutableStateOf(initialOverride != null) }
    var subOverrideOpeningHour by remember { mutableStateOf(initialOverride?.openingHour ?: openingHour) }
    var subOverrideClosingHour by remember { mutableStateOf(initialOverride?.closingHour ?: closingHour) }
    var subOverrideDays by remember { mutableStateOf(initialOverride?.chipDays() ?: operatingDays.toSet()) }
    var subOverrideBlackouts by remember { mutableStateOf(initialOverride?.blackoutSlots ?: listOf()) }
    var blackoutDay by remember { mutableStateOf(subOverrideDays.firstOrNull() ?: "Mon") }
    var blackoutStart by remember { mutableStateOf("18:00") }
    var blackoutEnd by remember { mutableStateOf("22:00") }
    var blackoutReason by remember { mutableStateOf("") }

    // Id generated up front so photos upload to their final path before the division
    // itself is saved; an edited division keeps its own id (bookings reference it).
    val pendingSubId = remember { initial?.id ?: ("SUB-" + com.example.util.Ids.uuid().take(6).uppercase()) }


    fun buildCurrentSubdivision(): Subdivision = Subdivision(
        id = pendingSubId,
        name = subName,
        type = subType,
        imageUrls = subImageUrls,
        amenities = subAmenitiesSelected.toList(),
        hashtags = subHashtags,
        pricing = if (subPricingMode == SubdivisionPricingMode.PER_ATTENDEE) {
            com.example.ui.util.AttendeePricing.markShifts(subPricing)
        } else subPricing,
        pricingMode = subPricingMode,
        capacity = subCapacity,
        minAttendees = subMinAttendees,
        attendeeTiers = if (subPricingMode == SubdivisionPricingMode.PER_ATTENDEE) subAttendeeTiers else emptyList(),
        // The room's D- code (server-assigned) is kept: a save without it made the server mint a new one every time.
        displayCode = initial?.displayCode ?: "",
        scheduleOverride = if (subScheduleOverrideEnabled) {
            SpaceOperatingSchedule(
                openingHour = subOverrideOpeningHour,
                closingHour = subOverrideClosingHour,
                operatingDays = subOverrideDays.toList(),
                // Sunday is the Sun chip of the days (the separate Sunday switch is gone).
                isSundayOperating = "Sun" in subOverrideDays,
                blackoutSlots = subOverrideBlackouts,
                // The room's closed dates are edited elsewhere: keep them (a sheet save used to wipe them).
                closedDates = initialOverride?.closedDates ?: emptyList()
            )
        } else null
    )

    // What the form held when it opened; anything different (or a photo still uploading) is work that closing would lose.
    val asOpened = remember { buildCurrentSubdivision() }
    val hasUnsavedWork = isUploadingSubImage || buildCurrentSubdivision() != asOpened
    LaunchedEffect(hasUnsavedWork) { onUnsavedChange(hasUnsavedWork) }

    // The hours this division's prices follow: its own when switched on, else the place's. Times that open newly get the one price.
    fun currentTimes(): OpenTimes =
        if (subScheduleOverrideEnabled) OpenTimes(subOverrideDays.toList(), subOverrideOpeningHour, subOverrideClosingHour)
        else OpenTimes(operatingDays, openingHour, closingHour)
    fun changeTimes(change: () -> Unit) {
        val before = currentTimes()
        change()
        if (subPricingMode != SubdivisionPricingMode.PER_ATTENDEE) subPricing = QuickPrice.followOpenTimes(subPricing, before, currentTimes())
    }

    val pickDivisionImages = rememberImagesPicker { files ->
        coroutineScope.launch {
            isUploadingSubImage = true
            subImageUploadError = null
            val (urls, error) = uploadPickedPhotos(files, storageService) { imageId, bytes ->
                storageService.uploadSubdivisionImageBytes(
                    spaceId = spaceId,
                    subdivisionId = pendingSubId,
                    imageId = imageId,
                    rawBytes = bytes,
                    fileExtension = "jpg"
                )
            }
            subImageUrls = subImageUrls + urls
            subImageUploadError = error
            isUploadingSubImage = false
        }
    }

    val weekDayOrder = listOf("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")
    // Use schema-driven amenities when available, filtering by current division type scope.
    // Falls back to the hardcoded defaults only when no schema has been loaded yet.
    val amenityCatalog = remember(availableAmenities, subType) {
        if (availableAmenities.isNotEmpty()) {
            availableAmenities
                .filter { it.scopedToIds.isEmpty() || it.scopedToIds.contains(subType.name) }
                .map { it.name }
        } else {
            listOf(
                "A/C Climate Control", "Dual-Monitor Setup", "Whiteboard / Presentation Kit",
                "High-Speed Wi-Fi", "Soundproofing", "Ergonomic Seating", "Storage Locker",
                "Keyless Access Control", "Privacy Partition", "Natural Lighting", "Standing Desk"
            )
        }
    }
    val isPerAttendee = subPricingMode == SubdivisionPricingMode.PER_ATTENDEE
    // The one reason Save is disabled for a per-attendee room, shown under the tiers — never
    // a silently greyed-out button.
    val attendeeBlocker: String? = if (!isPerAttendee) null else {
        val built = buildCurrentSubdivision()
        when {
            subAttendeeTiers.isEmpty() -> sharedText("add_at_least_one_pricing_tier")
            com.example.ui.util.AttendeePricing.tiersFor(built).isEmpty() -> sharedText("give_at_least_one_tier_a_price_per_person")
            subAttendeeTiers.any { t -> t.maxAttendees.let { it != null && it < t.minAttendees } } -> sharedText("a_tier_s_to_is_below_its_from")
            !built.pricing.hasRealPrice() -> sharedText("pick_at_least_one_hour_shift_or_day_this_r")
            (subCapacity ?: Int.MAX_VALUE) < (subMinAttendees ?: 1) -> sharedText("max_attendees_is_below_min_attendees")
            else -> null
        }
    }
    // Monthly: an end month before the start month would offer nothing.
    val monthlyWindowInvalid = subPricing.monthly?.let { m ->
        val toM = m.toMonth
        val toY = m.toYear
        subPricing.strategyType == RentalStrategyType.MONTHLY && !m.isIndefinite && toM != null && toY != null &&
            (toY * 12 + toM) < (m.fromYear * 12 + m.fromMonth)
    } == true
    // A booked price is read-only here, so a stored shift with odd hours must not block saving the rest.
    val endsBeforeStart = !priceLocked && Bookability.endsBeforeStart(
        subPricing, currentTimes().let { SpaceOperatingSchedule(openingHour = it.openingHour, closingHour = it.closingHour) }
    )
    val isSubFormValid = subName.isNotBlank() && !monthlyWindowInvalid && !endsBeforeStart && if (isPerAttendee) {
        attendeeBlocker == null
    } else {
        subPricing.hasRealPrice() && (subCapacity ?: 0) > 0
    }

    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.lg)) {

        // Pickers declared up-front so they render on top of everything
        if (showAmenityPicker) {
            SearchablePickerDialog(
                title = appString(Res.string.room_amenities),
                options = amenityCatalog,
                selected = subAmenitiesSelected,
                multiSelect = true,
                onToggle = { amen ->
                    subAmenitiesSelected = if (amen in subAmenitiesSelected) subAmenitiesSelected - amen else subAmenitiesSelected + amen
                },
                onDismiss = { showAmenityPicker = false },
                onAddCustom = if (onAddCustomAmenity != null) { name ->
                    onAddCustomAmenity.invoke(name, subType.name)
                } else null
            )
        }

        // Live preview: the card this division becomes in Step 3.
        DivisionCard(division = buildCurrentSubdivision(), onClick = null, onDelete = null)

        FormSection(title = appString(Res.string.room_photos), hint = appString(Res.string.division_photos_hint)) {
            ListingPhotoStrip(
                urls = subImageUrls,
                isUploading = isUploadingSubImage,
                error = subImageUploadError,
                onAdd = { pickDivisionImages() },
                onRemove = { url -> subImageUrls = subImageUrls - url }
            )
        }

        FormSection(title = appString(Res.string.division_what_is_it)) {
            InputField(
                value = subName,
                onValueChange = { subName = it },
                label = appString(Res.string.division_name),
                placeholder = appString(Res.string.division_name_placeholder, localizedLabel(subType.displayName)),
                modifier = Modifier.fillMaxWidth(),
                singleLine = true
            )
            FlowRow(horizontalArrangement = Arrangement.spacedBy(Spacing.sm), verticalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                Level2Type.values().forEach { type ->
                    FilterChip(
                        selected = subType == type,
                        onClick = { subType = type },
                        label = { Text(localizedLabel(type.displayName)) },
                        leadingIcon = { Icon(iconFor(type), contentDescription = null, modifier = Modifier.size(18.dp)) }
                    )
                }
            }
        }

        if (priceLocked) FormSection(title = appString(Res.string.division_how_rented)) {
            Text(appString(Res.string.price_locked_booked), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            CustomButton(text = appString(Res.string.change_price), onClick = { onChangePrice?.invoke() }, variant = CustomButtonVariant.OUTLINED)
        } else FormSection(title = appString(Res.string.division_how_rented), hint = appString(Res.string.division_how_rented_hint)) {
            RentalPricingConfigEditor(
                config = subPricing,
                operatingDays = if (subScheduleOverrideEnabled) subOverrideDays.toList() else operatingDays,
                openingHour = if (subScheduleOverrideEnabled) subOverrideOpeningHour else openingHour,
                closingHour = if (subScheduleOverrideEnabled) subOverrideClosingHour else closingHour,
                onConfigChange = { subPricing = it },
                strategyLocked = hasBookings,
                availabilityOnly = isPerAttendee,
                afterStrategy = {
                    // Per person is not offered for Monthly, which is a whole-month lease.
                    if (subPricing.strategyType != RentalStrategyType.MONTHLY) {
                        ChoiceGrid(
                            choices = listOf(
                                Choice(SubdivisionPricingMode.STRATEGY_BASED, Icons.Default.Payments, appString(Res.string.rent_mode_fixed), appString(Res.string.rent_mode_fixed_hint)),
                                Choice(SubdivisionPricingMode.PER_ATTENDEE, Icons.Default.Groups, appString(Res.string.rent_mode_per_person), appString(Res.string.rent_mode_per_person_hint))
                            ),
                            selected = subPricingMode,
                            onSelect = { mode ->
                                // Booked rooms keep their pricing mode: switching it would re-shape the room under live bookings.
                                if (mode != subPricingMode && !hasBookings) {
                                    subPricingMode = mode
                                    subPricing = if (mode == SubdivisionPricingMode.PER_ATTENDEE) {
                                        com.example.ui.util.AttendeePricing.toAvailabilityMarkers(subPricing)
                                    } else com.example.ui.util.AttendeePricing.clearAvailabilityMarkers(subPricing)
                                }
                            }
                        )
                    }
                    Text(
                        if (isPerAttendee) appString(Res.string.division_pick_times) else appString(Res.string.division_set_prices),
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.padding(top = Spacing.sm)
                    )
                }
            )
            if (isPerAttendee) {
                Row(horizontalArrangement = Arrangement.spacedBy(Spacing.sm), modifier = Modifier.fillMaxWidth()) {
                    InputField(
                        value = subMinAttendeesInput,
                        onValueChange = { raw ->
                            val digits = raw.filter { it.isDigit() }
                            subMinAttendeesInput = digits
                            subMinAttendees = digits.toIntOrNull()?.takeIf { it > 0 }
                        },
                        label = appString(Res.string.min_attendees),
                        placeholder = "1",
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(1f)
                    )
                    InputField(
                        value = subCapacityInput,
                        onValueChange = { raw ->
                            val digits = raw.filter { it.isDigit() }
                            subCapacityInput = digits
                            subCapacity = digits.toIntOrNull()?.takeIf { it > 0 }
                        },
                        label = appString(Res.string.max_attendees),
                        placeholder = appString(Res.string.no_limit),
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(1f)
                    )
                }
                AttendeeTierEditor(
                    tiers = subAttendeeTiers,
                    templates = attendeeTemplates,
                    onTiersChange = { subAttendeeTiers = it }
                )
                if (attendeeBlocker != null) {
                    Text(
                        attendeeBlocker,
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.error
                    )
                } else {
                    Text(
                        appString(Res.string.tiers_are_saved_with_the_room_tap_save_bel),
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.proColors.success
                    )
                }
            }
        }

        // Owner, 21 Dec 2026: hosts state how many people a space fits (a desk is 1, a room with three chairs is 3).
        // Per-person divisions set their numbers with their tiers above, so they get no such field.
        if (!isPerAttendee) FormSection(title = appString(Res.string.max_capacity)) {
            InputField(
                value = subCapacityInput,
                onValueChange = { raw ->
                    val digits = raw.filter { it.isDigit() }.take(4)
                    subCapacityInput = digits
                    subCapacity = digits.toIntOrNull()?.takeIf { it > 0 }
                },
                label = appString(Res.string.max_capacity),
                helperText = appString(Res.string.max_capacity_hint),
                leadingIcon = Icons.Default.People,
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                modifier = Modifier.fillMaxWidth()
            )
        }

        // Rarely needed settings stay folded away.
        TextButton(onClick = { showMoreOptions = !showMoreOptions }) {
            Text(appString(Res.string.more_options), style = MaterialTheme.typography.labelLarge)
            Icon(if (showMoreOptions) Icons.Default.ExpandLess else Icons.Default.ExpandMore, contentDescription = null)
        }
        if (showMoreOptions) {
            FormSection(title = appString(Res.string.amenities)) {
                val quickAmenities = (amenityCatalog.take(8) + subAmenitiesSelected).distinct()
                FlowRow(horizontalArrangement = Arrangement.spacedBy(Spacing.sm), verticalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                    quickAmenities.forEach { amenity ->
                        val on = amenity in subAmenitiesSelected
                        FilterChip(
                            selected = on,
                            onClick = { subAmenitiesSelected = if (on) subAmenitiesSelected - amenity else subAmenitiesSelected + amenity },
                            label = { Text(localizedLabel(amenity)) },
                            leadingIcon = if (on) {
                                { Icon(Icons.Default.Check, contentDescription = null, modifier = Modifier.size(16.dp)) }
                            } else null
                        )
                    }
                    AssistChip(
                        onClick = { showAmenityPicker = true },
                        label = { Text(appString(Res.string.more_amenities)) },
                        leadingIcon = { Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(16.dp)) }
                    )
                }
            }
            if (subPricing.strategyType != RentalStrategyType.MONTHLY) {
                FormSection(title = appString(Res.string.booking_window), hint = appString(Res.string.booking_window_hint)) {
                    BookingWindowStepper(
                        months = subPricing.bookingHorizonMonths,
                        onChange = { subPricing = subPricing.copy(bookingHorizonMonths = it) }
                    )
                }
            }
            FormSection(title = appString(Res.string.hashtags), hint = appString(Res.string.division_hashtags_hint)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(Spacing.sm),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    InputField(
                        value = hashtagInput,
                        onValueChange = { hashtagInput = it.trimStart('#').replace(" ", "") },
                        label = "",
                        placeholder = appString(Res.string.e_g_dentalclinic),
                        prefix = "#",
                        singleLine = true,
                        modifier = Modifier.weight(1f)
                    )
                    IconButton(
                        onClick = {
                            val tag = hashtagInput.trim().trimStart('#')
                            if (tag.isNotBlank() && !subHashtags.contains(tag)) {
                                subHashtags = subHashtags + tag
                            }
                            hashtagInput = ""
                        },
                        enabled = hashtagInput.trim().isNotBlank()
                    ) {
                        Icon(Icons.Default.Add, contentDescription = appString(Res.string.add_hashtag), tint = MaterialTheme.colorScheme.primary)
                    }
                }
                if (subHashtags.isNotEmpty()) {
                    androidx.compose.foundation.layout.FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(Spacing.xs),
                        verticalArrangement = Arrangement.spacedBy(Spacing.xs)
                    ) {
                        subHashtags.forEach { tag ->
                            InputChip(
                                selected = false,
                                onClick = { subHashtags = subHashtags - tag },
                                label = { Text("#$tag", style = MaterialTheme.typography.labelSmall) },
                                trailingIcon = { Icon(Icons.Default.Close, contentDescription = appString(Res.string.remove), modifier = Modifier.size(14.dp)) }
                            )
                        }
                    }
                }
            }
            FormSection(title = appString(Res.string.custom_hours)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        if (subScheduleOverrideEnabled) appString(Res.string.this_room_has_its_own_schedule) else appString(Res.string.off_follows_the_space_s_hours),
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.weight(1f)
                    )
                    Switch(
                        checked = subScheduleOverrideEnabled,
                        onCheckedChange = { enabled ->
                            changeTimes {
                                subScheduleOverrideEnabled = enabled
                                if (enabled) {
                                    subOverrideOpeningHour = openingHour
                                    subOverrideClosingHour = closingHour
                                    subOverrideDays = operatingDays.toSet()
                                }
                            }
                        }
                    )
                }
                if (subScheduleOverrideEnabled) {
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.4f))
                    OperatingScheduleEditorSection(
                        openingHour = subOverrideOpeningHour,
                        onOpeningHourChange = { changeTimes { subOverrideOpeningHour = it } },
                        closingHour = subOverrideClosingHour,
                        onClosingHourChange = { changeTimes { subOverrideClosingHour = it } },
                        selectedDays = subOverrideDays,
                        onDaysChange = { days -> changeTimes { subOverrideDays = days } }
                    )

                    // Room-specific blocked time — independent of the whole space's blackout slots.
                    Text(appString(Res.string.blocked_times_optional), style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold)
                    if (subOverrideBlackouts.isNotEmpty()) {
                        Column(verticalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                            subOverrideBlackouts.forEach { slot ->
                                Surface(
                                    color = MaterialTheme.colorScheme.errorContainer.copy(alpha = 0.3f),
                                    shape = MaterialTheme.shapes.small,
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = Spacing.md, vertical = Spacing.xs),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Text(
                                            "${localizedLabel(slot.dayOfWeek)}  ${slot.startTime}–${slot.endTime}" +
                                                if (slot.reason.isNotBlank()) "  ·  ${slot.reason}" else "",
                                            style = MaterialTheme.typography.labelSmall,
                                            modifier = Modifier.weight(1f)
                                        )
                                        IconButton(
                                            onClick = { subOverrideBlackouts = subOverrideBlackouts.filterNot { it.id == slot.id } },
                                            modifier = Modifier.size(40.dp)
                                        ) {
                                            Icon(Icons.Default.Close, contentDescription = appString(Res.string.remove_blocked_time), modifier = Modifier.size(14.dp))
                                        }
                                    }
                                }
                            }
                        }
                    }
                    val blackoutDayOptions = weekDayOrder.filter { it in subOverrideDays }
                    if (blackoutDayOptions.isNotEmpty()) {
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(Spacing.sm)) {
                            items(blackoutDayOptions) { day ->
                                FilterChip(
                                    selected = blackoutDay == day,
                                    onClick = { blackoutDay = day },
                                    label = { Text(localizedLabel(day), style = MaterialTheme.typography.labelSmall) }
                                )
                            }
                        }
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(Spacing.sm)) {
                            InputField(
                                value = blackoutStart,
                                onValueChange = { blackoutStart = it },
                                label = appString(Res.string.from_hh_mm),
                                modifier = Modifier.weight(1f),
                                singleLine = true
                            )
                            InputField(
                                value = blackoutEnd,
                                onValueChange = { blackoutEnd = it },
                                label = appString(Res.string.to_hh_mm),
                                modifier = Modifier.weight(1f),
                                singleLine = true
                            )
                        }
                        InputField(
                            value = blackoutReason,
                            onValueChange = { blackoutReason = it },
                            label = appString(Res.string.reason_optional_2),
                            placeholder = appString(Res.string.e_g_weekly_maintenance),
                            modifier = Modifier.fillMaxWidth(),
                            singleLine = true
                        )
                        OutlinedButton(
                            onClick = {
                                subOverrideBlackouts = subOverrideBlackouts + BlackoutSlot(
                                    dayOfWeek = blackoutDay,
                                    startTime = blackoutStart,
                                    endTime = blackoutEnd,
                                    reason = blackoutReason.ifBlank { sharedText("blocked") }
                                )
                                blackoutReason = ""
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(Spacing.sm))
                            Text(appString(Res.string.add_blocked_time), style = MaterialTheme.typography.labelSmall)
                        }
                    }
                }
            }
        }

        // ── Save / cancel ─────────────────────────────────────────────────
        if (!isSubFormValid && attendeeBlocker == null) {
            Text(
                appString(
                    when {
                        endsBeforeStart -> Res.string.end_hour_after_start
                        monthlyWindowInvalid -> Res.string.monthly_window_invalid
                        subName.isNotBlank() && subPricing.hasRealPrice() && (subCapacity ?: 0) <= 0 -> Res.string.publish_needs_capacity
                        else -> Res.string.division_save_hint
                    }
                ),
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(Spacing.md)) {
            CustomButton(
                text = appString(Res.string.cancel),
                onClick = onCancel,
                variant = CustomButtonVariant.OUTLINED,
                modifier = Modifier.weight(1f)
            )
            ProPrimaryButton(
                text = appString(Res.string.save_division),
                onClick = { onSave(buildCurrentSubdivision()) },
                // Not while photos upload: they would be left out of the saved division (the photo grid shows "Uploading…").
                enabled = isSubFormValid && !isUploadingSubImage,
                modifier = Modifier.weight(1f)
            )
        }
    }
}

/** A titled group of the division form, with an optional one-line hint. */
@Composable
private fun FormSection(title: String, hint: String? = null, content: @Composable ColumnScope.() -> Unit) {
    Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Spacing.sm)) {
        Text(
            title,
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.Bold,
            modifier = Modifier.semantics { heading() }
        )
        if (hint != null) {
            Text(hint, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        content()
    }
}

/**
 * A searchable popup picker. Single-select ([multiSelect] = false) reports the tap
 * through [onToggle] and expects the caller to close it; multi-select keeps the
 * dialog open so several options can be toggled, and closes on Done/outside tap.
 * Owns its own search text so it always opens with a clean filter.
 */
@Composable
private fun SearchablePickerDialog(
    title: String,
    options: List<String>,
    selected: Set<String>,
    multiSelect: Boolean,
    onToggle: (String) -> Unit,
    onDismiss: () -> Unit,
    onAddCustom: ((String) -> Unit)? = null
) {
    var query by remember { mutableStateOf("") }
    // Shown in the app's language, so a host may search in either.
    val filtered = options.filter { query.isBlank() || it.contains(query, ignoreCase = true) || localizedLabel(it).contains(query, ignoreCase = true) }
    val canAddCustom = onAddCustom != null && query.isNotBlank() &&
        filtered.none { it.equals(query.trim(), ignoreCase = true) || localizedLabel(it).equals(query.trim(), ignoreCase = true) }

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
                    title = title,
                    inDialog = true,
                    trailing = {
                        IconButton(onClick = onDismiss) { Icon(Icons.Default.Close, contentDescription = appString(Res.string.close)) }
                    }
                )
                Column(
                    modifier = Modifier.padding(Spacing.lg),
                    verticalArrangement = Arrangement.spacedBy(Spacing.md)
                ) {
                    InputField(
                        value = query,
                        onValueChange = { query = it },
                        label = "",
                        placeholder = appString(Res.string.search_or_type_new),
                        leadingIcon = Icons.Default.Search,
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true
                    )
                    if (canAddCustom) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable {
                                    val trimmed = query.trim()
                                    onAddCustom?.invoke(trimmed)
                                    onToggle(trimmed)
                                    query = ""
                                }
                                .padding(vertical = Spacing.xs),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(Spacing.sm)
                        ) {
                            Icon(Icons.Default.Add, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(18.dp))
                            Text(appString(Res.string.add_x, query.trim()), fontSize = MaterialTheme.typography.bodySmall.fontSize, color = MaterialTheme.colorScheme.primary)
                        }
                    }
                    if (filtered.isEmpty() && !canAddCustom) {
                        Text(
                            appString(Res.string.no_matches),
                            fontSize = MaterialTheme.typography.labelSmall.fontSize,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    LazyColumn(modifier = Modifier.weight(1f).fillMaxWidth()) {
                        items(filtered) { option ->
                            val isSelected = option in selected
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { onToggle(option) }
                                    .padding(vertical = Spacing.xs),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                if (multiSelect) {
                                    Checkbox(checked = isSelected, onCheckedChange = { onToggle(option) })
                                } else {
                                    RadioButton(selected = isSelected, onClick = { onToggle(option) })
                                }
                                Spacer(modifier = Modifier.width(Spacing.xs))
                                Text(localizedLabel(option), fontSize = MaterialTheme.typography.bodySmall.fontSize)
                            }
                        }
                    }
                    if (multiSelect) {
                        Button(colors = proPrimaryButtonColors(), 
                            onClick = onDismiss,
                            modifier = Modifier.fillMaxWidth(),
                            shape = MaterialTheme.shapes.small
                        ) {
                            Text(appString(Res.string.done_x_selected, selected.size))
                        }
                    }
                }
            }
        }
    }
}

/**
 * Host-defined attendee tiers for a per-attendee room: each tier is an attendee range
 * and a price per person for the whole booking. The booking's attendee count picks
 * the tier (AttendeePricing.tierFor).
 */
@Composable
private fun AttendeeTierEditor(
    tiers: List<AttendeePackage>,
    templates: List<AttendeePackage>,
    onTiersChange: (List<AttendeePackage>) -> Unit
) {
    fun update(index: Int, transform: (AttendeePackage) -> AttendeePackage) =
        onTiersChange(tiers.mapIndexed { i, t -> if (i == index) transform(t) else t })

    Column(verticalArrangement = Arrangement.spacedBy(Spacing.sm)) {
        Text(appString(Res.string.attendee_tiers), style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.SemiBold)
        Text(
            appString(Res.string.e_g_1_20_people_at_8_per_person_21_60_at_6),
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        tiers.forEachIndexed { index, tier -> key(tier.id) {
            var fromText by remember { mutableStateOf(tier.minAttendees.toString()) }
            var priceText by remember {
                mutableStateOf(if (tier.pricePerAttendeeUsd == 0.0) "" else com.example.ui.util.AttendeePricing.formatUsd(tier.pricePerAttendeeUsd))
            }
            Surface(
                shape = MaterialTheme.shapes.medium,
                color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.4f),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(Spacing.sm)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        InputField(
                            value = tier.name,
                            onValueChange = { v -> update(index) { it.copy(name = v) } },
                            label = appString(Res.string.tier_name),
                            singleLine = true,
                            modifier = Modifier.weight(1f)
                        )
                        IconButton(onClick = { onTiersChange(tiers.filterIndexed { i, _ -> i != index }) }) {
                            Icon(Icons.Default.Delete, contentDescription = appString(Res.string.remove_tier), tint = MaterialTheme.colorScheme.error)
                        }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.sm), modifier = Modifier.fillMaxWidth()) {
                        InputField(
                            value = fromText,
                            onValueChange = { v ->
                                // Empty is allowed while typing; the model keeps the last valid value.
                                fromText = v.filter(Char::isDigit).take(5)
                                fromText.toIntOrNull()?.takeIf { it >= 1 }?.let { n -> update(index) { it.copy(minAttendees = n) } }
                            },
                            isError = fromText.toIntOrNull()?.let { it < 1 } ?: true,
                            label = appString(Res.string.from),
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            modifier = Modifier.weight(1f)
                        )
                        InputField(
                            value = tier.maxAttendees?.toString() ?: "",
                            onValueChange = { v -> update(index) { it.copy(maxAttendees = v.filter(Char::isDigit).toIntOrNull()) } },
                            label = appString(Res.string.to),
                            placeholder = "∞",
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            modifier = Modifier.weight(1f)
                        )
                        InputField(
                            value = priceText,
                            onValueChange = { v ->
                                // Decimals allowed ("7.5"), read like every other price (PriceInput).
                                priceText = PriceInput.clean(v)
                                update(index) { it.copy(pricePerAttendeeUsd = PriceInput.parse(priceText) ?: 0.0) }
                            },
                            label = appString(Res.string.person),
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                            modifier = Modifier.weight(1.2f)
                        )
                    }
                    val max = tier.maxAttendees
                    if (max != null && max < tier.minAttendees) {
                        Text(appString(Res.string.to_must_be_at_least_from), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.error)
                    }
                    if (!tier.isEnabled) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(appString(Res.string.this_tier_is_turned_off), style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.error, modifier = Modifier.weight(1f))
                            TextButton(onClick = { update(index) { it.copy(isEnabled = true) } }) { Text(appString(Res.string.turn_on)) }
                        }
                    }
                }
            }
        } }
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.sm), modifier = Modifier.fillMaxWidth()) {
            OutlinedButton(
                onClick = {
                    val nextMin = (tiers.mapNotNull { it.maxAttendees }.maxOrNull() ?: 0) + 1
                    onTiersChange(
                        tiers + AttendeePackage(
                            id = "TIER-" + com.example.util.Ids.uuid().take(6).uppercase(),
                            name = sharedText("tier_x", tiers.size + 1),
                            pricePerAttendeeUsd = 0.0,
                            minAttendees = nextMin,
                            isSystemDefault = false
                        )
                    )
                },
                shape = MaterialTheme.shapes.medium,
                modifier = Modifier.weight(1f)
            ) { Text(appString(Res.string.add_tier)) }
            if (tiers.isEmpty() && templates.isNotEmpty()) {
                OutlinedButton(
                    onClick = {
                        onTiersChange(
                            templates.sortedBy { it.minAttendees }.map {
                                it.copy(id = "TIER-" + com.example.util.Ids.uuid().take(6).uppercase(), isSystemDefault = false)
                            }
                        )
                    },
                    shape = MaterialTheme.shapes.medium,
                    modifier = Modifier.weight(1f)
                ) { Text(appString(Res.string.use_templates)) }
            }
        }
    }
}

/** The Create Listing wizard's division editor: [SubdivisionForm] in a full-height sheet ([initial] null = new division). */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DivisionSheet(
    spaceId: String,
    initial: Subdivision?,
    onSave: (Subdivision) -> Unit,
    onDismiss: () -> Unit,
    operatingDays: List<String>,
    openingHour: String,
    closingHour: String,
    availableAmenities: List<SchemaItem> = emptyList(),
    onAddCustomAmenity: ((name: String, divisionTypeId: String) -> Unit)? = null,
    attendeeTemplates: List<AttendeePackage> = emptyList(),
    // The division has pending or accepted bookings that have not ended: its rental type stays as it is.
    hasBookings: Boolean = false,
    onChangePrice: (() -> Unit)? = null
) {
    TrackScreen("listing_division_sheet", "CreateListingDialog")
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val sheetScope = rememberCoroutineScope()
    var hasUnsavedWork by remember { mutableStateOf(false) }
    var askDiscard by remember { mutableStateOf(false) }
    ProHostBottomSheet(
        onDismissRequest = {
            if (hasUnsavedWork) {
                // Swipe down and Back hide the sheet first: bring it back (its form is still there) and ask, like the wizard does.
                askDiscard = true
                sheetScope.launch { sheetState.show() }
            } else onDismiss()
        },
        sheetState = sheetState
    ) {
        ProHostSheetHeader(title = if (initial != null) appString(Res.string.edit_division) else appString(Res.string.add_division))
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .imePadding()
                .verticalScroll(androidx.compose.foundation.rememberScrollState())
                .padding(start = Spacing.lg, end = Spacing.lg, top = Spacing.lg, bottom = Spacing.xl),
            verticalArrangement = Arrangement.spacedBy(Spacing.lg)
        ) {
            SubdivisionForm(
                spaceId = spaceId,
                initial = initial,
                onSave = onSave,
                onCancel = { if (hasUnsavedWork) askDiscard = true else onDismiss() },
                operatingDays = operatingDays,
                openingHour = openingHour,
                closingHour = closingHour,
                availableAmenities = availableAmenities,
                onAddCustomAmenity = onAddCustomAmenity,
                attendeeTemplates = attendeeTemplates,
                hasBookings = hasBookings,
                onChangePrice = onChangePrice,
                onUnsavedChange = { hasUnsavedWork = it }
            )
        }
    }
    if (askDiscard) {
        ProHostDialog(
            onDismissRequest = { askDiscard = false },
            title = { Text(appString(Res.string.discard_changes_title)) },
            text = { Text(appString(Res.string.discard_changes_body)) },
            confirmButton = {
                CustomButton(text = appString(Res.string.back), onClick = { askDiscard = false }, compact = true)
            },
            dismissButton = {
                CustomButton(
                    text = appString(Res.string.discard),
                    onClick = { askDiscard = false; onDismiss() },
                    variant = CustomButtonVariant.OUTLINED,
                    compact = true
                )
            }
        )
    }
}
