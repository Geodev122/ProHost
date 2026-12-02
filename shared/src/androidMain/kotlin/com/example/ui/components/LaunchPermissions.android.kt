package com.example.ui.components

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.content.Intent
import android.content.pm.PackageManager
import android.location.LocationManager
import android.os.Build
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalContext
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.location.LocationManagerCompat
import com.google.android.gms.common.api.ResolvableApiException
import com.google.android.gms.location.LocationRequest
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.LocationSettingsRequest
import com.google.android.gms.location.Priority

private const val PREFS = "launch_permission_prompts"
private val LOCATION_PERMISSIONS = arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
/** What the launch prompt asks for: approximate only on Android 17+ (precise comes through the location button). */
private val REQUESTED_LOCATION_PERMISSIONS get() = runtimeLocationPermissions()

private fun Context.findActivity(): Activity? {
    var ctx: Context = this
    while (ctx is ContextWrapper) {
        if (ctx is Activity) return ctx
        ctx = ctx.baseContext
    }
    return null
}

/** One launcher callback slot each, so a result is delivered to whichever request is waiting. */
private class Pending { var notif: ((Boolean) -> Unit)? = null; var loc: ((Boolean) -> Unit)? = null; var on: ((Boolean) -> Unit)? = null }

/**
 * Android: POST_NOTIFICATIONS (13+) and the location permissions through the system prompts; "blocked" = asked before and
 * Android shows no rationale any more (it won't prompt again), so only Settings helps. Notifications switched off in the
 * app's settings count as blocked on every version. Device location off → Google Play services' own "turn on location".
 */
@Composable
actual fun rememberPlatformPermissions(): PlatformPermissions {
    val context = LocalContext.current
    val activity = remember(context) { context.findActivity() }
    val prefs = remember(context) { context.getSharedPreferences(PREFS, Context.MODE_PRIVATE) }
    val pending = remember { Pending() }

    val notifLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        com.example.analytics.AnalyticsTracker.notificationPermission(granted)
        pending.notif?.invoke(granted); pending.notif = null
    }
    val locLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { result ->
        val granted = result.values.any { it }
        com.example.analytics.AnalyticsTracker.locationPermission(if (granted) "granted" else "denied", "launch")
        pending.loc?.invoke(granted); pending.loc = null
    }
    val turnOnLauncher: ActivityResultLauncher<IntentSenderRequest> =
        rememberLauncherForActivityResult(ActivityResultContracts.StartIntentSenderForResult()) { r ->
            pending.on?.invoke(r.resultCode == Activity.RESULT_OK); pending.on = null
        }

    return remember(context) {
        object : PlatformPermissions {
            override val hasSystemLocationDialog = true

            override fun notificationStatus(done: (AccessState) -> Unit) {
                val enabled = NotificationManagerCompat.from(context).areNotificationsEnabled()
                val state = when {
                    Build.VERSION.SDK_INT < 33 -> if (enabled) AccessState.GRANTED else AccessState.BLOCKED
                    ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED ->
                        if (enabled) AccessState.GRANTED else AccessState.BLOCKED
                    !prefs.getBoolean("notif_asked", false) -> AccessState.ASKABLE
                    activity?.shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS) == true -> AccessState.ASKABLE
                    else -> AccessState.BLOCKED
                }
                done(state)
            }

            override fun requestNotifications(done: (Boolean) -> Unit) {
                if (Build.VERSION.SDK_INT < 33) { done(NotificationManagerCompat.from(context).areNotificationsEnabled()); return }
                prefs.edit().putBoolean("notif_asked", true).apply()
                pending.notif = done
                runCatching { notifLauncher.launch(Manifest.permission.POST_NOTIFICATIONS) }.onFailure { pending.notif = null; done(false) }
            }

            override fun openNotificationSettings() {
                val intent = if (Build.VERSION.SDK_INT >= 26) {
                    Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
                } else {
                    Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.fromParts("package", context.packageName, null))
                }
                runCatching { (activity ?: context).startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
                    .onFailure { openAppSettings() }
            }

            override fun locationStatus(done: (AccessState) -> Unit) {
                val granted = LOCATION_PERMISSIONS.any { ContextCompat.checkSelfPermission(context, it) == PackageManager.PERMISSION_GRANTED }
                val state = when {
                    granted -> {
                        val lm = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager
                        if (lm == null || LocationManagerCompat.isLocationEnabled(lm)) AccessState.GRANTED else AccessState.SERVICES_OFF
                    }
                    !prefs.getBoolean("loc_asked", false) -> AccessState.ASKABLE
                    activity != null && REQUESTED_LOCATION_PERMISSIONS.any { activity.shouldShowRequestPermissionRationale(it) } -> AccessState.ASKABLE
                    else -> AccessState.BLOCKED
                }
                done(state)
            }

            override fun requestLocation(done: (Boolean) -> Unit) {
                prefs.edit().putBoolean("loc_asked", true).apply()
                pending.loc = done
                runCatching { locLauncher.launch(REQUESTED_LOCATION_PERMISSIONS) }.onFailure { pending.loc = null; done(false) }
            }

            override fun turnOnLocation(done: (Boolean) -> Unit) {
                val request = LocationSettingsRequest.Builder()
                    .addLocationRequest(LocationRequest.Builder(Priority.PRIORITY_BALANCED_POWER_ACCURACY, 10_000L).build())
                    .setAlwaysShow(true)
                    .build()
                LocationServices.getSettingsClient(context).checkLocationSettings(request)
                    .addOnSuccessListener { done(true) }
                    .addOnFailureListener { e ->
                        if (e is ResolvableApiException) {
                            pending.on = done
                            runCatching { turnOnLauncher.launch(IntentSenderRequest.Builder(e.resolution).build()) }
                                .onFailure { pending.on = null; done(false) }
                        } else {
                            done(false)
                        }
                    }
            }

            override fun openAppSettings() {
                runCatching { com.example.ui.util.PlatformActions.require().openAppSettings() }
            }
        }
    }
}
