package com.example.util

import kotlin.concurrent.Volatile

/**
 * The country (its English name, as listings store it) at a map position. Android installs its Geocoder lookup
 * (`PhoneCountryDetector.detectCountryAtCoordinates`; iOS in `IosSeams`). Null when unknown.
 */
object CountryLookup {
    @Volatile
    var atPoint: suspend (latitude: Double, longitude: Double) -> String? = { _, _ -> null }

    /** This device's country from SIM/network/locale (Android `PhoneCountryDetector.detectCountry`); null when unknown. */
    @Volatile
    var device: suspend () -> com.example.data.model.Country? = { null }

    /** The country at a point as the phone's own map service names it; offline, the countries around Lebanon by their borders. */
    suspend fun named(geocoding: Geocoding, lat: Double, lng: Double, languageTag: String): String? {
        val name = geocoding.reverse(lat, lng, languageTag)?.countryName
        if (!name.isNullOrBlank()) return name
        return when {
            lat in 33.0..34.7 && lng in 35.0..36.6 -> "Lebanon"
            lat in 32.3..37.3 && lng in 35.6..42.4 -> "Syria"
            lat in 29.2..33.4 && lng in 34.9..39.3 -> "Jordan"
            lat in 22.5..26.1 && lng in 51.5..56.4 -> "United Arab Emirates"
            lat in 16.0..32.2 && lng in 34.5..55.7 -> "Saudi Arabia"
            lat in 24.5..26.2 && lng in 50.7..51.7 -> "Qatar"
            lat in 28.5..30.1 && lng in 46.5..48.5 -> "Kuwait"
            lat in 34.5..35.7 && lng in 32.2..34.6 -> "Cyprus"
            lat in 22.0..31.7 && lng in 24.7..36.9 -> "Egypt"
            lat in 35.8..42.1 && lng in 25.6..44.8 -> "Turkey"
            lat in 29.1..37.4 && lng in 38.8..48.6 -> "Iraq"
            lat in 16.6..26.4 && lng in 52.0..59.8 -> "Oman"
            else -> null
        }
    }
}
