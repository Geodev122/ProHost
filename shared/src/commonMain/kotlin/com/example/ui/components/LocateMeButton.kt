package com.example.ui.components

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.Dp

/**
 * The map's round "Locate me" control (Explore map and the host's pin picker).
 *
 * Android 17+ (API 37): Google Play requires one-time precise location to come through the system location button, so the
 * Android actual shows Jetpack's View `LocationButton` (icon only, our colours; at least 48 dp, the system's minimum) and calls
 * [onLocate] once the person has chosen. Everywhere else (Android 16 and lower, iPhone, web) and while [busy] it draws [fallback], today's button, unchanged.
 * [fallback] receives [modifier] so its layout stays exactly as before.
 */
@Composable
expect fun LocateMeButton(
    onLocate: () -> Unit,
    busy: Boolean,
    containerColor: Color,
    contentColor: Color,
    diameter: Dp,
    modifier: Modifier,
    fallback: @Composable (Modifier) -> Unit,
)
