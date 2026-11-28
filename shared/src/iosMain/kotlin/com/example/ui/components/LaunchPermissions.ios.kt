package com.example.ui.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import com.example.data.auth.BoolCallback
import com.example.ios.IosPlatform
import platform.UIKit.UIApplication
import platform.UserNotifications.UNAuthorizationOptionAlert
import platform.UserNotifications.UNAuthorizationOptionBadge
import platform.UserNotifications.UNAuthorizationOptionSound
import platform.UserNotifications.UNAuthorizationStatusAuthorized
import platform.UserNotifications.UNAuthorizationStatusEphemeral
import platform.UserNotifications.UNAuthorizationStatusNotDetermined
import platform.UserNotifications.UNAuthorizationStatusProvisional
import platform.UserNotifications.UNUserNotificationCenter
import platform.darwin.dispatch_async
import platform.darwin.dispatch_get_main_queue

private fun onMain(block: () -> Unit) = dispatch_async(dispatch_get_main_queue()) { block() }

/**
 * iOS: UserNotifications for the notification permission (iOS shows its own prompt only once; after a "Don't Allow" only
 * Settings helps) and Core Location through the existing Swift bridge (0 not asked, 1 allowed, 2 denied, 3 services off).
 * iOS has no in-app "turn on location" dialog, so services off also goes to Settings.
 */
@Composable
actual fun rememberPlatformPermissions(): PlatformPermissions = remember {
    object : PlatformPermissions {
        override val hasSystemLocationDialog = false

        override fun notificationStatus(done: (AccessState) -> Unit) {
            UNUserNotificationCenter.currentNotificationCenter().getNotificationSettingsWithCompletionHandler { settings ->
                val state = when (settings?.authorizationStatus) {
                    UNAuthorizationStatusAuthorized, UNAuthorizationStatusProvisional, UNAuthorizationStatusEphemeral -> AccessState.GRANTED
                    UNAuthorizationStatusNotDetermined -> AccessState.ASKABLE
                    null -> AccessState.UNAVAILABLE
                    else -> AccessState.BLOCKED
                }
                onMain { done(state) }
            }
        }

        override fun requestNotifications(done: (Boolean) -> Unit) {
            UNUserNotificationCenter.currentNotificationCenter().requestAuthorizationWithOptions(
                UNAuthorizationOptionAlert or UNAuthorizationOptionBadge or UNAuthorizationOptionSound,
            ) { granted, _ ->
                onMain {
                    com.example.analytics.AnalyticsTracker.notificationPermission(granted)
                    if (granted) UIApplication.sharedApplication.registerForRemoteNotifications()
                    done(granted)
                }
            }
        }

        override fun openNotificationSettings() = openAppSettings()

        override fun locationStatus(done: (AccessState) -> Unit) {
            val bridge = IosPlatform.location ?: return done(AccessState.UNAVAILABLE)
            done(
                when (bridge.locationStatus()) {
                    0 -> AccessState.ASKABLE
                    1 -> AccessState.GRANTED
                    3 -> AccessState.SERVICES_OFF
                    else -> AccessState.BLOCKED
                }
            )
        }

        override fun requestLocation(done: (Boolean) -> Unit) {
            val bridge = IosPlatform.location ?: return done(false)
            bridge.requestWhenInUse(BoolCallback { granted ->
                com.example.analytics.AnalyticsTracker.locationPermission(if (granted) "granted" else "denied", "launch")
                done(granted)
            })
        }

        override fun turnOnLocation(done: (Boolean) -> Unit) {
            openAppSettings()
            done(false)
        }

        override fun openAppSettings() {
            runCatching { com.example.ui.util.PlatformActions.require().openAppSettings() }
        }
    }
}
