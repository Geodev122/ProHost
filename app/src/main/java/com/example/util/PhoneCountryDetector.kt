package com.example.util

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.location.Geocoder
import android.telephony.TelephonyManager
import androidx.core.content.ContextCompat
import com.example.data.model.Country
import com.example.data.model.findCountryByIsoCode
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.util.Locale

/**
 * Best-effort ISO-3166 country detection used to prefill the phone number field's dial
 * code, so a user never has to hunt through a country list themselves. Tries the SIM
 * card first (instant, needs no runtime permission, correct even with location off),
 * then the last known device location (only if location permission is already
 * granted), then the carrier network, then finally the device's configured locale —
 * every step is best-effort and falls through silently, so this always returns
 * something usable instead of blocking sign-in on a slow or denied source.
 */
object PhoneCountryDetector {

    fun hasLocationPermission(context: Context): Boolean =
        ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
            ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED

    private fun simCountryIso(context: Context): String? {
        val telephony = context.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager ?: return null
        return telephony.simCountryIso?.takeIf { it.length == 2 }
    }

    private fun networkCountryIso(context: Context): String? {
        val telephony = context.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager ?: return null
        return telephony.networkCountryIso?.takeIf { it.length == 2 }
    }

    private suspend fun lastKnownLocationCountryIso(context: Context): String? {
        if (!hasLocationPermission(context)) return null
        val location = try {
            (LocationProvider.current ?: AndroidLocationProvider(context)).lastLocation()
        } catch (e: Exception) {
            null
        } ?: return null
        // The geocoder call blocks (it can take seconds on a slow network): the Geocoding implementation runs it on the IO dispatcher, because
        // this function is called from LoginAuthScreen's LaunchedEffect(Unit), i.e. on the main thread, and the login screen's very first frame
        // must not ANR.
        return (Geocoding.current ?: AndroidGeocoding(context))
            .reverse(location.latitude, location.longitude, Locale.getDefault().toLanguageTag())
            ?.countryCode?.takeIf { it.length == 2 }
    }

    /** Detects the caller's current country. Never throws — always resolves to a real [Country]. */
    suspend fun detectCountry(context: Context): Country {
        // Device locale reflects the user's configured region (Lebanon ↔ LB) and is
        // preferred over SIM ISO, which reflects the physical SIM card's home network
        // (a Lebanese user with a Syrian roaming SIM would otherwise see Syria).
        // GPS geocoding stays highest priority when location permission is granted.
        val isoCode = lastKnownLocationCountryIso(context)
            ?: Locale.getDefault().country.takeIf { it.length == 2 }
            ?: simCountryIso(context)
            ?: networkCountryIso(context)
            ?: "LB"
        return findCountryByIsoCode(isoCode)
    }

    /**
     * Reverses lat/lng map center coordinates into a human-readable country name.
     * Uses Geocoder first, then falls back to MENA geographical bounding box rules.
     */
    suspend fun detectCountryAtCoordinates(context: Context, lat: Double, lng: Double): String? {
        return CountryLookup.named(Geocoding.current ?: AndroidGeocoding(context), lat, lng, Locale.getDefault().toLanguageTag())
    }
}
