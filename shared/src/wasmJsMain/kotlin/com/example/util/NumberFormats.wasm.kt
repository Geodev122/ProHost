package com.example.util

actual fun formatFixed(value: Double, decimals: Int, grouping: Boolean): String = formatFixedPortable(value, decimals, grouping)

actual fun formatTwoDigits(pattern: String, value: Int): String = formatTwoDigitsPortable(pattern, value)
actual fun formatGroupedDeviceLocale(value: Double, decimals: Int): String = formatFixedPortable(value, decimals, true)

actual fun formatUsdCurrency(amount: Double): String =
    (if (amount < 0) "-$" else "$") + formatFixedPortable(kotlin.math.abs(amount), 2, true)
