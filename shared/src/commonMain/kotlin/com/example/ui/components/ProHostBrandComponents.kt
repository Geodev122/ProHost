package com.example.ui.components

import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.liveRegion
import com.example.ui.theme.Elevation
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.SizeTransform
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.animateContentSize
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.draggable
import androidx.compose.foundation.gestures.rememberDraggableState
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.ui.semantics.Role
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ErrorOutline
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.TravelExplore
import androidx.compose.material.icons.filled.WarningAmber
import androidx.compose.material3.BasicAlertDialog
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.ProvideTextStyle
import androidx.compose.material3.BottomSheetDefaults
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.NavigationDrawerItem
import androidx.compose.material3.NavigationDrawerItemDefaults
import androidx.compose.material3.SheetState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.contentColorFor
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.DialogProperties
import com.example.ui.navigation.AppNavTab
import com.example.ui.theme.DrawerShape
import com.example.ui.theme.SheetShape
import com.example.ui.theme.Spacing
import com.example.ui.theme.Radius
import com.example.ui.theme.proColors
import com.example.shared.resources.Res
import com.example.shared.resources.collapse_drawer
import com.example.shared.resources.hide_navigation
import com.example.shared.resources.show_navigation
import com.example.ui.util.appString
import com.example.ui.util.localizedLabel

/**
 * ProHost shared brand component library for the Specialist and Pro Host surfaces.
 *
 * Rules every component here follows:
 *  - No color literals and no fixed brand constants: every color is read from
 *    [MaterialTheme.colorScheme] or [MaterialTheme.proColors], both resolved per
 *    light/dark theme in ProHostTheme, so a theme switch re-colors them with no
 *    component-side branching.
 *  - Corners come from [MaterialTheme.shapes] (medium 12dp / large 16dp) or the
 *    shared [SheetShape]/[DrawerShape]; spacing comes from [Spacing] (4/8/12/16/24/32).
 *  - Orange (`secondary`) marks the primary action / highlight; Special Blue
 *    (`primary`) marks navigation, focus and informational emphasis.
 */

// ---------------------------------------------------------------------------
// Dialogs
// ---------------------------------------------------------------------------

/**
 * Drop-in replacement for Material's `AlertDialog` with the ProHost look: 16dp corners, icon and title
 * on the navy band over the theme surface (owner, 1 Jan 2027: look 4), secondary-variant body text. Same parameter
 * names as `AlertDialog`, so call sites only swap the function name.
 */
@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun ProHostDialog(
    onDismissRequest: () -> Unit,
    confirmButton: @Composable () -> Unit,
    modifier: Modifier = Modifier,
    dismissButton: (@Composable () -> Unit)? = null,
    icon: (@Composable () -> Unit)? = null,
    title: (@Composable () -> Unit)? = null,
    text: (@Composable () -> Unit)? = null,
    shape: Shape = MaterialTheme.shapes.large,
    containerColor: Color = MaterialTheme.colorScheme.surface,
    iconContentColor: Color = MaterialTheme.colorScheme.primary,
    textContentColor: Color = MaterialTheme.colorScheme.onSurfaceVariant,
    tonalElevation: Dp = 3.dp,
    properties: DialogProperties = DialogProperties()
) {
    val onBand = MaterialTheme.proColors.onBrandHeader
    BasicAlertDialog(onDismissRequest = onDismissRequest, modifier = modifier, properties = properties) {
        Surface(
            shape = shape,
            color = containerColor,
            tonalElevation = if (MaterialTheme.proColors.isDark) tonalElevation else Elevation.level0
        ) {
            Column {
                if (title != null || icon != null) {
                    Row(
                        modifier = Modifier.fillMaxWidth().background(brandBandBrush()).padding(horizontal = Spacing.lg, vertical = Spacing.md),
                        horizontalArrangement = Arrangement.spacedBy(Spacing.md),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        // On its own small disc, so a red or blue icon stays readable on the navy.
                        icon?.let {
                            Surface(shape = CircleShape, color = containerColor, contentColor = iconContentColor, modifier = Modifier.size(36.dp)) {
                                Box(contentAlignment = Alignment.Center) { it() }
                            }
                        }
                        title?.let {
                            CompositionLocalProvider(LocalContentColor provides onBand) {
                                ProvideTextStyle(MaterialTheme.typography.titleLarge) {
                                    Box(modifier = Modifier.weight(1f).semantics { heading() }) { it() }
                                }
                            }
                        }
                    }
                }
                Column(modifier = Modifier.padding(start = Spacing.xl, end = Spacing.xl, top = Spacing.lg, bottom = Spacing.lg)) {
                    text?.let {
                        CompositionLocalProvider(LocalContentColor provides textContentColor) {
                            ProvideTextStyle(MaterialTheme.typography.bodyMedium) {
                                Box(modifier = Modifier.weight(1f, fill = false).padding(bottom = Spacing.lg)) { it() }
                            }
                        }
                    }
                    FlowRow(
                        modifier = Modifier.align(Alignment.End),
                        horizontalArrangement = Arrangement.spacedBy(Spacing.sm),
                        verticalArrangement = Arrangement.spacedBy(Spacing.md)
                    ) {
                        dismissButton?.invoke()
                        confirmButton()
                    }
                }
            }
        }
    }
}

// ---------------------------------------------------------------------------
// Bottom sheets
// ---------------------------------------------------------------------------

/**
 * Drop-in replacement for `ModalBottomSheet`: shared 24dp top corners, a navy band with the handle and the title ([ProHostSheetHeader]), white ([com.example.ui.theme.panelContainer]; dark mode: theme surface),
 * a drag handle and a scrim derived from the theme's `scrim`. With [accentTint] the dark-mode sheet
 * takes a faint Special Blue wash (used by the booking flow so the trigger bar and the
 * sheet it opens read as one design); the wash and handle come from `primary`, so they
 * re-tone automatically in dark mode.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ProHostBottomSheet(
    onDismissRequest: () -> Unit,
    modifier: Modifier = Modifier,
    sheetState: SheetState = rememberModalBottomSheetState(),
    accentTint: Boolean = false,
    shape: Shape = SheetShape,
    scrimColor: Color = MaterialTheme.colorScheme.scrim.copy(alpha = 0.40f),
    contentWindowInsets: @Composable () -> WindowInsets = { BottomSheetDefaults.windowInsets },
    content: @Composable ColumnScope.() -> Unit
) {
    val surface = MaterialTheme.colorScheme.surface
    val container = com.example.ui.theme.panelContainer(
        dark = if (accentTint) MaterialTheme.colorScheme.primary.copy(alpha = 0.06f).compositeOver(surface) else surface
    )
    ModalBottomSheet(
        onDismissRequest = onDismissRequest,
        modifier = modifier,
        sheetState = sheetState,
        shape = shape,
        containerColor = container,
        contentColor = contentColorFor(surface),
        // Light mode: no blue tint on the boxes inside (calendar, people), so they stay white.
        tonalElevation = if (MaterialTheme.proColors.isDark) Elevation.level2 else Elevation.level0,
        scrimColor = scrimColor,
        contentWindowInsets = contentWindowInsets,
        dragHandle = {
            Box(modifier = Modifier.fillMaxWidth().background(brandBandBrush()), contentAlignment = Alignment.Center) {
                Box(
                    modifier = Modifier
                        .padding(vertical = Spacing.md)
                        .size(width = 36.dp, height = 4.dp)
                        .clip(CircleShape)
                        .background(MaterialTheme.proColors.onBrandHeader.copy(alpha = 0.6f))
                )
            }
        },
        content = content
    )
}

/** The navy of the profile card, left to right: behind the title of the Ready card and of every bottom sheet (owner, 1 Jan 2027: look 4). */
@Composable
fun brandBandBrush(): Brush =
    Brush.horizontalGradient(listOf(MaterialTheme.proColors.brandHeaderStart, MaterialTheme.proColors.brandHeaderEnd))

/**
 * The title of a [ProHostBottomSheet] (or, with [inDialog], of a pop-up) on the navy band, which continues the sheet's drag handle. Put it
 * first, above the part that scrolls. [inDialog]: a pop-up has no handle above the title, so the band starts here. [leading] and [trailing] (back, close, a menu, a status) take the band's white through the content colour.
 */
@Composable
fun ProHostSheetHeader(
    title: String,
    modifier: Modifier = Modifier,
    subtitle: String? = null,
    icon: ImageVector? = null,
    leading: (@Composable () -> Unit)? = null,
    inDialog: Boolean = false,
    trailing: (@Composable RowScope.() -> Unit)? = null
) {
    val onBand = MaterialTheme.proColors.onBrandHeader
    CompositionLocalProvider(LocalContentColor provides onBand) {
        Row(
            modifier = modifier
                .fillMaxWidth()
                .background(brandBandBrush())
                .padding(
                    start = if (leading != null) Spacing.xs else Spacing.lg,
                    end = if (trailing != null) Spacing.sm else Spacing.lg,
                    top = if (inDialog) Spacing.md else 0.dp,
                    bottom = Spacing.md
                ),
            verticalAlignment = Alignment.CenterVertically
        ) {
            leading?.invoke()
            if (icon != null) {
                Box(
                    modifier = Modifier.size(32.dp).background(onBand.copy(alpha = 0.18f), MaterialTheme.shapes.small),
                    contentAlignment = Alignment.Center
                ) { Icon(icon, contentDescription = null, tint = onBand, modifier = Modifier.size(18.dp)) }
                Spacer(modifier = Modifier.width(Spacing.md))
            }
            Column(modifier = Modifier.weight(1f).semantics(mergeDescendants = true) { heading() }) {
                Text(title, style = MaterialTheme.typography.titleLarge, color = onBand, maxLines = 2, overflow = TextOverflow.Ellipsis)
                if (!subtitle.isNullOrBlank()) {
                    Text(subtitle, style = MaterialTheme.typography.bodySmall, color = onBand.copy(alpha = 0.9f))
                }
            }
            trailing?.invoke(this)
        }
    }
}

// ---------------------------------------------------------------------------
// Alert banners / status strips
// ---------------------------------------------------------------------------

enum class ProHostAlertSeverity { INFO, SUCCESS, WARNING, ERROR }

/**
 * Inline alert banner (rounded card) or, with [fullBleed], an edge-to-edge status strip.
 * Severity maps to the theme-resolved container/on-container pairs, each contrast-checked
 * (>= 4.5:1) in light and dark.
 */
@Composable
fun ProHostAlertBanner(
    message: String,
    modifier: Modifier = Modifier,
    severity: ProHostAlertSeverity = ProHostAlertSeverity.INFO,
    title: String? = null,
    icon: ImageVector? = null,
    fullBleed: Boolean = false,
    action: (@Composable () -> Unit)? = null
) {
    val pro = MaterialTheme.proColors
    val scheme = MaterialTheme.colorScheme
    val (container, content, accent, defaultIcon) = when (severity) {
        ProHostAlertSeverity.INFO -> AlertTone(pro.infoContainer, pro.onInfoContainer, pro.info, Icons.Default.Info)
        ProHostAlertSeverity.SUCCESS -> AlertTone(pro.successContainer, pro.onSuccessContainer, pro.success, Icons.Default.CheckCircle)
        ProHostAlertSeverity.WARNING -> AlertTone(pro.warningContainer, pro.onWarningContainer, pro.warning, Icons.Default.WarningAmber)
        ProHostAlertSeverity.ERROR -> AlertTone(scheme.errorContainer, scheme.onErrorContainer, scheme.error, Icons.Default.ErrorOutline)
    }
    Surface(
        color = container,
        contentColor = content,
        shape = if (fullBleed) RectangleShape else MaterialTheme.shapes.medium,
        border = if (fullBleed) null else BorderStroke(1.dp, accent.copy(alpha = 0.25f)),
        // Banners appear on their own (errors, status): read them out politely.
        modifier = modifier.fillMaxWidth().semantics { liveRegion = androidx.compose.ui.semantics.LiveRegionMode.Polite }
    ) {
        Row(
            modifier = Modifier.padding(horizontal = Spacing.lg, vertical = Spacing.md),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(Spacing.md)
        ) {
            Icon(
                imageVector = icon ?: defaultIcon,
                contentDescription = null,
                tint = accent,
                modifier = Modifier.size(20.dp)
            )
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                if (!title.isNullOrBlank()) {
                    Text(text = title, style = MaterialTheme.typography.titleSmall, color = content)
                }
                Text(text = message, style = MaterialTheme.typography.bodySmall, color = content)
            }
            action?.invoke()
        }
    }
}

private data class AlertTone(val container: Color, val content: Color, val accent: Color, val icon: ImageVector)

/** Animated wrapper used by app-shell strips (offline, update) so they expand/collapse uniformly. */
@Composable
fun ProHostStatusStrip(
    visible: Boolean,
    message: String,
    modifier: Modifier = Modifier,
    severity: ProHostAlertSeverity = ProHostAlertSeverity.INFO,
    icon: ImageVector? = null
) {
    AnimatedVisibility(
        visible = visible,
        enter = expandVertically() + fadeIn(),
        exit = shrinkVertically() + fadeOut(),
        modifier = modifier
    ) {
        ProHostAlertBanner(message = message, severity = severity, icon = icon, fullBleed = true)
    }
}

// ---------------------------------------------------------------------------
// Badges
// ---------------------------------------------------------------------------

/** Numeric notification badge (error-colored, theme-aware) for use inside `BadgedBox`. */
@Composable
fun ProHostCountBadge(count: Int, modifier: Modifier = Modifier) {
    Badge(
        modifier = modifier,
        containerColor = MaterialTheme.colorScheme.error,
        contentColor = MaterialTheme.colorScheme.onError
    ) {
        Text(
            text = if (count > 99) "99+" else count.toString(),
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.Bold,
            maxLines = 1,
            softWrap = false
        )
    }
}

/** Plain "something new" dot badge for use inside `BadgedBox`. */
@Composable
fun ProHostDotBadge(modifier: Modifier = Modifier) {
    Badge(modifier = modifier.size(9.dp), containerColor = MaterialTheme.colorScheme.error)
}

// ---------------------------------------------------------------------------
// Bottom navigation
// ---------------------------------------------------------------------------

/**
 * Space a screen leaves at its bottom so the floating [ProHostBottomNavBar] never covers
 * its last item. 0 when no bar floats over the screen (provided by the app shell).
 */
val LocalBottomNavInset = compositionLocalOf { 0.dp }

/** Height the expanded floating bar takes above the system navigation bar (pill + margins). */
val BottomNavFloatingInset = 88.dp

/** Height the collapsed handle takes above the system navigation bar. */
val BottomNavCollapsedInset = 44.dp

/**
 * Role bottom navigation: a floating pill. The active tab is a filled pill in the role
 * accent (Steel Blue for Specialist, orange for Pro Host — [highlightWithSecondary]) with
 * its label; the others are icons. [collapsed] shrinks it to a small handle with an up
 * arrow (Explore's map); tapping or swiping it up calls [onExpandChange] (true), and the
 * expanded pill shows a down arrow to collapse again when [onExpandChange] is given.
 */
@Composable
fun ProHostBottomNavBar(
    tabs: List<AppNavTab>,
    activeTabId: String,
    onTabSelected: (String) -> Unit,
    highlightWithSecondary: Boolean,
    modifier: Modifier = Modifier,
    collapsed: Boolean = false,
    onExpandChange: ((Boolean) -> Unit)? = null
) {
    val accent = if (highlightWithSecondary) MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.primary
    val onAccent = if (highlightWithSecondary) MaterialTheme.colorScheme.onSecondary else MaterialTheme.colorScheme.onPrimary
    Box(
        modifier = modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(start = 16.dp, end = 16.dp, bottom = 12.dp),
        contentAlignment = Alignment.BottomCenter
    ) {
        AnimatedContent(
            targetState = collapsed && onExpandChange != null,
            transitionSpec = {
                (fadeIn() togetherWith fadeOut()).using(SizeTransform(clip = false))
            },
            label = "BottomNavCollapse"
        ) { isCollapsed ->
            if (isCollapsed) {
                Surface(
                    onClick = { onExpandChange?.invoke(true) },
                    shape = Radius.Full,
                    color = MaterialTheme.colorScheme.surfaceContainerLowest,
                    shadowElevation = Elevation.level3,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f)),
                    modifier = Modifier
                        .size(width = 64.dp, height = 32.dp)
                        .draggable(
                            orientation = Orientation.Vertical,
                            state = rememberDraggableState { delta -> if (delta < -6f) onExpandChange?.invoke(true) }
                        )
                        .testTag("bottom_navigation_handle")
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            Icons.Default.KeyboardArrowUp,
                            contentDescription = appString(Res.string.show_navigation),
                            tint = accent
                        )
                    }
                }
            } else {
                Surface(
                    // A fully rounded floating pill on the lightest surface, soft hairline + level 3 shadow.
                    shape = Radius.Full,
                    color = MaterialTheme.colorScheme.surfaceContainerLowest,
                    shadowElevation = Elevation.level3,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f)),
                    modifier = Modifier
                        .widthIn(max = 480.dp)
                        .fillMaxWidth()
                        .heightIn(min = 64.dp)
                        .testTag("bottom_navigation_bar")
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.sm, vertical = Spacing.sm),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceEvenly
                    ) {
                        tabs.forEach { tab ->
                            BottomNavPillItem(
                                tab = tab,
                                selected = activeTabId == tab.id,
                                accent = accent,
                                onAccent = onAccent,
                                onClick = { onTabSelected(tab.id) },
                                // The selected pill takes its full width (its one-word label is never
                                // cut); the icon-only tabs share what's left.
                                modifier = if (activeTabId == tab.id) Modifier else Modifier.weight(1f, fill = false)
                            )
                        }
                        if (onExpandChange != null) {
                            IconButton(onClick = { onExpandChange(false) }, modifier = Modifier.size(40.dp)) {
                                Icon(
                                    Icons.Default.KeyboardArrowDown,
                                    contentDescription = appString(Res.string.hide_navigation),
                                    tint = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun BottomNavPillItem(
    tab: AppNavTab,
    selected: Boolean,
    accent: Color,
    onAccent: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val container by animateColorAsState(if (selected) accent else Color.Transparent, label = "navItemContainer")
    val content by animateColorAsState(
        if (selected) onAccent else MaterialTheme.colorScheme.onSurfaceVariant,
        label = "navItemContent"
    )
    Row(
        modifier = modifier
            .clip(CircleShape)
            .selectable(selected = selected, onClick = onClick, role = Role.Tab)
            .background(container)
            .animateContentSize(androidx.compose.animation.core.spring(dampingRatio = 0.8f, stiffness = 500f))
            .heightIn(min = 48.dp)
            .padding(horizontal = if (selected) Spacing.lg else Spacing.md)
            .testTag("nav_item_${tab.id}"),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(Spacing.sm)
    ) {
        Icon(
            imageVector = if (selected) tab.selectedIcon else tab.unselectedIcon,
            contentDescription = if (selected) null else localizedLabel(tab.title),
            tint = content,
            modifier = Modifier.size(22.dp)
        )
        if (selected) {
            Text(
                localizedLabel(tab.shortLabel),
                style = MaterialTheme.typography.labelLarge.copy(fontFamily = MaterialTheme.typography.titleLarge.fontFamily) /* Manrope, the theme's display font */,
                fontWeight = FontWeight.ExtraBold,
                color = content,
                maxLines = 1,
                softWrap = false
            )
        }
    }
}

// ---------------------------------------------------------------------------
// Drawer
// ---------------------------------------------------------------------------

/** Drawer panel container: scales with the screen (cap 320dp), rounded on the content edge. */
@Composable
fun ProHostDrawerSheet(
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit
) {
    ModalDrawerSheet(
        modifier = modifier
            .fillMaxWidth(0.86f)
            .widthIn(max = 320.dp),
        drawerShape = DrawerShape,
        // Plain white (no tonal tint) so the drawer matches the white pages and header.
        drawerContainerColor = MaterialTheme.colorScheme.surface,
        drawerTonalElevation = Elevation.level0,
        content = content
    )
}

/**
 * Drawer identity header on the brand gradient. [leading] is the avatar slot,
 * [pill] the optional role chip rendered under the name.
 */
@Composable
fun ProHostDrawerHeader(
    title: String,
    subtitle: String,
    onClose: () -> Unit,
    modifier: Modifier = Modifier,
    leading: @Composable () -> Unit,
    pill: (@Composable () -> Unit)? = null
) {
    val pro = MaterialTheme.proColors
    Box(
        modifier = modifier
            .fillMaxWidth()
            .background(Brush.linearGradient(listOf(pro.brandHeaderStart, pro.brandHeaderEnd)))
            .padding(horizontal = Spacing.xl, vertical = Spacing.xl)
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(Spacing.lg),
            modifier = Modifier.fillMaxWidth()
        ) {
            leading()
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xs)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleMedium,
                    color = pro.onBrandHeader,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                pill?.invoke()
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.labelMedium,
                    color = pro.onBrandHeader.copy(alpha = 0.85f),
                    maxLines = 1, overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                )
            }
            IconButton(onClick = onClose, modifier = Modifier.size(40.dp)) {
                Icon(
                    imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                    contentDescription = appString(Res.string.collapse_drawer),
                    tint = pro.onBrandHeader
                )
            }
        }
    }
}

/** Drawer header avatar: the shared [ProAvatar] at 52 dp on the secondary accent. */
@Composable
fun ProHostDrawerAvatar(initials: String, modifier: Modifier = Modifier, imageUrl: String? = null) {
    ProAvatar(
        initials = initials,
        size = 52.dp,
        imageUrl = imageUrl,
        containerColor = MaterialTheme.colorScheme.secondary,
        contentColor = MaterialTheme.colorScheme.onSecondary,
        modifier = modifier
    )
}

/** Compact role chip for the drawer header: filled when [emphasized], translucent otherwise. */
@Composable
fun ProHostRolePill(text: String, emphasized: Boolean, modifier: Modifier = Modifier) {
    val pro = MaterialTheme.proColors
    val container = if (emphasized) MaterialTheme.colorScheme.secondary else pro.onBrandHeader.copy(alpha = 0.18f)
    val content = if (emphasized) MaterialTheme.colorScheme.onSecondary else pro.onBrandHeader
    Surface(color = container, contentColor = content, shape = MaterialTheme.shapes.extraSmall, modifier = modifier) {
        Text(
            text = text,
            style = MaterialTheme.typography.labelSmall,
            color = content,
            modifier = Modifier.padding(horizontal = Spacing.sm, vertical = Spacing.xs / 2)
        )
    }
}

/** Section label inside drawers ("PRO HOST", "MORE"...). */
@Composable
fun ProHostDrawerSectionLabel(
    text: String,
    modifier: Modifier = Modifier,
    color: Color = MaterialTheme.colorScheme.onSurfaceVariant
) {
    Text(
        text = text,
        style = MaterialTheme.typography.labelSmall,
        color = color,
        letterSpacing = 1.2.sp,
        modifier = modifier.padding(start = Spacing.sm, bottom = Spacing.sm)
    )
}

/** Divider with the drawer's standard vertical rhythm. */
@Composable
fun ProHostDrawerDivider() {
    HorizontalDivider(
        modifier = Modifier.padding(vertical = Spacing.lg),
        thickness = 1.dp,
        color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f)
    )
}

/**
 * Unified drawer row: 12dp pill, Special Blue selected state, [badgeDot] for new-item
 * indication, and an optional [selectedIconTint] (e.g. secondary for Pro Host items).
 */
@Composable
fun ProHostDrawerItem(
    label: String,
    icon: ImageVector,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    badgeDot: Boolean = false,
    selectedIconTint: Color = MaterialTheme.colorScheme.primary,
    emphasized: Boolean = false
) {
    NavigationDrawerItem(
        label = {
            Text(
                label,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = if (emphasized || selected) FontWeight.Bold else FontWeight.SemiBold
            )
        },
        selected = selected,
        onClick = onClick,
        icon = {
            BadgedBox(badge = { if (badgeDot) ProHostDotBadge() }) {
                Icon(
                    icon,
                    contentDescription = null,
                    tint = if (selected) selectedIconTint else MaterialTheme.colorScheme.primary
                )
            }
        },
        shape = MaterialTheme.shapes.medium,
        colors = NavigationDrawerItemDefaults.colors(
            selectedContainerColor = MaterialTheme.colorScheme.primary.copy(alpha = 0.12f),
            selectedTextColor = MaterialTheme.colorScheme.primary,
            unselectedTextColor = MaterialTheme.colorScheme.onSurface
        ),
        modifier = modifier
    )
}

/** Pinned "Explore" call-to-action at the top of every drawer, on the brand gradient. */
@Composable
fun ProHostDrawerHighlight(
    title: String,
    subtitle: String,
    isActive: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    icon: ImageVector = Icons.Default.TravelExplore
) {
    val pro = MaterialTheme.proColors
    Surface(
        onClick = onClick,
        shape = MaterialTheme.shapes.large,
        color = Color.Transparent,
        border = if (isActive) BorderStroke(2.dp, MaterialTheme.colorScheme.secondary) else null,
        modifier = modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier
                .background(Brush.horizontalGradient(listOf(pro.brandHeaderStart, pro.brandHeaderEnd)))
                .padding(horizontal = Spacing.lg, vertical = Spacing.lg),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(40.dp)
                    .background(pro.onBrandHeader.copy(alpha = 0.18f), CircleShape),
                contentAlignment = Alignment.Center
            ) {
                Icon(icon, contentDescription = null, tint = pro.onBrandHeader)
            }
            Spacer(modifier = Modifier.width(Spacing.md))
            Column(modifier = Modifier.weight(1f)) {
                Text(title, color = pro.onBrandHeader, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                Text(subtitle, color = pro.onBrandHeader.copy(alpha = 0.85f), style = MaterialTheme.typography.bodySmall)
            }
            Icon(Icons.AutoMirrored.Filled.ArrowForward, contentDescription = null, tint = pro.onBrandHeader)
        }
    }
}

/**
 * Shows [com.example.ui.util.UiMessages] as Snackbars (inverse surface, optional action such as Undo). While one is
 * on screen, messages go here instead of a Toast.
 */
@Composable
fun ProHostSnackbarHost(modifier: Modifier = Modifier) {
    val state = remember { androidx.compose.material3.SnackbarHostState() }
    androidx.compose.runtime.DisposableEffect(Unit) {
        com.example.ui.util.UiMessages.hosts++
        onDispose { com.example.ui.util.UiMessages.hosts-- }
    }
    androidx.compose.runtime.LaunchedEffect(Unit) {
        com.example.ui.util.UiMessages.messages.collect { message ->
            val result = state.showSnackbar(
                message = message.text,
                actionLabel = message.actionLabel,
                withDismissAction = message.actionLabel == null && message.long,
                duration = when {
                    message.actionLabel != null -> androidx.compose.material3.SnackbarDuration.Long
                    message.long -> androidx.compose.material3.SnackbarDuration.Long
                    else -> androidx.compose.material3.SnackbarDuration.Short
                }
            )
            if (result == androidx.compose.material3.SnackbarResult.ActionPerformed) message.onAction?.invoke()
        }
    }
    androidx.compose.material3.SnackbarHost(state, modifier = modifier.padding(horizontal = Spacing.md)) { data ->
        androidx.compose.material3.Snackbar(
            snackbarData = data,
            shape = Radius.Sm,
            containerColor = MaterialTheme.colorScheme.inverseSurface,
            contentColor = MaterialTheme.colorScheme.inverseOnSurface,
            actionColor = MaterialTheme.colorScheme.inversePrimary,
            dismissActionContentColor = MaterialTheme.colorScheme.inverseOnSurface
        )
    }
}

