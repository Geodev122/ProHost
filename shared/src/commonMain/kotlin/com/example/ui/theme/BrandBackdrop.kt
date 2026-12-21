package com.example.ui.theme

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.geometry.isSpecified
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.drawscope.translate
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

/**
 * TRIAL (owner, 21 Dec 2026: «بقلب الاب كمان… اعطيني شوف تيست»): every in-app screen on the same blurred room, through
 * [proHostScreenBackground]. On its own branch for him to see; he then chooses in-app too, or only launch → loading → sign-in.
 * false = the app's usual page gradient (and dot texture in light theme).
 */
const val IN_APP_BRAND_BACKDROP = true

/**
 * [BrandBackdrop] as a background modifier for a screen's root: the photo cropped to fill (clipped to the screen, so the
 * content itself is not clipped) under the same scrim.
 */
@Composable
fun Modifier.brandBackdropBackground(): Modifier {
    val painter = appPainter(AppImage.AUTH_BACKGROUND)
    val scrim = brandScrim(MaterialTheme.colorScheme.surface)
    return this.drawBehind {
        val src = painter.intrinsicSize
        if (src.isSpecified && src.width > 0f && src.height > 0f && size.width > 0f && size.height > 0f) {
            val scale = ContentScale.Crop.computeScaleFactor(src, size)
            val drawn = Size(src.width * scale.scaleX, src.height * scale.scaleY)
            clipRect {
                translate((size.width - drawn.width) / 2f, (size.height - drawn.height) / 2f) {
                    with(painter) { draw(drawn) }
                }
            }
        }
        drawRect(scrim)
    }
}
