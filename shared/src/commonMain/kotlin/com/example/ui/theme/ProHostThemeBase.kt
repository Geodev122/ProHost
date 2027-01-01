package com.example.ui.theme

import androidx.compose.foundation.background
import androidx.compose.ui.Modifier
import androidx.compose.material3.Typography
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.graphics.Color

/**
 * Official ProHost Material 3 Light ColorScheme
 * Primary: Steel Blue (#2B5A8C) - navigation, focus, links, key actions (dark mode #93B8E0)
 * Secondary: Carnation Orange, action shade (#D2432F) - CTAs, highlights (white text 4.58:1)
 * Tertiary: success green (#2E7D4F, white text 5.05:1); Fresh Green (#4CAF72) for fills and icons
 * Surface: Pure White (#FFFFFF) / Light Gray (#E2E4E8)
 * OnSurface / Text: Cool Gray (#283544)
 */
private val LightColorScheme = lightColorScheme(
    primary = SteelBlue,
    onPrimary = PureWhite,
    primaryContainer = StatusInfoContainer,
    onPrimaryContainer = StatusOnInfoContainer,
    inversePrimary = BlueDarkMode,

    secondary = CarnationOrangeAction,
    onSecondary = PureWhite,
    secondaryContainer = CarnationOrangeContainer,
    onSecondaryContainer = CarnationOrangeDark,

    // FreshGreen with white text was 2.6:1; the strong shade passes (5.05:1). FreshGreen stays for fills/icons.
    tertiary = StatusSuccessStrong,
    onTertiary = PureWhite,
    tertiaryContainer = StatusSuccessContainer,
    onTertiaryContainer = StatusOnSuccessContainer,

    background = BackgroundLight,
    onBackground = CoolGrayDark,

    surface = SurfaceLight,
    onSurface = CoolGrayDark,
    surfaceVariant = SurfaceVariantLight,
    onSurfaceVariant = SecondaryTextLight,
    surfaceTint = SteelBlue,
    // Surface ladder tinted toward Steel Blue. Without these Material fell back to its own lavender
    // defaults in menus, date pickers, sheets and chips.
    surfaceContainerLowest = Color(0xFFFFFFFF),
    surfaceContainerLow = Color(0xFFF6F8FB),
    surfaceContainer = Color(0xFFF0F3F8),
    // White: what pop-ups, date pickers and the plan choice stand on (owner, 1 Jan 2027: no grey-blue, look 4).
    surfaceContainerHigh = Color(0xFFFFFFFF),
    surfaceContainerHighest = Color(0xFFE3E8F0),
    surfaceBright = Color(0xFFFBFCFE),
    surfaceDim = Color(0xFFDCE2EB),
    inverseSurface = DarkSurface,
    inverseOnSurface = DarkOnSurface,

    outline = CardBorderLight,
    outlineVariant = OutlineVariantLight,

    error = CrimsonRed,
    onError = PureWhite,
    errorContainer = StatusErrorContainer,
    onErrorContainer = StatusOnErrorContainer,

    scrim = CoolGrayDark
)

/**
 * Official ProHost Material 3 Dark ColorScheme
 */
private val DarkColorScheme = darkColorScheme(
    primary = BlueDarkMode,
    onPrimary = Color(0xFF0E2236),
    primaryContainer = BlueDarkModeContainer,
    onPrimaryContainer = Color(0xFFD3E3F5),
    inversePrimary = SteelBlue,

    secondary = OrangeDarkMode,
    onSecondary = Color(0xFF3A0D06),
    secondaryContainer = OrangeDarkModeContainer,
    onSecondaryContainer = CarnationOrangeContainer,

    tertiary = FreshGreen,
    onTertiary = CoolGrayDark,
    tertiaryContainer = Color(0xFF1A3824),
    onTertiaryContainer = Color(0xFFA3E8B8),

    background = DarkBackground,
    onBackground = DarkOnSurface,

    surface = DarkSurface,
    onSurface = DarkOnSurface,
    surfaceVariant = DarkSurfaceVariant,
    onSurfaceVariant = SecondaryTextDark,
    surfaceTint = BlueDarkMode,
    surfaceContainerLowest = Color(0xFF0F1420),
    surfaceContainerLow = Color(0xFF171E2C),
    surfaceContainer = Color(0xFF1B2333),
    surfaceContainerHigh = Color(0xFF222B3D),
    surfaceContainerHighest = Color(0xFF2A3447),
    surfaceBright = Color(0xFF303B50),
    surfaceDim = Color(0xFF121824),
    inverseSurface = SurfaceLight,
    inverseOnSurface = CoolGrayDark,

    outline = DarkOutline,
    outlineVariant = DarkSurfaceVariant,

    error = Color(0xFFFF897A),
    onError = Color(0xFF680003),
    errorContainer = Color(0xFF8C1D18),
    onErrorContainer = Color(0xFFFFDAD6),

    scrim = Color.Black
)

// Opaque stops (tints composited over the dark background): translucent ones let a light window background show
// through at the top and bottom of dark pages.
private val PremiumDarkBackgroundGradient = Brush.verticalGradient(
    colors = listOf(
        DarkPrimaryContainer.copy(alpha = 0.35f).compositeOver(DarkBackground),
        DarkBackground,
        DarkSurfaceVariant.copy(alpha = 0.55f).compositeOver(DarkBackground)
    )
)

/**
 * Screen background gradient for the active theme. The light [PremiumBackgroundGradient]
 * alone left dark-theme text (light on light) unreadable.
 */
@Composable
fun premiumBackgroundBrush(): Brush =
    if (MaterialTheme.colorScheme.background.luminance() < 0.5f) PremiumDarkBackgroundGradient
    else PremiumBackgroundGradient

/**
 * Page background for every in-app screen (owner, 21 Dec 2026: «كل الان اب باك جراوند يكون مثلها»): the same blurred room
 * under the surface scrim as launch, loading and sign-in ([BrandBackdrop]), lined up with the whole window so a page nested
 * in the app shell shows exactly the same pixels as the shell behind it (no seam). It replaced the page gradient with the
 * faint dot texture.
 */
@Composable
fun Modifier.proHostScreenBackground(): Modifier = brandBackdropBackground()

/**
 * ProHost Brand Theme
 * Oxford Blue (#384152), Carnation Orange (#F25F4C), Fresh Green (#4CAF72),
 * Cool Gray (#283544), Light Gray (#E2E4E8), and White (#FFFFFF).
 *
 * Follows the device's system dark-mode setting by default via
 * isSystemInDarkTheme(); pass darkTheme explicitly to override (e.g. for a
 * future in-app theme toggle).
 */
@Composable
fun ProHostThemeBase(
    darkTheme: Boolean,
    typography: Typography,
    // Platform status/navigation bar appearance (Android: window insets controller); runs where the Android theme ran it.
    systemBars: @Composable (darkTheme: Boolean) -> Unit = {},
    content: @Composable () -> Unit
) {
    val colorScheme = if (darkTheme) DarkColorScheme else LightColorScheme

    systemBars(darkTheme)

    CompositionLocalProvider(
        LocalProHostColors provides if (darkTheme) DarkProHostColors else LightProHostColors
    ) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = typography,
            shapes = Shapes,
            content = content
        )
    }
}

