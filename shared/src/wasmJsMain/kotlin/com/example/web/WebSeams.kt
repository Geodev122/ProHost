package com.example.web

import com.example.shared.resources.Res
import com.example.shared.resources.allPluralStringResources
import com.example.shared.resources.allStringResources
import com.example.ui.util.SharedText
import com.example.ui.util.formatAndroidTemplate
import com.example.util.FileAccess
import com.example.util.GeoPoint
import com.example.util.Geocoding
import com.example.util.LocationProvider
import com.example.util.PlaceHit
import org.jetbrains.compose.resources.ExperimentalResourceApi
import org.jetbrains.compose.resources.getPluralString
import org.jetbrains.compose.resources.getString

/**
 * Seams the web console installs before it shows shared screens (the listing wizard). Compose resources load
 * asynchronously in a browser, so every string is read once here and [SharedText] answers from memory with Android's
 * formatting ([formatAndroidTemplate]); unknown keys give "" like Android's lookup by name. Plurals keep the English
 * one/other forms (the console is English).
 */
object WebSeams {
    private var installed = false

    @OptIn(ExperimentalResourceApi::class)
    suspend fun install() {
        if (installed) return
        installed = true
        FileAccess.current = WebFiles
        // The wizard's pin picker reads both (D8, 3 Dec 2026). The console has no device position and no address lookup on the
        // web: "locate me" does nothing and a dropped pin keeps the address the admin typed (the app's rule for a failed lookup).
        if (LocationProvider.current == null) LocationProvider.current = object : LocationProvider {
            override fun hasPermission(): Boolean = false
            override suspend fun currentLocation(): GeoPoint? = null
            override suspend fun lastLocation(): GeoPoint? = null
        }
        if (Geocoding.current == null) Geocoding.current = object : Geocoding {
            override suspend fun reverse(latitude: Double, longitude: Double, languageTag: String): PlaceHit? = null
            override suspend fun forward(query: String, languageTag: String): PlaceHit? = null
            override fun englishCountryName(countryCode: String): String? = null
        }
        val strings = HashMap<String, String>()
        for ((name, res) in Res.allStringResources) strings[name] = runCatching { getString(res) }.getOrDefault("")
        val one = HashMap<String, String>()
        val other = HashMap<String, String>()
        for ((name, res) in Res.allPluralStringResources) {
            one[name] = runCatching { getPluralString(res, 1) }.getOrDefault("")
            other[name] = runCatching { getPluralString(res, 2) }.getOrDefault("")
        }
        SharedText.lookup = { name, args -> strings[name]?.let { formatAndroidTemplate(it, args) } ?: "" }
        SharedText.plural = { name, count, args -> (if (count == 1) one[name] else other[name])?.let { formatAndroidTemplate(it, args) } ?: "" }
    }
}
