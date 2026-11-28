package com.example.ui.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember

/** The web console never shows the app's launch prompts. */
@Composable
actual fun rememberPlatformPermissions(): PlatformPermissions = remember {
    object : PlatformPermissions {
        override val hasSystemLocationDialog = false
        override fun notificationStatus(done: (AccessState) -> Unit) = done(AccessState.UNAVAILABLE)
        override fun requestNotifications(done: (Boolean) -> Unit) = done(false)
        override fun openNotificationSettings() = Unit
        override fun locationStatus(done: (AccessState) -> Unit) = done(AccessState.UNAVAILABLE)
        override fun requestLocation(done: (Boolean) -> Unit) = done(false)
        override fun turnOnLocation(done: (Boolean) -> Unit) = done(false)
        override fun openAppSettings() = Unit
    }
}
