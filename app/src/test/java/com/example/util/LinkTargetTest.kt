package com.example.util

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Which page the last notification tap or link opens, on both phones. */
class LinkTargetTest {
    @Test fun `a listing link after a push goes to the listing, not to the push's page`() {
        val target = LinkTarget().next(tab = "pro_rentals", bookingId = "B-1").next(spaceId = "SP-1", roomId = "R-2")
        assertNull(target.tab)
        assertNull(target.bookingId)
        assertEquals("SP-1", target.spaceId)
        assertEquals("R-2", target.roomId)
    }

    @Test fun `the same link tapped again is a new tap`() {
        val first = LinkTarget().next(spaceId = "SP-1")
        assertNotEquals(first.nonce, first.next(spaceId = "SP-1").nonce)
    }

    @Test fun `a link that names no page keeps what waits for the sign-in`() {
        val waiting = LinkTarget().next(spaceId = "SP-1")
        assertEquals(waiting, waiting.next())
        val verified = waiting.next(emailVerified = true)
        assertTrue(verified.emailVerified)
        assertEquals("SP-1", verified.spaceId)
        assertEquals(waiting.nonce, verified.nonce)
    }

    @Test fun `blank values are no target`() = assertEquals(LinkTarget(), LinkTarget().next(tab = "", bookingId = " ", spaceId = ""))
}
