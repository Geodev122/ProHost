package com.example.ui.components

import android.Manifest
import org.junit.Assert.assertArrayEquals
import org.junit.Test

/** Play rule for apps targeting Android 17: precise location only through the location button (tracker C10). */
class RuntimeLocationPermissionsTest {
    @Test
    fun beforeAndroid17_bothPermissionsAsBefore() {
        assertArrayEquals(
            arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION),
            runtimeLocationPermissions(36),
        )
    }

    @Test
    fun fromAndroid17_approximateOnly() {
        assertArrayEquals(arrayOf(Manifest.permission.ACCESS_COARSE_LOCATION), runtimeLocationPermissions(37))
        assertArrayEquals(arrayOf(Manifest.permission.ACCESS_COARSE_LOCATION), runtimeLocationPermissions(LOCATION_BUTTON_MIN_SDK + 1))
    }
}
