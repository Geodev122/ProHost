package com.example.ui.components

import com.example.ui.util.localizedLabel
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.heading
import com.example.ui.theme.Radius
import com.example.ui.theme.Elevation
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.ui.graphics.Brush
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.CornerBasedShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.*
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.model.UserRole
import com.example.ui.theme.*
import coil3.compose.AsyncImage
import coil3.request.ImageRequest
import com.example.shared.resources.Res
import com.example.shared.resources.back
import com.example.shared.resources.next_photo
import com.example.shared.resources.notifications
import com.example.shared.resources.notifications_x_unread
import com.example.shared.resources.open_menu
import com.example.shared.resources.open_side_navigation_drawer
import com.example.shared.resources.previous_photo
import com.example.shared.resources.prohost
import com.example.shared.resources.prohost_logo
import com.example.shared.resources.remove_from_saved
import com.example.shared.resources.save_space
import com.example.shared.resources.verified
import com.example.shared.resources.whatsapp
import com.example.shared.resources.x_usdx
import com.example.ui.util.appString
import com.example.ui.util.sharedText
import com.example.ui.util.AppImage
import com.example.ui.util.appPainter

/**
 * Common ProHost Reusable UI Components
 * Ensures cohesive design language, typography, consistent padding, and accessibility across all screens.
 */

enum class ProBadgeType {
    VERIFIED_MEMBER,
    ACTIVE_30D,
    EXPIRED,
    PENDING,
    ACCEPTED_LOCKED,
    DECLINED,
    UNAVAILABLE,
    SUPER_ADMIN,
    TIER_A,
    TIER_B,
    TIER_C,
    CUSTOM_INFO,
    CUSTOM_SUCCESS,
    CUSTOM_WARNING,
    CUSTOM_ERROR
}

/**
 * Standardized status and category badge with semantic colors and icons.
 */
@Composable
fun ProStatusBadge(
    type: ProBadgeType,
    customText: String? = null,
    modifier: Modifier = Modifier
) {
    StatusBadge(
        status = when (type) {
            ProBadgeType.VERIFIED_MEMBER -> StatusBadgeType.VERIFIED
            ProBadgeType.ACTIVE_30D -> StatusBadgeType.AVAILABLE
            ProBadgeType.EXPIRED -> StatusBadgeType.CANCELLED
            ProBadgeType.PENDING -> StatusBadgeType.PENDING
            ProBadgeType.ACCEPTED_LOCKED -> StatusBadgeType.OCCUPIED
            ProBadgeType.DECLINED -> StatusBadgeType.CANCELLED
            ProBadgeType.UNAVAILABLE -> StatusBadgeType.MAINTENANCE
            ProBadgeType.SUPER_ADMIN -> StatusBadgeType.ADMIN
            ProBadgeType.TIER_A -> StatusBadgeType.GOLD
            ProBadgeType.TIER_B -> StatusBadgeType.INFO
            ProBadgeType.TIER_C -> StatusBadgeType.INFO
            ProBadgeType.CUSTOM_INFO -> StatusBadgeType.INFO
            ProBadgeType.CUSTOM_SUCCESS -> StatusBadgeType.AVAILABLE
            ProBadgeType.CUSTOM_WARNING -> StatusBadgeType.PENDING
            ProBadgeType.CUSTOM_ERROR -> StatusBadgeType.CANCELLED
        },
        label = customText,
        modifier = modifier
    )
}

// =========================================================================
// 1. REUSABLE STATUS BADGE COMPONENT
// =========================================================================

enum class StatusBadgeType {
    AVAILABLE,
    OCCUPIED,
    VERIFIED,
    PENDING,
    MAINTENANCE,
    CANCELLED,
    ADMIN,
    GOLD,
    INFO
}

/**
 * Standard StatusBadge Component
 * Features consistent pill shape (8.dp radius), compact padding, high-contrast semantic typography, and icons.
 */
@Composable
fun StatusBadge(
    status: StatusBadgeType,
    label: String? = null,
    modifier: Modifier = Modifier,
    customIcon: ImageVector? = null,
    shape: CornerBasedShape = MaterialTheme.shapes.small
) {
    val pro = MaterialTheme.proColors
    val scheme = MaterialTheme.colorScheme
    val (bg, text, defaultIcon, defaultText) = when (status) {
        StatusBadgeType.AVAILABLE -> Quad(pro.success, pro.onSuccess, Icons.Default.CheckCircle, sharedText("available"))
        StatusBadgeType.OCCUPIED -> Quad(pro.locked, pro.onLocked, Icons.Default.Lock, sharedText("occupied_booked"))
        StatusBadgeType.VERIFIED -> Quad(pro.success, pro.onSuccess, Icons.Default.Verified, sharedText("license_id_verified"))
        StatusBadgeType.PENDING -> Quad(pro.warning, pro.onWarning, Icons.Default.HourglassTop, sharedText("pending_approval"))
        StatusBadgeType.MAINTENANCE -> Quad(scheme.onSurfaceVariant, scheme.surface, Icons.Default.Build, sharedText("maintenance_slot"))
        StatusBadgeType.CANCELLED -> Quad(scheme.error, scheme.onError, Icons.Default.Cancel, sharedText("cancelled_unavailable"))
        StatusBadgeType.ADMIN -> Quad(scheme.primary, scheme.onPrimary, Icons.Default.Shield, sharedText("super_admin"))
        StatusBadgeType.GOLD -> Quad(pro.warning, pro.onWarning, Icons.Default.WorkspacePremium, sharedText("premium_tier"))
        StatusBadgeType.INFO -> Quad(pro.info, pro.onInfo, Icons.Default.Info, sharedText("information"))
    }

    Surface(
        color = bg,
        shape = shape,
        modifier = modifier
    ) {
        Row(
            modifier = Modifier.padding(horizontal = Spacing.sm, vertical = Spacing.xs),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(Spacing.xs)
        ) {
            Icon(
                imageVector = customIcon ?: defaultIcon,
                contentDescription = null,
                tint = text,
                modifier = Modifier.size(13.dp)
            )
            Text(
                text = label ?: defaultText,
                color = text,
                style = MaterialTheme.typography.labelSmall,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
                softWrap = false
            )
        }
    }
}

private data class Quad<A, B, C, D>(val first: A, val second: B, val third: C, val fourth: D)


/**
 * Standardized Section Header with title, subtitle, and optional trailing widget or button.
 */
@Composable
fun ProSectionHeader(
    title: String,
    subtitle: String? = null,
    icon: ImageVector? = null,
    trailingContent: (@Composable () -> Unit)? = null,
    modifier: Modifier = Modifier,
    /** For a long title beside a wide badge: the badge goes under the subtitle at every text size, so the title is never cut. */
    trailingBelow: Boolean = false
) {
    // With large text a trailing badge squeezes the title to one word per line: it moves under the subtitle.
    val stackTrailing = trailingContent != null && (trailingBelow || androidx.compose.ui.platform.LocalDensity.current.fontScale >= 1.1f)
    Row(
        // Announced as a heading, so TalkBack users can jump between sections.
        modifier = modifier.fillMaxWidth().semantics(mergeDescendants = true) { heading() },
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.weight(1f, fill = false)
        ) {
            Box(
                modifier = Modifier
                    .width(3.dp)
                    .height(20.dp)
                    .background(MaterialTheme.colorScheme.secondary, Radius.Xs)
            )
            Spacer(modifier = Modifier.width(Spacing.sm))
            if (icon != null) {
                Surface(
                    color = MaterialTheme.colorScheme.primaryContainer,
                    shape = MaterialTheme.shapes.small,
                    modifier = Modifier.size(32.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = icon,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
                Spacer(modifier = Modifier.width(Spacing.md))
            }
            Column {
                // Two lines before ellipsis: next to a trailing badge one line cut titles to "Incoming Req…".
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleLarge,
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                if (!subtitle.isNullOrBlank()) {
                    Text(
                        text = subtitle,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                if (stackTrailing) {
                    Spacer(modifier = Modifier.height(Spacing.xs))
                    trailingContent?.invoke()
                }
            }
        }
        if (trailingContent != null && !stackTrailing) {
            Spacer(modifier = Modifier.width(Spacing.sm))
            trailingContent()
        }
    }
}

/**
 * Standardized KPI / Metric Tile for Dashboards, Analytics, and Financials.
 */
@Composable
fun ProMetricTile(
    title: String,
    value: String,
    subtitle: String? = null,
    icon: ImageVector,
    iconTint: Color = MaterialTheme.colorScheme.primary,
    containerColor: Color = MaterialTheme.colorScheme.surface,
    borderColor: Color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f),
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null
) {
    Card(
        modifier = modifier
            .fillMaxWidth()
            .then(
                if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier
            ),
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(containerColor = containerColor),
        border = BorderStroke(1.dp, borderColor),
        elevation = CardDefaults.cardElevation(defaultElevation = Elevation.level2)
    ) {
        Column {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(3.dp)
                    .background(iconTint)
            )
        Column(
            modifier = Modifier.padding(Spacing.lg),
            verticalArrangement = Arrangement.spacedBy(Spacing.sm)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(Spacing.xs),
                verticalAlignment = Alignment.CenterVertically
            ) {
                // The title takes what the icon leaves (two lines if it must), so a long one never squeezes the icon.
                Text(
                    text = title,
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.weight(1f)
                )
                Surface(
                    color = iconTint.copy(alpha = 0.12f),
                    shape = CircleShape,
                    modifier = Modifier.size(32.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = icon,
                            contentDescription = null,
                            tint = iconTint,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }
            Text(
                text = value,
                style = MaterialTheme.typography.headlineMedium,
                fontWeight = FontWeight.ExtraBold,
                color = MaterialTheme.colorScheme.onSurface
            )
            if (!subtitle.isNullOrBlank()) {
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
        }
    }
}

/**
 * Outlined card (no shadow) — the flat variant of [ProCard].
 */
@Composable
fun ProSurfaceCard(
    modifier: Modifier = Modifier,
    containerColor: Color = MaterialTheme.colorScheme.surface,
    borderColor: Color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f),
    shape: CornerBasedShape = MaterialTheme.shapes.large,
    contentPadding: PaddingValues = PaddingValues(Spacing.lg),
    onClick: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit
) = ProCard(modifier, CardVariant.Outlined, containerColor, borderColor, shape, contentPadding, onClick, content = content)

/**
 * Clean USD Currency Display Tag ($ USD only).
 */
@Composable
fun ProCurrencyTag(
    usdAmount: Double = 0.0,
    rateUsd: Double = usdAmount,
    isPerMonth: Boolean = true,
    // Overrides the isPerMonth boolean when supplied, so a rate can be labelled
    // with the unit it was actually entered in ("/hr" for hourly formulas) rather
    // than being stamped "/mo" regardless of type. See rateUnitLabel().
    unitLabel: String? = null,
    exchangeRateLbp: Long = 89500L, // Kept for backwards signature compatibility
    modifier: Modifier = Modifier
) {
    val finalUsd = if (usdAmount > 0.0) usdAmount else rateUsd
    val suffix = unitLabel ?: if (isPerMonth) localizedLabel("/mo") else ""

    Surface(
        color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.6f),
        shape = MaterialTheme.shapes.small,
        modifier = modifier
    ) {
        Row(
            modifier = Modifier.padding(horizontal = Spacing.sm, vertical = Spacing.xs),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(Spacing.xs)
        ) {
            Text(
                text = appString(Res.string.x_usdx, finalUsd.toInt(), suffix),
                style = MaterialTheme.typography.labelLarge,
                fontWeight = FontWeight.ExtraBold,
                color = MaterialTheme.colorScheme.primary
            )
        }
    }
}

/**
 * The one avatar: profile photo, or initials on [containerColor] when there is none (or it fails to load), with an
 * optional verification tick. Member rows, cards and the drawer header all use it at their own [size].
 */
@Composable
fun ProAvatar(
    initials: String,
    size: Dp,
    imageUrl: String? = null,
    isVerified: Boolean = false,
    containerColor: Color = MaterialTheme.colorScheme.primary,
    contentColor: Color = MaterialTheme.colorScheme.onPrimary,
    modifier: Modifier = Modifier
) {
    // A blank URL or a photo that fails to load falls back to the initials.
    var photoFailed by remember(imageUrl) { mutableStateOf(false) }
    Box(modifier = modifier.size(size)) {
        if (!imageUrl.isNullOrBlank() && !photoFailed) {
            AsyncImage(
                model = ImageRequest.Builder(coil3.compose.LocalPlatformContext.current).data(imageUrl).size(256).build(),
                contentDescription = null,
                modifier = Modifier.fillMaxSize().clip(CircleShape),
                contentScale = ContentScale.Crop,
                onError = { photoFailed = true }
            )
        } else {
            Surface(
                color = containerColor,
                shape = CircleShape,
                modifier = Modifier.fillMaxSize()
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Text(
                        text = initials,
                        color = contentColor,
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = (size.value * 0.38f).sp
                    )
                }
            }
        }
        if (isVerified) {
            Surface(
                color = MaterialTheme.proColors.success,
                shape = CircleShape,
                border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.surface),
                modifier = Modifier
                    .size(size * 0.4f)
                    .align(Alignment.BottomEnd)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        Icons.Default.Check,
                        contentDescription = appString(Res.string.verified),
                        tint = MaterialTheme.proColors.onSuccess,
                        modifier = Modifier.size(size * 0.25f)
                    )
                }
            }
        }
    }
}

@Composable
fun ProMemberAvatar(
    name: String,
    specialty: String? = null,
    isVerified: Boolean = true,
    size: Dp = 40.dp,
    imageUrl: String? = null,
    modifier: Modifier = Modifier
) {
    val initials = name.split(" ")
        .filter { it.isNotBlank() }
        .take(2)
        .mapNotNull { it.firstOrNull()?.uppercase() }
        .joinToString("")
        .ifEmpty { "PS" }

    if (specialty != null) {
        Row(
            modifier = modifier,
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(Spacing.md)
        ) {
            ProAvatar(initials = initials, isVerified = isVerified, size = size, imageUrl = imageUrl, modifier = Modifier)

            Column {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = name,
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    if (isVerified) {
                        Spacer(modifier = Modifier.width(Spacing.xs))
                        Icon(
                            Icons.Default.Verified,
                            contentDescription = appString(Res.string.verified),
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(16.dp)
                        )
                    }
                }
                Text(
                    text = specialty,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    } else {
        ProAvatar(
            initials = initials,
            isVerified = isVerified,
            size = size,
            imageUrl = imageUrl,
            modifier = modifier
        )
    }
}

/**
 * Standardized Empty State layout for missing search results, lists, or logs.
 */
@Composable
fun ProEmptyState(
    title: String,
    description: String,
    icon: ImageVector = Icons.Default.SearchOff,
    actionButtonText: String? = null,
    onActionClick: (() -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(32.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Surface(
            color = MaterialTheme.colorScheme.surfaceVariant,
            shape = CircleShape,
            modifier = Modifier.size(64.dp)
        ) {
            Box(contentAlignment = Alignment.Center) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.size(32.dp)
                )
            }
        }
        Spacer(modifier = Modifier.height(Spacing.lg))
        Text(
            text = title,
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.onSurface
        )
        Spacer(modifier = Modifier.height(Spacing.sm))
        Text(
            text = description,
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            textAlign = androidx.compose.ui.text.style.TextAlign.Center
        )
        if (actionButtonText != null && onActionClick != null) {
            Spacer(modifier = Modifier.height(Spacing.lg))
            Button(colors = proPrimaryButtonColors(), 
                onClick = onActionClick,
                shape = MaterialTheme.shapes.medium
            ) {
                Text(actionButtonText, style = MaterialTheme.typography.labelMedium)
            }
        }
    }
}

// =========================================================================
// REUSABLE PROHOST BUTTONS
// =========================================================================

enum class CustomButtonVariant {
    PRIMARY,
    SECONDARY,
    OUTLINED,
    TONAL,
    TEXT,
    SUCCESS,
    DANGER,
    WHATSAPP
}

/**
 * Standard CustomButton Component
 * Supports multiple ProHost styles, loading states, leading/trailing icons, and adheres to 48dp touch targets.
 * Features consistent M3 typography (labelLarge, Bold) and standardized 12.dp curvature.
 */
@Composable
fun CustomButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    variant: CustomButtonVariant = CustomButtonVariant.PRIMARY,
    icon: ImageVector? = null,
    // For brand marks that only exist as drawables (e.g. the WhatsApp glyph),
    // which can't be expressed as an ImageVector from the Material icon set.
    // Takes precedence over [icon] when both are supplied.
    iconPainter: Painter? = null,
    trailingIcon: ImageVector? = null,
    enabled: Boolean = true,
    isLoading: Boolean = false,
    // Tightens padding and drops the icon/label a step, for buttons that have to
    // sit two-to-a-row on narrow screens.
    compact: Boolean = false,
    customContainerColor: Color? = null,
    customContentColor: Color? = null,
    shape: CornerBasedShape = MaterialTheme.shapes.medium,
    contentPadding: PaddingValues = if (compact) {
        PaddingValues(horizontal = 12.dp, vertical = 8.dp)
    } else {
        PaddingValues(horizontal = 20.dp, vertical = 12.dp)
    }
) {
    val minHeight = if (compact) 40.dp else 48.dp
    // Every variant resolves from the active theme, so a light/dark switch re-colors the
    // button with its matching on-color (each pair is >= 4.5:1 in both themes):
    //   PRIMARY   -> secondary (Orange action)      SECONDARY -> primary (Special Blue)
    //   SUCCESS   -> proColors.success              DANGER    -> error
    // WHATSAPP is the one partner-brand exception (deep WhatsApp green, white text 5.4:1).
    val pro = MaterialTheme.proColors
    val scheme = MaterialTheme.colorScheme
    val containerColor = customContainerColor ?: when (variant) {
        CustomButtonVariant.PRIMARY -> scheme.secondary
        CustomButtonVariant.SECONDARY -> scheme.primary
        CustomButtonVariant.OUTLINED -> Color.Transparent
        CustomButtonVariant.TONAL -> scheme.surfaceVariant
        CustomButtonVariant.TEXT -> Color.Transparent
        CustomButtonVariant.SUCCESS -> pro.success
        CustomButtonVariant.DANGER -> scheme.error
        CustomButtonVariant.WHATSAPP -> WhatsAppDarkGreen
    }

    val contentColor = customContentColor ?: when (variant) {
        CustomButtonVariant.PRIMARY -> scheme.onSecondary
        CustomButtonVariant.SECONDARY -> scheme.onPrimary
        CustomButtonVariant.OUTLINED -> scheme.primary
        CustomButtonVariant.TONAL -> scheme.onSurfaceVariant
        CustomButtonVariant.TEXT -> scheme.primary
        CustomButtonVariant.SUCCESS -> pro.onSuccess
        CustomButtonVariant.DANGER -> scheme.onError
        CustomButtonVariant.WHATSAPP -> Color.White
    }

    when (variant) {
        CustomButtonVariant.OUTLINED -> {
            OutlinedButton(
                onClick = onClick,
                modifier = modifier.defaultMinSize(minHeight = minHeight),
                enabled = enabled && !isLoading,
                shape = shape,
                border = BorderStroke(
                    1.dp,
                    if (enabled) (customContainerColor ?: MaterialTheme.colorScheme.primary) else MaterialTheme.colorScheme.outlineVariant
                ),
                colors = ButtonDefaults.outlinedButtonColors(
                    contentColor = contentColor,
                    disabledContentColor = contentColor.copy(alpha = 0.5f)
                ),
                contentPadding = contentPadding
            ) {
                ButtonInnerContent(text, icon, iconPainter, trailingIcon, isLoading, contentColor, compact)
            }
        }
        CustomButtonVariant.TEXT -> {
            TextButton(
                onClick = onClick,
                modifier = modifier.defaultMinSize(minHeight = minHeight),
                enabled = enabled && !isLoading,
                shape = shape,
                colors = ButtonDefaults.textButtonColors(
                    contentColor = contentColor,
                    disabledContentColor = contentColor.copy(alpha = 0.5f)
                ),
                contentPadding = contentPadding
            ) {
                ButtonInnerContent(text, icon, iconPainter, trailingIcon, isLoading, contentColor, compact)
            }
        }
        else -> {
            Button(
                onClick = onClick,
                modifier = modifier.defaultMinSize(minHeight = minHeight),
                enabled = enabled && !isLoading,
                shape = shape,
                colors = ProHostButtonDefaults.buttonColors(
                    containerColor = containerColor,
                    contentColor = contentColor,
                    disabledContainerColor = containerColor.copy(alpha = 0.5f),
                    disabledContentColor = contentColor.copy(alpha = 0.7f)
                ),
                elevation = ButtonDefaults.buttonElevation(
                    defaultElevation = if (variant == CustomButtonVariant.PRIMARY) 2.dp else 0.dp,
                    pressedElevation = Elevation.level3
                ),
                contentPadding = contentPadding
            ) {
                ButtonInnerContent(text, icon, iconPainter, trailingIcon, isLoading, contentColor, compact)
            }
        }
    }
}

@Composable
private fun ButtonInnerContent(
    text: String,
    icon: ImageVector?,
    iconPainter: Painter?,
    trailingIcon: ImageVector?,
    isLoading: Boolean,
    contentColor: Color,
    compact: Boolean
) {
    val iconSize = if (compact) 14.dp else 18.dp
    val gap = if (compact) Spacing.xs else Spacing.sm

    if (isLoading) {
        CircularProgressIndicator(
            color = contentColor,
            modifier = Modifier.size(iconSize),
            strokeWidth = 2.dp
        )
        Spacer(modifier = Modifier.width(gap))
    } else if (iconPainter != null) {
        Icon(
            painter = iconPainter,
            contentDescription = null,
            modifier = Modifier.size(iconSize)
        )
        Spacer(modifier = Modifier.width(gap))
    } else if (icon != null) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            modifier = Modifier.size(iconSize)
        )
        Spacer(modifier = Modifier.width(gap))
    }
    Text(
        text = text,
        style = if (compact) MaterialTheme.typography.labelMedium else MaterialTheme.typography.labelLarge,
        fontWeight = FontWeight.Bold,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis
    )
    if (!isLoading && trailingIcon != null) {
        Spacer(modifier = Modifier.width(gap))
        Icon(
            imageVector = trailingIcon,
            contentDescription = null,
            modifier = Modifier.size(iconSize)
        )
    }
}

/** Colours of the one primary action on a screen (orange). Use with a raw Button that needs custom content. */
@Composable
fun proPrimaryButtonColors() = ProHostButtonDefaults.buttonColors(
    containerColor = MaterialTheme.colorScheme.secondary,
    contentColor = MaterialTheme.colorScheme.onSecondary
)

/**
 * Standard ProHost Primary Button (theme `secondary` Orange fill + `onSecondary` text, rounded 12dp, min 48dp height).
 */
@Composable
fun ProPrimaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null,
    enabled: Boolean = true,
    isLoading: Boolean = false,
    containerColor: Color = MaterialTheme.colorScheme.secondary,
    contentColor: Color = MaterialTheme.colorScheme.onSecondary,
    shape: CornerBasedShape = MaterialTheme.shapes.medium
) {
    CustomButton(
        text = text,
        onClick = onClick,
        modifier = modifier,
        variant = CustomButtonVariant.PRIMARY,
        icon = icon,
        enabled = enabled,
        isLoading = isLoading,
        customContainerColor = containerColor,
        customContentColor = contentColor,
        shape = shape
    )
}

/**
 * Standard Outlined Button (transparent with a theme-aware primary-color border, 12dp radius).
 */
@Composable
fun ProOutlinedButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null,
    enabled: Boolean = true,
    compact: Boolean = false,
    borderColor: Color = MaterialTheme.colorScheme.primary,
    contentColor: Color = MaterialTheme.colorScheme.primary,
    shape: CornerBasedShape = MaterialTheme.shapes.medium
) {
    CustomButton(
        text = text,
        onClick = onClick,
        compact = compact,
        modifier = modifier,
        variant = CustomButtonVariant.OUTLINED,
        icon = icon,
        enabled = enabled,
        customContainerColor = borderColor,
        customContentColor = contentColor,
        shape = shape
    )
}

// =========================================================================
// REUSABLE PROHOST INPUTS & TEXT FIELDS
// =========================================================================

/**
 * Standard InputField Component
 * Features consistent 12.dp corner radius, ProHost light background, label, placeholder, leading/trailing icons,
 * supportive helper text, and error handling with M3 typography.
 */
@Composable
fun InputField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    placeholder: String? = null,
    prefix: String? = null,
    suffix: String? = null,
    leadingIcon: ImageVector? = null,
    trailingIcon: (@Composable () -> Unit)? = null,
    isError: Boolean = false,
    errorMessage: String? = null,
    helperText: String? = null,
    singleLine: Boolean = true,
    maxLines: Int = if (singleLine) 1 else Int.MAX_VALUE,
    minLines: Int = 1,
    readOnly: Boolean = false,
    enabled: Boolean = true,
    keyboardOptions: androidx.compose.foundation.text.KeyboardOptions = androidx.compose.foundation.text.KeyboardOptions.Default,
    keyboardActions: androidx.compose.foundation.text.KeyboardActions = androidx.compose.foundation.text.KeyboardActions.Default,
    visualTransformation: androidx.compose.ui.text.input.VisualTransformation = androidx.compose.ui.text.input.VisualTransformation.None,
    textStyle: androidx.compose.ui.text.TextStyle = MaterialTheme.typography.bodyLarge,
    shape: CornerBasedShape = MaterialTheme.shapes.medium
) {
    Column(modifier = modifier.fillMaxWidth()) {
        OutlinedTextField(
            value = value,
            onValueChange = onValueChange,
            // A blank label renders no label at all, so a placeholder-only field
            // isn't left with an empty notch cut into its outline.
            label = if (label.isNotBlank()) { { Text(label, style = MaterialTheme.typography.bodyMedium) } } else null,
            placeholder = if (placeholder != null) {
                {
                    Text(
                        placeholder,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.6f)
                    )
                }
            } else null,
            prefix = if (prefix != null) {
                {
                    Text(
                        prefix,
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = androidx.compose.ui.text.font.FontWeight.SemiBold
                    )
                }
            } else null,
            suffix = if (suffix != null) {
                { Text(suffix, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant) }
            } else null,
            leadingIcon = if (leadingIcon != null) {
                {
                    Icon(
                        imageVector = leadingIcon,
                        contentDescription = null,
                        tint = if (isError) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(20.dp)
                    )
                }
            } else null,
            trailingIcon = trailingIcon,
            isError = isError,
            singleLine = singleLine,
            maxLines = maxLines,
            minLines = minLines,
            readOnly = readOnly,
            enabled = enabled,
            keyboardOptions = keyboardOptions,
            keyboardActions = keyboardActions,
            visualTransformation = visualTransformation,
            textStyle = textStyle,
            shape = shape,
            colors = OutlinedTextFieldDefaults.colors(
                focusedContainerColor = MaterialTheme.colorScheme.surface,
                unfocusedContainerColor = MaterialTheme.colorScheme.surface,
                focusedBorderColor = MaterialTheme.colorScheme.primary,
                unfocusedBorderColor = MaterialTheme.colorScheme.outlineVariant,
                errorBorderColor = MaterialTheme.colorScheme.error,
                focusedTextColor = MaterialTheme.colorScheme.onSurface,
                unfocusedTextColor = MaterialTheme.colorScheme.onSurface,
                disabledTextColor = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.6f),
                focusedLabelColor = MaterialTheme.colorScheme.primary,
                unfocusedLabelColor = MaterialTheme.colorScheme.onSurfaceVariant,
                errorLabelColor = MaterialTheme.colorScheme.error
            ),
            modifier = Modifier.fillMaxWidth().then(if (label.isNotBlank()) Modifier.outlinedLabelTopPaddingFix() else Modifier)
        )
        if (isError && !errorMessage.isNullOrBlank()) {
            Spacer(modifier = Modifier.height(Spacing.xs))
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.padding(start = 6.dp)
            ) {
                Icon(
                    imageVector = Icons.Default.ErrorOutline,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.error,
                    modifier = Modifier.size(14.dp)
                )
                Spacer(modifier = Modifier.width(Spacing.xs))
                Text(
                    text = errorMessage,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.error
                )
            }
        } else if (!helperText.isNullOrBlank()) {
            Spacer(modifier = Modifier.height(Spacing.xs))
            Text(
                text = helperText,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(start = 6.dp)
            )
        }
    }
}

// =========================================================================
// REUSABLE PROHOST CARDS & CONTAINERS (WITH MODERN SHADOWS)
// =========================================================================

/**
 * Elevated card (level 1 shadow + hairline border) — the default variant of [ProCard].
 */
@Composable
fun ModernCard(
    modifier: Modifier = Modifier,
    containerColor: Color = MaterialTheme.colorScheme.surface,
    borderColor: Color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.7f),
    shape: CornerBasedShape = MaterialTheme.shapes.large,
    contentPadding: PaddingValues = PaddingValues(Spacing.lg),
    elevation: Dp = Elevation.level1,
    onClick: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit
) = ProCard(modifier, CardVariant.Elevated, containerColor, borderColor, shape, contentPadding, onClick, elevation, content)

/**
 * Standard WorkspaceCard Component
 * Modern card layout with shadows, rounded corners (16.dp), consistent padding, badges, pricing, schedule, and host identity.
 */
data class WorkspaceCardInfo(
    val title: String,
    val listingType: String,
    val location: String,
    val rateUsd: Double,
    val rateUnit: String = "/mo",
    val imageUrl: String? = null,
    val operatingHours: String? = null,
    val totalDaysOpen: String? = null,
    val formulaTypes: List<String> = emptyList(),
    val isVerified: Boolean = false
)

@Composable
fun WorkspaceCard(
    info: WorkspaceCardInfo,
    modifier: Modifier = Modifier,
    isSaved: Boolean = false,
    onToggleSave: (() -> Unit)? = null,
    onClick: () -> Unit,
    onWhatsAppClick: (() -> Unit)? = null,
    onDetailsClick: (() -> Unit)? = null,
    // "Availability" when the button opens the booking sheet; "Check Space" when it only opens the listing.
    detailsLabel: String = "Check Space",
    detailsIcon: ImageVector = Icons.Default.Visibility
) {
    val title = info.title
    val listingType = info.listingType
    val location = info.location
    val rateUsd = info.rateUsd
    val rateUnit = info.rateUnit
    val imageUrl = info.imageUrl
    val operatingHours = info.operatingHours
    val totalDaysOpen = info.totalDaysOpen
    val formulaTypes = info.formulaTypes
    val isVerified = info.isVerified
    ModernCard(
        modifier = modifier,
        onClick = onClick,
        shape = MaterialTheme.shapes.large,
        contentPadding = PaddingValues(Spacing.lg),
        elevation = Elevation.level2
    ) {
        // Boxed cover photo with favorite overlay icon & listing type tag
        Box(
            modifier = Modifier
                .fillMaxWidth()
                // The photo sells the space: a real 16:9 cover instead of a 100 dp strip.
                .aspectRatio(16f / 9f)
                .clip(MaterialTheme.shapes.medium)
                .background(MaterialTheme.colorScheme.surfaceVariant)
        ) {
            if (imageUrl != null) {
                AsyncImage(
                    model = ImageRequest.Builder(coil3.compose.LocalPlatformContext.current).data(imageUrl).size(800).build(),
                    contentDescription = title,
                    modifier = Modifier.fillMaxSize(),
                    contentScale = androidx.compose.ui.layout.ContentScale.Crop
                )
            }
            if (isVerified) {
                Surface(
                    color = MaterialTheme.proColors.successContainer,
                    shape = MaterialTheme.shapes.small,
                    border = BorderStroke(1.dp, MaterialTheme.proColors.success.copy(alpha = 0.5f)),
                    modifier = Modifier
                        .align(Alignment.TopStart)
                        .padding(8.dp)
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 3.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(Spacing.xs)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Verified,
                            contentDescription = null,
                            tint = MaterialTheme.proColors.onSuccessContainer,
                            modifier = Modifier.size(12.dp)
                        )
                        Text(
                            text = appString(Res.string.verified),
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.proColors.onSuccessContainer
                        )
                    }
                }
            }
            if (onToggleSave != null) {
                Surface(
                    onClick = onToggleSave,
                    shape = CircleShape,
                    color = MaterialTheme.colorScheme.surface.copy(alpha = 0.85f),
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(4.dp)
                        .size(40.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = if (isSaved) Icons.Default.Favorite else Icons.Default.FavoriteBorder,
                            contentDescription = if (isSaved) appString(Res.string.remove_from_saved) else appString(Res.string.save_space),
                            tint = if (isSaved) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }
            Surface(
                color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.9f),
                shape = MaterialTheme.shapes.small,
                modifier = Modifier
                    .align(Alignment.BottomStart)
                    .padding(8.dp)
            ) {
                Text(
                    text = listingType,
                    style = MaterialTheme.typography.labelSmall,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onPrimaryContainer,
                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                )
            }
        }

        Spacer(modifier = Modifier.height(Spacing.md))

        // Title & Price row
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.Top
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.onSurface,
                fontWeight = FontWeight.Bold,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f).padding(end = 8.dp)
            )
            Row(verticalAlignment = Alignment.Bottom) {
                Text(
                    text = com.example.util.NumberFormats.usdAuto(rateUsd),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.ExtraBold,
                    color = MaterialTheme.colorScheme.primary
                )
                Text(
                    text = rateUnit,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        Spacer(modifier = Modifier.height(Spacing.xs))

        // Location
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(
                imageVector = Icons.Default.Place,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.primary,
                modifier = Modifier.size(14.dp)
            )
            Spacer(modifier = Modifier.width(Spacing.xs))
            Text(
                text = location,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }

        Spacer(modifier = Modifier.height(Spacing.sm))

        // Operating hours & Days open badge
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(Spacing.sm),
            verticalAlignment = Alignment.CenterVertically
        ) {
            if (operatingHours != null) {
                Surface(
                    color = MaterialTheme.colorScheme.surfaceVariant,
                    shape = MaterialTheme.shapes.extraSmall
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(Spacing.xs)
                    ) {
                        Icon(
                            imageVector = Icons.Default.AccessTime,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(10.dp)
                        )
                        Text(
                            text = operatingHours,
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
            if (totalDaysOpen != null) {
                Surface(
                    color = MaterialTheme.colorScheme.secondaryContainer.copy(alpha = 0.6f),
                    shape = MaterialTheme.shapes.extraSmall
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(Spacing.xs)
                    ) {
                        Icon(
                            imageVector = Icons.Default.CalendarMonth,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onSecondaryContainer,
                            modifier = Modifier.size(10.dp)
                        )
                        Text(
                            text = totalDaysOpen,
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSecondaryContainer
                        )
                    }
                }
            }
        }

        // Configured Formula Types chips
        if (formulaTypes.isNotEmpty()) {
            Spacer(modifier = Modifier.height(Spacing.sm))
            Row(
                horizontalArrangement = Arrangement.spacedBy(Spacing.xs),
                modifier = Modifier.fillMaxWidth()
            ) {
                formulaTypes.take(3).forEach { formula ->
                    Surface(
                        color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.3f),
                        shape = MaterialTheme.shapes.extraSmall
                    ) {
                        Text(
                            text = formula,
                            style = MaterialTheme.typography.labelSmall,
                            modifier = Modifier.padding(horizontal = 5.dp, vertical = 2.dp),
                            color = MaterialTheme.colorScheme.primary
                        )
                    }
                }
            }
        }

        // Footer: Check Space + WhatsApp buttons
        if (onDetailsClick != null || onWhatsAppClick != null) {
            Spacer(modifier = Modifier.height(Spacing.md))
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.4f))
            Spacer(modifier = Modifier.height(Spacing.sm))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(Spacing.sm)
            ) {
                if (onDetailsClick != null) {
                    CustomButton(
                        text = detailsLabel,
                        onClick = onDetailsClick,
                        variant = CustomButtonVariant.OUTLINED,
                        icon = detailsIcon,
                        modifier = Modifier.weight(1f),
                        compact = true
                    )
                }
                if (onWhatsAppClick != null) {
                    CustomButton(
                        text = appString(Res.string.whatsapp),
                        onClick = onWhatsAppClick,
                        variant = CustomButtonVariant.WHATSAPP,
                        icon = Icons.AutoMirrored.Filled.Chat,
                        modifier = if (onDetailsClick != null) Modifier.weight(1f) else Modifier.fillMaxWidth(),
                        compact = true
                    )
                }
            }
        }
    }
}

/** Elevated: shadow level 1 + hairline · Outlined: hairline only · Filled: surfaceContainer, no border. */
enum class CardVariant { Elevated, Outlined, Filled }

/**
 * The one ProHost card. A clickable card uses Card's own onClick, so the ripple follows the rounded shape and the
 * card is announced as one button.
 */
@Composable
fun ProCard(
    modifier: Modifier = Modifier,
    variant: CardVariant = CardVariant.Elevated,
    containerColor: Color = if (variant == CardVariant.Filled) MaterialTheme.colorScheme.surfaceContainer else MaterialTheme.colorScheme.surface,
    borderColor: Color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.7f),
    shape: CornerBasedShape = MaterialTheme.shapes.large,
    contentPadding: PaddingValues = PaddingValues(Spacing.lg),
    onClick: (() -> Unit)? = null,
    elevation: Dp = if (variant == CardVariant.Elevated) Elevation.level1 else Elevation.level0,
    content: @Composable ColumnScope.() -> Unit
) {
    val colors = CardDefaults.cardColors(containerColor = containerColor)
    val border = if (variant == CardVariant.Filled) null else BorderStroke(1.dp, borderColor)
    val cardElevation = CardDefaults.cardElevation(defaultElevation = elevation, pressedElevation = elevation + Elevation.level1)
    val body: @Composable ColumnScope.() -> Unit = { Column(modifier = Modifier.padding(contentPadding), content = content) }
    if (onClick != null) {
        Card(onClick = onClick, modifier = modifier.fillMaxWidth(), shape = shape, colors = colors, elevation = cardElevation, border = border, content = body)
    } else {
        Card(modifier = modifier.fillMaxWidth(), shape = shape, colors = colors, elevation = cardElevation, border = border, content = body)
    }
}

// =========================================================================
// REUSABLE CHIPS & SEGMENTED CONTROLS
// =========================================================================

/**
 * Standardized ProHost Brand Logo Composable
 * Renders the official pin-shaped mark (workspace silhouette on a two-tone base),
 * which carries its own background/gradient - no surrounding box or border needed.
 */
@Composable
fun ProHostBrandLogo(
    size: Dp = 38.dp,
    @Suppress("ModifierParameter") modifier: Modifier = Modifier
) {
    Image(
        painter = appPainter(AppImage.BRAND_LOGO),
        contentDescription = appString(Res.string.prohost_logo),
        contentScale = ContentScale.Fit,
        modifier = modifier.size(size)
    )
}

/**
 * Authentic Lebanese Cedar Network Badge
 */
@Composable
fun ProHostCedarBadge(
    text: String = "Lebanon Verified",
    isCompact: Boolean = false,
    @Suppress("ModifierParameter") modifier: Modifier = Modifier
) {
    Surface(
        color = MaterialTheme.proColors.successContainer,
        shape = MaterialTheme.shapes.small,
        border = BorderStroke(1.dp, MaterialTheme.proColors.success.copy(alpha = 0.35f)),
        modifier = modifier
    ) {
        Row(
            modifier = Modifier.padding(
                horizontal = if (isCompact) 5.dp else 7.dp,
                vertical = if (isCompact) 2.dp else 3.dp
            ),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(Spacing.xs)
        ) {
            Icon(
                imageVector = Icons.Default.Shield,
                contentDescription = null,
                tint = MaterialTheme.proColors.onSuccessContainer,
                modifier = Modifier.size(if (isCompact) 10.dp else 12.dp)
            )
            Text(
                text = text,
                color = MaterialTheme.proColors.onSuccessContainer,
                fontSize = if (isCompact) 10.sp else 11.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 0.3.sp
            )
        }
    }
}

/**
 * Standardized High-Impact ProHost Brand Top App Bar
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ProHostTopAppBar(
    currentRole: UserRole,
    unreadAlertCount: Int,
    onMenuClick: () -> Unit,
    onAlertsClick: () -> Unit,
    pageTitle: String? = null,
    showBrand: Boolean = true,
    modifier: Modifier = Modifier,
    // Specialists have no drawer: their bar is brand + title + notifications only.
    showMenu: Boolean = true
) {
    Surface(
        color = MaterialTheme.colorScheme.surface,
        tonalElevation = Elevation.level0,
        shadowElevation = Elevation.level2,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f)),
        modifier = modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .statusBarsPadding()
                .padding(horizontal = Spacing.sm, vertical = Spacing.sm),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            // Left: Hamburger Menu + Logo + Brand Title
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(Spacing.sm),
                modifier = Modifier.weight(1f)
            ) {
                if (showMenu) {
                    IconButton(
                        onClick = onMenuClick,
                        modifier = Modifier.testTag("hamburger_menu_button")
                    ) {
                        Icon(
                            imageVector = Icons.Default.Menu,
                            contentDescription = appString(Res.string.open_menu),
                            tint = MaterialTheme.colorScheme.onSurface
                        )
                    }
                } else {
                    Spacer(modifier = Modifier.width(Spacing.xs))
                }

                if (showBrand) {
                    ProHostBrandLogo(size = 34.dp)

                    Column(
                        verticalArrangement = Arrangement.Center
                    ) {
                        Text(
                            text = appString(Res.string.prohost),
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.ExtraBold,
                            color = MaterialTheme.colorScheme.onSurface
                        )

                        Text(
                            text = pageTitle ?: when (currentRole) {
                                UserRole.ADMIN -> sharedText("admin")
                                UserRole.PRO_HOST -> sharedText("host")
                                UserRole.SPECIALIST -> sharedText("member")
                            },
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.SemiBold,
                            color = MaterialTheme.colorScheme.primary
                        )
                    }
                }
            }

            // Right: Push Notification Bell
            // The badge sits outside the IconButton (which clips to its circle), so two
            // digits and "99+" are never cut.
            Box {
                IconButton(
                    onClick = onAlertsClick,
                    modifier = Modifier.testTag("top_bar_notifications_button")
                ) {
                    Icon(
                        imageVector = Icons.Default.Notifications,
                        contentDescription = if (unreadAlertCount > 0) appString(Res.string.notifications_x_unread, unreadAlertCount) else appString(Res.string.notifications),
                        tint = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                if (unreadAlertCount > 0) {
                    ProHostCountBadge(
                        count = unreadAlertCount,
                        modifier = Modifier.align(Alignment.TopEnd).offset(x = 2.dp, y = 2.dp)
                    )
                }
            }
        }
    }
}

/**
 * Animated shimmer placeholder for lists loading their first snapshot.
 * Shows a sweeping highlight across a card-shaped box to replace blank→content flash.
 */
@Composable
fun ShimmerLoadingCard(
    modifier: Modifier = Modifier,
    height: Dp = 80.dp
) {
    val transition = rememberInfiniteTransition(label = "shimmer")
    val translateAnim by transition.animateFloat(
        initialValue = 0f,
        targetValue = 1200f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1200, easing = LinearEasing)
        ),
        label = "shimmer_translate"
    )
    val shimmerBase = MaterialTheme.proColors.shimmerBase
    val shimmerBrush = Brush.horizontalGradient(
        colors = listOf(
            shimmerBase,
            MaterialTheme.proColors.shimmerHighlight,
            shimmerBase
        ),
        startX = translateAnim - 600f,
        endX = translateAnim + 600f
    )
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(height)
            .clip(MaterialTheme.shapes.large)
            .background(shimmerBrush)
    )
}

/** A first-load skeleton: [count] card-shaped shimmers stacked like the list they stand in for. */
@Composable
fun ShimmerLoadingList(
    modifier: Modifier = Modifier,
    count: Int = 4,
    itemHeight: Dp = 120.dp
) {
    Column(
        // Tablets: the skeleton keeps the reading width of the list it stands in for (phones: unchanged).
        modifier = modifier.fillMaxWidth().readingWidth().fillMaxWidth().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(Spacing.md)
    ) {
        repeat(count) { ShimmerLoadingCard(height = itemHeight) }
    }
}

/**
 * Top bar for a Pro Host drawer destination opened full-screen (no bottom nav —
 * these screens live outside the unified Specialist/Pro Host bottom nav). Just
 * the menu icon (to reopen the drawer, exactly like the regular top bar) and the
 * screen's own heading — no brand lockup, no alerts bell, since this isn't the
 * app's home surface.
 */
@Composable
fun ProHostFullScreenTopAppBar(
    title: String,
    onMenuClick: () -> Unit,
    modifier: Modifier = Modifier,
    // Specialists have no drawer: the leading icon goes back instead of opening it.
    isBackNavigation: Boolean = false
) {
    Surface(
        color = MaterialTheme.colorScheme.surface,
        tonalElevation = Elevation.level0,
        shadowElevation = Elevation.level2,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f)),
        modifier = modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .statusBarsPadding()
                .padding(horizontal = Spacing.sm, vertical = Spacing.sm),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(Spacing.sm)
        ) {
            IconButton(
                onClick = onMenuClick,
                modifier = Modifier.testTag(if (isBackNavigation) "top_bar_back_button" else "hamburger_menu_button")
            ) {
                Icon(
                    imageVector = if (isBackNavigation) Icons.AutoMirrored.Filled.ArrowBack else Icons.Default.Menu,
                    contentDescription = if (isBackNavigation) appString(Res.string.back) else appString(Res.string.open_side_navigation_drawer),
                    tint = MaterialTheme.colorScheme.onSurface
                )
            }
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.ExtraBold,
                color = MaterialTheme.colorScheme.onSurface
            )
        }
    }
}




/**
 * Previous / next arrow over a photo carousel: a small translucent circle ([visualSize]) inside a full 48 dp touch
 * target. Mirrors automatically in right-to-left layouts.
 */
@Composable
fun PhotoCarouselArrow(
    forward: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    visualSize: Dp = 32.dp
) {
    Box(
        modifier = modifier
            .size(48.dp)
            .clip(CircleShape)
            .clickable(role = androidx.compose.ui.semantics.Role.Button, onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Box(
            modifier = Modifier.size(visualSize).clip(CircleShape).background(Color.Black.copy(alpha = 0.4f)),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                if (forward) Icons.AutoMirrored.Filled.ArrowForwardIos else Icons.AutoMirrored.Filled.ArrowBackIos,
                contentDescription = if (forward) appString(Res.string.next_photo) else appString(Res.string.previous_photo),
                tint = Color.White,
                modifier = Modifier.size(visualSize / 2)
            )
        }
    }
}

/**
 * Material 3 1.3 padded an outlined field with a label by half of the *token* body-small line height (8 sp); Material 3 1.4 uses half of the
 * *theme's* body-small line height instead (ProHost's is 18 sp, so 9 sp), which moved every labelled field and everything below it down by
 * about 1 dp when Compose was upgraded (migration P3.4). This takes the difference back out, with the same rounding both versions apply
 * (sp to dp to whole pixels), so field positions and sheet heights stay what they were.
 */
@Composable
private fun Modifier.outlinedLabelTopPaddingFix(): Modifier {
    val density = androidx.compose.ui.platform.LocalDensity.current
    val themeLineHeight = MaterialTheme.typography.bodySmall.lineHeight
    val deltaPx = with(density) {
        val tokenHalf = 8.sp.toDp()                                                // Material 3 1.3: TypeScaleTokens.BodySmallLineHeight / 2
        val themeHalf = (if (themeLineHeight.isSp) themeLineHeight else 16.sp).toDp() / 2 // Material 3 1.4: theme body small / 2
        themeHalf.roundToPx() - tokenHalf.roundToPx()
    }
    if (deltaPx == 0) return this
    return this.layout { measurable, constraints ->
        val placeable = measurable.measure(constraints)
        layout(placeable.width, (placeable.height - deltaPx).coerceAtLeast(0)) { placeable.place(0, -deltaPx) }
    }
}
