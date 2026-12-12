package com.example.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CardGiftcard
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.data.billing.RedDecember
import com.example.shared.resources.Res
import com.example.shared.resources.close
import com.example.shared.resources.red_december_banner
import com.example.shared.resources.red_december_banner_action
import com.example.ui.theme.Elevation
import com.example.ui.theme.Radius
import com.example.ui.theme.Spacing
import com.example.ui.theme.proColors
import com.example.ui.util.appString
import com.example.util.KeyValueStores

/**
 * "Red December 🎁 Your first year of Premium free" — one line under the top bar for people without a plan while the
 * campaign runs (owner, 1 Dec 2026). Tapping it opens Premium, where the gift card is; ✕ hides it on this device.
 */
@Composable
fun RedDecemberBanner(onOpen: () -> Unit, onDismiss: () -> Unit, modifier: Modifier = Modifier) {
    val on = MaterialTheme.proColors.onBrandHeader
    Surface(
        modifier = modifier.fillMaxWidth().padding(horizontal = Spacing.lg, vertical = Spacing.xs),
        shape = Radius.Md,
        color = Color.Transparent,
        shadowElevation = Elevation.level2
    ) {
        Row(
            modifier = Modifier
                .background(Brush.linearGradient(listOf(MaterialTheme.proColors.brandHeaderStart, MaterialTheme.proColors.brandHeaderEnd)))
                .clickable(onClick = onOpen)
                .padding(start = Spacing.md, end = Spacing.xs),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(Spacing.sm)
        ) {
            Icon(Icons.Default.CardGiftcard, contentDescription = null, tint = MaterialTheme.proColors.headerWarning, modifier = Modifier.size(20.dp))
            Text(
                appString(Res.string.red_december_banner),
                style = MaterialTheme.typography.labelLarge,
                fontWeight = FontWeight.Bold,
                color = on,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f).padding(vertical = Spacing.sm)
            )
            TextButton(onClick = onOpen) {
                Text(appString(Res.string.red_december_banner_action), color = on, fontWeight = FontWeight.ExtraBold)
            }
            IconButton(onClick = onDismiss) {
                Icon(Icons.Default.Close, contentDescription = appString(Res.string.close), tint = on.copy(alpha = 0.8f), modifier = Modifier.size(18.dp))
            }
        }
    }
}

/** Whether this device hid the banner (✕), kept per device. */
object RedDecemberBannerState {
    private const val STORE = "campaigns"
    private const val KEY = "red_december_dismissed_at"
    fun dismissed(): Boolean = KeyValueStores.open(STORE).getLong(KEY, 0L) > 0L
    fun dismiss(nowMillis: Long) = KeyValueStores.open(STORE).put(longs = mapOf(KEY to nowMillis))

    /** Shown while [RedDecember] runs, to signed-in people with no live plan, until dismissed. */
    fun shouldShow(nowMillis: Long, signedIn: Boolean, ownerPackageId: String?, expiryMillis: Long?, forced: Boolean): Boolean =
        signedIn && !forced && RedDecember.isLive(nowMillis) &&
            RedDecember.isEligible(ownerPackageId, planExpired = ownerPackageId != null && expiryMillis != null && expiryMillis < nowMillis) &&
            !dismissed()
}
