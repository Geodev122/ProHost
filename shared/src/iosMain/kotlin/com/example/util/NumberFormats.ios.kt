package com.example.util

actual fun formatFixed(value: Double, decimals: Int, grouping: Boolean): String = formatFixedPortable(value, decimals, grouping)

actual fun formatTwoDigits(pattern: String, value: Int): String = formatTwoDigitsPortable(pattern, value)
actual fun formatGroupedDeviceLocale(value: Double, decimals: Int): String = formatFixedPortable(value, decimals, true)

actual fun formatUsdCurrency(amount: Double): String {
    val formatter = platform.Foundation.NSNumberFormatter().apply {
        numberStyle = platform.Foundation.NSNumberFormatterCurrencyStyle
        locale = platform.Foundation.NSLocale(localeIdentifier = "en_US")
    }
    return formatter.stringFromNumber(platform.Foundation.NSNumber(double = amount)) ?: "$$amount"
}
