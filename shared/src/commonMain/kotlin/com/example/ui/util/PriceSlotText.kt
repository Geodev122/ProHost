package com.example.ui.util

/**
 * A slot's name as the server stored it on a booking whose price changed (`slotLabel` in functions/src/listings/changeSlotPrice.ts,
 * English: "Morning shift", "Monday 09:00–10:00", "Monthly rent", "Small group (per person)") in the app's language. Text it
 * doesn't know stays as it is.
 */
fun priceSlotText(stored: String): String {
    val known = localizedLabel(stored)
    if (known != stored) return known
    Regex("(\\w+) (\\d{2}:\\d{2})–(\\d{2}:\\d{2})").matchEntire(stored)?.let { m ->
        val (day, from, to) = m.destructured
        return "${localizedLabel(day)} ${timeRange(from, to, "–")}"
    }
    val perPerson = "(per person)"
    return if (stored.endsWith(perPerson)) stored.removeSuffix(perPerson) + localizedLabel(perPerson) else stored
}
