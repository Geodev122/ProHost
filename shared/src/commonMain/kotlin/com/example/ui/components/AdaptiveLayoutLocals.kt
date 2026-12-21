package com.example.ui.components

import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.SemanticsPropertyKey
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.ui.util.AdaptiveLayout
import com.example.ui.util.LayoutClass
import com.example.ui.util.isTablet

/** The window's layout class (phone / tablet / wide tablet), provided once by the app root ([ProvideLayoutClass]). */
val LocalLayoutClass = staticCompositionLocalOf { LayoutClass.PHONE }

/** The window's width in dp, next to [LocalLayoutClass] (grids size their columns from it). 0 when not measured (phones). */
val LocalWindowWidthDp = staticCompositionLocalOf { 0f }

/**
 * Measures the window and provides [LocalLayoutClass] / [LocalWindowWidthDp] to [content]. While the tablet layout is switched off
 * ([AdaptiveLayout.tabletEnabled]) it adds nothing at all, so phones render exactly as before.
 */
@Composable
fun ProvideLayoutClass(content: @Composable () -> Unit) {
    if (!AdaptiveLayout.tabletEnabled) {
        content()
        return
    }
    BoxWithConstraints(Modifier.fillMaxSize()) {
        val width = maxWidth.value
        CompositionLocalProvider(
            LocalLayoutClass provides AdaptiveLayout.classFor(width, heightDp = maxHeight.value),
            LocalWindowWidthDp provides width
        ) { content() }
    }
}

/**
 * Marks the node that carries a page's tablet layout, with its kind ("reading", "grid", "two_panes"). Set only on tablets; the
 * tablet render test (TabletScreenshotTest) reports every page that has none, so no page is left in its phone layout.
 */
val TabletLayoutKey = SemanticsPropertyKey<String>("TabletLayout")

/** Marks this node as a page's tablet layout of [kind] (see [TabletLayoutKey]); nothing on phones. */
@Composable
fun Modifier.tabletLayout(kind: String): Modifier =
    if (!LocalLayoutClass.current.isTablet) this else this.semantics { this[TabletLayoutKey] = kind }

/**
 * Tablets: centres this content at [maxWidth]. Put it after `verticalScroll`, so the page still scrolls from anywhere on the screen
 * while its text and fields keep a readable width. Phones: nothing at all.
 */
@Composable
fun Modifier.readingWidth(maxWidth: Dp = AdaptiveLayout.READING_MAX_WIDTH_DP.dp): Modifier =
    if (!LocalLayoutClass.current.isTablet) this
    else this.fillMaxWidth()
        .wrapContentWidth(Alignment.CenterHorizontally)
        .widthIn(max = maxWidth)
        .semantics { this[TabletLayoutKey] = "reading" }

/**
 * Gives [content] the side gutter that centres a full-width list's items at [maxWidth] on tablets (the list itself stays full width,
 * so it scrolls from anywhere). Phones get 0 and no extra layout. [modifier] goes on the measuring box (e.g. `weight(1f)`).
 */
@Composable
fun WithReadingGutter(
    modifier: Modifier = Modifier,
    maxWidth: Dp = AdaptiveLayout.READING_MAX_WIDTH_DP.dp,
    content: @Composable (gutter: Dp) -> Unit
) {
    if (!LocalLayoutClass.current.isTablet) {
        content(0.dp)
        return
    }
    BoxWithConstraints(modifier.semantics { this[TabletLayoutKey] = "reading" }) {
        content(AdaptiveLayout.readingGutter(maxWidth.value, this.maxWidth.value).dp)
    }
}

/**
 * Gives [content] the number of card columns for the width it has: 1 on phones (no extra layout), 2–3 on tablets
 * ([AdaptiveLayout.cardColumns]).
 */
@Composable
fun WithCardColumns(
    modifier: Modifier = Modifier,
    content: @Composable (columns: Int) -> Unit
) {
    val layoutClass = LocalLayoutClass.current
    if (!layoutClass.isTablet) {
        content(1)
        return
    }
    BoxWithConstraints(modifier.semantics { this[TabletLayoutKey] = "grid" }) {
        content(AdaptiveLayout.cardColumns(this.maxWidth.value, layoutClass))
    }
}

/**
 * Tablets: caps a floating dialog's width at [maxWidth] (put it before `fillMaxWidth(fraction)`, so the fraction applies within the
 * cap). Phones: nothing at all.
 */
@Composable
fun Modifier.tabletMaxWidth(maxWidth: Dp = AdaptiveLayout.FORM_MAX_WIDTH_DP.dp): Modifier =
    if (!LocalLayoutClass.current.isTablet) this else this.widthIn(max = maxWidth).semantics { this[TabletLayoutKey] = "dialog" }
