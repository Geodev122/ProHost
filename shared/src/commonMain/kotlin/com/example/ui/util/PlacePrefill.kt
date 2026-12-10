package com.example.ui.util

import com.example.data.model.COUNTRIES
import com.example.data.model.Country
import com.example.data.model.Regions
import com.example.util.Geocoding
import com.example.util.LocateResult
import com.example.util.LocationProvider
import com.example.util.locate

/** What "Use my current location" found: the country, the area (a [Regions] entry when one matches) and the city. */
data class DetectedPlace(val country: Country?, val area: String, val city: String)

/**
 * Device position → English address → country, area and city; null when there is no fix or no usable address.
 * Used where a person's country and city are asked (the hosting requirements); the caller asks for location permission
 * first (rememberLocationAccess). Moved from the sign-up screen on 10 Dec 2026, when sign-up stopped asking for a place.
 */
suspend fun detectPlace(): DetectedPlace? {
    val provider = LocationProvider.current ?: return null
    val geocoder = Geocoding.current ?: return null
    val point = (locate(provider, fallbackToLast = true) as? LocateResult.Found)?.point ?: return null
    val hit = geocoder.reverse(point.latitude, point.longitude, "en") ?: return null
    val code = hit.countryCode?.uppercase().orEmpty()
    val country = COUNTRIES.firstOrNull { it.isoCode.equals(code, ignoreCase = true) }
    val rawArea = hit.adminArea ?: hit.subAdminArea
    val area = Regions.match(code, rawArea) ?: rawArea.orEmpty()
    val city = (hit.locality ?: hit.subAdminArea).orEmpty()
    if (area.isBlank() && city.isBlank()) return null
    return DetectedPlace(country, area.ifBlank { city }, city)
}
