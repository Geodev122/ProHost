package com.example.ui.components

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.max
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.core.locationbutton.LocationButton

/** Android 17 (API 37): the first version that renders the system location button. */
const val LOCATION_BUTTON_MIN_SDK = 37

/** The system button ignores taps below 48 dp, and keeps 4-8 dp between its touch area and the drawn button. */
private val MIN_BUTTON = 48.dp
private val TOUCH_PADDING = 4.dp

/**
 * Runtime location permissions to request with the normal system prompt. From Android 17 precise location comes only through
 * the location button (manifest flag `onlyForLocationButton`), so prompts ask for approximate location only.
 */
fun runtimeLocationPermissions(sdkInt: Int = Build.VERSION.SDK_INT): Array<String> =
    if (sdkInt >= LOCATION_BUTTON_MIN_SDK) arrayOf(Manifest.permission.ACCESS_COARSE_LOCATION)
    else arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)

/**
 * Android 17+: Jetpack's View `LocationButton` (androidx.core.locationbutton) in an AndroidView, icon only, in our colours. The
 * Compose artifact is not used: it forces alpha Compose / Material 3 versions on the whole app. Both callers align the button
 * BottomEnd, so the 4 dp touch padding is added outward (toward the end and the bottom) and the drawn circle stays in place.
 */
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
    val drawn = max(diameter, MIN_BUTTON)
    val density = LocalDensity.current
    val radiusPx = with(density) { (drawn / 2).toPx() }
    val paddingPx = with(density) { TOUCH_PADDING.roundToPx() }
    AndroidView(
        // Modifier.offset follows the layout direction: +x moves toward the end in both LTR and RTL.
        modifier = modifier.offset(x = TOUCH_PADDING, y = TOUCH_PADDING).size(drawn + TOUCH_PADDING * 2),
        factory = { ctx ->
            LocationButton(ctx).apply {
                setTextType(LocationButton.TEXT_TYPE_NONE)
                setStrokeWidth(0)
                setPadding(paddingPx, paddingPx, paddingPx, paddingPx)
                setOnPermissionResultListener { granted ->
                    com.example.analytics.AnalyticsTracker.locationPermission(if (granted) "granted" else "denied", "location_button")
                    val approximate = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) ==
                        PackageManager.PERMISSION_GRANTED
                    // Declined precise but already allowed approximate: still centre the map, as the normal prompt did.
                    if (granted || approximate) latestOnLocate()
                }
                setOnErrorListener { renderFailed = true }
            }
        },
        update = { button ->
            button.setBackgroundColor(containerColor.toArgb())
            button.setIconTint(contentColor.toArgb())
            button.setStrokeColor(containerColor.toArgb())
            button.setCornerRadius(radiusPx)
            button.setPressedCornerRadius(radiusPx)
        },
    )
}
