package com.example.ui.map

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalance
import androidx.compose.material.icons.filled.Apartment
import androidx.compose.material.icons.filled.Biotech
import androidx.compose.material.icons.filled.Business
import androidx.compose.material.icons.filled.Category
import androidx.compose.material.icons.filled.Celebration
import androidx.compose.material.icons.filled.DeviceHub
import androidx.compose.material.icons.filled.FitnessCenter
import androidx.compose.material.icons.filled.Gavel
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Hotel
import androidx.compose.material.icons.filled.LocalHospital
import androidx.compose.material.icons.filled.MeetingRoom
import androidx.compose.material.icons.filled.Psychology
import androidx.compose.material.icons.filled.School
import androidx.compose.material.icons.filled.Spa
import androidx.compose.material.icons.filled.SportsSoccer
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material.icons.filled.Videocam
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Canvas
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.CanvasDrawScope
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.graphics.vector.VectorGroup
import androidx.compose.ui.graphics.vector.VectorPath
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.sp
import kotlin.math.ceil

/**
 * Draws the map markers of design F "Rooms ring" (owner, 30 Nov 2026) once, for every platform: Android turns the bitmap into a
 * Google Maps `BitmapDescriptor`, iOS into a `UIImage` for its `GMSMarker`. Sizes are in dp and scaled by the screen [density].
 */
object MarkerArt {
    private val WHITE = Color.White
    private val INK = Color(0xFF1B242F)
    private val BRAND = Color(0xFF2B5A8C)
    private val SHADOW = Color(0xFF000000)

    private const val PAD_DP = 3f
    private const val BORDER_DP = 2f
    private const val POINTER_W_DP = 10f
    private const val POINTER_H_DP = 7f
    private const val MAX_LABEL = 99

    /** A round marker whose pointer tip is the bottom-centre pixel (anchor 0.5 / 1.0). */
    fun pin(icon: MapIcon.Pin, density: Float): ImageBitmap {
        val d = density
        val ringD = (if (icon.selected) 46f else 36f) * d
        val thick = (if (icon.selected) 6f else 4f) * d
        val glyphPx = (if (icon.selected) 20f else 16f) * d
        val pad = PAD_DP * d
        val w = ceil(ringD + 2 * pad).toInt()
        val h = ceil(pad + ringD + POINTER_H_DP * d).toInt()
        return render(w, h, d) {
            val r = ringD / 2f
            val c = Offset(size.width / 2f, pad + r)
            softShadow(c, r, d)
            val half = POINTER_W_DP * d / 2f
            val pointer = Path().apply {
                moveTo(c.x - half, c.y + r - 3f * d)
                lineTo(c.x + half, c.y + r - 3f * d)
                lineTo(c.x, size.height)
                close()
            }
            drawPath(pointer, WHITE)
            drawCircle(WHITE, r, c)
            ring(icon.ring, c, r - BORDER_DP * d - thick / 2f, thick)
            drawCircle(WHITE, r - BORDER_DP * d - thick, c)
            glyph(markerGlyph(icon.glyph), c, glyphPx, Color(icon.typeArgb))
        }
    }

    /** A centred count bubble (anchor 0.5 / 0.5) that grows with its count. */
    fun cluster(icon: MapIcon.Cluster, density: Float, measurer: TextMeasurer): ImageBitmap {
        val d = density
        val count = icon.label
        val sideDp = when {
            count < 10 -> 44f
            count < 50 -> 50f
            else -> 56f
        }
        val side = sideDp * d
        val outline = if (icon.hasSelected) 3f * d else 0f
        val w = ceil(side + 2 * PAD_DP * d + 2 * outline).toInt()
        return render(w, w, d) {
            val r = side / 2f
            val c = Offset(size.width / 2f, size.height / 2f)
            softShadow(c, r + outline, d)
            if (icon.hasSelected) drawCircle(BRAND, r + outline, c)
            drawCircle(WHITE, r, c)
            val thick = 6f * d
            ring(icon.ring, c, r - BORDER_DP * d - thick / 2f, thick)
            drawCircle(WHITE, r - BORDER_DP * d - thick, c)
            val text = if (count > MAX_LABEL) "$MAX_LABEL+" else count.toString()
            val fontSize = when {
                sideDp >= 56f -> 15
                sideDp >= 50f -> 14
                else -> 13
            }
            val layout = measurer.measure(text, style = TextStyle(color = INK, fontSize = fontSize.sp, fontWeight = FontWeight.ExtraBold))
            drawText(layout, topLeft = Offset(c.x - layout.size.width / 2f, c.y - layout.size.height / 2f))
        }
    }

    private inline fun render(w: Int, h: Int, density: Float, crossinline block: DrawScope.() -> Unit): ImageBitmap {
        val bitmap = ImageBitmap(w, h)
        CanvasDrawScope().draw(Density(density), LayoutDirection.Ltr, Canvas(bitmap), Size(w.toFloat(), h.toFloat())) { block() }
        return bitmap
    }

    private fun DrawScope.softShadow(c: Offset, r: Float, d: Float) {
        drawCircle(SHADOW.copy(alpha = 0.08f), r + 1.5f * d, Offset(c.x, c.y + 1.5f * d))
        drawCircle(SHADOW.copy(alpha = 0.12f), r + 0.5f * d, Offset(c.x, c.y + 1f * d))
    }

    /** The ring as arcs from 12 o'clock, one per run of equal colours; an empty list draws brand blue. */
    private fun DrawScope.ring(colors: List<Int>, c: Offset, radius: Float, thick: Float) {
        val runs = mutableListOf<Pair<Int, Int>>()
        for (col in colors) {
            if (runs.isNotEmpty() && runs.last().first == col) runs[runs.lastIndex] = col to runs.last().second + 1 else runs += col to 1
        }
        if (runs.size <= 1) {
            drawCircle(runs.firstOrNull()?.let { Color(it.first) } ?: BRAND, radius, c, style = Stroke(thick))
            return
        }
        val unit = 360f / colors.size
        val topLeft = Offset(c.x - radius, c.y - radius)
        val box = Size(radius * 2, radius * 2)
        var start = -90f
        runs.forEachIndexed { i, (col, n) ->
            val sweep = unit * n
            // A hair of overlap hides the anti-aliasing seam between neighbouring arcs.
            drawArc(Color(col), start, if (i < runs.lastIndex) sweep + 0.6f else sweep, useCenter = false, topLeft = topLeft, size = box, style = Stroke(thick))
            start += sweep
        }
    }

    private fun DrawScope.glyph(vector: ImageVector, c: Offset, px: Float, color: Color) {
        val s = px / vector.viewportWidth
        translate(c.x - px / 2f, c.y - px / 2f) {
            scale(s, s, pivot = Offset.Zero) { drawGroup(vector.root, color) }
        }
    }

    private fun DrawScope.drawGroup(group: VectorGroup, color: Color) {
        for (i in 0 until group.size) {
            when (val node = group[i]) {
                is VectorPath -> drawPath(PathParser().addPathNodes(node.pathData).toPath().apply { fillType = node.pathFillType }, color)
                is VectorGroup -> drawGroup(node, color)
            }
        }
    }
}

/** The Material icon for a schema icon name (the default space types' icons); anything else shows "Category". */
fun markerGlyph(name: String): ImageVector = when (name) {
    "Apartment" -> Icons.Filled.Apartment
    "Business" -> Icons.Filled.Business
    "LocalHospital" -> Icons.Filled.LocalHospital
    "Groups" -> Icons.Filled.Groups
    "MeetingRoom" -> Icons.Filled.MeetingRoom
    "Psychology" -> Icons.Filled.Psychology
    "Hotel" -> Icons.Filled.Hotel
    "School" -> Icons.Filled.School
    "AccountBalance" -> Icons.Filled.AccountBalance
    "Celebration" -> Icons.Filled.Celebration
    "SportsSoccer" -> Icons.Filled.SportsSoccer
    "Spa" -> Icons.Filled.Spa
    "Biotech" -> Icons.Filled.Biotech
    "Gavel" -> Icons.Filled.Gavel
    "Hub" -> Icons.Filled.DeviceHub
    "Storefront" -> Icons.Filled.Storefront
    "FitnessCenter" -> Icons.Filled.FitnessCenter
    "Videocam" -> Icons.Filled.Videocam
    else -> Icons.Filled.Category
}
