package com.example.ui.theme

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.layout.findRootCoordinates
import androidx.compose.ui.layout.onGloballyPositioned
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
 * [BrandBackdrop] as a background modifier (every in-app page, through [proHostScreenBackground]; owner, 21 Dec 2026). The
 * photo and scrim are laid out over the whole window, not this element: each element draws its own part of that one window
 * backdrop, so a page nested in the app shell (or a shell and its page) meet without a seam. Clipped to the element, so its
 * content is never clipped. Until the first layout pass it draws over its own bounds.
 */
@Composable
fun Modifier.brandBackdropBackground(): Modifier {
    val painter = appPainter(AppImage.AUTH_BACKGROUND)
    val scrim = brandScrim(MaterialTheme.colorScheme.surface)
    // The window's rectangle in this element's own coordinates; written after layout and read only while drawing.
    var window by remember { mutableStateOf<Rect?>(null) }
    return this
        .onGloballyPositioned { coordinates ->
            val root = coordinates.findRootCoordinates()
            val origin = root.localPositionOf(coordinates, Offset.Zero)
            val rect = Rect(-origin.x, -origin.y, root.size.width - origin.x, root.size.height - origin.y)
            if (rect != window) window = rect
        }
        .drawBehind {
            val area = window ?: Rect(Offset.Zero, size)
            if (area.width <= 0f || area.height <= 0f) return@drawBehind
            clipRect {
                translate(area.left, area.top) {
                    val src = painter.intrinsicSize
                    if (src.isSpecified && src.width > 0f && src.height > 0f) {
                        val scale = ContentScale.Crop.computeScaleFactor(src, area.size)
                        val drawn = Size(src.width * scale.scaleX, src.height * scale.scaleY)
                        translate((area.width - drawn.width) / 2f, (area.height - drawn.height) / 2f) {
                            with(painter) { draw(drawn) }
                        }
                    }
                    drawRect(brush = scrim, size = area.size)
                }
            }
        }
}
