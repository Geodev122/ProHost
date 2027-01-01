package com.example.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.HourglassTop
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Link
import androidx.compose.material.icons.filled.Payments
import androidx.compose.material.icons.filled.PersonOutline
import androidx.compose.material.icons.filled.School
import androidx.compose.material.icons.filled.ThumbUp
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.sales.IncentiveStatus
import com.example.ui.theme.Elevation
import com.example.ui.theme.Spacing
import com.example.ui.theme.proColors
import com.example.ui.util.sharedText

/**
 * "Make money by referring" on the Profile page of professionals and hosts (owner, 1 Jan 2027): a request to join the incentive program.
 * The words promise no amount: money comes only from real payments. After a request the card shows where it stands; the decision is the
 * admin's, and nothing here gives a code, a contract or an account.
 */
@Composable
fun IncentiveProgramCard(status: IncentiveStatus, onOpen: () -> Unit, modifier: Modifier = Modifier) {
    val pro = MaterialTheme.proColors
    // Dark blue like the identity card at the top of the page, not white (owner, 1 Jan 2027).
    Box(
        modifier = modifier
            .fillMaxWidth()
            .shadow(Elevation.level2, MaterialTheme.shapes.large)
            .clip(MaterialTheme.shapes.large)
            .background(Brush.linearGradient(listOf(pro.brandHeaderStart, pro.brandHeaderEnd)))
            .testTag("incentive_program_card")
    ) {
        Column(modifier = Modifier.padding(Spacing.lg), verticalArrangement = Arrangement.spacedBy(Spacing.md)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.md), verticalAlignment = Alignment.Top) {
                Surface(shape = MaterialTheme.shapes.medium, color = pro.onBrandHeader.copy(alpha = 0.14f), contentColor = pro.onBrandHeader) {
                    Box(modifier = Modifier.size(44.dp), contentAlignment = Alignment.Center) {
                        Icon(
                            when (status) {
                                IncentiveStatus.NONE -> Icons.Default.Groups
                                IncentiveStatus.PENDING -> Icons.Default.HourglassTop
                                IncentiveStatus.ACCEPTED -> Icons.Default.CheckCircle
                                IncentiveStatus.DECLINED -> Icons.Default.Info
                            },
                            contentDescription = null, modifier = Modifier.size(24.dp)
                        )
                    }
                }
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                    Text(
                        sharedText(
                            when (status) {
                                IncentiveStatus.NONE -> "incentive_card_title"
                                IncentiveStatus.PENDING -> "incentive_pending_title"
                                IncentiveStatus.ACCEPTED -> "incentive_accepted_title"
                                IncentiveStatus.DECLINED -> "incentive_declined_title"
                            }
                        ),
                        style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = pro.onBrandHeader
                    )
                    Text(
                        sharedText(
                            when (status) {
                                IncentiveStatus.NONE -> "incentive_card_body"
                                IncentiveStatus.PENDING -> "incentive_pending_body"
                                IncentiveStatus.ACCEPTED -> "incentive_accepted_body"
                                IncentiveStatus.DECLINED -> "incentive_declined_body"
                            }
                        ),
                        style = MaterialTheme.typography.bodyMedium, color = pro.onBrandHeader.copy(alpha = 0.9f)
                    )
                }
            }
            if (status == IncentiveStatus.NONE) {
                ProPrimaryButton(text = sharedText("incentive_card_button"), onClick = onOpen, modifier = Modifier.fillMaxWidth())
            }
        }
    }
}

/** What joining means, in plain words, and the request itself. [onApply] answers whether ProHost has the request. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun IncentiveProgramSheet(onApply: (done: (sent: Boolean) -> Unit) -> Unit, onDismiss: () -> Unit) {
    TrackScreen("incentive_program")
    var sending by remember { mutableStateOf(false) }
    var failed by remember { mutableStateOf(false) }
    ProHostBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .navigationBarsPadding()
                .padding(horizontal = Spacing.lg)
                .padding(bottom = Spacing.xl),
            verticalArrangement = Arrangement.spacedBy(Spacing.md)
        ) {
            ProSectionHeader(
                title = sharedText("incentive_sheet_title"),
                subtitle = sharedText("incentive_sheet_subtitle"),
                icon = Icons.Default.Groups
            )
            ProgramPoint(Icons.Default.Link, "incentive_point_code_title", "incentive_point_code_body")
            ProgramPoint(Icons.Default.Payments, "incentive_point_paid_title", "incentive_point_paid_body")
            ProgramPoint(Icons.Default.Info, "incentive_point_amount_title", "incentive_point_amount_body")
            ProgramPoint(Icons.Default.PersonOutline, "incentive_point_member_title", "incentive_point_member_body")
            ProgramPoint(Icons.Default.ThumbUp, "incentive_point_honest_title", "incentive_point_honest_body")
            ProgramPoint(Icons.Default.School, "incentive_point_next_title", "incentive_point_next_body")
            Text(
                sharedText("incentive_data_note"),
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            if (failed) ProHostAlertBanner(message = sharedText("incentive_try_again"), severity = ProHostAlertSeverity.ERROR)
            ProPrimaryButton(
                text = sharedText(if (sending) "incentive_sending" else "incentive_send"),
                onClick = {
                    sending = true
                    failed = false
                    onApply { sent ->
                        sending = false
                        failed = !sent
                        if (sent) onDismiss()
                    }
                },
                enabled = !sending,
                isLoading = sending,
                modifier = Modifier.fillMaxWidth().testTag("incentive_send")
            )
        }
    }
}

@Composable
private fun ProgramPoint(icon: ImageVector, title: String, body: String) {
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.md), verticalAlignment = Alignment.Top) {
        Icon(icon, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.padding(top = 2.dp).size(20.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(sharedText(title), style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
            Text(sharedText(body), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}
