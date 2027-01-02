package com.example.ios

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Density
import androidx.compose.ui.window.ComposeUIViewController
import com.example.shared.resources.Res
import com.example.shared.resources.manrope_bold
import com.example.shared.resources.manrope_extrabold
import com.example.shared.resources.manrope_semibold
import com.example.shared.resources.prohost
import com.example.shared.resources.roboto_bold
import com.example.shared.resources.roboto_medium
import com.example.shared.resources.roboto_regular
import com.example.ui.navigation.AppRootSlots
import com.example.ui.navigation.ProHostAppRoot
import com.example.ui.screens.SplashContent
import com.example.ui.theme.ProHostThemeBase
import com.example.ui.theme.limitedFontScale
import com.example.ui.theme.proHostTypography
import com.example.ui.util.AdaptiveLayout
import org.jetbrains.compose.resources.Font
import org.jetbrains.compose.resources.stringResource
import platform.Foundation.NSProcessInfo
import platform.UIKit.UIViewController

/** The iOS app's Compose root, hosted by the Swift app (`ios/ProHost/App/RootView.swift`): the shared shell, as on Android. */
fun MainViewController(): UIViewController {
    IosSeams.install()
    // Set only by the store screenshot test (ios-screenshots.yml, tablet_preview). Since 1.0.6 the tablet layout is on for everyone
    // (AdaptiveLayout.tabletEnabled), so this changes nothing; kept so the screenshot workflow's input keeps working.
    if (NSProcessInfo.processInfo.environment["PROHOST_TABLET_PREVIEW"] == "1") AdaptiveLayout.tabletEnabled = true
    // Edge swipe = back: Compose Multiplatform 1.12 sends the iOS back gesture to BackHandler by default
    // (PlatformBackHandler's iOS actual), so screens, sheets and dialogs close with it like Android's back gesture.
    IosAppUpdater.start()
    return ComposeUIViewController { ProHostIosApp() }
}

@Composable
fun ProHostIosApp() {
    // The same text size limit as Android (FontScaleCap); sheets and dialogs take their density from here too.
    val density = LocalDensity.current
    val limited = remember(density) { Density(density.density, limitedFontScale(density.fontScale)) }
    CompositionLocalProvider(LocalDensity provides limited) { ProHostIosContent() }
}

@Composable
private fun ProHostIosContent() {
    val typography = proHostTypography(display = manropeFamily(), body = robotoFamily())
    ProHostThemeBase(darkTheme = isSystemInDarkTheme(), typography = typography) {
        val target = IosPush.pendingTarget
        ProHostAppRoot(
            deepLinkTab = target.tab,
            deepLinkBookingId = target.bookingId,
            deepLinkSpaceId = target.spaceId,
            deepLinkRoomId = target.roomId,
            deepLinkNonce = target.nonce,
            emailVerifiedDeepLink = target.emailVerified,
            inAppUpdateManager = IosAppUpdater,
            slots = IosAppRootSlots
        )
    }
}

/** iOS has no admin screens: admins see where the web console is (decision D1); only the splash is platform-drawn. */
private object IosAppRootSlots : AppRootSlots {
    @Composable
    override fun AdminConsole(viewModel: com.example.ui.viewmodel.ProHostViewModel) {
        com.example.ui.screens.AdminWebConsoleNotice(onSignOut = { viewModel.logout() })
    }

    @Composable
    override fun Splash(onSplashCompleted: () -> Unit) {
        SplashContent(
            contentDescription = stringResource(Res.string.prohost),
            onSplashCompleted = onSplashCompleted
        )
    }

    /** The bell's notification list and the Legal menu, as on Android; the other ids are admin windows. */
    @Composable
    override fun DrawerDialogs(
        dialogId: String?,
        viewModel: com.example.ui.viewmodel.ProHostViewModel,
        onNavigateToTab: (String) -> Unit,
        onOpenNotification: (com.example.data.model.FCMAlert, String) -> Unit,
        onDismiss: () -> Unit
    ) {
        com.example.ui.components.memberDrawerDialog(dialogId, viewModel, onNavigateToTab, onOpenNotification, onDismiss)
    }
}

@Composable
private fun manropeFamily(): FontFamily = FontFamily(
    Font(Res.font.manrope_semibold, FontWeight.SemiBold),
    Font(Res.font.manrope_bold, FontWeight.Bold),
    Font(Res.font.manrope_extrabold, FontWeight.ExtraBold)
)

@Composable
private fun robotoFamily(): FontFamily = FontFamily(
    Font(Res.font.roboto_regular, FontWeight.Normal),
    Font(Res.font.roboto_medium, FontWeight.Medium),
    Font(Res.font.roboto_bold, FontWeight.Bold)
)
