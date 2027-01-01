package com.example.ui.components


import com.example.ui.util.UiMessages
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.MyLocation
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.unit.dp
import com.example.util.Geocoding
import com.example.util.GeoPoint
import com.example.util.MapCamera
import com.example.ui.map.PlatformMap
import com.example.ui.map.rememberPlatformMapState
import com.example.util.LocateResult
import com.example.util.LocationProvider
import com.example.util.ResolvedAddress
import com.example.util.locate
import com.example.util.resolvePin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch
import com.example.shared.resources.Res
import com.example.shared.resources.center_crosshair
import com.example.shared.resources.locate_me
import com.example.ui.util.appString
import com.example.ui.util.sharedText

@Composable
fun ListingLocationMapPicker(
    initialLat: Double?,
    initialLng: Double?,
    onLocationConfirmed: (ResolvedAddress) -> Unit,
    modifier: Modifier = Modifier,
    // Called as soon as the map stops on a new pin, before the address lookup: Next or Save tapped right after a drag
    // keeps the pin even though the lookup has not answered yet.
    onPinMoved: (GeoPoint) -> Unit = {},
    // Where the address lookup runs. The wizard passes its own scope, so a step change (which removes this picker)
    // does not cancel the lookup and the address still fills in.
    lookupScope: CoroutineScope? = null
) {
    val coroutineScope = rememberCoroutineScope()
    var isLocating by remember { mutableStateOf(false) }
    // The pin can be confirmed only once the map has drawn: before that its centre is the start-up camera
    // (world centre, or a draft's guess), which is not a place the host chose.
    var mapLoaded by remember { mutableStateOf(false) }

    val defaultCenter = if (initialLat != null && initialLng != null) {
        GeoPoint(initialLat, initialLng)
    } else {
        GeoPoint(20.0, 0.0) // world center — no country assumption
    }

    val mapState = rememberPlatformMapState(MapCamera(defaultCenter, if (initialLat != null && initialLng != null) 15f else 2f))
    val appLanguageTag = rememberAppLanguageTag()

    val confirm by rememberUpdatedState(onLocationConfirmed)
    val pinMoved by rememberUpdatedState(onPinMoved)
    // Only the newest pin's lookup fills the address: an older, slower answer must not overwrite it.
    val lookupSeq = remember { intArrayOf(0) }
    fun confirmPin(point: GeoPoint) {
        pinMoved(point)
        val seq = ++lookupSeq[0]
        (lookupScope ?: coroutineScope).launch {
            val resolved = Geocoding.require().resolvePin(appLanguageTag, point.latitude, point.longitude)
            if (seq == lookupSeq[0]) confirm(resolved)
        }
    }

    // The pin is where the map stops after the host drags it (or after Locate me): no separate "mark" step. Only a move the
    // host made counts, so opening a listing never re-resolves its saved address.
    var movedByHost by remember { mutableStateOf(false) }
    LaunchedEffect(mapState.isMoving) {
        if (mapState.isMoving) {
            if (mapState.movedByGesture) movedByHost = true
        } else if (movedByHost && mapLoaded) {
            movedByHost = false
            confirmPin(mapState.camera.target)
        }
    }

    fun requestHighAccuracyLocation() {
        val provider = LocationProvider.require()
        if (provider.hasPermission()) {
            isLocating = true
            coroutineScope.launch {
                when (val result = locate(provider, fallbackToLast = false, onFreshFixDone = { isLocating = false })) {
                    is LocateResult.Found -> {
                        val here = GeoPoint(result.point.latitude, result.point.longitude)
                        mapState.animateTo(here, 15f)
                        confirmPin(here)
                    }
                    LocateResult.Unavailable -> UiMessages.show(sharedText("gps_signal_unavailable"))
                    // The spinner stopping with no word looked like a dead button.
                    LocateResult.NoFix, LocateResult.Silent -> UiMessages.show(sharedText("location_not_found"), long = true)
                }
            }
        }
    }

    // Permission, blocked-permission and location-off prompts are all native (PermissionPrompts.kt).
    val requestLocation = rememberLocationAccess { requestHighAccuracyLocation() }

    Box(modifier = modifier.clipToBounds()) {
        val hasLocationPermission = LocationProvider.require().hasPermission()

        PlatformMap(
            state = mapState,
            markers = emptyList(),
            contentPadding = PaddingValues(),
            myLocationEnabled = hasLocationPermission,
            onMapLoaded = { mapLoaded = true },
            onMapClick = {},
            modifier = Modifier.fillMaxSize(),
            mapToolbarEnabled = true // the picker kept Maps' default here
        )
        
        // Custom Crosshair Center Pin Overlay
        Icon(
            imageVector = Icons.Default.MyLocation,
            contentDescription = appString(Res.string.center_crosshair),
            tint = MaterialTheme.colorScheme.primary,
            modifier = Modifier
                .align(Alignment.Center)
                .size(36.dp)
                .offset(y = (-18).dp)
        )

        // GPS Locate FAB (Bottom Right inside bounds); Android 17+: the system location button (LocateMeButton)
        LocateMeButton(
            onLocate = { requestLocation() },
            busy = isLocating,
            containerColor = MaterialTheme.colorScheme.secondaryContainer,
            contentColor = MaterialTheme.colorScheme.onSecondaryContainer,
            diameter = 40.dp,
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .padding(10.dp)
        ) { fabModifier ->
            FloatingActionButton(
                onClick = { requestLocation() },
                containerColor = MaterialTheme.colorScheme.secondaryContainer,
                contentColor = MaterialTheme.colorScheme.onSecondaryContainer,
                shape = CircleShape,
                modifier = fabModifier
                    .size(40.dp)
            ) {
                if (isLocating) {
                    CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp)
                } else {
                    Icon(Icons.Default.MyLocation, contentDescription = appString(Res.string.locate_me), modifier = Modifier.size(20.dp))
                }
            }
        }
    }
}
