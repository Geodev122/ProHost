package com.example.ui.map

import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.rememberTextMeasurer
import com.example.ui.components.toCameraPosition
import com.example.ui.components.toGeoPoint
import com.example.ui.components.toLatLng
import com.example.ui.components.toMapCamera
import com.example.util.GeoPoint
import com.example.util.MapCamera
import com.google.android.gms.maps.CameraUpdateFactory
import com.google.android.gms.maps.model.BitmapDescriptor
import com.google.android.gms.maps.model.BitmapDescriptorFactory
import com.google.maps.android.compose.CameraMoveStartedReason
import com.google.maps.android.compose.CameraPositionState
import com.google.maps.android.compose.GoogleMap
import com.google.maps.android.compose.MapProperties
import com.google.maps.android.compose.MapType
import com.google.maps.android.compose.MapUiSettings
import com.google.maps.android.compose.Marker
import com.google.maps.android.compose.MarkerState
import com.google.maps.android.compose.rememberCameraPositionState

@Stable
actual class PlatformMapState(internal val cameraPositionState: CameraPositionState) {
    actual val camera: MapCamera get() = cameraPositionState.position.toMapCamera()
    actual val isMoving: Boolean get() = cameraPositionState.isMoving
    actual val movedByGesture: Boolean get() = cameraPositionState.cameraMoveStartedReason == CameraMoveStartedReason.GESTURE
    actual val visibleBounds: GeoBounds?
        get() = cameraPositionState.projection?.visibleRegion?.latLngBounds?.let { GeoBounds(it.southwest.toGeoPoint(), it.northeast.toGeoPoint()) }

    actual suspend fun animateTo(target: GeoPoint, zoom: Float?) {
        cameraPositionState.animate(
            if (zoom == null) CameraUpdateFactory.newLatLng(target.toLatLng()) else CameraUpdateFactory.newLatLngZoom(target.toLatLng(), zoom)
        )
    }
}

@Composable
actual fun rememberPlatformMapState(initial: MapCamera): PlatformMapState {
    val cameraPositionState = rememberCameraPositionState { position = initial.toCameraPosition() }
    return remember(cameraPositionState) { PlatformMapState(cameraPositionState) }
}

@Composable
actual fun PlatformMap(
    state: PlatformMapState,
    markers: List<MapMarkerSpec>,
    contentPadding: PaddingValues,
    myLocationEnabled: Boolean,
    onMapLoaded: () -> Unit,
    onMapClick: () -> Unit,
    modifier: Modifier,
    mapToolbarEnabled: Boolean,
) {
    val density = LocalDensity.current.density
    val measurer = rememberTextMeasurer()
    // BitmapDescriptors are registered natively and never freed, so build one per distinct look (MapIcon is a data class)
    // instead of one per marker per recomposition. The drawing is shared with iOS (MarkerArt).
    val iconCache = remember(density) { HashMap<MapIcon, BitmapDescriptor>() }
    fun iconFor(icon: MapIcon): BitmapDescriptor = iconCache.getOrPut(icon) {
        val image = when (icon) {
            is MapIcon.Pin -> MarkerArt.pin(icon, density)
            is MapIcon.Cluster -> MarkerArt.cluster(icon, density, measurer)
        }
        BitmapDescriptorFactory.fromBitmap(image.asAndroidBitmap())
    }
    GoogleMap(
        modifier = modifier,
        cameraPositionState = state.cameraPositionState,
        contentPadding = contentPadding,
        properties = MapProperties(
            isMyLocationEnabled = myLocationEnabled,
            mapType = MapType.NORMAL
        ),
        uiSettings = MapUiSettings(
            myLocationButtonEnabled = false,
            zoomControlsEnabled = false,
            compassEnabled = true,
            mapToolbarEnabled = mapToolbarEnabled
        ),
        onMapLoaded = onMapLoaded,
        onMapClick = { onMapClick() }
    ) {
        markers.forEach { spec ->
            key(spec.key) {
                val markerState = remember(spec.key, spec.position) { MarkerState(position = spec.position.toLatLng()) }
                Marker(
                    state = markerState,
                    title = spec.title,
                    snippet = spec.snippet,
                    icon = iconFor(spec.icon),
                    anchor = androidx.compose.ui.geometry.Offset(spec.anchorX, spec.anchorY),
                    zIndex = spec.zIndex,
                    onClick = { spec.onClick() }
                )
            }
        }
    }
}
