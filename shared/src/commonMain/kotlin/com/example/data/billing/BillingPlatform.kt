package com.example.data.billing

/** Calendar units for [addLocalPeriods]. */
enum class PeriodUnit { DAY, WEEK, MONTH, YEAR }

/**
 * [startMillis] plus each (unit, amount) step in the device's time zone. Android: `java.util.Calendar.add`, whose handling
 * of a repeated clock-change hour is the spec (owner decision, `BillingDatesCharacterizationTest`); other platforms use
 * kotlinx-datetime.
 */
expect fun addLocalPeriods(startMillis: Long, steps: List<Pair<PeriodUnit, Int>>): Long

/** [amount] in [currencyCode] formatted in the device locale (Android `NumberFormat.getCurrencyInstance()`); null if unknown. */
expect fun formatCurrencyDeviceLocale(amount: Double, currencyCode: String): String?
