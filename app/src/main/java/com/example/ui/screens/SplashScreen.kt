package com.example.ui.screens

import com.example.R
import androidx.compose.ui.res.stringResource
import androidx.compose.runtime.*

/**
 * This is the app's OWN first screen — distinct from the OS-level SplashScreen API (API 31+, themes.xml's
 * windowSplashScreenBackground) that briefly shows before this Composable ever runs. That system splash only supports a
 * solid colour, so this screen uses the same one (`splash_background` = shared `ProHostColors.launchBackground`, dark
 * from values-night) with the ProHost lockup and a spinner, and the sign-in pages keep it too (owner, 21 Dec 2026: one
 * background from launch to sign-in). This single screen carries the loading state for however long onSplashCompleted
 * takes to fire.
 */
@Composable
fun SplashScreen(
    onSplashCompleted: () -> Unit,
    onError: (() -> Unit)? = null
) {
    SplashContent(
        contentDescription = stringResource(R.string.prohost),
        onSplashCompleted = onSplashCompleted
    )
}
