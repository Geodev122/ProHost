package com.example.ui.components

import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import com.example.ui.util.AdaptiveLayout
import com.example.ui.util.LayoutClass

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
            LocalLayoutClass provides AdaptiveLayout.classFor(width),
            LocalWindowWidthDp provides width
        ) { content() }
    }
}
