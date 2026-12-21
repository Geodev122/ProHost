package com.example.ui.screens

import com.example.R
import androidx.compose.ui.res.stringResource
import androidx.compose.runtime.*

/**
 * This is the app's OWN first screen — distinct from the OS-level SplashScreen API (API 31+, themes.xml's
 * windowSplashScreenBackground) that briefly shows before this Composable ever runs. That system splash only supports a
 * solid colour with the icon (an Android 12+ platform limit), so it stays `splash_background`; this screen then shows the
 * shared BrandBackdrop (the sign-in pages' blurred room) with the ProHost lockup and a spinner (owner, 21 Dec 2026: the same
 * photo from launch to sign-in). This single screen carries the loading state for however long onSplashCompleted takes.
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
