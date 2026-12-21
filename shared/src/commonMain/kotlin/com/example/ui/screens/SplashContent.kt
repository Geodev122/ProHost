package com.example.ui.screens

import androidx.compose.animation.core.animate
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.unit.dp
import com.example.ui.theme.proColors
import com.example.ui.util.AppImage
import com.example.ui.util.appPainter
import kotlinx.coroutines.delay

/**
 * The app's own first screen, shared by Android and iOS: the ProHost lockup with a small spinner on the launch background
 * (owner, 21 Dec 2026: one background from launch to the sign-in pages, no blurred photo). The background is
 * `MaterialTheme.proColors.launchBackground`, the colour the system launch screen shows before it, with the same lockup the
 * welcome page shows, so launch → loading → sign-in keeps one background.
 */
@Composable
fun SplashContent(
    contentDescription: String,
    onSplashCompleted: () -> Unit
) {
    var contentAlpha by remember { mutableFloatStateOf(0f) }

    LaunchedEffect(Unit) {
        animate(
            initialValue = 0f,
            targetValue = 1f,
            animationSpec = tween(400)
        ) { value, _ ->
            contentAlpha = value
        }
        // Minimum time this screen stays up (after the 400 ms fade), so it never flashes by when auth/profile state resolves
        // instantly — not a proxy for real loading progress, which is why the spinner below is indeterminate.
        delay(300)
        onSplashCompleted()
    }

    Box(modifier = Modifier.fillMaxSize().background(MaterialTheme.proColors.launchBackground)) {
        Image(
            painter = appPainter(AppImage.LOGIN_LOCKUP),
            contentDescription = contentDescription,
            contentScale = ContentScale.Fit,
            modifier = Modifier.align(Alignment.Center).size(width = 220.dp, height = 144.dp)
        )

        CircularProgressIndicator(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .padding(bottom = 56.dp)
                .size(28.dp)
                .alpha(contentAlpha),
            color = MaterialTheme.colorScheme.primary,
            trackColor = Color.White.copy(alpha = 0.35f),
            strokeWidth = 3.dp
        )
    }
}
