package com.example.ui.map

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.HtmlElementView
import com.example.util.GeoPoint
import com.example.util.MapCamera
import kotlinx.browser.document
import kotlinx.coroutines.await
import org.w3c.dom.HTMLDivElement
import kotlin.js.Promise

/*
 * Web (admin console, D8 3 Dec 2026): Google Maps JavaScript API in an HTML element under the Compose canvas, so the listing
 * wizard's pin picker works like the app's (drag the map, the centre is the pin). The key is a browser key locked to
 * pro-host.tech and to the Maps JavaScript API; site-deploy writes it into console/maps-config.js from the GitHub secret
 * MAPS_WEB_API_KEY. Without a key the map stays blank, as before. Markers are not drawn on the web (no web screen shows any).
 */
@Stable
actual class PlatformMapState(initial: MapCamera) {
    private var cameraState by mutableStateOf(initial)
    private var movingState by mutableStateOf(false)
    private var gestureState by mutableStateOf(false)
    private var boundsState by mutableStateOf<GeoBounds?>(null)
    internal var map: JsAny? = null

    actual val camera: MapCamera get() = cameraState
    actual val isMoving: Boolean get() = movingState
    actual val movedByGesture: Boolean get() = gestureState
    actual val visibleBounds: GeoBounds? get() = boundsState

    actual suspend fun animateTo(target: GeoPoint, zoom: Float?) {
        cameraState = cameraState.copy(target = target, zoom = zoom ?: cameraState.zoom)
        gestureState = false
        map?.let { moveMapJs(it, target.latitude, target.longitude, zoom?.toDouble() ?: -1.0) }
    }

    internal fun onDragStart() {
        movingState = true
        gestureState = true
    }

    internal fun onIdle(lat: Double, lng: Double, zoom: Double, south: Double, west: Double, north: Double, east: Double) {
        cameraState = cameraState.copy(target = GeoPoint(lat, lng), zoom = zoom.toFloat())
        boundsState = if (south.isNaN()) null else GeoBounds(GeoPoint(south, west), GeoPoint(north, east))
        movingState = false
    }
}

@Composable
actual fun rememberPlatformMapState(initial: MapCamera): PlatformMapState = remember { PlatformMapState(initial) }

@OptIn(ExperimentalComposeUiApi::class)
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
    val key = remember { mapsKeyJs() }
    if (key.isBlank()) {
        Box(modifier)
        return
    }
    val holder = remember { arrayOfNulls<HTMLDivElement>(1) }
    val loaded by rememberUpdatedState(onMapLoaded)
    val clicked by rememberUpdatedState(onMapClick)
    HtmlElementView(
        factory = {
            (document.createElement("div") as HTMLDivElement).apply {
                style.width = "100%"
                style.height = "100%"
                holder[0] = this
            }
        },
        modifier = modifier,
    )
    LaunchedEffect(key) {
        val element = holder[0] ?: return@LaunchedEffect
        runCatching { loadMapsJs(key).await<JsAny?>() }.onFailure { return@LaunchedEffect }
        val c = state.camera
        val map = createMapJs(element, c.target.latitude, c.target.longitude, c.zoom.toDouble())
        state.map = map
        listenJs(
            map,
            onDragStart = { state.onDragStart() },
            onIdle = { lat, lng, zoom, s, w, n, e -> state.onIdle(lat, lng, zoom, s, w, n, e) },
            onLoaded = { loaded() },
            onClick = { clicked() },
        )
    }
}

private fun mapsKeyJs(): String = js("(typeof window.PROHOST_MAPS_KEY === 'string') ? window.PROHOST_MAPS_KEY : ''")

// One script load per page; resolves when google.maps is ready.
private fun loadMapsJs(key: String): Promise<JsAny?> = js(
    "(window.__prohostMapsLoad = window.__prohostMapsLoad || new Promise(function (resolve, reject) {" +
        " if (window.google && window.google.maps && window.google.maps.Map) { resolve(null); return; }" +
        " window.__prohostMapsReady = function () { resolve(null); };" +
        " var s = document.createElement('script');" +
        " s.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(key) + '&v=weekly&callback=__prohostMapsReady';" +
        " s.async = true; s.onerror = function () { window.__prohostMapsLoad = null; reject(new Error('maps')); };" +
        " document.head.appendChild(s); }))"
)

private fun createMapJs(element: HTMLDivElement, lat: Double, lng: Double, zoom: Double): JsAny = js(
    "new google.maps.Map(element, { center: { lat: lat, lng: lng }, zoom: zoom, disableDefaultUI: true, zoomControl: true," +
        " gestureHandling: 'greedy', clickableIcons: false })"
)

private fun moveMapJs(map: JsAny, lat: Double, lng: Double, zoom: Double): Unit = js(
    "{ if (zoom >= 0) { map.setZoom(zoom); } map.panTo({ lat: lat, lng: lng }); }"
)

private fun listenJs(
    map: JsAny,
    onDragStart: () -> Unit,
    onIdle: (Double, Double, Double, Double, Double, Double, Double) -> Unit,
    onLoaded: () -> Unit,
    onClick: () -> Unit,
): Unit = js(
    "{ map.addListener('dragstart', function () { onDragStart(); });" +
        " map.addListener('idle', function () { var c = map.getCenter(); var b = map.getBounds();" +
        " var sw = b ? b.getSouthWest() : null; var ne = b ? b.getNorthEast() : null;" +
        " onIdle(c.lat(), c.lng(), map.getZoom(), sw ? sw.lat() : NaN, sw ? sw.lng() : NaN, ne ? ne.lat() : NaN, ne ? ne.lng() : NaN); });" +
        " google.maps.event.addListenerOnce(map, 'tilesloaded', function () { onLoaded(); });" +
        " map.addListener('click', function () { onClick(); }); }"
)
