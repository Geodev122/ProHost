package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Inbox
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.model.*
import com.example.ui.components.*
import com.example.ui.theme.proHostScreenBackground
import com.example.ui.theme.Spacing
import com.example.ui.viewmodel.ProHostViewModel
import com.example.shared.resources.Res
import com.example.shared.resources.no_rental_requests
import com.example.shared.resources.total_requests_count
import com.example.shared.resources.you_have_no_incoming_rental_requests_yet_p
import com.example.ui.util.HostStats
import com.example.ui.util.appPlural
import com.example.ui.util.appString

@Composable
fun OwnerRentalRequestsScreen(
    viewModel: ProHostViewModel
) {
    val isRestoringSession by viewModel.isRestoringSession.collectAsState()
    val sessionError by viewModel.sessionRestoreError.collectAsState()
    val incomingRequests by viewModel.ownerIncomingRequests.collectAsState()
    val spaces by viewModel.spaces.collectAsState()
    // Show loading only while restoring and no requests have arrived yet.
    val isLoading = isRestoringSession && incomingRequests.isEmpty()
    val errorMessage = if (!isLoading) sessionError else null

    when {
        isLoading -> {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                CircularProgressIndicator()
            }
        }
        errorMessage != null -> {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Text(
                    text = errorMessage ?: "",
                    color = MaterialTheme.colorScheme.error,
                    style = MaterialTheme.typography.bodyMedium,
                    modifier = Modifier.padding(Spacing.lg)
                )
            }
        }
        !isLoading && incomingRequests.isEmpty() -> {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                ProEmptyState(
                    title = appString(Res.string.no_rental_requests),
                    description = appString(Res.string.you_have_no_incoming_rental_requests_yet_p),
                    icon = Icons.Default.Inbox
                )
            }
        }
        else -> OwnerRentalRequestsScreenContent(
            incomingRequests = incomingRequests,
            spaces = spaces,
            viewModel = viewModel
        )
    }
}

@Composable
fun OwnerRentalRequestsScreenContent(
    incomingRequests: List<BookingRequest>,
    spaces: List<SpaceListing>,
    viewModel: ProHostViewModel,
    modifier: Modifier = Modifier
) {
    // Tablets (owner, 19 Dec 2026): the list stays full width (it scrolls from anywhere); its items sit in a centred column.
    WithReadingGutter { gutter ->
    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .proHostScreenBackground(),
        contentPadding = PaddingValues(start = Spacing.lg + gutter, end = Spacing.lg + gutter, top = Spacing.lg, bottom = Spacing.xl),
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
                    modifier = Modifier.padding(horizontal = Spacing.lg, vertical = Spacing.md),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(Spacing.md)
                ) {
                    Icon(Icons.Default.Inbox, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(20.dp))
                    Text(
                        text = HostStats.shownRequests(incomingRequests).let { appPlural(Res.plurals.total_requests_count, it, it) },
                        fontWeight = FontWeight.Bold,
                        style = MaterialTheme.typography.titleSmall,
                        color = MaterialTheme.colorScheme.onPrimaryContainer
                    )
                }
            }
        }

        item {
            OwnerIncomingRequestsView(
                requests = incomingRequests,
                spaces = spaces,
                viewModel = viewModel
            )
        }
    }
    }
}
