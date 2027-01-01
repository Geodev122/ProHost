package com.example.ui.components

import com.example.ui.theme.Elevation
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.model.AppUser
import com.example.data.model.UserRole
import com.example.ui.theme.Spacing
import com.example.ui.theme.proColors
import com.example.shared.resources.Res
import com.example.shared.resources.complete_now
import com.example.shared.resources.needed_once_before_you_publish_listings
import com.example.shared.resources.needed_once_before_your_first_booking_requ
import com.example.shared.resources.next_x
import com.example.shared.resources.ready_to_book
import com.example.shared.resources.ready_to_host
import com.example.shared.resources.x_done
import com.example.shared.resources.x_to_do
import com.example.ui.util.appString
import com.example.ui.util.sharedText

/**
 * Profile progress card: the same items the app checks in place — photo and WhatsApp number
 * ([AppUser.canTransact]), plus country and city for Pro Hosts ([AppUser.canHost]). Email is
 * not a step: email and Google sign-ups are verified by signing in. [onComplete] opens the
 * shared RequirementsSheet. Hidden once everything is done.
 */
@Composable
fun KycCompletionBanner(
    user: AppUser,
    onComplete: () -> Unit,
    modifier: Modifier = Modifier
) {
    val isHost = user.role == UserRole.PRO_HOST
    if (if (isHost) user.canHost() else user.canTransact()) return

    data class Step(val icon: ImageVector, val label: String, val done: Boolean)

    val steps = buildList {
        add(Step(Icons.Default.Photo, sharedText("profile_photo"), !user.profilePictureUrl.isNullOrBlank()))
        add(Step(Icons.Default.PhoneAndroid, sharedText("whatsapp_number"), user.hasWhatsAppNumber()))
        if (isHost) add(Step(Icons.Default.LocationOn, sharedText("country_city"), user.country.isNotBlank() && user.city.isNotBlank()))
    }
    val next = steps.first { !it.done }

    val look = com.example.ui.theme.PanelLook.option
    val scheme = MaterialTheme.colorScheme
    val onBand = MaterialTheme.proColors.onBrandHeader
    val band = androidx.compose.ui.graphics.Brush.horizontalGradient(
        listOf(MaterialTheme.proColors.brandHeaderStart, MaterialTheme.proColors.brandHeaderEnd)
    )
    val navyCard = look == 3
    val strong = if (navyCard) onBand else scheme.onSurface
    val soft = if (navyCard) onBand.copy(alpha = 0.88f) else scheme.onSurfaceVariant
    val accent = if (navyCard) onBand else scheme.primary

    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.medium,
        color = com.example.ui.theme.panelContainer(dark = scheme.surfaceContainerHigh),
        border = if (navyCard) null else BorderStroke(1.dp, com.example.ui.theme.PanelLook.border)
    ) {
        Column(modifier = if (navyCard) Modifier.background(band) else Modifier) {
            Row(
                modifier = Modifier.fillMaxWidth()
                    .then(if (look == 4) Modifier.background(band) else Modifier)
                    .padding(start = Spacing.lg, end = Spacing.lg, top = if (look == 4) Spacing.md else Spacing.lg, bottom = if (look == 4) Spacing.md else 0.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.sm)
            ) {
                Icon(Icons.Default.Shield, contentDescription = null, tint = if (look == 4) onBand else accent, modifier = Modifier.size(20.dp))
                Text(
                    if (isHost) appString(Res.string.ready_to_host) else appString(Res.string.ready_to_book),
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    color = if (look == 4) onBand else strong
                )
            }
            Column(
                modifier = Modifier.padding(start = Spacing.lg, end = Spacing.lg, top = Spacing.md, bottom = Spacing.lg),
                verticalArrangement = Arrangement.spacedBy(Spacing.md)
            ) {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(Spacing.sm), verticalAlignment = Alignment.CenterVertically) {
                    steps.forEach { step ->
                        val color = if (step.done && !navyCard) MaterialTheme.proColors.onSuccessContainer else soft
                        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.weight(1f)) {
                            Icon(if (step.done) Icons.Default.CheckCircle else step.icon, contentDescription = null, tint = color, modifier = Modifier.size(20.dp))
                            Text(step.label, style = MaterialTheme.typography.labelSmall, color = color, maxLines = 2, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
                        }
                    }
                }
                HorizontalDivider(color = if (navyCard) onBand.copy(alpha = 0.25f) else scheme.outline.copy(alpha = 0.15f))
                Text(appString(Res.string.next_x, next.label.lowercase()), style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold, color = accent)
                Text(
                    if (isHost) appString(Res.string.needed_once_before_you_publish_listings) else appString(Res.string.needed_once_before_your_first_booking_requ),
                    style = MaterialTheme.typography.bodySmall, color = soft
                )
                OutlinedButton(
                    onClick = onComplete,
                    modifier = Modifier.fillMaxWidth(),
                    border = BorderStroke(1.dp, accent),
                    shape = MaterialTheme.shapes.medium,
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = accent)
                ) {
                    Text(appString(Res.string.complete_now), style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}
