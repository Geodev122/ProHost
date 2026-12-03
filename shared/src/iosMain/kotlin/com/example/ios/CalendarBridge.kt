package com.example.ios

/**
 * Apple's "new event" sheet (Swift `CalendarBridgeImpl`, EventKitUI; no calendar permission needed for it). The day is
 * the UTC calendar date of [startUtcMillis]; [monthlyCount] > 1 repeats it monthly that many times.
 */
interface CalendarBridge {
    fun presentAllDayEvent(title: String, notes: String, startUtcMillis: Long, monthlyCount: Int)
}

// The schedule and texts live in common code: com.example.ui.util.PaymentCalendar (one copy since 3 Dec 2026).
