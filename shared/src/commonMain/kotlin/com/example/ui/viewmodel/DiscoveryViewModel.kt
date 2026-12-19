package com.example.ui.viewmodel

import com.example.ui.util.localizedLabel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.analytics.AnalyticsTracker
import com.example.data.model.*
import com.example.data.repository.ProHostRepository
import com.example.ui.state.DiscoveryFilterState
import com.example.ui.state.DiscoveryUiState
import com.example.ui.state.PricingFormulaFilter
import com.example.ui.util.ExploreFilter
import com.example.ui.util.IsoDate
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch

private const val SEARCH_DEBOUNCE_MS = 300L

// While a search or filter is active, Explore keeps loading listing pages until this many
// match (or the catalog ends), so a match beyond the first page is never missed.
const val AUTO_LOAD_TARGET_MATCHES = 20
// Upper bound on listings auto-loaded for one search, to keep a phone's memory in check.
const val AUTO_LOAD_MAX_LISTINGS = 1000

// The When filter reads each listing's accepted bookings (booking_occupancy); at most this many listings are followed at
// once. A listing past the cap counts as having no bookings (its own page still shows the exact free times).
const val MAX_OCCUPANCY_LISTINGS = 60
// The people filter's top value.
const val MAX_PEOPLE_FILTER = 200

/** True when Explore should load another page for the active search (see auto-load). */
fun shouldSearchMore(searchActive: Boolean, hasMore: Boolean, matches: Int, loaded: Int): Boolean =
    searchActive && hasMore && matches < AUTO_LOAD_TARGET_MATCHES && loaded < AUTO_LOAD_MAX_LISTINGS

/**
 * ViewModel managing space catalog discovery, multi-criteria filtering and debounced search.
 */
class DiscoveryViewModel(
    private val repository: ProHostRepository = ProHostRepository.getInstance()
) : ViewModel() {

    private val _filterState = MutableStateFlow(DiscoveryFilterState())
    val filterState: StateFlow<DiscoveryFilterState> = _filterState.asStateFlow()

    private val _isFilterSheetVisible = MutableStateFlow(false)
    val isFilterSheetVisible: StateFlow<Boolean> = _isFilterSheetVisible.asStateFlow()

    private val _isMapViewActive = MutableStateFlow(false)
    val isMapViewActive: StateFlow<Boolean> = _isMapViewActive.asStateFlow()

    // On the map the bottom navigation folds into a small handle; this is whether the
    // person expanded it. Kept here so it survives a visit to a listing.
    private val _navExpandedOnMap = MutableStateFlow(false)
    val navExpandedOnMap: StateFlow<Boolean> = _navExpandedOnMap.asStateFlow()
    fun setNavExpandedOnMap(expanded: Boolean) { _navExpandedOnMap.value = expanded }

    // Typing updates filterState.query immediately (the text field stays responsive);
    // the list only re-filters once typing pauses.
    @OptIn(kotlinx.coroutines.FlowPreview::class)
    private val debouncedQuery: Flow<String> = _filterState
        .map { it.query.trim() }
        .distinctUntilChanged()
        .debounce(SEARCH_DEBOUNCE_MS)
        .onStart { emit(_filterState.value.query.trim()) }

    // Accepted bookings per listing, followed only while the When filter has a date (see startOccupancyWhileDated).
    private val _occupancy = MutableStateFlow<Map<String, List<BookingRequest>>>(emptyMap())
    private val occupancyListeners = mutableMapOf<String, com.example.data.gateway.ListenerHandle>()

    // Combined UI State Flow
    val uiState: StateFlow<DiscoveryUiState> = combine(
        repository.spaces,
        _filterState,
        _isFilterSheetVisible,
        _isMapViewActive,
        repository.currentUser,
        repository.hasLoadedSpacesOnce,
        debouncedQuery,
        repository.spacesLoadError,
        repository.hasMoreSpaces,
        _occupancy
    ) { values ->
        val spaces = (values[0] as? List<*>)?.filterIsInstance<SpaceListing>() ?: emptyList()
        val filter = values[1] as DiscoveryFilterState
        val sheetVisible = values[2] as Boolean
        val mapActive = values[3] as Boolean
        val user = values[4] as AppUser?
        val hasLoadedOnce = values[5] as Boolean
        val query = values[6] as String
        val loadError = values[7] as String?
        val hasMore = values[8] as Boolean
        val occupancy: Map<*, *> = values[9] as? Map<*, *> ?: emptyMap<String, List<BookingRequest>>()
        val savedIds = user?.savedSpaceIds ?: emptyList()

        // isOwnerPackageLapsed hides a listing from a fresh Discovery browse (the
        // host's package lapsed with no renewal — see expirePackages.ts) without
        // unpublishing it; a specialist who already has an ACCEPTED booking there
        // still reaches it via My Bookings, unaffected by this filter.
        // People the viewer blocked: their listings are hidden from Explore (report / block, App Review 1.2).
        val blocked = user?.blockedUserIds.orEmpty().toSet()
        val liveSpaces = spaces.filter {
            it.status == ListingStatus.ACTIVE && !it.isOwnerSuspended && !it.isOwnerPackageLapsed && it.ownerId !in blocked
        }
        val tokens = query.lowercase().split(Regex("\\s+")).filter { it.isNotBlank() }
        // Room-level filters (division type, how it's rented, price, people, When): ui/util/ExploreFilter.kt.
        val roomFilterActive = ExploreFilter.hasRoomFilter(filter)
        val today = IsoDate.todayIso()
        val nowHour = IsoDate.nowHour()

        val matchingSubdivisionIds = mutableMapOf<String, Set<String>>()
        val filtered = liveSpaces.filter { space ->
            val matchesQuery = tokens.isEmpty() || searchText(space).let { text -> tokens.all { it in text } }
            val matchesType = filter.selectedCategoryIds.isEmpty() ||
                filter.selectedCategoryIds.any { space.matchesCategory(it) }
            val matchesVerified = !filter.onlyVerified || space.isVerified
            val matchesCountry = filter.selectedCountries.isEmpty() || effectiveCountry(space) in filter.selectedCountries
            if (!(matchesQuery && matchesType && matchesVerified && matchesCountry)) return@filter false

            val bookings = (occupancy[space.id] as? List<*>)?.filterIsInstance<BookingRequest>().orEmpty()
            val matchingUnits = ExploreFilter.units(space).filter { unit ->
                ExploreFilter.matches(unit, filter, today, nowHour, bookings)
            }
            if (roomFilterActive && space.subdivisions.isNotEmpty()) {
                matchingSubdivisionIds[space.id] = matchingUnits.mapNotNull { it.subdivisionId }.toSet()
            }
            matchingUnits.isNotEmpty()
        }

        // Slider bounds per price unit, over every live listing (they stay put while other filters change).
        val priceBoundsByFormula = ExploreFilter.priceBounds(liveSpaces.flatMap { ExploreFilter.units(it) })
        val priceBounds = ExploreFilter.priceUnitOf(filter)?.let { priceBoundsByFormula[it] }

        val searchActive = tokens.isNotEmpty() || filter.activeFilterCount > 0
        val searchingMore = shouldSearchMore(searchActive, hasMore, filtered.size, spaces.size)

        DiscoveryUiState(
            filteredSpaces = filtered,
            matchingSubdivisionIds = matchingSubdivisionIds,
            availableDivisionTypes = Level2Type.entries.toList(),
            availableCountries = liveSpaces.map { effectiveCountry(it) }.distinct().sorted(),
            priceBounds = priceBounds,
            priceBoundsByFormula = priceBoundsByFormula,
            filterState = filter,
            isFilterSheetVisible = sheetVisible,
            isMapViewActive = mapActive,
            isLoading = !hasLoadedOnce && loadError == null,
            loadError = loadError,
            savedSpaceIds = savedIds,
            hasMore = hasMore,
            loadedListingCount = liveSpaces.size,
            isSearchingMore = searchingMore,
            loadedRawCount = spaces.size
        )
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), DiscoveryUiState())

    // ---- Analytics: settled searches and list impressions (not per keystroke) ----
    @OptIn(kotlinx.coroutines.FlowPreview::class)
    private fun startAnalytics() {
        viewModelScope.launch {
            runCatching {
                _filterState.map { it.query.trim() }
                    .distinctUntilChanged()
                    .debounce(1_500L)
                    .filter { it.length >= 3 }
                    .collect { q -> com.example.analytics.AnalyticsTracker.search(q, uiState.value.filteredSpaces.size) }
            }.onFailure { if (it is kotlinx.coroutines.CancellationException) throw it }
        }
        viewModelScope.launch {
            runCatching {
                uiState.filter { !it.isLoading && it.loadError == null }
                    .distinctUntilChangedBy { it.isMapViewActive to it.filteredSpaces.map { sp -> sp.id } }
                    .debounce(2_000L)
                    .collect { state ->
                        com.example.analytics.AnalyticsTracker.viewItemList(
                            if (state.isMapViewActive) "explore_map" else "explore_list",
                            state.filteredSpaces
                        )
                    }
            }.onFailure { if (it is kotlinx.coroutines.CancellationException) throw it }
        }
    }

    // Search reaches the whole catalog: while the active search has too few matches and
    // more pages exist, request the next page. Keyed on the loaded count, so a new request
    // goes out only after the previous page has arrived.
    private fun startAutoLoad() {
        viewModelScope.launch {
            runCatching {
                uiState.filter { it.isSearchingMore && it.loadError == null }
                    .distinctUntilChangedBy { it.loadedRawCount }
                    .collect { repository.loadMoreSpaces() }
            }.onFailure { if (it is kotlinx.coroutines.CancellationException) throw it }
        }
    }

    // The When filter needs each listing's accepted bookings: follow booking_occupancy for the live listings only while a
    // date is set, and stop as soon as it is cleared (no reads when nobody filters by date).
    private fun startOccupancyWhileDated() {
        viewModelScope.launch {
            runCatching {
                combine(_filterState.map { it.date != null }.distinctUntilChanged(), repository.spaces) { dated, spaces ->
                    if (!dated) emptySet<String>() else spaces.asSequence()
                        .filter { it.status == ListingStatus.ACTIVE }
                        .map { it.id }
                        .take(MAX_OCCUPANCY_LISTINGS)
                        .toSet()
                }.distinctUntilChanged().collect { followOccupancy(it) }
            }.onFailure { if (it is kotlinx.coroutines.CancellationException) throw it }
        }
    }

    private fun followOccupancy(spaceIds: Set<String>) {
        (occupancyListeners.keys - spaceIds).forEach { id -> occupancyListeners.remove(id)?.remove() }
        _occupancy.update { it.filterKeys { id -> id in spaceIds } }
        (spaceIds - occupancyListeners.keys).forEach { id ->
            repository.firestoreService.listenOccupancy(id) { list -> _occupancy.update { it + (id to list) } }
                ?.let { occupancyListeners[id] = it }
        }
    }

    init {
        startAnalytics()
        startAutoLoad()
        startOccupancyWhileDated()
    }

    override fun onCleared() {
        occupancyListeners.values.forEach { it.remove() }
        occupancyListeners.clear()
        super.onCleared()
    }

    // Listings saved before the country field existed have it blank; they are all in
    // Lebanon (governorate is the Lebanese enum), so they still match a country filter.
    private fun effectiveCountry(space: SpaceListing): String = space.country.trim().ifBlank { DEFAULT_COUNTRY }

    /** Everything a search token may match, lower-cased once per space. */
    private fun searchText(space: SpaceListing): String = buildList {
        add(space.title); add(space.description); add(space.district); add(space.city); add(space.cityEn)
        add(space.streetAddress); add(space.governorate.displayName); add(space.spaceType.displayName)
        // Arabic users can search by the Arabic names too.
        add(localizedLabel(space.governorate.displayName)); add(localizedLabel(space.spaceType.displayName))
        space.spaceCategoryName?.let { add(it) }
        addAll(space.complementarySpecialties)
        addAll(space.essentialFacilities)
        space.equipment.forEach { add(it.name) }
        space.subdivisions.forEach { sub ->
            add(sub.name); add(localizedLabel(sub.type.displayName)); addAll(sub.hashtags); addAll(sub.amenities)
            add(localizedLabel(sub.pricing.strategyType.displayName))
            if (com.example.ui.util.AttendeePricing.isPerAttendee(sub)) add(com.example.ui.util.sharedText("per_attendee_per_person"))
        }
        add(localizedLabel(space.pricing.strategyType.displayName))
    }.joinToString(" ").lowercase()

    fun updateSearchQuery(query: String) {
        // The query is applied on ✓ / IME Search (the settled term is logged as `search` below).
        if (query.isBlank() && _filterState.value.query.isNotBlank()) com.example.analytics.AnalyticsTracker.searchClear()
        _filterState.update { it.copy(query = query) }
    }

    fun setCategoryFilter(categoryIds: Set<String>) {
        _filterState.update { it.copy(selectedCategoryIds = categoryIds) }
        com.example.analytics.AnalyticsTracker.filterApply("category", categoryIds.sorted().joinToString(",").ifEmpty { "any" })
    }

    fun setDivisionTypeFilter(types: Set<Level2Type>) {
        _filterState.update { it.copy(selectedDivisionTypes = types) }
        com.example.analytics.AnalyticsTracker.filterApply("division_type", types.map { it.name }.sorted().joinToString(",").ifEmpty { "any" })
    }

    fun setFormulaFilter(strategies: Set<PricingFormulaFilter>) {
        // A price range is read in one unit: the price unit stays only while it is among the ways picked, and the range
        // goes when the unit it was read in changes.
        _filterState.update { old ->
            val unit = old.priceUnit?.takeIf { strategies.isEmpty() || it in strategies }
            val next = old.copy(selectedStrategies = strategies, priceUnit = unit)
            next.copy(priceRange = old.priceRange.takeIf { ExploreFilter.priceUnitOf(next) == ExploreFilter.priceUnitOf(old) })
        }
        com.example.analytics.AnalyticsTracker.filterApply("strategy", strategies.map { it.name }.sorted().joinToString(",").ifEmpty { "any" })
    }

    /** The unit the price range is read in (per hour, shift, day, month or person); a new unit starts with no range. */
    fun setPriceUnit(unit: PricingFormulaFilter?) {
        if (_filterState.value.priceUnit == unit) return
        _filterState.update { it.copy(priceUnit = unit, priceRange = null) }
        com.example.analytics.AnalyticsTracker.filterApply("price_unit", unit?.name ?: "any")
    }

    /** A range in the current price unit ([ExploreFilter.priceUnitOf]); without a unit there is nothing to read it in. */
    fun setPriceRange(range: ClosedFloatingPointRange<Float>?) {
        _filterState.update { state -> state.copy(priceRange = if (ExploreFilter.priceUnitOf(state) != null) range else null) }
        com.example.analytics.AnalyticsTracker.filterApply("price", range?.let { "${it.start.toInt()}-${it.endInclusive.toInt()}" } ?: "any")
    }

    /** When: a day (ISO) or null for any day. Clearing the day clears its time too. */
    fun setDate(date: String?) {
        _filterState.update {
            if (date == null) it.copy(date = null, shift = null, fromHour = null, toHour = null) else it.copy(date = date)
        }
        val today = IsoDate.todayIso()
        com.example.analytics.AnalyticsTracker.filterApply(
            "date",
            when (date) { null -> "any"; today -> "today"; IsoDate.addDays(today, 1) -> "tomorrow"; else -> "later" }
        )
    }

    /** When, time of day: a [shift], or the hours [fromHour] until [toHour], or neither for any time. */
    fun setTime(shift: ShiftName?, fromHour: Int?, toHour: Int?) {
        val hours = if (shift == null && fromHour != null && toHour != null && toHour > fromHour) fromHour to toHour else null
        _filterState.update { it.copy(shift = shift, fromHour = hours?.first, toHour = hours?.second) }
        com.example.analytics.AnalyticsTracker.filterApply("time", shift?.name ?: hours?.let { "hours" } ?: "any")
    }

    /** How many people (0 = any). */
    fun setPeople(people: Int) {
        val value = people.coerceIn(0, MAX_PEOPLE_FILTER)
        if (_filterState.value.people == value) return
        _filterState.update { it.copy(people = value) }
        com.example.analytics.AnalyticsTracker.filterApply("people", value.toString())
    }

    fun toggleVerifiedOnly(verifiedOnly: Boolean) {
        _filterState.update { it.copy(onlyVerified = verifiedOnly) }
        com.example.analytics.AnalyticsTracker.filterApply("verified_only", verifiedOnly.toString())
    }

    fun setCountryFilter(countries: Set<String>) {
        _filterState.update { it.copy(selectedCountries = countries) }
        com.example.analytics.AnalyticsTracker.filterApply("country", countries.sorted().joinToString(",").ifEmpty { "any" })
    }

    /** The map's camera country. Not a user filter, so it is no longer logged as filter_apply. */
    @Suppress("UNUSED_PARAMETER")
    fun setMapCenterCountry(country: String) = Unit

    fun toggleSavedSpace(spaceId: String) {
        val wasSaved = repository.currentUser.value?.savedSpaceIds?.contains(spaceId) == true
        viewModelScope.launch {
            try {
                if (!repository.toggleSavedSpace(spaceId)) return@launch // heart reverted; nothing to log
                repository.spaces.value.firstOrNull { it.id == com.example.data.model.SavedKeys.listingOf(spaceId) }
                    ?.let { com.example.analytics.AnalyticsTracker.wishlist(it, added = !wasSaved) }
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                com.example.util.AppLog.e("DiscoveryVM", "Operation failed", e)
            }
        }
    }

    // Explore's place, kept across opening a listing (the Explore screen leaves composition
    // while details are open): list scroll position and the map camera.
    var listScrollIndex: Int = 0
        private set
    var listScrollOffset: Int = 0
        private set
    var mapCamera: com.example.util.MapCamera? = null
        private set

    fun saveListPosition(index: Int, offset: Int) { listScrollIndex = index; listScrollOffset = offset }
    fun saveMapCamera(position: com.example.util.MapCamera) { mapCamera = position }

    /** Explore paging: loads the next page of active listings when one may exist. */
    fun loadMore() = repository.loadMoreSpaces()

    fun retryLoad() {
        repository.startRealtimeSync()
    }

    fun resetFilters() {
        // Clear removes everything, the search too (owner, 19 Dec 2026).
        if (_filterState.value.query.isNotBlank()) com.example.analytics.AnalyticsTracker.searchClear()
        _filterState.value = DiscoveryFilterState()
        com.example.analytics.AnalyticsTracker.filterReset()
    }

    fun setFilterSheetVisible(visible: Boolean) {
        if (visible && !_isFilterSheetVisible.value) {
            com.example.analytics.AnalyticsTracker.filterSheetOpen(_filterState.value.activeFilterCount)
        }
        _isFilterSheetVisible.value = visible
    }

    fun toggleMapView() {
        _isMapViewActive.value = !_isMapViewActive.value
        com.example.analytics.AnalyticsTracker.mapToggle(_isMapViewActive.value)
    }

    companion object {
        const val DEFAULT_COUNTRY = "Lebanon"
    }
}
