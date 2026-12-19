package com.example.ui.util

/**
 * Tablet layout (owner, 19 Dec 2026: "the app should look different on tablets, because their screens are bigger"; every screen,
 * reviewed before release). The class comes from the window's width only; phones (< 600 dp) keep the phone layout unchanged.
 * - [LayoutClass.PHONE]: below 600 dp, or while [AdaptiveLayout.tabletEnabled] is off.
 * - [LayoutClass.TABLET]: 600–839 dp (a tablet held upright, a foldable open): side rail, wider grids, centred reading width.
 * - [LayoutClass.TABLET_WIDE]: 840 dp and wider (a tablet on its side): the same plus two panes side by side.
 * Screens read it from `LocalLayoutClass` (ui/components/AdaptiveLayoutLocals.kt), provided once by the shell.
 */
enum class LayoutClass { PHONE, TABLET, TABLET_WIDE }

val LayoutClass.isTablet: Boolean get() = this != LayoutClass.PHONE
val LayoutClass.hasTwoPanes: Boolean get() = this == LayoutClass.TABLET_WIDE

object AdaptiveLayout {
    const val TABLET_MIN_WIDTH_DP = 600
    const val WIDE_MIN_WIDTH_DP = 840

    /** Readable width of a single column of text and forms on a tablet. */
    const val READING_MAX_WIDTH_DP = 720

    /** Narrower column for short forms (sign-in, registration, WhatsApp number). */
    const val FORM_MAX_WIDTH_DP = 560

    /**
     * Off until every screen has its tablet layout and the owner has reviewed it (nothing ships half done). The render test
     * switches it on for its tablet variants.
     */
    var tabletEnabled: Boolean = false

    fun classFor(widthDp: Float, enabled: Boolean = tabletEnabled): LayoutClass = when {
        !enabled || widthDp < TABLET_MIN_WIDTH_DP -> LayoutClass.PHONE
        widthDp < WIDE_MIN_WIDTH_DP -> LayoutClass.TABLET
        else -> LayoutClass.TABLET_WIDE
    }

    /** Side gutter that centres a column of at most [maxWidthDp] in a container [containerWidthDp] wide; 0 when it already fits. */
    fun readingGutter(maxWidthDp: Float, containerWidthDp: Float): Float = ((containerWidthDp - maxWidthDp) / 2f).coerceAtLeast(0f)

    /** Columns for a grid of cards (Explore, Saved, My Listings): 1 on phones, then one more per ~360 dp, at most 3. */
    fun cardColumns(widthDp: Float, layoutClass: LayoutClass): Int =
        if (!layoutClass.isTablet) 1 else (widthDp / 360f).toInt().coerceIn(2, 3)
}
