package com.example.ui.components.dialogs

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.*
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.ui.theme.*
import androidx.compose.ui.window.Dialog
import com.example.data.model.*
import com.example.ui.components.CustomButton
import com.example.ui.components.CustomButtonVariant
import com.example.ui.viewmodel.ProHostViewModel
import com.example.ui.theme.Spacing
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import com.example.shared.resources.Res
import com.example.shared.resources.actor_x
import com.example.shared.resources.cancel
import com.example.shared.resources.clear_date_filter
import com.example.shared.resources.close
import com.example.shared.resources.export_csv
import com.example.shared.resources.x_of_x_entries
import com.example.ui.util.appString
import com.example.ui.util.sharedText

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DrawerDialogsHandler(
    dialogId: String?,
    viewModel: ProHostViewModel,
    onNavigateToTab: ((String) -> Unit)? = null,
    // A notification's "Open": its tab plus the booking it is about (role-checked by the caller).
    onOpenNotification: ((FCMAlert, String) -> Unit)? = null,
    onDismiss: () -> Unit
) {
    if (dialogId == null) return

    if (dialogId == "system_debugger") {
        SystemDebuggerDialog(
            repository = viewModel.repository,
            onDismissRequest = onDismiss
        )
        return
    }

    // The notification list and the Legal menu are shared with iPhone (MemberDialogs).
    if (com.example.ui.components.memberDrawerDialog(dialogId, viewModel, onNavigateToTab, onOpenNotification, onDismiss)) return
    val auditLogs by viewModel.auditLogs.collectAsState()

    // Audit Logs date-range filter (System Audit Logs dialog) — millis, inclusive.
    var auditFromMillis by remember { mutableStateOf<Long?>(null) }
    var auditToMillis by remember { mutableStateOf<Long?>(null) }
    var showAuditFromPicker by remember { mutableStateOf(false) }
    var showAuditToPicker by remember { mutableStateOf(false) }

    Dialog(onDismissRequest = onDismiss) {
        Surface(
            shape = MaterialTheme.shapes.extraLarge,
            color = MaterialTheme.colorScheme.surfaceContainerHigh,
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = Spacing.md)
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                val title = when (dialogId) {
                    "admin_audit" -> sharedText("central_security_audits")
                    else -> sharedText("information_sheet")
                }
                com.example.ui.components.ProHostSheetHeader(
                    title = title,
                    inDialog = true,
                    trailing = {
                        IconButton(onClick = onDismiss) {
                            Icon(Icons.Default.Close, contentDescription = appString(Res.string.close))
                        }
                    }
                )
                Column(modifier = Modifier.padding(20.dp).fillMaxWidth()) {
                    // Scrollable Content Pane
                    Box(
                        modifier = Modifier
                            .weight(1f, fill = false)
                            .heightIn(max = 480.dp)
                    ) {
                        when (dialogId) {
                            // "Renting Requests"/"Renting Progress" (Pro Host side) and
                            // "Pending Requests"/"Payment Due Reminders" (this section, both
                            // roles) all used to open their own cramped read-only dialogs —
                            // duplicates of content already on the real My Bookings / Renting
                            // Requests / Renting Progress screens, with weaker actions (a
                            // "Send Payment Reminder" that was Toast-only fakery, a WhatsApp
                            // button with no cancellation option, etc.). All four now route
                            // straight to the real screen instead (see AppDrawerContent.kt).
                            "admin_audit" -> {
                                val sdfShort = remember { SimpleDateFormat("MMM d, yyyy", Locale.US) }
                                val filteredAuditLogs = remember(auditLogs, auditFromMillis, auditToMillis) {
                                    auditLogs.filter { log ->
                                        (auditFromMillis == null || log.timestamp >= auditFromMillis!!) &&
                                            (auditToMillis == null || log.timestamp <= auditToMillis!!)
                                    }
                                }

                                Column(verticalArrangement = Arrangement.spacedBy(Spacing.md), modifier = Modifier.fillMaxWidth()) {
                                    // Date-range filter bar
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(Spacing.sm),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        AssistChip(
                                            onClick = { showAuditFromPicker = true },
                                            label = {
                                                Text(
                                                    auditFromMillis?.let { sharedText("from_x", sdfShort.format(Date(it))) } ?: sharedText("from_any"),
                                                    style = MaterialTheme.typography.labelSmall
                                                )
                                            },
                                            leadingIcon = { Icon(Icons.Default.DateRange, contentDescription = null, modifier = Modifier.size(14.dp)) }
                                        )
                                        AssistChip(
                                            onClick = { showAuditToPicker = true },
                                            label = {
                                                Text(
                                                    auditToMillis?.let { sharedText("to_x", sdfShort.format(Date(it))) } ?: sharedText("to_any"),
                                                    style = MaterialTheme.typography.labelSmall
                                                )
                                            },
                                            leadingIcon = { Icon(Icons.Default.DateRange, contentDescription = null, modifier = Modifier.size(14.dp)) }
                                        )
                                        if (auditFromMillis != null || auditToMillis != null) {
                                            IconButton(onClick = { auditFromMillis = null; auditToMillis = null }, modifier = Modifier.size(40.dp)) {
                                                Icon(Icons.Default.Close, contentDescription = appString(Res.string.clear_date_filter), modifier = Modifier.size(16.dp))
                                            }
                                        }
                                    }

                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Text(
                                            appString(Res.string.x_of_x_entries, filteredAuditLogs.size, auditLogs.size),
                                            style = MaterialTheme.typography.labelSmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                        CustomButton(
                                            text = appString(Res.string.export_csv),
                                            onClick = {
                                                val csv = viewModel.repository.exportAuditLogsToCsv(auditFromMillis, auditToMillis)
                                                viewModel.shareExportData(sharedText("audit_logs"), csv)
                                            },
                                            variant = CustomButtonVariant.PRIMARY,
                                            icon = Icons.Default.Download,
                                            compact = true
                                        )
                                    }

                                    LazyColumn(
                                        verticalArrangement = Arrangement.spacedBy(Spacing.sm),
                                        modifier = Modifier.fillMaxWidth().weight(1f, fill = false)
                                    ) {
                                        items(filteredAuditLogs, key = { it.id }) { log ->
                                            Card(
                                                modifier = Modifier.fillMaxWidth(),
                                                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)
                                            ) {
                                                Column(modifier = Modifier.padding(Spacing.sm)) {
                                                    Row(
                                                        modifier = Modifier.fillMaxWidth(),
                                                        horizontalArrangement = Arrangement.SpaceBetween
                                                    ) {
                                                        Text(
                                                            log.actionType,
                                                            color = MaterialTheme.proColors.success,
                                                            fontWeight = FontWeight.Bold,
                                                            style = MaterialTheme.typography.labelSmall
                                                        )
                                                        Text(
                                                            log.severity,
                                                            color = if (log.severity == "SECURE") MaterialTheme.colorScheme.error else MaterialTheme.proColors.warning,
                                                            fontWeight = FontWeight.Bold,
                                                            style = MaterialTheme.typography.labelSmall
                                                        )
                                                    }
                                                    Text(log.details, color = MaterialTheme.colorScheme.onSurface, style = MaterialTheme.typography.labelSmall)
                                                    Text(
                                                        appString(Res.string.actor_x, log.actorEmail) +
                                                            "${SimpleDateFormat("MMM d, yyyy HH:mm", Locale.US).format(Date(log.timestamp))}",
                                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                        style = MaterialTheme.typography.labelSmall
                                                    )
                                                }
                                            }
                                        }
                                    }
                                }

                                if (showAuditFromPicker) {
                                    val pickerState = rememberDatePickerState(initialSelectedDateMillis = auditFromMillis)
                                    DatePickerDialog(
                                        onDismissRequest = { showAuditFromPicker = false },
                                        confirmButton = {
                                            TextButton(onClick = {
                                                auditFromMillis = pickerState.selectedDateMillis
                                                showAuditFromPicker = false
                                            }) { Text("OK") }
                                        },
                                        dismissButton = { TextButton(onClick = { showAuditFromPicker = false }) { Text(appString(Res.string.cancel)) } }
                                    ) {
                                        DatePicker(state = pickerState)
                                    }
                                }

                                if (showAuditToPicker) {
                                    val pickerState = rememberDatePickerState(initialSelectedDateMillis = auditToMillis)
                                    DatePickerDialog(
                                        onDismissRequest = { showAuditToPicker = false },
                                        confirmButton = {
                                            TextButton(onClick = {
                                                // Inclusive end-of-day so "To: today" also includes today's entries.
                                                auditToMillis = pickerState.selectedDateMillis?.plus(24L * 60 * 60 * 1000 - 1)
                                                showAuditToPicker = false
                                            }) { Text("OK") }
                                        },
                                        dismissButton = { TextButton(onClick = { showAuditToPicker = false }) { Text(appString(Res.string.cancel)) } }
                                    ) {
                                        DatePicker(state = pickerState)
                                    }
                                }
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(Spacing.lg))
                }
            }
        }
    }
}
