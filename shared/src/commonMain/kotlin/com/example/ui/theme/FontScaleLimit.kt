package com.example.ui.theme

/** The largest text size the app follows (owner's choice: Android's "Large" step), on both phones; see Android's `FontScaleCap`. */
const val LARGEST_FONT_SCALE = 1.15f

/** The phone's text size [scale], limited to [LARGEST_FONT_SCALE]; smaller sizes stay as they are. */
fun limitedFontScale(scale: Float): Float = scale.coerceAtMost(LARGEST_FONT_SCALE)
