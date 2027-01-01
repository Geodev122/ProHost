package com.example

import android.content.Context
import android.content.Intent
import android.os.Bundle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.activity.ComponentActivity
import com.example.ui.navigation.ProHostAppRoot
import com.example.ui.theme.FontScaleCap
import com.example.ui.theme.ProHostTheme
import com.example.util.InAppUpdateManager
import com.example.util.LinkTarget

class MainActivity : ComponentActivity() {
    // The last notification tap or link; the shell routes each one once, even to the same screen twice.
    private var target by mutableStateOf(LinkTarget())
    private var inAppUpdateManager: InAppUpdateManager? = null

    // Text grows with the phone's setting only up to "Large" (FontScaleCap), dialogs and sheets included.
    override fun attachBaseContext(newBase: Context) {
        super.attachBaseContext(FontScaleCap.wrap(newBase))
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        // Must run before super.onCreate() — installs the real, consistently-themed
        // system splash (androidx.core.splashscreen backport) on every API level down
        // to minSdk, replacing the raw un-themed starting window that used to be the
        // only thing visible pre-Compose on API < 31 (see themes.xml's
        // Theme.MyApplication.Starting doc comment for the full root cause).
        installSplashScreen()
        super.onCreate(savedInstanceState)
        com.example.ui.util.AndroidPlatformActions.attach(this) // intents start from this Activity (see PlatformActions)
        // Screenshots and screen recording are allowed on purpose (owner's choice): no FLAG_SECURE.
        enableEdgeToEdge()
        // Rebuilt (theme, language, back from the background): the intent was handled already, and reading it again jumped back
        // to the last push or link.
        if (savedInstanceState == null) handleIncomingIntent(intent) else target = savedInstanceState.readTarget()
        com.example.data.sales.InstallReferrerCode.readOnce(this)

        // Initialize Google Play In-App Updates safely
        try {
            val manager = InAppUpdateManager(this)
            manager.checkForAppUpdate(preferImmediate = false)
            inAppUpdateManager = manager
        } catch (e: Exception) {
            android.util.Log.w("MainActivity", "InAppUpdateManager initialization failed: ${e.message}")
        }

        // Notifications and location are asked on every start while they are off (LaunchPermissionPrompts in the shared
        // ProHostAppRoot, after the first-launch analytics choice); photos use the system pickers, which need no permission.

        setContent {
            ProHostTheme {
                ProHostAppRoot(
                    deepLinkTab = target.tab,
                    deepLinkBookingId = target.bookingId,
                    deepLinkSpaceId = target.spaceId,
                    deepLinkRoomId = target.roomId,
                    deepLinkNonce = target.nonce,
                    emailVerifiedDeepLink = target.emailVerified,
                    inAppUpdateManager = inAppUpdateManager,
                    slots = com.example.ui.navigation.AndroidAppRootSlots
                )
            }
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putString("target_tab", target.tab)
        outState.putString("target_booking", target.bookingId)
        outState.putString("target_space", target.spaceId)
        outState.putString("target_room", target.roomId)
        outState.putBoolean("target_email_verified", target.emailVerified)
        outState.putLong("target_nonce", target.nonce)
    }

    private fun Bundle.readTarget() = LinkTarget(
        tab = getString("target_tab"),
        bookingId = getString("target_booking"),
        spaceId = getString("target_space"),
        roomId = getString("target_room"),
        emailVerified = getBoolean("target_email_verified"),
        nonce = getLong("target_nonce")
    )

    override fun onResume() {
        super.onResume()
        try {
            inAppUpdateManager?.onResume()
        } catch (e: Exception) {
            android.util.Log.w("MainActivity", "InAppUpdateManager.onResume warning: ${e.message}")
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        com.example.ui.util.AndroidPlatformActions.detach(this)
        try {
            inAppUpdateManager?.onDestroy()
        } catch (e: Exception) {
            android.util.Log.w("MainActivity", "InAppUpdateManager.onDestroy warning: ${e.message}")
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIncomingIntent(intent)
    }

    // Acquisition analytics: notification taps carry target_tab/notification_type extras;
    // links carry a URI. Only the kind of link and its tab are logged — never tokens or ids.
    private fun logIncomingIntent(intent: Intent) {
        val data = intent.data
        val fromNotification = intent.hasExtra("notification_type") ||
            (data == null && (intent.hasExtra("target_tab") || intent.hasExtra("booking_id")))
        when {
            fromNotification -> com.example.analytics.AnalyticsTracker.notificationOpen(
                intent.getStringExtra("notification_type"),
                intent.getStringExtra("target_tab")
            )
            data != null -> {
                val route = routeOf(data)
                com.example.analytics.AnalyticsTracker.deepLinkOpen(route.source, route.analyticsTarget)
            }
        }
    }

    private fun handleIncomingIntent(intent: Intent?) {
        if (intent == null) return
        logIncomingIntent(intent)
        // A tapped push marks its inbox copy read, as tapping it in the in-app notification centre does.
        intent.getStringExtra("notification_id")?.let { com.example.data.repository.ProHostRepository.getInstance().markAlertOpenedFromTray(it) }

        // Link routing is pure and shared with iOS (com.example.util.DeepLinkRouter, cases in tests/vectors/deep-links.json):
        // listing share links (pro-host.tech/listing/{spaceId}?room=, reached only through a verified App Link),
        // prohost://verify-email/success, prohost://redeem?code= (old promo links: opens Premium, the code is ignored)
        // and prohost://<tab> links from notification action buttons.
        val route = intent.data?.let(::routeOf)
        target = target.next(
            tab = route?.tab ?: intent.getStringExtra("target_tab"),
            bookingId = intent.getStringExtra("booking_id"),
            spaceId = route?.listing?.spaceId ?: intent.getStringExtra("space_id"),
            roomId = route?.listing?.roomId,
            emailVerified = route?.emailVerified == true
        )
        if (route == null) return
        // A sales agent's WhatsApp join link (pro-host.tech/join/{token}): kept until the person is registered, then claimed.
        com.example.data.sales.PendingJoinLink.offer(route.joinToken, com.example.util.nowMillis())
        // A sales agent's personal link (pro-host.tech/c/{CODE}): the same, and Premium opens.
        com.example.data.sales.PendingAgentCode.offer(route.agentCode, com.example.util.nowMillis())
    }

    private fun routeOf(data: android.net.Uri) = com.example.util.DeepLinkRouter.route(
        com.example.util.DeepLinkRouter.Link(
            scheme = data.scheme,
            host = data.host,
            path = data.path,
            // getQueryParameter throws on non-hierarchical URIs (mailto:); such links carry no room or code.
            room = if (data.isHierarchical) data.getQueryParameter("room") else null,
            code = if (data.isHierarchical) data.getQueryParameter("code") else null,
        )
    )
}


