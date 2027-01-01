package com.example.ui.screens

import com.example.ui.theme.proHostScreenBackground
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.FavoriteBorder
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.example.ui.components.ShimmerLoadingList
import com.example.data.gateway.ListingLookup
import com.example.data.model.SpaceListing
import com.example.ui.components.ProEmptyState
import com.example.ui.components.ProHostAlertBanner
import com.example.ui.components.ProHostAlertSeverity
import com.example.ui.components.WithCardColumns
import com.example.ui.theme.Spacing
import com.example.ui.viewmodel.ProHostViewModel
import com.example.shared.resources.Res
import com.example.shared.resources.err_cant_reach_server
import com.example.shared.resources.explore_spaces
import com.example.shared.resources.no_longer_available
import com.example.shared.resources.no_longer_available_x
import com.example.shared.resources.nothing_saved_yet
import com.example.shared.resources.remove
import com.example.shared.resources.tap_the_heart_on_any_space_to_keep_it_here
import com.example.shared.resources.this_saved_listing_was_paused_unpublished
import com.example.ui.util.SavedRooms
import com.example.ui.util.appString
import com.example.ui.util.localizedLabel

/**
 * The saved-spaces list — AppUser.savedSpaceIds already persists correctly
 * (ProHostRepository.toggleSavedSpace, the heart icon on SpaceDetailsScreen/
 * DiscoveryScreen), but until this screen there was no way to ever see what had
 * been saved. Shared by both SPECIALIST and PRO_HOST (see the drawer entry in
 * AppDrawerContent.kt and its routing in ProHostNavGraph.kt) — a Pro Host is still
 * a Specialist underneath and can save/browse spaces the same way.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MyFavoritesScreen(
    viewModel: ProHostViewModel,
    /** Opens the listing; for a saved room, on that room's card. */
    onSelectSpace: (SpaceListing, String?) -> Unit,
    onNavigateToExplore: () -> Unit = {}
) {
    val isRestoringSession by viewModel.isRestoringSession.collectAsState()
    val sessionError by viewModel.sessionRestoreError.collectAsState()
    val currentUser by viewModel.currentUser.collectAsState()
    val allSpaces by viewModel.spaces.collectAsState()
    val hasLoadedSpacesOnce by viewModel.repository.hasLoadedSpacesOnce.collectAsState()
    val spacesLoadError by viewModel.repository.spacesLoadError.collectAsState()

    // Saves are per room (SavedKeys): each key resolves to its listing and, for a divided listing, the room.
    val savedIds = currentUser?.savedSpaceIds.orEmpty().toSet()
    // Explore loads a page of listings at a time and may not have it yet: a saved listing that isn't there is looked up by id before
    // anything is said about it.
    val lookups = remember { mutableStateMapOf<String, ListingLookup>() }
    val toLookUp = SavedRooms.toLookUp(savedIds, allSpaces)
    LaunchedEffect(toLookUp, hasLoadedSpacesOnce, spacesLoadError) {
        if (toLookUp.isEmpty() || (!hasLoadedSpacesOnce && spacesLoadError == null)) return@LaunchedEffect
        // The person's own listings arrive just before Explore's page does: wait for it, most saved rooms are in it.
        kotlinx.coroutines.delay(700)
        for (id in toLookUp) {
            if (lookups[id] is ListingLookup.Found || lookups[id] == ListingLookup.Gone) continue
            val answer = viewModel.repository.lookUpListing(id)
            lookups[id] = answer
            if (answer == ListingLookup.Unreachable) {
                // No connection: the others would fail one by one, each after a long wait.
                toLookUp.filter { it !in lookups }.forEach { lookups[it] = ListingLookup.Unreachable }
                break
            }
        }
    }
    val saved = SavedRooms.sort(savedIds, allSpaces, lookups)
    val savedEntries = saved.entries.map { Triple(it.key, it.listing, it.room) }
    val savedSpaces = savedEntries.map { it.second }.distinctBy { it.id }
    // A saved listing that's since gone Paused/Draft, or been deleted — this used to silently drop it from
    // the list with no explanation, and the stale id stayed in savedSpaceIds
    // forever with no way to clean it up. Surfaced explicitly below instead,
    // with a Remove action that actually clears the stale id.
    val unavailableIds = saved.gone
    // Show loading while the session is still restoring and no spaces have loaded yet, and while nothing saved is known yet.
    // Once there is something to show, show it regardless of session state.
    val isLoading = (isRestoringSession && allSpaces.isEmpty() && currentUser == null) ||
        (saved.pending.isNotEmpty() && savedEntries.isEmpty() && unavailableIds.isEmpty() && saved.unreachable.isEmpty())
    val errorMessage = if (!isLoading) sessionError else null

    // Grouped by category (Private Office/Center/Polyclinic/Co-working, or any
    // admin-added category) rather than one flat list — the same
    // spaceCategoryName-with-legacy-fallback every other category-aware screen
    // in the app already reads (see OwnerAnalyticsScreen), so a listing under a
    // newly admin-added category groups correctly too, not just the original 4.
    val groupedSavedSpaces = savedEntries
        .groupBy { it.second.spaceCategoryName ?: it.second.spaceType.displayName }
        // Same order as the old toSortedMap() (natural String order), kept in a LinkedHashMap.
        .toList().sortedBy { it.first }.toMap()

    Scaffold(
        // Every in-app page on the blurred room (owner, 21 Dec 2026), window-aligned with the shell behind it.
        modifier = Modifier.proHostScreenBackground(),
        containerColor = androidx.compose.ui.graphics.Color.Transparent,
        // Nested inside the app-shell Scaffold's already-inset content area — its
        // default contentWindowInsets would otherwise re-apply the status-bar-height
        // top inset a second time, producing extra blank space above this TopAppBar.
        contentWindowInsets = WindowInsets(0, 0, 0, 0)
    ) { innerPadding ->
        // Loading fades into the content instead of popping.
        androidx.compose.animation.Crossfade(targetState = isLoading, label = "savedLoading") { loadingNow ->
        if (loadingNow) {
            ShimmerLoadingList(modifier = Modifier.padding(innerPadding), itemHeight = 200.dp)
        } else if (errorMessage != null) {
            Box(modifier = Modifier.fillMaxSize().padding(innerPadding).padding(Spacing.lg)) {
                ProHostAlertBanner(message = errorMessage ?: "", severity = ProHostAlertSeverity.ERROR)
            }
        } else if (savedSpaces.isEmpty() && unavailableIds.isEmpty() && saved.unreachable.isEmpty() && saved.pending.isEmpty()) {
            Box(modifier = Modifier.fillMaxSize().padding(innerPadding)) {
                ProEmptyState(
                    title = appString(Res.string.nothing_saved_yet),
                    description = appString(Res.string.tap_the_heart_on_any_space_to_keep_it_here),
                    icon = Icons.Filled.FavoriteBorder,
                    actionButtonText = appString(Res.string.explore_spaces),
                    onActionClick = onNavigateToExplore
                )
            }
        } else {
          // Tablets (owner, 19 Dec 2026): the same cards in 2–3 columns; phones keep the one-column list exactly as it was.
          WithCardColumns(Modifier.fillMaxSize().padding(innerPadding)) { columns ->
          if (columns > 1) {
            LazyVerticalGrid(
                columns = GridCells.Fixed(columns),
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(start = Spacing.lg, end = Spacing.lg, top = Spacing.lg, bottom = 80.dp),
                horizontalArrangement = Arrangement.spacedBy(Spacing.lg),
                verticalArrangement = Arrangement.spacedBy(Spacing.lg)
            ) {
                if (saved.unreachable.isNotEmpty()) {
                    item(key = "unreachable", span = { GridItemSpan(maxLineSpan) }) { SavedUnreachableNote() }
                }
                groupedSavedSpaces.forEach { (category, spacesInCategory) ->
                    item(key = "header_$category", contentType = "header", span = { GridItemSpan(maxLineSpan) }) {
                        SavedCategoryHeader(category, spacesInCategory.size, first = category == groupedSavedSpaces.keys.first())
                    }
                    items(spacesInCategory, key = { it.first }) { (key, space, room) ->
                        Box(Modifier.animateItem()) { SavedEntryCard(key, space, room, viewModel, onSelectSpace) }
                    }
                }
                if (unavailableIds.isNotEmpty()) {
                    item(key = "header_unavailable", span = { GridItemSpan(maxLineSpan) }) {
                        UnavailableHeader(unavailableIds.size, first = groupedSavedSpaces.isEmpty())
                    }
                    items(unavailableIds.toList(), key = { it }) { spaceId ->
                        Box(Modifier.animateItem()) {
                            UnavailableFavoriteCard(onRemove = { viewModel.toggleSavedSpace(spaceId, announce = true) })
                        }
                    }
                }
            }
          } else {
            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding),
                contentPadding = PaddingValues(start = Spacing.lg, end = Spacing.lg, top = Spacing.lg, bottom = 80.dp),
                verticalArrangement = Arrangement.spacedBy(Spacing.lg)
            ) {
                if (saved.unreachable.isNotEmpty()) {
                    item(key = "unreachable") { SavedUnreachableNote() }
                }
                groupedSavedSpaces.forEach { (category, spacesInCategory) ->
                    item(key = "header_$category", contentType = "header") {
                        SavedCategoryHeader(category, spacesInCategory.size, first = category == groupedSavedSpaces.keys.first())
                    }
                    items(spacesInCategory, key = { it.first }) { (key, space, room) ->
                        // Inserted/removed rows slide and fade instead of jumping.
                        Box(Modifier.animateItem()) { SavedEntryCard(key, space, room, viewModel, onSelectSpace) }
                    }
                }
                if (unavailableIds.isNotEmpty()) {
                    item(key = "header_unavailable") {
                        UnavailableHeader(unavailableIds.size, first = groupedSavedSpaces.isEmpty())
                    }
                    items(unavailableIds.toList(), key = { it }) { spaceId ->
                        // Inserted/removed rows slide and fade instead of jumping.
                        Box(Modifier.animateItem()) {
                            UnavailableFavoriteCard(onRemove = { viewModel.toggleSavedSpace(spaceId, announce = true) })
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

@Composable
private fun SavedCategoryHeader(category: String, count: Int, first: Boolean) {
    Text(
        text = "${localizedLabel(category)} ($count)",
        style = MaterialTheme.typography.titleLarge,
        color = MaterialTheme.colorScheme.onSurface,
        modifier = Modifier.padding(top = if (first) 0.dp else Spacing.sm)
    )
}

/** Some saved places couldn't be read: said as a connection problem, never as "no longer available". */
@Composable
private fun SavedUnreachableNote() {
    ProHostAlertBanner(message = appString(Res.string.err_cant_reach_server), severity = ProHostAlertSeverity.WARNING)
}

@Composable
private fun UnavailableHeader(count: Int, first: Boolean) {
    Text(
        text = appString(Res.string.no_longer_available_x, count),
        style = MaterialTheme.typography.titleLarge,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = Modifier.padding(top = if (first) 0.dp else Spacing.sm)
    )
}

/** One saved room (its room card) or whole listing (the listing card). */
@Composable
private fun SavedEntryCard(
    key: String,
    space: SpaceListing,
    room: com.example.data.model.Subdivision?,
    viewModel: ProHostViewModel,
    onSelectSpace: (SpaceListing, String?) -> Unit
) {
    if (room != null) {
        SubdivisionDiscoveryCard(
            space = space,
            subdivision = room,
            isSaved = true,
            onClick = { onSelectSpace(space, room.id) },
            onQuickWhatsApp = { viewModel.launchWhatsAppInquiry(space, subdivision = room) },
            onToggleSave = { viewModel.toggleSavedSpace(key, announce = true) }
        )
    } else {
        SpaceListingCard(
            space = space,
            onClick = { onSelectSpace(space, null) },
            onQuickWhatsApp = { viewModel.launchWhatsAppInquiry(space, null) },
            isSaved = true,
            onToggleSave = { viewModel.toggleSavedSpace(key, announce = true) }
        )
    }
}

@Composable
private fun UnavailableFavoriteCard(onRemove: () -> Unit) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.6f)),
        border = androidx.compose.foundation.BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(Spacing.lg),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = appString(Res.string.no_longer_available),
                    style = MaterialTheme.typography.bodyMedium,
                    fontWeight = androidx.compose.ui.text.font.FontWeight.SemiBold,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Text(
                    text = appString(Res.string.this_saved_listing_was_paused_unpublished),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            TextButton(shape = MaterialTheme.shapes.medium, onClick = onRemove) {
                Text(appString(Res.string.remove), color = MaterialTheme.colorScheme.error, fontWeight = androidx.compose.ui.text.font.FontWeight.Bold)
            }
        }
    }
}
