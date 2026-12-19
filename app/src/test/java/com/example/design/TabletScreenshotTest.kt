package com.example.design

import org.junit.runner.RunWith
import org.robolectric.ParameterizedRobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Tablet renders of every screen, sheet and dialog (owner, 19 Dec 2026: every page opens in the tablet layout, and he sees a tablet
 * render of each before a release). Same screens, data and taps as [DesignScreenshotTest], on an 11-inch tablet upright
 * (834 × 1194 dp: the tablet layout, one pane) in English and Arabic, with the tablet layout switched on for the render only.
 * Rendered only with -PdesignTablet=true (workflow "Design Screenshots", input `tablet`); the phone Parity Gate never runs them.
 */
@RunWith(ParameterizedRobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w834dp-h1194dp-xhdpi", sdk = [34])
class TabletScreenshotTest(screen: String, variant: String) : DesignScreenshotTest(screen, variant) {
    companion object {
        @JvmStatic
        @ParameterizedRobolectricTestRunner.Parameters(name = "{0}_{1}")
        fun params(): List<Array<Any>> = DesignScreenshotTest.tabletParams(listOf(DesignScreenshotTest.TABLET, DesignScreenshotTest.TABLET_AR))
    }
}

/** The same tablet on its side (1194 × 834 dp): the wide tablet layout, two panes where a page has them. */
@RunWith(ParameterizedRobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w1194dp-h834dp-xhdpi", sdk = [34])
class TabletLandscapeScreenshotTest(screen: String, variant: String) : DesignScreenshotTest(screen, variant) {
    companion object {
        @JvmStatic
        @ParameterizedRobolectricTestRunner.Parameters(name = "{0}_{1}")
        fun params(): List<Array<Any>> = DesignScreenshotTest.tabletParams(listOf(DesignScreenshotTest.TABLET_WIDE))
    }
}
