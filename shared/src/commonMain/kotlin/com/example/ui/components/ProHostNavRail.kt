package com.example.ui.components

import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.NavigationRailItemDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.shared.resources.Res
import com.example.shared.resources.open_menu
import com.example.ui.navigation.AppNavTab
import com.example.ui.theme.Spacing
import com.example.ui.util.appString
import com.example.ui.util.localizedLabel

/**
 * The tablet's tab bar (owner, 19 Dec 2026): a rail on the start edge (the right in Arabic) with the same tabs, order and accent as
 * the phone's floating pill ([ProHostBottomNavBar]). Every tab shows its icon and its one-word label; the selected one sits on a pill
 * in the role accent (Steel Blue specialist, orange Pro Host). [onOpenMenu] adds ☰ at the top for roles with a drawer.
 */
@Composable
fun ProHostNavRail(
    tabs: List<AppNavTab>,
    activeTabId: String,
    onTabSelected: (String) -> Unit,
    highlightWithSecondary: Boolean,
    modifier: Modifier = Modifier,
    onOpenMenu: (() -> Unit)? = null
) {
    val accent = if (highlightWithSecondary) MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.primary
    val onAccent = if (highlightWithSecondary) MaterialTheme.colorScheme.onSecondary else MaterialTheme.colorScheme.onPrimary
    NavigationRail(
        modifier = modifier.fillMaxHeight().testTag("navigation_rail"),
        containerColor = MaterialTheme.colorScheme.surfaceContainerLowest,
        header = if (onOpenMenu != null) {
            {
                IconButton(onClick = onOpenMenu, modifier = Modifier.size(48.dp)) {
                    Icon(Icons.Default.Menu, contentDescription = appString(Res.string.open_menu))
                }
            }
        } else null
    ) {
        Spacer(Modifier.height(Spacing.md))
        tabs.forEach { tab ->
            val selected = activeTabId == tab.id
            NavigationRailItem(
                selected = selected,
                onClick = { onTabSelected(tab.id) },
                icon = {
                    Icon(
                        imageVector = if (selected) tab.selectedIcon else tab.unselectedIcon,
                        contentDescription = null,
                        modifier = Modifier.size(24.dp)
                    )
                },
                label = {
                    Text(
                        localizedLabel(tab.shortLabel),
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = if (selected) FontWeight.ExtraBold else FontWeight.Medium,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                },
                alwaysShowLabel = true,
                colors = NavigationRailItemDefaults.colors(
                    selectedIconColor = onAccent,
                    selectedTextColor = accent,
                    indicatorColor = accent,
                    unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                    unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant
                ),
                modifier = Modifier.testTag("rail_item_${tab.id}")
            )
            Spacer(Modifier.height(Spacing.xs))
        }
    }
}

/** The rail's width on tablets; the shell pads the page by it. */
val NavRailWidth = 80.dp

/** Space between items in a tablet's two panes. */
val TwoPaneGap = Spacing.lg


/** Width of the list beside a map or a detail on a tablet on its side: one card wide. */
val ListPaneWidth = 400.dp
