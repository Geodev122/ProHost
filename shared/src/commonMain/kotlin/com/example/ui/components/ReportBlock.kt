package com.example.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Block
import androidx.compose.material.icons.filled.Flag
import androidx.compose.material3.Checkbox
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.ui.theme.Spacing
import com.example.ui.viewmodel.ProHostViewModel
import com.example.shared.resources.Res
import com.example.shared.resources.block
import com.example.shared.resources.block_explainer
import com.example.shared.resources.block_x_question
import com.example.shared.resources.blocked_people
import com.example.shared.resources.blocked_people_empty
import com.example.shared.resources.blocked_person_unnamed
import com.example.shared.resources.cancel
import com.example.shared.resources.done
import com.example.shared.resources.report_details_optional
import com.example.shared.resources.report_sent
import com.example.shared.resources.report_why
import com.example.shared.resources.send_report
import com.example.shared.resources.unblock
import com.example.ui.util.appString
import com.example.ui.util.sharedText
import com.example.shared.resources.block_this_host
import com.example.shared.resources.block_this_person
import com.example.shared.resources.report_also_block_host
import com.example.shared.resources.report_also_block_person
import com.example.shared.resources.report_reason_harassment
import com.example.shared.resources.report_reason_misleading
import com.example.shared.resources.report_reason_offensive
import com.example.shared.resources.report_reason_other
import com.example.shared.resources.report_reason_scam
import com.example.shared.resources.report_reason_unsafe
import com.example.shared.resources.report_sent_body_host
import com.example.shared.resources.report_sent_body_person
import com.example.shared.resources.report_this_listing
import com.example.shared.resources.report_this_person

/** Reasons as the server knows them (`functions/src/reports/reportRules.ts` REPORT_REASONS), with their labels. */
private val REPORT_REASONS = listOf(
    "MISLEADING" to Res.string.report_reason_misleading,
    "SCAM" to Res.string.report_reason_scam,
    "OFFENSIVE" to Res.string.report_reason_offensive,
    "UNSAFE" to Res.string.report_reason_unsafe,
    "HARASSMENT" to Res.string.report_reason_harassment,
    "OTHER" to Res.string.report_reason_other,
)

/**
 * Report and Block for a listing or a person (App Review 1.2, approved mockup 14 Nov 2026): the two menu items of the
 * three-dot menu, the report sheet, the "Report sent" note and the block confirmation. Place it inside the Box that
 * holds the three-dot button; [menuExpanded] is that button's state.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ReportBlockMenu(
    viewModel: ProHostViewModel,
    target: ProHostViewModel.ReportTarget,
    menuExpanded: Boolean,
    onMenuDismiss: () -> Unit,
) {
    val isListing = target.listingId != null
    var showReport by remember { mutableStateOf(false) }
    var showBlock by remember { mutableStateOf(false) }

    DropdownMenu(expanded = menuExpanded, onDismissRequest = onMenuDismiss) {
        DropdownMenuItem(
            text = { Text(appString(if (isListing) Res.string.report_this_listing else Res.string.report_this_person)) },
            onClick = { onMenuDismiss(); showReport = true },
            leadingIcon = { Icon(Icons.Default.Flag, null) }
        )
        DropdownMenuItem(
            text = { Text(appString(if (isListing) Res.string.block_this_host else Res.string.block_this_person)) },
            onClick = { onMenuDismiss(); showBlock = true },
            leadingIcon = { Icon(Icons.Default.Block, null) }
        )
    }

    ReportBlockFlows(viewModel, target, showReport, { showReport = false }, showBlock, { showBlock = false })
}

/**
 * The report sheet, the "Report sent" note and the block confirmation, for screens that have their own menu
 * (My Rentals' booking card): the caller owns [showReport] / [showBlock].
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ReportBlockFlows(
    viewModel: ProHostViewModel,
    target: ProHostViewModel.ReportTarget,
    showReport: Boolean,
    onReportClose: () -> Unit,
    showBlock: Boolean,
    onBlockClose: () -> Unit,
) {
    val isListing = target.listingId != null
    var showSent by remember { mutableStateOf(false) }

    if (showReport) {
        TrackScreen("report_sheet")
        var reason by remember { mutableStateOf<String?>(null) }
        var details by remember { mutableStateOf("") }
        var alsoBlock by remember { mutableStateOf(false) }
        var sending by remember { mutableStateOf(false) }
        var failure by remember { mutableStateOf<String?>(null) }
        ProHostBottomSheet(onDismissRequest = { if (!sending) onReportClose() }, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
            ProHostSheetHeader(title = appString(if (isListing) Res.string.report_this_listing else Res.string.report_this_person))
            Column(
                modifier = Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = Spacing.lg).padding(top = Spacing.lg, bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(Spacing.md)
            ) {
                Text(appString(Res.string.report_why), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Column {
                    REPORT_REASONS.forEach { (key, label) ->
                        Row(
                            modifier = Modifier.fillMaxWidth().selectable(selected = reason == key, role = Role.RadioButton, onClick = { reason = key }).padding(vertical = Spacing.xs),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(Spacing.sm)
                        ) {
                            RadioButton(selected = reason == key, onClick = null)
                            Text(appString(label), style = MaterialTheme.typography.bodyLarge)
                        }
                    }
                }
                InputField(
                    value = details,
                    onValueChange = { details = it.take(500) },
                    label = appString(Res.string.report_details_optional),
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = false,
                    maxLines = 4
                )
                Row(
                    modifier = Modifier.fillMaxWidth().toggleable(value = alsoBlock, role = Role.Checkbox, onValueChange = { alsoBlock = it }),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(Spacing.sm)
                ) {
                    Checkbox(checked = alsoBlock, onCheckedChange = null)
                    Text(appString(if (isListing) Res.string.report_also_block_host else Res.string.report_also_block_person), style = MaterialTheme.typography.bodyMedium)
                }
                failure?.let { ProHostAlertBanner(message = it, severity = ProHostAlertSeverity.ERROR) }
                ProPrimaryButton(
                    text = appString(Res.string.send_report),
                    onClick = {
                        val picked = reason ?: return@ProPrimaryButton
                        sending = true
                        failure = null
                        viewModel.sendReport(target, picked, details, alsoBlock) { error ->
                            sending = false
                            failure = error
                            if (error == null) { onReportClose(); showSent = true }
                        }
                    },
                    enabled = reason != null && !sending,
                    isLoading = sending,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }
    }

    if (showSent) {
        ProHostDialog(
            onDismissRequest = { showSent = false },
            title = { Text(appString(Res.string.report_sent)) },
            text = { Text(appString(if (isListing) Res.string.report_sent_body_host else Res.string.report_sent_body_person)) },
            confirmButton = { TextButton(onClick = { showSent = false }) { Text(appString(Res.string.done)) } }
        )
    }

    if (showBlock) {
        var blocking by remember { mutableStateOf(false) }
        ProHostDialog(
            onDismissRequest = { if (!blocking) onBlockClose() },
            title = {
                Text(if (target.name.isBlank()) appString(if (isListing) Res.string.block_this_host else Res.string.block_this_person) + "?"
                    else appString(Res.string.block_x_question, target.name))
            },
            text = { Text(appString(Res.string.block_explainer)) },
            confirmButton = {
                TextButton(enabled = !blocking, onClick = {
                    blocking = true
                    viewModel.blockPerson(target) { blocking = false; onBlockClose() }
                }) { Text(appString(Res.string.block), fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.error) }
            },
            dismissButton = { TextButton(enabled = !blocking, onClick = onBlockClose) { Text(appString(Res.string.cancel)) } }
        )
    }
}

/** Profile › More › Blocked people: the list with Unblock. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BlockedPeopleSheet(viewModel: ProHostViewModel, onDismiss: () -> Unit) {
    TrackScreen("blocked_people")
    var people by remember { mutableStateOf<List<ProHostViewModel.BlockedPerson>?>(null) }
    var failure by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(Unit) {
        val loaded = viewModel.loadBlockedPeople()
        if (loaded == null) failure = sharedText("couldn_t_load_blocked")
        people = loaded.orEmpty()
    }
    ProHostBottomSheet(onDismissRequest = onDismiss, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
        ProHostSheetHeader(title = appString(Res.string.blocked_people))
        Column(
            modifier = Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = Spacing.lg).padding(top = Spacing.lg, bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(Spacing.md)
        ) {
            val list = people
            failure?.let { ProHostAlertBanner(message = it, severity = ProHostAlertSeverity.ERROR) }
            when {
                list == null -> androidx.compose.material3.CircularProgressIndicator(modifier = Modifier.padding(Spacing.md))
                list.isEmpty() && failure != null -> Unit
                list.isEmpty() -> Text(appString(Res.string.blocked_people_empty), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                else -> list.forEach { person ->
                    Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                        Text(person.name.ifBlank { appString(Res.string.blocked_person_unnamed) }, style = MaterialTheme.typography.bodyLarge, modifier = Modifier.weight(1f))
                        TextButton(onClick = {
                            failure = null
                            viewModel.unblockPerson(person.uid) { error ->
                                failure = error
                                if (error == null) people = people?.filterNot { it.uid == person.uid }
                            }
                        }) { Text(appString(Res.string.unblock)) }
                    }
                }
            }
        }
    }
}
