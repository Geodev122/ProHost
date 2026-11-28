package com.example.ui.components

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import com.example.ui.util.sharedText

/** Where a permission stands right now. */
enum class AccessState {
    /** Allowed (and, for location, the device's location is on). */
    GRANTED,
    /** Not allowed yet; the system can still show its own prompt. */
    ASKABLE,
    /** Not allowed and the system won't ask again: only Settings can turn it on. */
    BLOCKED,
    /** Allowed, but the device's location services are off (location only). */
    SERVICES_OFF,
    /** Not on this platform. */
    UNAVAILABLE,
}

/** What the launch prompts can read and ask, per platform (Android: system prompts + Play services; iOS: UserNotifications + Core Location). */
interface PlatformPermissions {
    fun notificationStatus(done: (AccessState) -> Unit)
    fun requestNotifications(done: (Boolean) -> Unit)
    fun openNotificationSettings()
    fun locationStatus(done: (AccessState) -> Unit)
    fun requestLocation(done: (Boolean) -> Unit)
    /** Asks the device to turn location on (Android: Play services' dialog). [done] gets whether it is on afterwards. */
    fun turnOnLocation(done: (Boolean) -> Unit)
    fun openAppSettings()
    /** True when [turnOnLocation] shows the system's own "turn on location" dialog (Android), so no ProHost dialog goes first. */
    val hasSystemLocationDialog: Boolean
}

@Composable
expect fun rememberPlatformPermissions(): PlatformPermissions

enum class LaunchPrompt { NOTIFICATIONS, LOCATION }

/** The prompt to show for these states, in order (notifications first), or null when everything that should be on is on. Pure. */
fun nextLaunchPrompt(notifications: AccessState?, location: AccessState?): LaunchPrompt? = when {
    notifications != null && notifications.needsPrompt() -> LaunchPrompt.NOTIFICATIONS
    location != null && location.needsPrompt() -> LaunchPrompt.LOCATION
    else -> null
}

private fun AccessState.needsPrompt() = this == AccessState.ASKABLE || this == AccessState.BLOCKED || this == AccessState.SERVICES_OFF

/** Once per app process: the launch prompts run on the first time the shell is on screen after each start. */
private object LaunchPromptSession { var started = false }

/**
 * Owner rule (28 Nov 2026): on every app start, ask for each thing that should be on and isn't — notifications, then location —
 * and never ask for what is already on. Each prompt has "Not now" (asked again next start). A permission the system won't show
 * again offers Settings instead. Shown only once the shell is on screen ([enabled]), never over sign-in or the analytics choice.
 */
@Composable
fun LaunchPermissionPrompts(enabled: Boolean) {
    val permissions = rememberPlatformPermissions()
    var prompt by remember { mutableStateOf<Pair<LaunchPrompt, AccessState>?>(null) }

    fun checkLocation() {
        permissions.locationStatus { loc ->
            if (loc == AccessState.SERVICES_OFF && permissions.hasSystemLocationDialog) {
                prompt = null
                permissions.turnOnLocation { }
            } else {
                prompt = if (nextLaunchPrompt(null, loc) != null) LaunchPrompt.LOCATION to loc else null
            }
        }
    }

    LaunchedEffect(enabled) {
        if (!enabled || LaunchPromptSession.started) return@LaunchedEffect
        LaunchPromptSession.started = true
        permissions.notificationStatus { notif ->
            if (nextLaunchPrompt(notif, null) != null) prompt = LaunchPrompt.NOTIFICATIONS to notif else checkLocation()
        }
    }

    val current = prompt ?: return
    val (kind, state) = current
    when (kind) {
        LaunchPrompt.NOTIFICATIONS -> {
            TrackScreen("launch_permission_notifications", "Dialog")
            val blocked = state == AccessState.BLOCKED
            SystemStylePermissionDialog(
                icon = Icons.Default.Notifications,
                title = permissionTitle(sharedText("send_you_notifications")),
                message = sharedText(if (blocked) "notifications_blocked_message" else "notifications_prompt_message"),
                allowLabel = sharedText(if (blocked) "open_settings" else "permission_allow"),
                denyLabel = sharedText("not_now"),
                onAllow = {
                    prompt = null
                    com.example.analytics.AnalyticsTracker.launchPermissionPrompt("notifications", if (blocked) "settings" else "allow")
                    if (blocked) {
                        permissions.openNotificationSettings()
                        checkLocation()
                    } else {
                        permissions.requestNotifications { checkLocation() }
                    }
                },
                onDeny = {
                    prompt = null
                    com.example.analytics.AnalyticsTracker.launchPermissionPrompt("notifications", "not_now")
                    checkLocation()
                },
            )
        }
        LaunchPrompt.LOCATION -> {
            TrackScreen("launch_permission_location", "Dialog")
            val blocked = state == AccessState.BLOCKED
            val servicesOff = state == AccessState.SERVICES_OFF
            SystemStylePermissionDialog(
                icon = Icons.Default.LocationOn,
                title = permissionTitle(sharedText("access_this_device_s_location")),
                message = sharedText(
                    when {
                        blocked -> "location_is_turned_off_for_prohost_open_se"
                        servicesOff -> "device_location_off_message"
                        else -> "launch_location_prompt_message"
                    }
                ),
                allowLabel = sharedText(
                    when {
                        blocked -> "open_settings"
                        servicesOff -> "turn_on"
                        else -> "permission_allow"
                    }
                ),
                denyLabel = sharedText("not_now"),
                onAllow = {
                    prompt = null
                    com.example.analytics.AnalyticsTracker.launchPermissionPrompt(
                        "location", if (blocked) "settings" else if (servicesOff) "turn_on" else "allow",
                    )
                    when {
                        blocked -> permissions.openAppSettings()
                        servicesOff -> permissions.turnOnLocation { }
                        else -> permissions.requestLocation { granted ->
                            if (granted) permissions.locationStatus { s -> if (s == AccessState.SERVICES_OFF) permissions.turnOnLocation { } }
                        }
                    }
                },
                onDeny = {
                    prompt = null
                    com.example.analytics.AnalyticsTracker.launchPermissionPrompt("location", "not_now")
                },
            )
        }
    }
}
