package com.example.ui.util

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** The tablet layout's width rule (owner, 19 Dec 2026): phones never change; tablets start at 600 dp, two panes at 840 dp. */
class AdaptiveLayoutTest {

    @Test
    fun phonesStayPhonesWhateverTheSwitch() {
        for (width in listOf(320f, 360f, 390f, 430f, 599.9f)) {
            assertEquals(LayoutClass.PHONE, AdaptiveLayout.classFor(width, enabled = true))
            assertEquals(LayoutClass.PHONE, AdaptiveLayout.classFor(width, enabled = false))
        }
    }

    @Test
    fun tabletsOnlyWhenSwitchedOn() {
        assertEquals(LayoutClass.PHONE, AdaptiveLayout.classFor(800f, enabled = false))
        assertEquals(LayoutClass.TABLET, AdaptiveLayout.classFor(600f, enabled = true))
        assertEquals(LayoutClass.TABLET, AdaptiveLayout.classFor(834f, enabled = true))
        assertEquals(LayoutClass.TABLET_WIDE, AdaptiveLayout.classFor(840f, enabled = true))
        assertEquals(LayoutClass.TABLET_WIDE, AdaptiveLayout.classFor(1280f, enabled = true))
    }

    @Test
    fun switchedOnForTheRelease() {
        // Owner, 21 Dec 2026: the tablet layout ships in Android 1.0.62 / iOS 1.0.6.
        assertTrue(AdaptiveLayout.tabletEnabled)
    }

    @Test
    fun phonesOnTheirSideKeepThePhoneLayout() {
        // A phone on its side is wide but low: never the rail or two panes.
        assertEquals(LayoutClass.PHONE, AdaptiveLayout.classFor(800f, enabled = true, heightDp = 360f))
        assertEquals(LayoutClass.PHONE, AdaptiveLayout.classFor(915f, enabled = true, heightDp = 412f))
        // Tablets both ways, a foldable open, and iPad Split View at half width.
        assertEquals(LayoutClass.TABLET, AdaptiveLayout.classFor(800f, enabled = true, heightDp = 1280f))
        assertEquals(LayoutClass.TABLET_WIDE, AdaptiveLayout.classFor(1280f, enabled = true, heightDp = 800f))
        assertEquals(LayoutClass.TABLET, AdaptiveLayout.classFor(673f, enabled = true, heightDp = 841f))
        assertEquals(LayoutClass.TABLET, AdaptiveLayout.classFor(678f, enabled = true, heightDp = 1024f))
        // iPad Slide Over: phone-sized.
        assertEquals(LayoutClass.PHONE, AdaptiveLayout.classFor(320f, enabled = true, heightDp = 1024f))
    }

    @Test
    fun twoPanesOnlyOnWideTablets() {
        assertFalse(LayoutClass.PHONE.hasTwoPanes)
        assertFalse(LayoutClass.TABLET.hasTwoPanes)
        assertTrue(LayoutClass.TABLET_WIDE.hasTwoPanes)
        assertTrue(LayoutClass.TABLET.isTablet)
    }

    @Test
    fun cardColumns() {
        assertEquals(1, AdaptiveLayout.cardColumns(390f, LayoutClass.PHONE))
        assertEquals(2, AdaptiveLayout.cardColumns(600f, LayoutClass.TABLET))
        assertEquals(2, AdaptiveLayout.cardColumns(800f, LayoutClass.TABLET))
        assertEquals(3, AdaptiveLayout.cardColumns(1194f, LayoutClass.TABLET_WIDE))
        assertEquals(3, AdaptiveLayout.cardColumns(1600f, LayoutClass.TABLET_WIDE))
    }
}
