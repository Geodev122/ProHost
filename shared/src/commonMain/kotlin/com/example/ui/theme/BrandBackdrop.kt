package com.example.ui.theme

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import com.example.ui.util.AppImage
import com.example.ui.util.appPainter

/**
 * The ProHost backdrop: a pre-blurred practice room (`auth_background.webp`, made by scripts/marketing/blur_background.py)
 * under a surface scrim — light at the top so the room shows, near-opaque where fields and buttons sit — so text keeps its
 * contrast in light and dark themes. Behind every sign-in / sign-up step since 1.0.46; owner, 21 Dec 2026: the same photo
 * from launch to sign-in, so the loading screen draws it too and the iOS launch screen shows a baked copy (`LaunchPhoto`,
 * scripts/ios/make_launch_photo.py). Change the scrim here and re-run that script together.
 */
@Composable
fun BrandBackdrop(modifier: Modifier = Modifier) {
    Box(modifier = modifier.fillMaxSize()) {
        Image(
            painter = appPainter(AppImage.AUTH_BACKGROUND),
            contentDescription = null,
            contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize()
        )
        Box(modifier = Modifier.fillMaxSize().background(brandScrim(MaterialTheme.colorScheme.surface)))
    }
}

/** The scrim over the backdrop photo (alpha 0.55 at the top, 0.78 at 35 %, 0.92 at the bottom). */
fun brandScrim(surface: Color): Brush = Brush.verticalGradient(
    0f to surface.copy(alpha = 0.55f),
    0.35f to surface.copy(alpha = 0.78f),
    1f to surface.copy(alpha = 0.92f)
)
