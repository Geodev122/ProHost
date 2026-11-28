package com.example.ui.components

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** Owner rule (28 Nov 2026): ask for what is off, notifications first, never for what is already on. */
class LaunchPermissionPromptsTest {
    @Test
    fun `nothing is asked when everything is on or not available`() {
        assertNull(nextLaunchPrompt(AccessState.GRANTED, AccessState.GRANTED))
        assertNull(nextLaunchPrompt(AccessState.UNAVAILABLE, AccessState.UNAVAILABLE))
        assertNull(nextLaunchPrompt(null, null))
    }

    @Test
    fun `notifications come first, then location`() {
        assertEquals(LaunchPrompt.NOTIFICATIONS, nextLaunchPrompt(AccessState.ASKABLE, AccessState.ASKABLE))
        assertEquals(LaunchPrompt.NOTIFICATIONS, nextLaunchPrompt(AccessState.BLOCKED, AccessState.GRANTED))
        assertEquals(LaunchPrompt.LOCATION, nextLaunchPrompt(AccessState.GRANTED, AccessState.BLOCKED))
        assertEquals(LaunchPrompt.LOCATION, nextLaunchPrompt(AccessState.GRANTED, AccessState.SERVICES_OFF))
        assertEquals(LaunchPrompt.LOCATION, nextLaunchPrompt(null, AccessState.ASKABLE))
    }
}
