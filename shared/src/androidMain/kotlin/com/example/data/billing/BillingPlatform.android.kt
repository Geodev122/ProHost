package com.example.data.billing

actual fun addLocalPeriods(startMillis: Long, steps: List<Pair<PeriodUnit, Int>>): Long {
    val cal = java.util.Calendar.getInstance().apply { timeInMillis = startMillis }
    for ((unit, amount) in steps) {
        val field = when (unit) {
            PeriodUnit.DAY -> java.util.Calendar.DAY_OF_YEAR
            PeriodUnit.WEEK -> java.util.Calendar.WEEK_OF_YEAR
            PeriodUnit.MONTH -> java.util.Calendar.MONTH
            PeriodUnit.YEAR -> java.util.Calendar.YEAR
        }
        cal.add(field, amount)
    }
    return cal.timeInMillis
}

actual fun formatCurrencyDeviceLocale(amount: Double, currencyCode: String): String? = runCatching {
    val fmt = java.text.NumberFormat.getCurrencyInstance()
    fmt.currency = java.util.Currency.getInstance(currencyCode)
    fmt.format(amount)
}.getOrNull()
