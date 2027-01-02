package com.example.ui.screens

import org.junit.Assert.assertEquals
import org.junit.Test

/** The Premium page's line about the plan stays in the app's language, whatever language the store answers in. */
class PlanIntroTest {
    private val arabic = "انشر مساحاتك واستقبل الحجوزات"
    private val english = "Publish your workspaces and take bookings"

    @Test fun `the store's line shows only in the app's own language`() {
        assertEquals(arabic, planIntro("Publish and manage one listing.", arabic))
        assertEquals("انشر إعلانًا واحدًا.", planIntro("انشر إعلانًا واحدًا.", arabic))
        assertEquals("Publish and manage one listing.", planIntro("Publish and manage one listing.", english))
        assertEquals(english, planIntro("انشر إعلانًا واحدًا.", english))
        assertEquals(english, planIntro(null, english))
    }
}
