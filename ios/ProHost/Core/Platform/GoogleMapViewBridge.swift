import GoogleMaps
import ProHostShared
import UIKit

/// Creates Google Maps views for the shared `PlatformMap` (installed only when a Maps SDK key is configured).
final class GoogleMapFactory: NSObject, NativeMapFactory {
    func createMapView(latitude: Double, longitude: Double, zoom: Float, events: NativeMapEvents) -> NativeMapView {
        GoogleMapViewBridge(latitude: latitude, longitude: longitude, zoom: zoom, events: events)
    }
}

/// One GMSMapView with the Android map's settings (normal map, no zoom controls / my-location button, compass on).
/// Markers are kept by id so a recomposition only moves or restyles what changed.
final class GoogleMapViewBridge: NSObject, NativeMapView, GMSMapViewDelegate {
    private let mapView: GMSMapView
    private let events: NativeMapEvents
    private var markers: [String: GMSMarker] = [:]
    private var styles: [String: String] = [:]
    private var loaded = false

    init(latitude: Double, longitude: Double, zoom: Float, events: NativeMapEvents) {
        self.events = events
        let options = GMSMapViewOptions()
        options.camera = GMSCameraPosition(latitude: latitude, longitude: longitude, zoom: zoom)
        mapView = GMSMapView(options: options)
        super.init()
        mapView.mapType = .normal
        mapView.settings.compassButton = true
        mapView.settings.myLocationButton = false
        mapView.delegate = self
    }

    func mapUIView() -> UIView { mapView }

    func mapMoveCamera(latitude: Double, longitude: Double, zoom: Float, animated: Bool) {
        let camera = GMSCameraPosition(latitude: latitude, longitude: longitude, zoom: zoom)
        if animated { mapView.animate(to: camera) } else { mapView.camera = camera }
    }

    func mapSetPadding(top: Double, left: Double, bottom: Double, right: Double) {
        mapView.padding = UIEdgeInsets(top: top, left: left, bottom: bottom, right: right)
    }

    func mapSetMyLocationEnabled(enabled: Bool) { mapView.isMyLocationEnabled = enabled }

    // Android's "open in Google Maps" toolbar has no iOS counterpart in the Maps SDK.
    func mapSetToolbarEnabled(enabled: Bool) {}

    func mapSetMarkers(markers specs: [NativeMapMarker]) {
        var seen = Set<String>()
        for spec in specs {
            seen.insert(spec.id)
            let marker = markers[spec.id] ?? GMSMarker()
            marker.position = CLLocationCoordinate2D(latitude: spec.latitude, longitude: spec.longitude)
            marker.title = spec.title
            marker.snippet = spec.snippet
            marker.groundAnchor = CGPoint(x: CGFloat(spec.anchorX), y: CGFloat(spec.anchorY))
            marker.zIndex = Int32(spec.zIndex)
            marker.userData = spec.id
            // The image is drawn by the shared MarkerArt (same drawing as Android); rebuild it only when the look changes.
            if styles[spec.id] != spec.style {
                marker.icon = UIImage(data: spec.image, scale: UIScreen.main.scale)
                styles[spec.id] = spec.style
            }
            if marker.map == nil { marker.map = mapView }
            markers[spec.id] = marker
        }
        for (id, marker) in markers where !seen.contains(id) {
            marker.map = nil
            markers[id] = nil
            styles[id] = nil
        }
    }

    // MARK: GMSMapViewDelegate

    func mapView(_ mapView: GMSMapView, willMove gesture: Bool) { events.mapWillMove(byGesture: gesture) }

    func mapView(_ mapView: GMSMapView, didChange position: GMSCameraPosition) {
        events.mapCameraChanged(camera: snapshot(position))
    }

    func mapView(_ mapView: GMSMapView, idleAt position: GMSCameraPosition) {
        events.mapCameraIdle(camera: snapshot(position))
    }

    func mapView(_ mapView: GMSMapView, didTap marker: GMSMarker) -> Bool {
        guard let id = marker.userData as? String else { return false }
        return events.mapMarkerTapped(markerId: id)
    }

    func mapView(_ mapView: GMSMapView, didTapAt coordinate: CLLocationCoordinate2D) { events.mapTappedOutsideMarkers() }

    func mapViewDidFinishTileRendering(_ mapView: GMSMapView) {
        guard !loaded else { return }
        loaded = true
        events.mapFinishedLoading()
    }

    private func snapshot(_ position: GMSCameraPosition) -> NativeMapCamera {
        let region = GMSCoordinateBounds(region: mapView.projection.visibleRegion())
        return NativeMapCamera(
            latitude: position.target.latitude, longitude: position.target.longitude, zoom: position.zoom,
            southLatitude: region.southWest.latitude, westLongitude: region.southWest.longitude,
            northLatitude: region.northEast.latitude, eastLongitude: region.northEast.longitude)
    }
}
