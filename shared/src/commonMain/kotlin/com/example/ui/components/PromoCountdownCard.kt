package com.example.ui.components

import com.example.ui.theme.Spacing

import com.example.ui.theme.Radius
import com.example.ui.theme.Elevation
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Redeem
import com.example.ui.components.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.billing.PlayPromo
import com.example.ui.theme.proColors
import com.example.shared.resources.Res
import com.example.shared.resources.copy_code
import com.example.shared.resources.for_new_subscribers
import com.example.shared.resources.google_play_s_checkout_shows_the_offer_bef
import com.example.shared.resources.offer_ends_in
import com.example.shared.resources.red_december_title
import com.example.shared.resources.use_promo_code
import com.example.shared.resources.x_x_unless_you_cancel_in_google_play_befor
import com.example.ui.util.appString

/**
 * The promo card in the "Redeem code" sheet, built only from the Play offer tagged `promo` (PlayPromo):
 * the code, the benefit and renewal price from the offer's phases, a countdown to its `ends-` tag and one
 * button that opens Play's checkout on that offer. Brand navy with a single orange accent (the button).
 */
@Composable
fun PromoCountdownCard(
    promo: PlayPromo.PromoOffer,
    nowMillis: Long,
    enabled: Boolean,
    onCopy: () -> Unit,
    onUse: () -> Unit,
    modifier: Modifier = Modifier
) {
    PromoCardContent(
        title = if (com.example.data.billing.RedDecember.isCampaignCode(promo.code)) appString(Res.string.red_december_title) else promo.title,
        benefit = promo.benefit,
        code = promo.code,
        endsAtMillis = promo.endsAtMillis,
        nowMillis = nowMillis,
        enabled = enabled,
        useLabel = appString(Res.string.use_promo_code),
        terms = appString(Res.string.google_play_s_checkout_shows_the_offer_bef) +
            appString(Res.string.x_x_unless_you_cancel_in_google_play_befor, promo.summary.recurring, promo.summary.recurringPeriod),
        onCopy = onCopy,
        onUse = onUse,
        modifier = modifier
    )
}

/**
 * The same card for a campaign the store's SDK can't describe: App Store offer codes (iPhone). The App Store shows the
 * real terms before the person confirms; [terms] says so.
 */
@Composable
fun PromoCardContent(
    title: String,
    benefit: String,
    code: String,
    endsAtMillis: Long?,
    nowMillis: Long,
    enabled: Boolean,
    useLabel: String,
    terms: String,
    onCopy: () -> Unit,
    onUse: () -> Unit,
    modifier: Modifier = Modifier
) {
    val on = MaterialTheme.proColors.onBrandHeader
    val left = endsAtMillis?.let { PlayPromo.countdown(nowMillis, it) }
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = Radius.Md,
        color = Color.Transparent,
        shadowElevation = Elevation.level3
    ) {
        Column(
            modifier = Modifier
                .background(Brush.linearGradient(listOf(MaterialTheme.proColors.brandHeaderStart, MaterialTheme.proColors.brandHeaderEnd)))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(Spacing.md)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.sm)) {
                Icon(Icons.Default.Bolt, contentDescription = null, tint = MaterialTheme.proColors.headerWarning, modifier = Modifier.size(18.dp))
                Text(
                    title.uppercase(),
                    style = MaterialTheme.typography.labelSmall,
                    fontWeight = FontWeight.ExtraBold,
                    letterSpacing = 1.sp,
                    color = on.copy(alpha = 0.9f),
                    modifier = Modifier.weight(1f)
                )
            }
            Text(benefit, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.ExtraBold, color = on)

            // The code, copyable.
            Surface(
                shape = Radius.Sm,
                color = on.copy(alpha = 0.1f),
                border = BorderStroke(1.5.dp, on.copy(alpha = 0.45f))
            ) {
                Row(modifier = Modifier.padding(start = 14.dp, end = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.Redeem, contentDescription = null, tint = on, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(Spacing.sm))
                    Text(
                        code,
                        style = MaterialTheme.typography.titleMedium,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.ExtraBold,
                        letterSpacing = 2.sp,
                        color = on,
                        modifier = Modifier.weight(1f)
                    )
                    IconButton(onClick = onCopy) {
                        Icon(Icons.Default.ContentCopy, contentDescription = appString(Res.string.copy_code), tint = on, modifier = Modifier.size(18.dp))
                    }
                }
            }

            // Live countdown to the offer's `ends-` tag (none when Play's offer has no end date).
            if (left != null) {
                Column(verticalArrangement = Arrangement.spacedBy(Spacing.sm)) {
                    Text(appString(Res.string.offer_ends_in), style = MaterialTheme.typography.labelSmall, color = on.copy(alpha = 0.8f))
                    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.sm)) {
                        CountdownBox(left.days, "DAYS", Modifier.weight(1f))
                        CountdownBox(left.hours, "HRS", Modifier.weight(1f))
                        CountdownBox(left.minutes, "MIN", Modifier.weight(1f))
                        CountdownBox(left.seconds, "SEC", Modifier.weight(1f))
                    }
                }
            }

            Button(
                onClick = onUse,
                enabled = enabled,
                modifier = Modifier.fillMaxWidth().heightIn(min = 50.dp),
                shape = Radius.Sm,
                colors = ProHostButtonDefaults.buttonColors(
                    containerColor = MaterialTheme.colorScheme.secondary,
                    contentColor = MaterialTheme.colorScheme.onSecondary
                )
            ) {
                Icon(Icons.Default.Redeem, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(Spacing.sm))
                Text(if (enabled) useLabel else appString(Res.string.for_new_subscribers), fontWeight = FontWeight.Bold)
            }
            Text(
                terms,
                style = MaterialTheme.typography.labelSmall,
                color = on.copy(alpha = 0.75f),
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth()
            )
        }
    }
}

@Composable
private fun CountdownBox(value: Long, label: String, modifier: Modifier = Modifier) {
    val on = MaterialTheme.proColors.onBrandHeader
    Surface(modifier = modifier, shape = Radius.Sm, color = on.copy(alpha = 0.12f)) {
        Column(modifier = Modifier.padding(vertical = 8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Text(value.toString().padStart(2, '0'), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Black, color = on)
            Text(label, style = MaterialTheme.typography.labelSmall, color = on.copy(alpha = 0.7f), letterSpacing = 1.sp)
        }
    }
}

