package com.example.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color

/**
 * Semantic colors that Material 3's ColorScheme has no slot for (success, warning, info,
 * locked) plus the brand-orange "action" and the neutral shimmer pair. Resolved per
 * theme in [ProHostTheme], so shared components read `MaterialTheme.proColors.success`
 * instead of a fixed brand constant that would stay light-mode-tuned in dark mode.
 *
 * `brandHeader*` is the drawer/hero gradient: always a dark-enough field for `onBrandHeader`
 * (white on #1A4BB8 = 7.66:1 in light; #F0F4FC on #1B2D52 = 12.3:1 in dark).
 * `header{Success,Warning,Error}` are light tints for status text drawn ON that field
 * (>= 4.98:1 on the lightest part of the gradient).
 *
 * Every `on*` pair here is contrast-checked for body text (>= 4.5:1) in its own theme.
 */
@Immutable
data class ProHostColors(
    val success: Color,
    val onSuccess: Color,
    val successContainer: Color,
    val onSuccessContainer: Color,
    val warning: Color,
    val onWarning: Color,
    val warningContainer: Color,
    val onWarningContainer: Color,
    val info: Color,
    val onInfo: Color,
    val infoContainer: Color,
    val onInfoContainer: Color,
    val locked: Color,
    val onLocked: Color,
    val shimmerBase: Color,
    val shimmerHighlight: Color,
    val brandHeaderStart: Color,
    val brandHeaderEnd: Color,
    val onBrandHeader: Color,
    val headerSuccess: Color,
    val headerWarning: Color,
    val headerError: Color,
    val isDark: Boolean
)

val LightProHostColors = ProHostColors(
    success = StatusSuccessStrong,
    onSuccess = PureWhite,
    successContainer = StatusSuccessContainer,
    onSuccessContainer = StatusOnSuccessContainer,
    warning = StatusWarningStrong,
    onWarning = PureWhite,
    warningContainer = StatusWarningContainer,
    onWarningContainer = StatusOnWarningContainer,
    info = SteelBlue,
    onInfo = PureWhite,
    infoContainer = StatusInfoContainer,
    onInfoContainer = StatusOnInfoContainer,
    locked = OxfordBlue,
    onLocked = PureWhite,
    shimmerBase = LightGray,
    shimmerHighlight = PureWhite.copy(alpha = 0.90f),
    brandHeaderStart = OxfordBlue,
    brandHeaderEnd = SteelBlue,
    onBrandHeader = PureWhite,
    headerSuccess = Color(0xFFA8EEC4),
    headerWarning = Color(0xFFFFD9A0),
    headerError = Color(0xFFFFC2B8),
    isDark = false
)

val DarkProHostColors = ProHostColors(
    success = StatusSuccessDarkMode,
    onSuccess = Color(0xFF0B2A17),
    successContainer = Color(0xFF1A3824),
    onSuccessContainer = Color(0xFFA3E8B8),
    warning = StatusWarningDarkMode,
    onWarning = Color(0xFF3A2000),
    warningContainer = Color(0xFF3F2A0E),
    onWarningContainer = Color(0xFFFFDDB3),
    info = StatusInfoDarkMode,
    onInfo = Color(0xFF0E2236),
    infoContainer = BlueDarkModeContainer,
    onInfoContainer = Color(0xFFD3E3F5),
    locked = DarkOutline,
    onLocked = DarkOnSurface,
    shimmerBase = DarkSurfaceVariant,
    shimmerHighlight = DarkOutline,
    brandHeaderStart = BlueDarkModeContainer,
    brandHeaderEnd = DarkSurfaceVariant,
    onBrandHeader = DarkOnSurface,
    headerSuccess = Color(0xFFA8EEC4),
    headerWarning = Color(0xFFFFD9A0),
    headerError = Color(0xFFFFC2B8),
    isDark = true
)

/**
 * Behind the "Ready to book / host" card and every bottom sheet (owner, 1 Jan 2027: not the grey-blue, not the cream). Plain white in
 * light mode until he picks one of the five looks; dark mode keeps [dark].
 */
@Composable
@ReadOnlyComposable
fun panelContainer(dark: Color): Color = if (LocalProHostColors.current.isDark) dark else when (PanelLook.option) {
    2 -> Color(0xFFF2F3F4)
    5 -> Color(0xFFF0F7F3)
    else -> PureWhite
}

/** Pictures only: which of the five looks is drawn. */
object PanelLook {
    var option: Int = 1
    val Navy = Color(0xFF1F3B60)
    val border: Color get() = when (option) {
        1 -> Navy
        2 -> Color(0xFFD5D8DB)
        5 -> Color(0xFFCFE2D7)
        else -> Color(0xFFDDE1E6)
    }
}

/** The mint green "Make money by referring" card (owner, 1 Jan 2027: design 3 of five). Every text pair is at least 4.5:1. */
@Immutable
data class MintCardColors(
    val container: Color, val border: Color, val title: Color, val tile: Color, val onTile: Color, val button: Color, val onButton: Color
)

private val LightMintCard = MintCardColors(
    container = Color(0xFFDCEFE4), border = Color(0xFFBBDDC9), title = Color(0xFF143A26), tile = Color(0xFFC6E3D2), onTile = Color(0xFF2B5A41),
    button = Color(0xFF236B47), onButton = PureWhite
)
private val DarkMintCard = MintCardColors(
    container = Color(0xFF17301F), border = Color(0xFF2B5A41), title = Color(0xFFDCEFE4), tile = Color(0xFF214A33), onTile = Color(0xFFC6E3D2),
    button = Color(0xFF8FD3AC), onButton = Color(0xFF0B2A17)
)

@Composable
@ReadOnlyComposable
fun mintCardColors(): MintCardColors = if (LocalProHostColors.current.isDark) DarkMintCard else LightMintCard

val LocalProHostColors = staticCompositionLocalOf { LightProHostColors }

/** Theme-resolved extended palette: `MaterialTheme.proColors.success`. */
val MaterialTheme.proColors: ProHostColors
    @Composable
    @ReadOnlyComposable
    get() = LocalProHostColors.current
