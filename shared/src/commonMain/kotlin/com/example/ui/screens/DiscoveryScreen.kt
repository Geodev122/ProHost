package com.example.ui.screens

import com.example.ui.util.locationLine
import com.example.ui.util.localizedLabel
import com.example.ui.theme.proColors
import com.example.ui.theme.Radius
import com.example.ui.theme.Elevation
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items as gridItems
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.*
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import com.example.ui.components.FilterChip
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.selection.selectable
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.data.model.*
import com.example.ui.components.*
import com.example.ui.components.Button
import com.example.ui.state.DiscoveryFilterState
import com.example.ui.state.PricingFormulaFilter
import com.example.ui.util.SpaceCalculationUtils
import com.example.ui.util.LayoutClass
import com.example.ui.util.hasTwoPanes
import com.example.ui.viewmodel.DiscoveryViewModel
import com.example.ui.viewmodel.MAX_PEOPLE_FILTER
import com.example.ui.util.ExploreFilter
import com.example.ui.util.IsoDate
import com.example.ui.viewmodel.ProHostViewModel
import com.example.ui.theme.proHostScreenBackground
import com.example.ui.theme.Spacing
import com.example.shared.resources.Res
import com.example.shared.resources.any_day
import com.example.shared.resources.any_time
import com.example.shared.resources.cancel
import com.example.shared.resources.choose_hours
import com.example.shared.resources.clear_all
import com.example.shared.resources.close
import com.example.shared.resources.done
import com.example.shared.resources.fewer_people
import com.example.shared.resources.filter_any
import com.example.shared.resources.how_it_s_rented
import com.example.shared.resources.how_many_people
import com.example.shared.resources.more_people
import com.example.shared.resources.no_prices_to_filter
import com.example.shared.resources.people_filter
import com.example.shared.resources.people_filter_hint
import com.example.shared.resources.pick_a_date
import com.example.shared.resources.place_filter
import com.example.shared.resources.price
import com.example.shared.resources.price_per
import com.example.shared.resources.time_of_day
import com.example.shared.resources.today
import com.example.shared.resources.tomorrow
import com.example.shared.resources.unit_day
import com.example.shared.resources.unit_hour
import com.example.shared.resources.unit_month
import com.example.shared.resources.unit_person
import com.example.shared.resources.unit_shift
import com.example.shared.resources.when_filter
import com.example.shared.resources.when_filter_hint
import com.example.shared.resources.from
import com.example.shared.resources.to
import com.example.shared.resources.clear_and_close_search
import com.example.shared.resources.couldn_t_load_workspaces
import com.example.shared.resources.country
import com.example.shared.resources.division_type
import com.example.shared.resources.filters
import com.example.shared.resources.filters_x_active
import com.example.shared.resources.load_more_workspaces
import com.example.shared.resources.name_area_specialty_room_type
import com.example.shared.resources.no_workspaces_found
import com.example.shared.resources.open_menu
import com.example.shared.resources.price_range
import com.example.shared.resources.reset_all_filters
import com.example.shared.resources.retry
import com.example.shared.resources.search
import com.example.shared.resources.search_more_listings
import com.example.shared.resources.searching_more_listings
import com.example.shared.resources.show_results
import com.example.shared.resources.space_type
import com.example.shared.resources.verified_only
import com.example.shared.resources.x_view
import com.example.ui.util.appPlural
import com.example.ui.util.appString
import com.example.ui.util.sharedPlural
import com.example.ui.util.sharedText

/**
 * ViewModel-connected wrapper for DiscoveryScreen.
 */
@Composable
fun DiscoveryScreen(
    viewModel: ProHostViewModel,
    onSelectSpace: (SpaceListing, String?) -> Unit,
    discoveryViewModel: DiscoveryViewModel = viewModel(),
    // Explore has no app bar: its floating header carries the logo next to the Map | List toggle.
    showBrand: Boolean = false,
    // Pro Host / Admin: a ☰ control in the header opens their drawer.
    onOpenMenu: (() -> Unit)? = null,
    // A card's Availability button: the listing opens with its availability sheet up.
    onOpenAvailability: ((SpaceListing, String?) -> Unit)? = null
) {
    val uiState by discoveryViewModel.uiState.collectAsState()
    val architectureSchema by viewModel.spaceArchitectureSchema.collectAsState()
    val categoryOptions = remember(architectureSchema) {
        architectureSchema.spaceTypes.filter { it.isEnabled }.ifEmpty {
            SpaceType.values().map { SchemaItem(id = it.name, name = localizedLabel(it.displayName), category = "SPACE_TYPE") }
        }
    }

    DiscoveryScreenContent(
        spaces = uiState.filteredSpaces,
        filterState = uiState.filterState,
        categoryOptions = categoryOptions,
        divisionTypeOptions = uiState.availableDivisionTypes,
        availableCountries = uiState.availableCountries,
        priceBoundsByFormula = uiState.priceBoundsByFormula,
        matchingSubdivisionIds = uiState.matchingSubdivisionIds,
        savedSpaceIds = uiState.savedSpaceIds,
        isMapView = uiState.isMapViewActive,
        showFilterSheet = uiState.isFilterSheetVisible,
        isLoading = uiState.isLoading,
        loadError = uiState.loadError,
        onRetryLoad = { discoveryViewModel.retryLoad() },
        spaceTypeSchema = architectureSchema.spaceTypes,
        onSearchQueryChange = { discoveryViewModel.updateSearchQuery(it) },
        onToggleMapView = { discoveryViewModel.toggleMapView() },
        onSetFilterSheetVisible = { discoveryViewModel.setFilterSheetVisible(it) },
        onSelectCategories = { discoveryViewModel.setCategoryFilter(it) },
        onSelectDivisionTypes = { discoveryViewModel.setDivisionTypeFilter(it) },
        onSelectCountries = { discoveryViewModel.setCountryFilter(it) },
        onSelectStrategies = { discoveryViewModel.setFormulaFilter(it) },
        onPriceRangeChange = { discoveryViewModel.setPriceRange(it) },
        onPriceUnitChange = { discoveryViewModel.setPriceUnit(it) },
        onDateChange = { discoveryViewModel.setDate(it) },
        onTimeChange = { shift, from, to -> discoveryViewModel.setTime(shift, from, to) },
        onPeopleChange = { discoveryViewModel.setPeople(it) },
        onToggleVerifiedOnly = { discoveryViewModel.toggleVerifiedOnly(it) },
        onToggleSavedSpace = { discoveryViewModel.toggleSavedSpace(it) },
        onResetFilters = { discoveryViewModel.resetFilters() },
        onSelectSpace = { space, subId ->
            com.example.analytics.AnalyticsTracker.selectItem(
                if (uiState.isMapViewActive) "explore_map" else "explore_list",
                space,
                space.subdivisions.firstOrNull { it.id == subId },
                uiState.filteredSpaces.indexOfFirst { it.id == space.id }.takeIf { it >= 0 }
            )
            onSelectSpace(space, subId)
        },
        onQuickWhatsApp = { space, subdivision ->
            viewModel.launchWhatsAppInquiry(space, subdivision = subdivision)
        },
        onMapCenterCountryDetected = { country ->
            discoveryViewModel.setMapCenterCountry(country)
        },
        hasMore = uiState.hasMore,
        isSearchingMore = uiState.isSearchingMore,
        onLoadMore = { discoveryViewModel.loadMore() },
        initialListIndex = discoveryViewModel.listScrollIndex,
        initialListOffset = discoveryViewModel.listScrollOffset,
        onListPositionSaved = { index, offset -> discoveryViewModel.saveListPosition(index, offset) },
        initialMapCamera = discoveryViewModel.mapCamera,
        onMapCameraSaved = { discoveryViewModel.saveMapCamera(it) },
        showBrand = showBrand,
        onOpenMenu = onOpenMenu,
        onOpenAvailability = onOpenAvailability?.let { open ->
            { space: SpaceListing, subId: String? ->
                com.example.analytics.AnalyticsTracker.selectItem(
                    if (uiState.isMapViewActive) "explore_map" else "explore_list",
                    space,
                    space.subdivisions.firstOrNull { it.id == subId },
                    uiState.filteredSpaces.indexOfFirst { it.id == space.id }.takeIf { it >= 0 }
                )
                open(space, subId)
            }
        },
        onMapGesture = { discoveryViewModel.setNavExpandedOnMap(false) }
    )
}

/**
 * Dumb Presentation Screen for Discovery & Search.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DiscoveryScreenContent(
    spaces: List<SpaceListing>,
    filterState: DiscoveryFilterState,
    categoryOptions: List<SchemaItem> = SpaceType.values().map { SchemaItem(id = it.name, name = localizedLabel(it.displayName), category = "SPACE_TYPE") },
    divisionTypeOptions: List<Level2Type> = Level2Type.entries.toList(),
    availableCountries: List<String> = emptyList(),
    priceBoundsByFormula: Map<PricingFormulaFilter, ClosedFloatingPointRange<Float>> = emptyMap(),
    matchingSubdivisionIds: Map<String, Set<String>> = emptyMap(),
    savedSpaceIds: List<String>,
    isMapView: Boolean,
    showFilterSheet: Boolean,
    isLoading: Boolean = false,
    loadError: String? = null,
    onRetryLoad: () -> Unit = {},
    spaceTypeSchema: List<SchemaItem> = emptyList(),
    onSearchQueryChange: (String) -> Unit,
    onToggleMapView: () -> Unit,
    onSetFilterSheetVisible: (Boolean) -> Unit,
    onSelectCategories: (Set<String>) -> Unit,
    onSelectDivisionTypes: (Set<Level2Type>) -> Unit,
    onSelectCountries: (Set<String>) -> Unit = {},
    onSelectStrategies: (Set<PricingFormulaFilter>) -> Unit,
    onPriceRangeChange: (ClosedFloatingPointRange<Float>?) -> Unit,
    onPriceUnitChange: (PricingFormulaFilter?) -> Unit = {},
    onDateChange: (String?) -> Unit = {},
    onTimeChange: (ShiftName?, Int?, Int?) -> Unit = { _, _, _ -> },
    onPeopleChange: (Int) -> Unit = {},
    onToggleVerifiedOnly: (Boolean) -> Unit,
    onToggleSavedSpace: (String) -> Unit,
    onResetFilters: () -> Unit,
    onSelectSpace: (SpaceListing, String?) -> Unit,
    onQuickWhatsApp: (SpaceListing, Subdivision?) -> Unit,
    onMapCenterCountryDetected: (String) -> Unit = {},
    // Paging: more active listings may exist beyond the loaded page.
    hasMore: Boolean = false,
    isSearchingMore: Boolean = false,
    onLoadMore: () -> Unit = {},
    // Where Explore was before a listing was opened (restored on return).
    initialListIndex: Int = 0,
    initialListOffset: Int = 0,
    onListPositionSaved: (index: Int, offset: Int) -> Unit = { _, _ -> },
    initialMapCamera: com.example.util.MapCamera? = null,
    onMapCameraSaved: (com.example.util.MapCamera) -> Unit = {},
    showBrand: Boolean = false,
    onOpenMenu: (() -> Unit)? = null,
    onOpenAvailability: ((SpaceListing, String?) -> Unit)? = null,
    onMapGesture: () -> Unit = {}
) {
    val bottomNavInset = LocalBottomNavInset.current
    val exploreListState = androidx.compose.foundation.lazy.rememberLazyListState(initialListIndex, initialListOffset)
    // Tablets (owner, 19 Dec 2026): upright, the list is a grid of cards; on its side, the list and the map sit side by side.
    val layoutClass = LocalLayoutClass.current
    val listIsGrid = layoutClass == LayoutClass.TABLET
    val exploreGridState = androidx.compose.foundation.lazy.grid.rememberLazyGridState(initialListIndex, initialListOffset)
    DisposableEffect(exploreListState, listIsGrid) {
        onDispose {
            if (listIsGrid) onListPositionSaved(exploreGridState.firstVisibleItemIndex, exploreGridState.firstVisibleItemScrollOffset)
            else onListPositionSaved(exploreListState.firstVisibleItemIndex, exploreListState.firstVisibleItemScrollOffset)
        }
    }
    var searchExpanded by rememberSaveable { mutableStateOf(filterState.query.isNotEmpty()) }
    // The keyboard opens only when the person taps search — not when Explore re-opens
    // with a search already applied (e.g. returning from a listing).
    var searchFocusRequested by remember { mutableStateOf(false) }
    val searchQuery = filterState.query

    // Flatten: one card per (matching) subdivision, or one card for a whole-space listing.
    val listCards = spaces.flatMap { space ->
        if (space.subdivisions.isNotEmpty()) {
            val visibleSubs = matchingSubdivisionIds[space.id]
                ?.let { ids -> space.subdivisions.filter { it.id in ids } }
                ?: space.subdivisions
            visibleSubs.map { sub -> space to sub }
        } else {
            listOf(space to null)
        }
    }
    // The map shows the same rooms as the list: each listing with only its matching rooms (markers, colours, carousel
    // and counts). Taps open the full listing.
    val mapSpaces = remember(spaces, matchingSubdivisionIds) {
        spaces.map { space ->
            matchingSubdivisionIds[space.id]?.let { ids -> space.copy(subdivisions = space.subdivisions.filter { it.id in ids }) } ?: space
        }
    }
    val fullListing: (SpaceListing) -> SpaceListing = { shown -> spaces.firstOrNull { it.id == shown.id } ?: shown }
    val exploreCard: @Composable (SpaceListing, Subdivision?) -> Unit = { space, sub ->
        if (sub != null) {
            SubdivisionDiscoveryCard(
                space = space,
                subdivision = sub,
                isSaved = savedSpaceIds.contains(com.example.data.model.SavedKeys.key(space.id, sub.id)),
                onClick = { onSelectSpace(space, sub.id) },
                onAvailability = onOpenAvailability?.let { open -> { open(space, sub.id) } },
                onQuickWhatsApp = { onQuickWhatsApp(space, sub) },
                onToggleSave = { onToggleSavedSpace(com.example.data.model.SavedKeys.key(space.id, sub.id)) }
            )
        } else {
            SpaceListingCard(
                space = space,
                isSaved = savedSpaceIds.contains(space.id),
                onClick = { onSelectSpace(space, null) },
                onAvailability = onOpenAvailability?.let { open -> { open(space, null) } },
                onQuickWhatsApp = { onQuickWhatsApp(space, null) },
                onToggleSave = { onToggleSavedSpace(space.id) }
            )
        }
    }
    // The list's states (loading, error, empty, cards): one column on phones, [gridColumns] on upright tablets.
    val exploreListBody: @Composable (gridColumns: Int) -> Unit = { gridColumns ->
        if (isLoading) {
            ShimmerLoadingList(modifier = Modifier.padding(top = 4.dp), itemHeight = 220.dp)
        } else if (loadError != null) {
            Box(modifier = Modifier.fillMaxSize().padding(top = 8.dp, bottom = bottomNavInset)) {
                ProEmptyState(
                    title = appString(Res.string.couldn_t_load_workspaces),
                    description = loadError,
                    icon = Icons.Default.WifiOff,
                    actionButtonText = appString(Res.string.retry),
                    onActionClick = onRetryLoad
                )
            }
        } else if (spaces.isEmpty() && isSearchingMore) {
            // The whole catalog hasn't been searched yet — not a "no results" state.
            Box(modifier = Modifier.fillMaxWidth().padding(top = 8.dp, bottom = bottomNavInset)) {
                SearchingMoreRow()
            }
        } else if (spaces.isEmpty()) {
            Box(modifier = Modifier.fillMaxSize().padding(top = 8.dp, bottom = bottomNavInset)) {
                ProEmptyState(
                    title = appString(Res.string.no_workspaces_found),
                    description = if (searchQuery.isNotBlank()) {
                        sharedText("nothing_matches_x_with_the_current_filters", searchQuery.trim())
                    } else {
                        sharedText("try_a_different_space_type_division_type_o")
                    },
                    icon = Icons.Default.SearchOff,
                    // Search and filters run over the loaded page: offer the next one
                    // before suggesting the person change their search.
                    actionButtonText = if (hasMore) appString(Res.string.search_more_listings) else appString(Res.string.reset_all_filters),
                    onActionClick = {
                        if (hasMore) {
                            onLoadMore()
                        } else {
                            onResetFilters()
                            onSearchQueryChange("")
                            searchExpanded = false
                        }
                    }
                )
            }
        } else {
            if (gridColumns > 1) {
            // Upright tablets: the same cards, footer and paging in a grid.
            LazyVerticalGrid(
                columns = GridCells.Fixed(gridColumns),
                state = exploreGridState,
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 16.dp + bottomNavInset),
                horizontalArrangement = Arrangement.spacedBy(Spacing.lg),
                verticalArrangement = Arrangement.spacedBy(Spacing.lg)
            ) {
                gridItems(listCards, key = { (space, sub) -> "${space.id}_${sub?.id ?: "whole"}" }) { (space, sub) ->
                    exploreCard(space, sub)
                }
                if (isSearchingMore) {
                    item(key = "searching_more", span = { GridItemSpan(maxLineSpan) }) { SearchingMoreRow() }
                }
                if (hasMore && !isSearchingMore) {
                    item(key = "load_more_footer", span = { GridItemSpan(maxLineSpan) }) {
                        LaunchedEffect(listCards.size) { onLoadMore() }
                        Box(modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp), contentAlignment = Alignment.Center) {
                            TextButton(onClick = onLoadMore) {
                                Text(appString(Res.string.load_more_workspaces), style = MaterialTheme.typography.labelLarge)
                            }
                        }
                    }
                }
            }
            } else {
            Box(
                modifier = Modifier.fillMaxSize(),
                contentAlignment = Alignment.TopCenter
            ) {
                LazyColumn(
                    state = exploreListState,
                    modifier = Modifier
                        .fillMaxWidth()
                        .widthIn(max = 840.dp),
                    contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 16.dp + bottomNavInset),
                    verticalArrangement = Arrangement.spacedBy(Spacing.lg)
                ) {
                items(listCards, key = { (space, sub) -> "${space.id}_${sub?.id ?: "whole"}" }) { (space, sub) ->
                    exploreCard(space, sub)
                }
                if (isSearchingMore) {
                    item(key = "searching_more") { SearchingMoreRow() }
                }
                // Paging footer: composing it (scrolled near the end) loads the next
                // page automatically; the button covers a failed or slow load.
                if (hasMore && !isSearchingMore) {
                    item(key = "load_more_footer") {
                        LaunchedEffect(listCards.size) { onLoadMore() }
                        Box(modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp), contentAlignment = Alignment.Center) {
                            TextButton(onClick = onLoadMore) {
                                Text(appString(Res.string.load_more_workspaces), style = MaterialTheme.typography.labelLarge)
                            }
                        }
                    }
                }
                }
            }
            }
        }
    }

    Box(modifier = Modifier
        .fillMaxSize()
        .proHostScreenBackground()) {
        if (layoutClass.hasTwoPanes) {
            // A tablet on its side: the list, with search and filters, beside the map (both at once, so no Map | List switch).
            Row(modifier = Modifier.fillMaxSize().tabletLayout("two_panes")) {
                Column(modifier = Modifier.width(ListPaneWidth).fillMaxHeight()) {
                    ExploreOverlayHeader(
                        isMapView = false,
                        searchQuery = searchQuery,
                        searchExpanded = searchExpanded,
                        onSearchExpandedChange = { searchExpanded = it; searchFocusRequested = it },
                        focusSearchOnOpen = searchFocusRequested,
                        onSearchFocusConsumed = { searchFocusRequested = false },
                        activeFilterCount = filterState.activeFilterCount,
                        onToggleMapView = onToggleMapView,
                        onSearchQueryChange = onSearchQueryChange,
                        onOpenFilters = { onSetFilterSheetVisible(true) },
                        showBrand = showBrand,
                        onOpenMenu = onOpenMenu,
                        showMapToggle = false
                    )
                    Box(modifier = Modifier.weight(1f).fillMaxWidth()) { exploreListBody(1) }
                }
                LebanonMapCanvas(
                    spaces = mapSpaces,
                    onSpaceSelected = {},
                    onNavigateToDetails = { onSelectSpace(fullListing(it), null) },
                    onDivisionSelected = { space, subdivisionId -> onSelectSpace(fullListing(space), subdivisionId) },
                    onCenterCountryDetected = { country -> onMapCenterCountryDetected(country) },
                    onSearchArea = { if (hasMore) onLoadMore() },
                    initialCamera = initialMapCamera,
                    onCameraSaved = onMapCameraSaved,
                    modifier = Modifier.weight(1f).fillMaxHeight().clipToBounds(),
                    spaceTypeSchema = spaceTypeSchema,
                    bottomInset = bottomNavInset,
                    onUserGesture = onMapGesture,
                    topControls = { searchAreaPill ->
                        Box(modifier = Modifier.align(Alignment.TopCenter).padding(top = Spacing.sm)) { searchAreaPill() }
                    }
                )
            }
        } else if (isMapView) {
            LebanonMapCanvas(
                spaces = mapSpaces,
                // Only update the map's own local marker preview — never navigate here.
                // Navigation only happens from an explicit "Check Details" tap
                // (onNavigateToDetails) or an explicit division-card tap
                // (onDivisionSelected); a plain marker tap, cluster tap, or the
                // carousel settling from a scroll must never leave this screen.
                onSpaceSelected = {},
                onNavigateToDetails = { onSelectSpace(fullListing(it), null) },
                onDivisionSelected = { space, subdivisionId -> onSelectSpace(fullListing(space), subdivisionId) },
                onCenterCountryDetected = { country -> onMapCenterCountryDetected(country) },
                onSearchArea = { if (hasMore) onLoadMore() },
                initialCamera = initialMapCamera,
                onCameraSaved = onMapCameraSaved,
                // Tablets upright: the map fills the screen beside the rail (its own tablet layout).
                modifier = Modifier.fillMaxSize().clipToBounds().tabletLayout("map"),
                spaceTypeSchema = spaceTypeSchema,
                bottomInset = bottomNavInset,
                onUserGesture = onMapGesture,
                topControls = { searchAreaPill ->
                    ExploreOverlayHeader(
                        isMapView = true,
                        belowControls = searchAreaPill,
                        searchQuery = searchQuery,
                        searchExpanded = searchExpanded,
                        onSearchExpandedChange = { searchExpanded = it; searchFocusRequested = it },
                        focusSearchOnOpen = searchFocusRequested,
                        onSearchFocusConsumed = { searchFocusRequested = false },
                        activeFilterCount = filterState.activeFilterCount,
                        onToggleMapView = onToggleMapView,
                        onSearchQueryChange = onSearchQueryChange,
                        onOpenFilters = { onSetFilterSheetVisible(true) },
                        showBrand = showBrand,
                        onOpenMenu = onOpenMenu,
                        modifier = Modifier.align(Alignment.TopStart)
                    )
                }
            )
        } else {
          // List view: the header sits in the layout above the list (same background), so
          // nothing scrolls underneath it.
          Column(modifier = Modifier.fillMaxSize()) {
            ExploreOverlayHeader(
                isMapView = false,
                searchQuery = searchQuery,
                searchExpanded = searchExpanded,
                onSearchExpandedChange = { searchExpanded = it; searchFocusRequested = it },
                focusSearchOnOpen = searchFocusRequested,
                onSearchFocusConsumed = { searchFocusRequested = false },
                activeFilterCount = filterState.activeFilterCount,
                onToggleMapView = onToggleMapView,
                onSearchQueryChange = onSearchQueryChange,
                onOpenFilters = { onSetFilterSheetVisible(true) },
                showBrand = showBrand,
                onOpenMenu = onOpenMenu
            )
            Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                WithCardColumns(Modifier.fillMaxSize()) { columns -> exploreListBody(columns) }
            }
          }
        }
    }

    if (showFilterSheet) {
        com.example.ui.components.TrackScreen("explore_filters")
        DiscoveryFilterSheet(
            filterState = filterState,
            // What the list shows: one card per matching room.
            resultCount = listCards.size,
            categoryOptions = categoryOptions,
            divisionTypeOptions = divisionTypeOptions,
            availableCountries = availableCountries,
            priceBoundsByFormula = priceBoundsByFormula,
            onDismiss = { onSetFilterSheetVisible(false) },
            onSelectCategories = onSelectCategories,
            onSelectDivisionTypes = onSelectDivisionTypes,
            onSelectCountries = onSelectCountries,
            onSelectStrategies = onSelectStrategies,
            onPriceRangeChange = onPriceRangeChange,
            onPriceUnitChange = onPriceUnitChange,
            onDateChange = onDateChange,
            onTimeChange = onTimeChange,
            onPeopleChange = onPeopleChange,
            onToggleVerifiedOnly = onToggleVerifiedOnly,
            onResetFilters = {
                onResetFilters()
                searchExpanded = false
            }
        )
    }
}

/** Shown while Explore loads further pages for an active search (see DiscoveryViewModel). */
@Composable
private fun SearchingMoreRow() {
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = 12.dp),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically
    ) {
        CircularProgressIndicator(modifier = Modifier.size(16.dp), strokeWidth = 2.dp)
        Spacer(modifier = Modifier.width(Spacing.sm))
        Text(
            appString(Res.string.searching_more_listings),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}

private fun formulaLabel(formula: PricingFormulaFilter): String =
    formula.strategy?.let { localizedLabel(it.displayName) } ?: sharedText("per_attendee")

/** The price unit a formula's range slider is in: per person for per-attendee rooms. */
private fun formulaUnitLabel(formula: PricingFormulaFilter): String =
    formula.strategy?.let { SpaceCalculationUtils.strategyUnitLabel(it) } ?: SpaceCalculationUtils.PER_PERSON_UNIT

/**
 * Explore's own header (specialists have no app bar), one row: search top-left, the Map | List toggle
 * top-centre with the brand logo wrapped in the same pill ([showBrand]; Pro Hosts and Admins keep the app
 * bar's brand, so they get the toggle alone) and filters top-right. There is no notification bell here:
 * notifications live in the app bar of the other tabs. On the map the row is transparent and each control
 * floats on its own surface; on the list it has the list's background and sits above it in the layout.
 * [belowControls] is the map's "Search this area".
 */
@Composable
private fun ExploreOverlayHeader(
    isMapView: Boolean,
    searchQuery: String,
    searchExpanded: Boolean,
    onSearchExpandedChange: (Boolean) -> Unit,
    activeFilterCount: Int,
    onToggleMapView: () -> Unit,
    onSearchQueryChange: (String) -> Unit,
    onOpenFilters: () -> Unit,
    showBrand: Boolean,
    modifier: Modifier = Modifier,
    onOpenMenu: (() -> Unit)? = null,
    focusSearchOnOpen: Boolean = false,
    onSearchFocusConsumed: () -> Unit = {},
    belowControls: @Composable () -> Unit = {},
    // Tablets on their side show the list and the map together, so the Map | List switch is left out (the logo stays).
    showMapToggle: Boolean = true
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .then(if (isMapView) Modifier else Modifier.proHostScreenBackground())
            .padding(horizontal = 12.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(Spacing.sm)
    ) {
        // One row: search · logo + Map|List · filters
        Box(modifier = Modifier.fillMaxWidth().heightIn(min = 44.dp)) {
            Row(
                modifier = Modifier.align(Alignment.CenterStart),
                horizontalArrangement = Arrangement.spacedBy(Spacing.xs),
                verticalAlignment = Alignment.CenterVertically
            ) {
            if (onOpenMenu != null) {
                ExploreControlSurface(floating = isMapView, shape = CircleShape) {
                    IconButton(onClick = onOpenMenu, modifier = Modifier.size(44.dp)) {
                        Icon(Icons.Default.Menu, contentDescription = appString(Res.string.open_menu), tint = MaterialTheme.colorScheme.onSurface)
                    }
                }
            }
            BadgedControl(
                badge = if (searchQuery.isNotEmpty()) "" else null
            ) {
                ExploreControlSurface(floating = isMapView, shape = CircleShape) {
                    IconButton(onClick = { onSearchExpandedChange(!searchExpanded) }, modifier = Modifier.size(44.dp)) {
                        Icon(
                            if (searchExpanded) Icons.Default.Close else Icons.Default.Search,
                            contentDescription = when {
                                searchExpanded -> sharedText("close_search")
                                searchQuery.isNotEmpty() -> sharedText("search_workspaces_x", searchQuery)
                                else -> sharedText("search_workspaces")
                            },
                            tint = MaterialTheme.colorScheme.primary
                        )
                    }
                }
            }
            }
            if (showMapToggle) {
                MapListToggle(
                    isMapView = isMapView,
                    floating = isMapView,
                    onToggle = onToggleMapView,
                    showBrand = showBrand,
                    modifier = Modifier.align(Alignment.Center)
                )
            } else if (showBrand) {
                ProHostBrandLogo(size = 26.dp, modifier = Modifier.align(Alignment.Center))
            }
            BadgedControl(
                badge = activeFilterCount.takeIf { it > 0 }?.toString(),
                modifier = Modifier.align(Alignment.CenterEnd)
            ) {
                ExploreControlSurface(floating = isMapView, shape = CircleShape) {
                    IconButton(onClick = onOpenFilters, modifier = Modifier.size(44.dp)) {
                        Icon(
                            Icons.Default.Tune,
                            contentDescription = if (activeFilterCount > 0) appString(Res.string.filters_x_active, activeFilterCount) else appString(Res.string.filters),
                            tint = if (activeFilterCount > 0) MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.onSurface
                        )
                    }
                }
            }
        }

        // The search field opens on its own full-width row under the search button.
        androidx.compose.animation.AnimatedVisibility(visible = searchExpanded) {
            ExploreSearchField(
                query = searchQuery,
                floating = isMapView,
                requestFocus = focusSearchOnOpen,
                onFocusConsumed = onSearchFocusConsumed,
                onSubmit = onSearchQueryChange,
                onClose = {
                    onSearchQueryChange("")
                    onSearchExpandedChange(false)
                }
            )
        }

        Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) { belowControls() }
    }
}

/**
 * A control with a count (or dot, for "") badge drawn OUTSIDE its round surface, so two
 * digits are never clipped by the circle (a BadgedBox inside a clipped Surface was).
 */
@Composable
private fun BadgedControl(badge: String?, modifier: Modifier = Modifier, content: @Composable () -> Unit) {
    Box(modifier = modifier) {
        content()
        if (badge != null) {
            val badgeModifier = Modifier.align(Alignment.TopEnd).offset(x = 4.dp, y = (-2).dp)
            val count = badge.toIntOrNull()
            if (count != null) ProHostCountBadge(count, badgeModifier) else ProHostDotBadge(badgeModifier)
        }
    }
}

/** One Explore control: floats on its own surface over the map, flat on the list background. */
@Composable
private fun ExploreControlSurface(
    floating: Boolean,
    modifier: Modifier = Modifier,
    shape: androidx.compose.ui.graphics.Shape = Radius.Md,
    content: @Composable () -> Unit
) {
    Surface(
        shape = shape,
        color = if (floating) MaterialTheme.colorScheme.surface.copy(alpha = 0.94f) else MaterialTheme.colorScheme.surface,
        shadowElevation = if (floating) Elevation.level3 else Elevation.level1,
        border = androidx.compose.foundation.BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f)),
        modifier = modifier,
        content = content
    )
}

/** Segmented Map | List switch (active half filled with the brand colour), optionally led by the brand logo. */
@Composable
private fun MapListToggle(
    isMapView: Boolean,
    floating: Boolean,
    onToggle: () -> Unit,
    modifier: Modifier = Modifier,
    showBrand: Boolean = false
) {
    ExploreControlSurface(floating = floating, shape = CircleShape, modifier = modifier) {
        Row(
            modifier = Modifier.padding(start = if (showBrand) 8.dp else 4.dp, top = 4.dp, end = 4.dp, bottom = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(Spacing.xs)
        ) {
            if (showBrand) {
                ProHostBrandLogo(size = 26.dp)
                Spacer(Modifier.width(Spacing.xs))
            }
            listOf(true to sharedText("map"), false to sharedText("list")).forEach { (isMapOption, label) ->
                val selected = isMapOption == isMapView
                val container by androidx.compose.animation.animateColorAsState(
                    if (selected) MaterialTheme.colorScheme.primary else Color.Transparent, label = "mapListToggle"
                )
                Row(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(container)
                        .selectable(selected = selected, onClick = { if (!selected) onToggle() }, role = Role.Tab)
                        .heightIn(min = 36.dp)
                        .padding(horizontal = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(Spacing.xs)
                ) {
                    // Icon only; the label stays for TalkBack.
                    Icon(
                        if (isMapOption) Icons.Default.Map else Icons.AutoMirrored.Filled.FormatListBulleted,
                        contentDescription = appString(Res.string.x_view, label),
                        tint = if (selected) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(20.dp)
                    )
                }
            }
        }
    }
}

/**
 * Expanded search: the text is a draft until ✓ (or the keyboard's Search key) applies it;
 * ✕ clears the search and closes the field.
 */
@Composable
private fun ExploreSearchField(
    query: String,
    floating: Boolean,
    requestFocus: Boolean,
    onFocusConsumed: () -> Unit,
    onSubmit: (String) -> Unit,
    onClose: () -> Unit
) {
    val focusRequester = remember { FocusRequester() }
    val keyboard = LocalSoftwareKeyboardController.current
    val focusManager = LocalFocusManager.current
    var draft by rememberSaveable(query) { mutableStateOf(query) }
    val submit = {
        onSubmit(draft.trim())
        keyboard?.hide()
        focusManager.clearFocus()
    }
    // Opened by a tap: ready to type, no second tap needed. Restored on return: no keyboard.
    // One-shot: switching Map/List rebuilds this field and must not reopen the keyboard.
    LaunchedEffect(Unit) {
        if (requestFocus) {
            runCatching { focusRequester.requestFocus() }
            onFocusConsumed()
        }
    }
    ExploreControlSurface(floating = floating, shape = Radius.Md, modifier = Modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth().heightIn(min = 44.dp)) {
            Icon(
                Icons.Default.Search,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.primary,
                modifier = Modifier.padding(start = 12.dp).size(18.dp)
            )
            Box(modifier = Modifier.weight(1f).padding(start = 8.dp, top = 10.dp, bottom = 10.dp)) {
                if (draft.isEmpty()) {
                    Text(
                        appString(Res.string.name_area_specialty_room_type),
                        style = MaterialTheme.typography.bodyLarge,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                BasicTextField(
                    value = draft,
                    onValueChange = { draft = it },
                    modifier = Modifier.fillMaxWidth().focusRequester(focusRequester),
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                    keyboardActions = KeyboardActions(onSearch = { submit() }),
                    textStyle = MaterialTheme.typography.bodyLarge.copy(color = MaterialTheme.colorScheme.onSurface),
                    cursorBrush = androidx.compose.ui.graphics.SolidColor(MaterialTheme.colorScheme.primary)
                )
            }
            IconButton(onClick = onClose, modifier = Modifier.size(40.dp)) {
                Icon(Icons.Default.Close, contentDescription = appString(Res.string.clear_and_close_search), modifier = Modifier.size(18.dp))
            }
            FilledIconButton(
                onClick = { submit() },
                modifier = Modifier.padding(end = 4.dp).size(40.dp),
                colors = IconButtonDefaults.filledIconButtonColors(
                    containerColor = MaterialTheme.colorScheme.primary,
                    contentColor = MaterialTheme.colorScheme.onPrimary
                )
            ) {
                Icon(Icons.Default.Check, contentDescription = appString(Res.string.search), modifier = Modifier.size(18.dp))
            }
        }
    }
}

/**
 * Explore's filter window (owner, 19 Dec 2026: clear, well organised, smooth; every filter really changes the list and the
 * map, alone or together; Clear removes everything). A fixed-height sheet, so it never changes height while open: a header,
 * four sections that scroll (When, People, Price, Place) and a pinned footer with Clear all and Show N results.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun DiscoveryFilterSheet(
    filterState: DiscoveryFilterState,
    resultCount: Int,
    categoryOptions: List<SchemaItem>,
    divisionTypeOptions: List<Level2Type>,
    availableCountries: List<String>,
    priceBoundsByFormula: Map<PricingFormulaFilter, ClosedFloatingPointRange<Float>>,
    onDismiss: () -> Unit,
    onSelectCategories: (Set<String>) -> Unit,
    onSelectDivisionTypes: (Set<Level2Type>) -> Unit,
    onSelectCountries: (Set<String>) -> Unit,
    onSelectStrategies: (Set<PricingFormulaFilter>) -> Unit,
    onPriceRangeChange: (ClosedFloatingPointRange<Float>?) -> Unit,
    onPriceUnitChange: (PricingFormulaFilter?) -> Unit,
    onDateChange: (String?) -> Unit,
    onTimeChange: (ShiftName?, Int?, Int?) -> Unit,
    onPeopleChange: (Int) -> Unit,
    onToggleVerifiedOnly: (Boolean) -> Unit,
    onResetFilters: () -> Unit
) {
    ProHostBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        contentWindowInsets = { WindowInsets(0) }
    ) {
        Column(modifier = Modifier.fillMaxWidth().fillMaxHeight(0.92f).navigationBarsPadding()) {
            Row(
                modifier = Modifier.fillMaxWidth()
                    .then(
                        if (com.example.ui.theme.PanelLook.option == 4) Modifier.background(
                            androidx.compose.ui.graphics.Brush.horizontalGradient(
                                listOf(MaterialTheme.proColors.brandHeaderStart, MaterialTheme.proColors.brandHeaderEnd)
                            )
                        ) else Modifier
                    )
                    .padding(start = Spacing.lg, end = Spacing.sm, bottom = Spacing.sm),
                verticalAlignment = Alignment.CenterVertically
            ) {
                val head = when (com.example.ui.theme.PanelLook.option) {
                    3 -> com.example.ui.theme.PanelLook.Navy
                    4 -> MaterialTheme.proColors.onBrandHeader
                    else -> MaterialTheme.colorScheme.onSurface
                }
                Text(
                    appString(Res.string.filters),
                    color = head,
                    style = MaterialTheme.typography.titleLarge,
                    modifier = Modifier.weight(1f).semantics { heading() }
                )
                IconButton(onClick = onDismiss) {
                    Icon(Icons.Default.Close, contentDescription = appString(Res.string.close), tint = head)
                }
            }
            HorizontalDivider(color = if (com.example.ui.theme.PanelLook.option == 1) com.example.ui.theme.PanelLook.Navy else MaterialTheme.colorScheme.outlineVariant)
            Column(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = Spacing.lg, vertical = Spacing.lg),
                verticalArrangement = Arrangement.spacedBy(Spacing.lg)
            ) {
                WhenFilterSection(filterState, onDateChange, onTimeChange)
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                PeopleFilterSection(filterState.people, onPeopleChange)
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                PriceFilterSection(filterState, priceBoundsByFormula, onSelectStrategies, onPriceUnitChange, onPriceRangeChange)
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                PlaceFilterSection(
                    filterState, categoryOptions, divisionTypeOptions, availableCountries,
                    onSelectCategories, onSelectDivisionTypes, onSelectCountries, onToggleVerifiedOnly
                )
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.lg, vertical = Spacing.md),
                horizontalArrangement = Arrangement.spacedBy(Spacing.md),
                verticalAlignment = Alignment.CenterVertically
            ) {
                // Clear removes everything, the search too.
                TextButton(onClick = onResetFilters, enabled = filterState != DiscoveryFilterState()) {
                    Text(appString(Res.string.clear_all), style = MaterialTheme.typography.labelLarge)
                }
                Button(
                    colors = proPrimaryButtonColors(),
                    onClick = onDismiss,
                    modifier = Modifier.weight(1f),
                    shape = MaterialTheme.shapes.medium,
                    contentPadding = PaddingValues(vertical = 10.dp)
                ) {
                    Text(appPlural(Res.plurals.show_results, resultCount, resultCount))
                }
            }
        }
    }
}

/** One filter section: a heading, an optional one-line hint, then its controls. */
@Composable
private fun FilterSection(title: String, hint: String? = null, content: @Composable ColumnScope.() -> Unit) {
    Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Spacing.md)) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.xs)) {
            Text(
                title,
                color = if (com.example.ui.theme.PanelLook.option == 3) com.example.ui.theme.PanelLook.Navy else Color.Unspecified,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.semantics { heading() }
            )
            if (hint != null) {
                Text(hint, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        content()
    }
}

@Composable
private fun FilterLabel(text: String) {
    Text(text, style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
}

/** A filter choice: ticked when selected. */
@Composable
private fun FilterChoice(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
    enabled: Boolean = true,
    icon: androidx.compose.ui.graphics.vector.ImageVector? = null
) {
    val shownIcon = if (selected) Icons.Default.Check else icon
    FilterChip(
        selected = selected,
        onClick = onClick,
        enabled = enabled,
        label = { Text(label, style = MaterialTheme.typography.labelLarge) },
        leadingIcon = if (shownIcon != null) {
            { Icon(shownIcon, contentDescription = null, modifier = Modifier.size(16.dp)) }
        } else null
    )
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun FilterChoices(content: @Composable () -> Unit) {
    FlowRow(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(Spacing.sm),
        verticalArrangement = Arrangement.spacedBy(Spacing.sm)
    ) { content() }
}

private fun hourText(hour: Int): String = hour.toString().padStart(2, '0') + ":00"

/** When: a day (any, today, tomorrow or a picked date) and, once a day is set, a time (a shift or chosen hours). */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun WhenFilterSection(
    filterState: DiscoveryFilterState,
    onDateChange: (String?) -> Unit,
    onTimeChange: (ShiftName?, Int?, Int?) -> Unit
) {
    val today = remember { IsoDate.todayIso() }
    val tomorrow = remember(today) { IsoDate.addDays(today, 1) ?: today }
    val nowHour = remember { IsoDate.nowHour() }
    val language = rememberAppLanguageTag()
    var showDatePicker by remember { mutableStateOf(false) }
    val date = filterState.date
    val pickedDate = date?.takeIf { it != today && it != tomorrow }

    FilterSection(appString(Res.string.when_filter), appString(Res.string.when_filter_hint)) {
        FilterChoices {
            FilterChoice(appString(Res.string.any_day), date == null, { onDateChange(null) })
            FilterChoice(appString(Res.string.today), date == today, { onDateChange(today) })
            FilterChoice(appString(Res.string.tomorrow), date == tomorrow, { onDateChange(tomorrow) })
            FilterChoice(
                pickedDate?.let { datedLabel(it, language) } ?: appString(Res.string.pick_a_date),
                pickedDate != null,
                { showDatePicker = true },
                icon = Icons.Default.CalendarMonth
            )
        }
        if (date != null) {
            val hoursChosen = filterState.fromHour != null && filterState.toHour != null
            FilterLabel(appString(Res.string.time_of_day))
            FilterChoices {
                FilterChoice(appString(Res.string.any_time), filterState.shift == null && !hoursChosen, { onTimeChange(null, null, null) })
                ShiftName.entries.forEach { shift ->
                    val (start, end) = ExploreFilter.shiftHours(shift)
                    FilterChoice(
                        "${localizedLabel(shift.displayName)} ${com.example.ui.util.timeRange(start, end, "–")}",
                        filterState.shift == shift,
                        { onTimeChange(shift, null, null) },
                        // Today, a time that has already started can't be booked any more.
                        enabled = date != today || start > nowHour || filterState.shift == shift
                    )
                }
                FilterChoice(appString(Res.string.choose_hours), hoursChosen, {
                    if (!hoursChosen) {
                        val from = if (date == today) (nowHour + 1).coerceAtMost(23) else 9
                        onTimeChange(null, from, (from + 3).coerceAtMost(24))
                    }
                })
            }
            val from = filterState.fromHour
            val to = filterState.toHour
            if (from != null && to != null) {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(Spacing.md)) {
                    SelectField(
                        label = appString(Res.string.from),
                        options = (0..23).toList(),
                        selected = from,
                        optionLabel = ::hourText,
                        onSelect = { newFrom -> onTimeChange(null, newFrom, maxOf(to, newFrom + 1)) },
                        modifier = Modifier.weight(1f)
                    )
                    SelectField(
                        label = appString(Res.string.to),
                        options = ((from + 1)..24).toList(),
                        selected = to,
                        optionLabel = ::hourText,
                        onSelect = { newTo -> onTimeChange(null, from, newTo) },
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }
    }

    if (showDatePicker) {
        val todayMillis = remember { IsoDate.startOfDayUtcMillis(IsoDate.todayDate()) }
        val pickerState = rememberDatePickerState(
            initialSelectedDateMillis = date?.let { IsoDate.parse(it) }?.let { IsoDate.startOfDayUtcMillis(it) },
            selectableDates = object : SelectableDates {
                override fun isSelectableDate(utcTimeMillis: Long): Boolean = utcTimeMillis >= todayMillis
            }
        )
        DatePickerDialog(
            onDismissRequest = { showDatePicker = false },
            confirmButton = {
                TextButton(
                    shape = MaterialTheme.shapes.medium,
                    enabled = pickerState.selectedDateMillis != null,
                    onClick = {
                        pickerState.selectedDateMillis?.let { onDateChange(IsoDate.dateFromUtcMillis(it).toString()) }
                        showDatePicker = false
                    }
                ) { Text(appString(Res.string.done)) }
            },
            dismissButton = {
                TextButton(shape = MaterialTheme.shapes.medium, onClick = { showDatePicker = false }) {
                    Text(appString(Res.string.cancel))
                }
            }
        ) {
            DatePicker(state = pickerState)
        }
    }
}

/** People: how many (Any, or 1 and up). */
@Composable
private fun PeopleFilterSection(people: Int, onPeopleChange: (Int) -> Unit) {
    FilterSection(appString(Res.string.people_filter), appString(Res.string.people_filter_hint)) {
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = MaterialTheme.shapes.medium,
            border = androidx.compose.foundation.BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
            color = MaterialTheme.colorScheme.surface
        ) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.md, vertical = Spacing.xs),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(appString(Res.string.how_many_people), style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
                IconButton(onClick = { onPeopleChange(people - 1) }, enabled = people > 0) {
                    Icon(Icons.Default.Remove, contentDescription = appString(Res.string.fewer_people))
                }
                Text(
                    if (people == 0) appString(Res.string.filter_any) else people.toString(),
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    textAlign = androidx.compose.ui.text.style.TextAlign.Center,
                    modifier = Modifier.widthIn(min = 40.dp)
                )
                IconButton(onClick = { onPeopleChange(people + 1) }, enabled = people < MAX_PEOPLE_FILTER) {
                    Icon(Icons.Default.Add, contentDescription = appString(Res.string.more_people))
                }
            }
        }
    }
}

@Composable
private fun priceUnitName(formula: PricingFormulaFilter): String = appString(
    when (formula) {
        PricingFormulaFilter.HOURLY -> Res.string.unit_hour
        PricingFormulaFilter.SHIFT_BASED -> Res.string.unit_shift
        PricingFormulaFilter.DAY_BASED -> Res.string.unit_day
        PricingFormulaFilter.MONTHLY -> Res.string.unit_month
        PricingFormulaFilter.PER_ATTENDEE -> Res.string.unit_person
    }
)

/**
 * Price (owner: always visible, the pricing type asked inside): how it's rented, then the range in one unit (per hour,
 * shift, day, month or person). The unit is the one way picked, else the one chosen here, else the first that has prices.
 */
@Composable
private fun PriceFilterSection(
    filterState: DiscoveryFilterState,
    priceBoundsByFormula: Map<PricingFormulaFilter, ClosedFloatingPointRange<Float>>,
    onSelectStrategies: (Set<PricingFormulaFilter>) -> Unit,
    onPriceUnitChange: (PricingFormulaFilter?) -> Unit,
    onPriceRangeChange: (ClosedFloatingPointRange<Float>?) -> Unit
) {
    FilterSection(appString(Res.string.price)) {
        FilterLabel(appString(Res.string.how_it_s_rented))
        FilterChoices {
            PricingFormulaFilter.entries.forEach { formula ->
                val selected = formula in filterState.selectedStrategies
                FilterChoice(formulaLabel(formula), selected, {
                    onSelectStrategies(if (selected) filterState.selectedStrategies - formula else filterState.selectedStrategies + formula)
                })
            }
        }
        val offered = PricingFormulaFilter.entries.filter {
            it in priceBoundsByFormula && (filterState.selectedStrategies.isEmpty() || it in filterState.selectedStrategies)
        }
        val currentUnit = ExploreFilter.priceUnitOf(filterState)
        val unit = currentUnit?.takeIf { it in offered } ?: offered.firstOrNull()
        val bounds = unit?.let { priceBoundsByFormula[it] }
        if (unit == null || bounds == null) {
            Text(
                appString(Res.string.no_prices_to_filter),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        } else {
            if (offered.size > 1) {
                FilterLabel(appString(Res.string.price_per))
                FilterChoices {
                    offered.forEach { formula -> FilterChoice(priceUnitName(formula), formula == unit, { onPriceUnitChange(formula) }) }
                }
            }
            val range = filterState.priceRange.takeIf { currentUnit == unit } ?: bounds
            val shown = range.start.coerceIn(bounds)..range.endInclusive.coerceIn(bounds)
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(appString(Res.string.price_range), style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.SemiBold)
                Text(
                    "$${shown.start.toInt()} – $${shown.endInclusive.toInt()}${formulaUnitLabel(unit)}",
                    style = MaterialTheme.typography.labelLarge,
                    color = MaterialTheme.colorScheme.primary,
                    fontWeight = FontWeight.Bold
                )
            }
            RangeSlider(
                value = shown,
                onValueChange = { picked ->
                    // The unit shown becomes the filter's unit the moment the range moves.
                    if (currentUnit != unit) onPriceUnitChange(unit)
                    onPriceRangeChange(if (picked == bounds) null else picked)
                },
                valueRange = bounds,
                modifier = Modifier.fillMaxWidth()
            )
        }
    }
}

/** Place: space type, division type, country and verified listings. */
@Composable
private fun PlaceFilterSection(
    filterState: DiscoveryFilterState,
    categoryOptions: List<SchemaItem>,
    divisionTypeOptions: List<Level2Type>,
    availableCountries: List<String>,
    onSelectCategories: (Set<String>) -> Unit,
    onSelectDivisionTypes: (Set<Level2Type>) -> Unit,
    onSelectCountries: (Set<String>) -> Unit,
    onToggleVerifiedOnly: (Boolean) -> Unit
) {
    FilterSection(appString(Res.string.place_filter)) {
        FilterLabel(appString(Res.string.space_type))
        FilterChoices {
            categoryOptions.forEach { option ->
                val selected = option.id in filterState.selectedCategoryIds
                FilterChoice(option.name, selected, {
                    onSelectCategories(if (selected) filterState.selectedCategoryIds - option.id else filterState.selectedCategoryIds + option.id)
                })
            }
        }
        FilterLabel(appString(Res.string.division_type))
        FilterChoices {
            divisionTypeOptions.forEach { type ->
                val selected = type in filterState.selectedDivisionTypes
                FilterChoice(localizedLabel(type.displayName), selected, {
                    onSelectDivisionTypes(if (selected) filterState.selectedDivisionTypes - type else filterState.selectedDivisionTypes + type)
                })
            }
        }
        // Always offered: it used to hide unless listings spanned 2+ countries, which
        // (with legacy listings' blank country) meant it never appeared.
        MultiSelectDropdownField(
            label = appString(Res.string.country),
            options = (availableCountries + filterState.selectedCountries).distinct().sorted(),
            selected = filterState.selectedCountries,
            optionLabel = { it },
            onSelectionChange = onSelectCountries,
            modifier = Modifier.fillMaxWidth()
        )
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(MaterialTheme.shapes.medium)
                .toggleable(value = filterState.onlyVerified, role = Role.Switch, onValueChange = onToggleVerifiedOnly)
                .padding(vertical = Spacing.xs),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(Spacing.sm)
        ) {
            Icon(Icons.Default.Verified, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(20.dp))
            Text(appString(Res.string.verified_only), style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
            Switch(checked = filterState.onlyVerified, onCheckedChange = null)
        }
    }
}

@Composable
fun SubdivisionDiscoveryCard(
    space: SpaceListing,
    subdivision: Subdivision,
    isSaved: Boolean = false,
    onClick: () -> Unit,
    onQuickWhatsApp: () -> Unit,
    onToggleSave: (() -> Unit)? = null
,
    // Opens the listing with its availability sheet up; without it the button just opens the listing.
    onAvailability: (() -> Unit)? = null
) {
    // This card is one division, so it shows that division's own price and photo.
    val lowestPrice = com.example.ui.util.SpaceCalculationUtils.findLowestPriceForSubdivision(subdivision)
    WorkspaceCard(
        info = WorkspaceCardInfo(
            title = "${subdivision.name} · ${space.title}",
            listingType = localizedLabel(subdivision.type.displayName),
            location = space.locationLine(),
            rateUsd = lowestPrice.amount,
            rateUnit = lowestPrice.unitLabel,
            imageUrl = subdivision.imageUrls.firstOrNull() ?: space.imageUrls.firstOrNull(),
            operatingHours = "\u2066${space.schedule.openingHour} - ${space.schedule.closingHour}\u2069",
            totalDaysOpen = sharedPlural("days_per_week", space.schedule.operatingDays.size, space.schedule.operatingDays.size),
            formulaTypes = listOf(localizedLabel(subdivision.pricing.strategyType.displayName)),
            isVerified = space.isVerified
        ),
        isSaved = isSaved,
        onToggleSave = onToggleSave,
        onClick = onClick,
        onDetailsClick = onAvailability ?: onClick,
        onWhatsAppClick = onQuickWhatsApp,
        detailsLabel = if (onAvailability != null) sharedText("availability") else sharedText("check_space"),
        detailsIcon = if (onAvailability != null) Icons.Default.EventAvailable else Icons.Default.Visibility
    )
}

@Composable
fun SpaceListingCard(
    space: SpaceListing,
    onClick: () -> Unit,
    onQuickWhatsApp: () -> Unit,
    isSaved: Boolean = false,
    onToggleSave: (() -> Unit)? = null
,
    // Opens the listing with its availability sheet up; without it the button just opens the listing.
    onAvailability: (() -> Unit)? = null
) {
    val formulaTypes = mutableSetOf<String>()
    formulaTypes.add(localizedLabel(space.pricing.strategyType.displayName))
    space.subdivisions.forEach { sub ->
        formulaTypes.add(localizedLabel(sub.pricing.strategyType.displayName))
    }

    val lowestPrice = com.example.ui.util.SpaceCalculationUtils.findLowestConfiguredPrice(space)

    WorkspaceCard(
        info = WorkspaceCardInfo(
            title = space.title,
            listingType = localizedLabel(space.spaceType.displayName),
            location = space.locationLine(),
            rateUsd = lowestPrice.amount,
            rateUnit = lowestPrice.unitLabel,
            imageUrl = space.imageUrls.firstOrNull(),
            operatingHours = "\u2066${space.schedule.openingHour} - ${space.schedule.closingHour}\u2069",
            totalDaysOpen = sharedPlural("days_per_week", space.schedule.operatingDays.size, space.schedule.operatingDays.size),
            formulaTypes = formulaTypes.toList(),
            isVerified = space.isVerified
        ),
        isSaved = isSaved,
        onToggleSave = onToggleSave,
        onClick = onClick,
        onDetailsClick = onAvailability ?: onClick,
        onWhatsAppClick = onQuickWhatsApp,
        detailsLabel = if (onAvailability != null) sharedText("availability") else sharedText("check_space"),
        detailsIcon = if (onAvailability != null) Icons.Default.EventAvailable else Icons.Default.Visibility
    )
}