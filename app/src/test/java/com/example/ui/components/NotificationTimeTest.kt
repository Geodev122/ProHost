package com.example.ui.components

import com.example.ui.util.formatMillisDate
import com.example.ui.util.sharedText
import kotlinx.datetime.LocalDateTime
import kotlinx.datetime.TimeZone
import kotlinx.datetime.toInstant
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** "5 min ago" … in the notification list, shared by both phones. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class NotificationTimeTest {
    private val zone = TimeZone.currentSystemDefault()
    private fun at(day: Int, hour: Int, minute: Int = 0) = LocalDateTime(2027, 1, day, hour, minute).toInstant(zone).toEpochMilliseconds()
    private val now = at(12, 15)

    private fun text(timestamp: Long) = notificationTime(timestamp, now, zone)

    @Test fun agesAsBefore() {
        assertEquals(sharedText("just_now"), text(now - 20_000))
        assertEquals(sharedText("x_min_ago", 5L), text(now - 5 * 60_000))
        assertEquals(sharedText("x_h_ago", 3L), text(at(12, 12)))
        assertEquals(sharedText("yesterday_x", formatMillisDate(at(11, 14, 20), "HH:mm")), text(at(11, 14, 20)))
        assertEquals(formatMillisDate(at(10, 9), "d MMM HH:mm"), text(at(10, 9)))
    }
}
