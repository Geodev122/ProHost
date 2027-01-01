package com.example.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.CreditCard
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.HourglassTop
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Link
import androidx.compose.material.icons.filled.MonetizationOn
import androidx.compose.material.icons.filled.Payments
import androidx.compose.material.icons.filled.PersonOutline
import androidx.compose.material.icons.filled.School
import androidx.compose.material.icons.filled.Share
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.example.data.sales.IncentiveStatus
import com.example.ui.theme.MintCardColors
import com.example.ui.theme.Spacing
import com.example.ui.theme.mintCardColors
import com.example.ui.util.sharedText

/**
 * "Make money by referring" on the Profile page of professionals and hosts (owner, 1 Jan 2027): a request to join the incentive program,
 * in mint green with its three steps (the design he picked). The words promise no amount: the page that opens says that only paid
 * subscriptions count. After a request the card shows where it stands; the decision is the admin's, and nothing here gives a code, a
 * contract or an account: the request is filled in and signed on pro-host.tech/refer, the same page for everybody.
 */
@Composable
fun IncentiveProgramCard(status: IncentiveStatus, onOpen: () -> Unit, modifier: Modifier = Modifier) {
    val mint = mintCardColors()
    ProSurfaceCard(
        modifier = modifier.testTag("incentive_program_card"),
        containerColor = mint.container,
        borderColor = mint.border
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.md)) {
            if (status == IncentiveStatus.NONE) {
                CardTitle("incentive_card_title", mint.title)
                Row(modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Min), horizontalArrangement = Arrangement.spacedBy(Spacing.sm)) {
                    StepTile(Icons.Default.Share, "incentive_step_share", mint)
                    StepTile(Icons.Default.CreditCard, "incentive_step_subscribe", mint)
                    StepTile(Icons.Default.MonetizationOn, "incentive_step_earn", mint)
                }
                ProPrimaryButton(
                    text = sharedText("incentive_card_button"), onClick = onOpen, modifier = Modifier.fillMaxWidth(),
                    containerColor = mint.button, contentColor = mint.onButton
                )
            } else {
                Row(horizontalArrangement = Arrangement.spacedBy(Spacing.md), verticalAlignment = Alignment.Top) {
                    Surface(shape = MaterialTheme.shapes.medium, color = mint.tile, contentColor = mint.onTile) {
                        Box(modifier = Modifier.size(44.dp), contentAlignment = Alignment.Center) {
                            Icon(
                                when (status) {
                                    IncentiveStatus.ACCEPTED -> Icons.Default.CheckCircle
                                    IncentiveStatus.DECLINED -> Icons.Default.Info
                                    else -> Icons.Default.HourglassTop
                                },
                                contentDescription = null, modifier = Modifier.size(24.dp)
                            )
                        }
                    }
                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                        val (title, body) = when (status) {
                            IncentiveStatus.ACCEPTED -> "incentive_accepted_title" to "incentive_accepted_body"
                            IncentiveStatus.DECLINED -> "incentive_declined_title" to "incentive_declined_body"
                            else -> "incentive_pending_title" to "incentive_pending_body"
                        }
                        CardTitle(title, mint.title)
                        Text(sharedText(body), style = MaterialTheme.typography.bodyMedium, color = mint.onTile)
                    }
                }
            }
        }
    }
}

@Composable
private fun CardTitle(key: String, color: Color) =
    Text(sharedText(key), style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = color)

/** One of the three equal steps: an icon over a short line. */
@Composable
private fun RowScope.StepTile(icon: ImageVector, label: String, mint: MintCardColors) {
    Surface(
        modifier = Modifier.weight(1f).fillMaxHeight(),
        shape = MaterialTheme.shapes.medium, color = mint.tile, contentColor = mint.onTile
    ) {
        Column(
            modifier = Modifier.padding(horizontal = Spacing.xs, vertical = Spacing.md),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(Spacing.sm)
        ) {
            Icon(icon, contentDescription = null, modifier = Modifier.size(26.dp))
            Text(sharedText(label), style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center)
        }
    }
}

/** What joining means, in plain words, then the page that takes the request. [onApply] answers whether that page opened. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun IncentiveProgramSheet(onApply: (done: (opened: Boolean) -> Unit) -> Unit, onDismiss: () -> Unit) {
    TrackScreen("incentive_program")
    var sending by remember { mutableStateOf(false) }
    var failed by remember { mutableStateOf(false) }
    ProHostBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ) {
        ProHostSheetHeader(
            title = sharedText("incentive_sheet_title"),
            subtitle = sharedText("incentive_sheet_subtitle"),
            icon = Icons.Default.Groups
        )
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .navigationBarsPadding()
                .padding(horizontal = Spacing.lg)
                .padding(top = Spacing.lg, bottom = Spacing.xl),
            verticalArrangement = Arrangement.spacedBy(Spacing.md)
        ) {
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
                    onApply { opened ->
                        sending = false
                        failed = !opened
                        if (opened) onDismiss()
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
