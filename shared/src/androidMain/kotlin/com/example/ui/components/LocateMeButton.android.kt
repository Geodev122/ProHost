package com.example.ui.components

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.core.locationbutton.compose.LocationButton
import androidx.core.locationbutton.compose.LocationButtonTextType

/** Android 17 (API 37): the first version that renders the system location button. */
const val LOCATION_BUTTON_MIN_SDK = 37

/**
 * Runtime location permissions to request with the normal system prompt. From Android 17 precise location comes only through
 * the location button (manifest flag `onlyForLocationButton`), so prompts ask for approximate location only.
 */
fun runtimeLocationPermissions(sdkInt: Int = Build.VERSION.SDK_INT): Array<String> =
    if (sdkInt >= LOCATION_BUTTON_MIN_SDK) arrayOf(Manifest.permission.ACCESS_COARSE_LOCATION)
    else arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)

@Composable
actual fun LocateMeButton(
    onLocate: () -> Unit,
    busy: Boolean,
    containerColor: Color,
    contentColor: Color,
    diameter: Dp,
    modifier: Modifier,
    fallback: @Composable (Modifier) -> Unit,
) {
    val context = LocalContext.current
    val latestOnLocate by rememberUpdatedState(onLocate)
    // If the system cannot render the secure button, today's button takes over (its prompt asks for approximate location).
    var renderFailed by remember { mutableStateOf(false) }
    if (Build.VERSION.SDK_INT < LOCATION_BUTTON_MIN_SDK || busy || renderFailed || LocalInspectionMode.current) {
        fallback(modifier)
        return
    }
    LocationButton(
        modifier = modifier.size(diameter),
        backgroundColor = containerColor,
        iconTint = contentColor,
        strokeColor = Color.Transparent,
        strokeWidth = 0.dp,
        cornerRadius = diameter / 2,
        pressedCornerRadius = diameter / 2,
        textType = LocationButtonTextType.None,
        onError = { renderFailed = true },
        onPermissionResult = { granted ->
            com.example.analytics.AnalyticsTracker.locationPermission(if (granted) "granted" else "denied", "location_button")
            val approximate = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) ==
                PackageManager.PERMISSION_GRANTED
            // Declined precise but already allowed approximate: still centre the map, as the normal prompt did.
            if (granted || approximate) latestOnLocate()
        },
    )
}
