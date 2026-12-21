package com.example.ui.util

/**
 * Tablet layout (owner, 19 Dec 2026: "the app should look different on tablets, because their screens are bigger"; every screen,
 * reviewed before release). The class comes from the window's width, once its short side is at least 600 dp (Android's
 * smallest-width rule): phones keep the phone layout unchanged, held upright or on their side.
 * - [LayoutClass.PHONE]: narrower or lower than 600 dp (every phone, also on its side), or while [AdaptiveLayout.tabletEnabled] is off.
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
     * On since Android 1.0.62 / iOS 1.0.6 (owner, 21 Dec 2026: every screen has its tablet layout and he reviewed it). The render
     * test still sets it per render (tablet variants on, phone variants off).
     */
    var tabletEnabled: Boolean = true

    /**
     * [heightDp]: the window's height. A phone on its side is wide but low (e.g. 800 x 360 dp), so it stays [LayoutClass.PHONE];
     * a tablet is at least 600 dp both ways.
     */
    fun classFor(widthDp: Float, enabled: Boolean = tabletEnabled, heightDp: Float = Float.POSITIVE_INFINITY): LayoutClass = when {
        !enabled || widthDp < TABLET_MIN_WIDTH_DP || heightDp < TABLET_MIN_WIDTH_DP -> LayoutClass.PHONE
        widthDp < WIDE_MIN_WIDTH_DP -> LayoutClass.TABLET
        else -> LayoutClass.TABLET_WIDE
    }

    /** Side gutter that centres a column of at most [maxWidthDp] in a container [containerWidthDp] wide; 0 when it already fits. */
    fun readingGutter(maxWidthDp: Float, containerWidthDp: Float): Float = ((containerWidthDp - maxWidthDp) / 2f).coerceAtLeast(0f)

    /** Columns for a grid of cards (Explore, Saved, My Listings): 1 on phones, then one more per ~360 dp, at most 3. */
    fun cardColumns(widthDp: Float, layoutClass: LayoutClass): Int =
        if (!layoutClass.isTablet) 1 else (widthDp / 360f).toInt().coerceIn(2, 3)
}
