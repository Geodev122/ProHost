package com.example.ui.components

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import com.example.data.model.FCMAlert
import com.example.data.model.UserRole
import com.example.shared.resources.Res
import com.example.shared.resources.close
import com.example.shared.resources.mark_all_read
import com.example.shared.resources.mark_read
import com.example.shared.resources.no_notifications_yet
import com.example.shared.resources.notifications_are_kept_for_48_hours
import com.example.shared.resources.open
import com.example.shared.resources.read
import com.example.shared.resources.real_time_updates_received_via_push_messag
import com.example.ui.theme.Spacing
import com.example.ui.util.IsoDate
import com.example.ui.util.appString
import com.example.ui.util.formatMillisDate
import com.example.ui.util.sharedText
import com.example.ui.viewmodel.ProHostViewModel
import com.example.util.nowMillis
import kotlinx.datetime.Instant
import kotlinx.datetime.TimeZone
import kotlinx.datetime.toLocalDateTime

/**
 * The windows every member can open from the shell, on both phones: the notification list (the bell) and the Legal menu. The
 * platform's `AppRootSlots.DrawerDialogs` calls this; true = [dialogId] was one of them. Admin-only windows stay in the Android app.
 */
@Composable
fun memberDrawerDialog(
    dialogId: String?,
    viewModel: ProHostViewModel,
    onNavigateToTab: ((String) -> Unit)? = null,
    onOpenNotification: ((FCMAlert, String) -> Unit)? = null,
    onDismiss: () -> Unit
): Boolean {
    when (dialogId) {
        "legal_documents" -> LegalDocumentsMenu(onDismiss = onDismiss)
        "fcm_alerts" -> NotificationsDialog(viewModel, onNavigateToTab, onOpenNotification, onDismiss)
        else -> return false
    }
    return true
}

/** The frame of the shell's dialogs: navy title band with a close button, then [content] up to 480 dp high. */
@Composable
private fun DrawerDialogFrame(title: String, onDismiss: () -> Unit, content: @Composable () -> Unit) {
    Dialog(onDismissRequest = onDismiss) {
        Surface(
            shape = MaterialTheme.shapes.extraLarge,
            color = MaterialTheme.colorScheme.surfaceContainerHigh,
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = Spacing.md)
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                ProHostSheetHeader(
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
                    ) { content() }

                    Spacer(modifier = Modifier.height(Spacing.lg))
                }
            }
        }
    }
}

/** The notification centre behind the bell: kept for 48 hours, mark read, and Open for the page each one is about. */
@Composable
private fun NotificationsDialog(
    viewModel: ProHostViewModel,
    onNavigateToTab: ((String) -> Unit)?,
    // A notification's "Open": its tab plus the booking it is about (role-checked by the caller).
    onOpenNotification: ((FCMAlert, String) -> Unit)?,
    onDismiss: () -> Unit
) {
    val currentUser by viewModel.currentUser.collectAsState()
    val fcmAlerts by viewModel.fcmAlerts.collectAsState()
    // One title carrying the live unread count.
    val unreadCount = fcmAlerts.count { !it.isRead }
    DrawerDialogFrame(
        title = if (unreadCount > 0) sharedText("notifications_x_new", unreadCount) else sharedText("notifications"),
        onDismiss = onDismiss
    ) {
        Column(
            modifier = Modifier.fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(Spacing.md)
        ) {
            if (fcmAlerts.isEmpty()) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(Spacing.xl),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Icon(
                        imageVector = Icons.Default.NotificationsNone,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.outlineVariant,
                        modifier = Modifier.size(48.dp)
                    )
                    Spacer(modifier = Modifier.height(Spacing.sm))
                    Text(
                        text = appString(Res.string.no_notifications_yet),
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        style = MaterialTheme.typography.bodyMedium
                    )
                    Text(
                        text = appString(Res.string.real_time_updates_received_via_push_messag),
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.padding(horizontal = Spacing.lg)
                    )
                }
            } else {
                if (fcmAlerts.any { !it.isRead }) {
                    TextButton(
                        onClick = { viewModel.markAllAlertsRead() },
                        modifier = Modifier.align(Alignment.End)
                    ) { Text(appString(Res.string.mark_all_read), fontWeight = FontWeight.Bold) }
                }
                Text(
                    appString(Res.string.notifications_are_kept_for_48_hours),
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(Spacing.sm),
                    modifier = Modifier.fillMaxWidth()
                        .heightIn(max = (rememberScreenHeightDp() * 0.6f).dp)
                ) {
                    items(fcmAlerts, key = { it.id }) { alert ->
                        // No animateItem here: Android measures a dialog at two widths on every pass, a text that wraps differently moves the rows
                        // below it, and animating that asks for the next pass, without end (NoticesTest, three notices in English).
                        Box {
                            Card(
                                modifier = Modifier.fillMaxWidth(),
                                colors = CardDefaults.cardColors(
                                    containerColor = if (alert.isRead) {
                                        MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.3f)
                                    } else {
                                        MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.15f)
                                    }
                                ),
                                border = if (!alert.isRead) {
                                    BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.5f))
                                } else null
                            ) {
                                Column(modifier = Modifier.padding(Spacing.md)) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Row(
                                            modifier = Modifier.weight(1f), // a long title wraps; "Mark read" keeps its room
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(Spacing.sm)
                                        ) {
                                            Icon(
                                                imageVector = when (alert.category) {
                                                    "ADMIN_SUBSCRIPTION", "ADMIN_LEAD" -> Icons.Default.AdminPanelSettings
                                                    "BOOKING_REQUEST" -> Icons.Default.Inbox
                                                    "BOOKING_UPDATE" -> Icons.AutoMirrored.Filled.EventNote
                                                    "PACKAGE_ACTIVATED", "PACKAGE_RENEWED" -> Icons.Default.Verified
                                                    "PACKAGE_EXPIRED" -> Icons.Default.EventBusy
                                                    "PAYMENT_REMINDER" -> Icons.Default.CreditCard
                                                    "LISTING_VERIFICATION", "LISTING_VERIFICATION_REQUEST" -> Icons.AutoMirrored.Filled.FactCheck
                                                    else -> Icons.Default.Notifications
                                                },
                                                contentDescription = null,
                                                tint = when (alert.category) {
                                                    "PACKAGE_ACTIVATED", "PACKAGE_RENEWED" -> MaterialTheme.colorScheme.primary
                                                    "PACKAGE_EXPIRED" -> MaterialTheme.colorScheme.error
                                                    "PAYMENT_REMINDER" -> MaterialTheme.colorScheme.tertiary
                                                    else -> MaterialTheme.colorScheme.onSurfaceVariant
                                                },
                                                modifier = Modifier.size(16.dp)
                                            )
                                            Text(
                                                text = alert.title,
                                                fontWeight = FontWeight.Bold,
                                                style = MaterialTheme.typography.bodyMedium,
                                                color = if (alert.isRead) {
                                                    MaterialTheme.colorScheme.onSurfaceVariant
                                                } else {
                                                    MaterialTheme.colorScheme.onSurface
                                                }
                                            )
                                        }

                                        if (!alert.isRead) {
                                            TextButton(
                                                onClick = { viewModel.markAlertAsRead(alert.id) },
                                                contentPadding = PaddingValues(0.dp),
                                                modifier = Modifier.heightIn(min = 48.dp)
                                            ) {
                                                Text(
                                                    appString(Res.string.mark_read),
                                                    fontSize = MaterialTheme.typography.labelSmall.fontSize,
                                                    fontWeight = FontWeight.Bold
                                                )
                                            }
                                        } else {
                                            Text(
                                                text = appString(Res.string.read),
                                                style = MaterialTheme.typography.labelSmall,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant
                                            )
                                        }
                                    }

                                    Spacer(modifier = Modifier.height(Spacing.xs))
                                    Text(
                                        text = alert.body,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = if (alert.isRead) {
                                            MaterialTheme.colorScheme.outline
                                        } else {
                                            MaterialTheme.colorScheme.onSurfaceVariant
                                        }
                                    )

                                    Spacer(modifier = Modifier.height(Spacing.xs))
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Text(
                                            text = notificationTime(alert.timestamp),
                                            style = MaterialTheme.typography.labelSmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )

                                        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.sm)) {
                                            if (onNavigateToTab != null || onOpenNotification != null) {
                                                FilledTonalButton(
                                                    onClick = {
                                                        viewModel.markAlertAsRead(alert.id)
                                                        // Prefer the server-provided targetTab; fall back to a
                                                        // category-to-tab mapping for legacy notifications.
                                                        val resolvedTab = alert.targetTab?.takeIf { it.isNotBlank() }
                                                            ?: when (alert.category) {
                                                                "ADMIN_SUBSCRIPTION", "ADMIN_LEAD" -> "admin_console"
                                                                "BOOKING_REQUEST" -> "owner_requests"
                                                                "PRICE_CHANGE" -> "pro_rentals"
                                                                "PAYMENT_REMINDER", "PACKAGE_EXPIRED",
                                                                "PACKAGE_ACTIVATED", "PACKAGE_RENEWED" -> "owner_subscriptions"
                                                                "LISTING_VERIFICATION", "LISTING_VERIFICATION_REQUEST" -> "manage_listings"
                                                                else ->
                                                                    if (currentUser?.role == UserRole.SPECIALIST)
                                                                        "pro_rentals"
                                                                    else "owner_progress"
                                                            }
                                                        com.example.analytics.AnalyticsTracker.notificationOpen(alert.category, "in_app:$resolvedTab")
                                                        if (onOpenNotification != null) onOpenNotification(alert, resolvedTab)
                                                        else onNavigateToTab?.invoke(resolvedTab)
                                                    },
                                                    contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp),
                                                    modifier = Modifier.heightIn(min = 36.dp)
                                                ) {
                                                    Icon(
                                                        Icons.AutoMirrored.Filled.ArrowForward,
                                                        contentDescription = null,
                                                        modifier = Modifier.size(12.dp)
                                                    )
                                                    Spacer(modifier = Modifier.width(Spacing.xs))
                                                    Text(appString(Res.string.open), style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold)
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
        }
    }
}

/** "Just now", "5 min ago", "3 h ago", "Yesterday 14:20", or a date for anything older. */
fun notificationTime(timestamp: Long, now: Long = nowMillis(), zone: TimeZone = TimeZone.currentSystemDefault()): String {
    val minutes = (now - timestamp).coerceAtLeast(0) / 60_000
    val today = Instant.fromEpochMilliseconds(now).toLocalDateTime(zone).date
    val then = Instant.fromEpochMilliseconds(timestamp).toLocalDateTime(zone).date
    return when {
        minutes < 1 -> sharedText("just_now")
        minutes < 60 -> sharedText("x_min_ago", minutes)
        then == today -> sharedText("x_h_ago", minutes / 60)
        then == IsoDate.plusDays(today, -1) -> sharedText("yesterday_x", formatMillisDate(timestamp, "HH:mm"))
        else -> formatMillisDate(timestamp, "d MMM HH:mm")
    }
}
