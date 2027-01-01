package com.example.ui.components

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import com.example.ui.util.sharedText

/**
 * A thin, always-in-the-same-place banner while the phone has no connection
 * (ProHostRepository.isOfflineMode, com.example.util.Connectivity). Rendered once in the shared app-shell
 * (ProHostNavGraph), so every top-level screen gets offline visibility for free instead
 * of each screen wiring its own collectAsState()-and-render boilerplate.
 */
@Composable
fun OfflineStatusBanner(
    isOffline: Boolean,
    modifier: Modifier = Modifier
) {
    ProHostStatusStrip(
        visible = isOffline,
        message = sharedText("you_re_offline_showing_cached_data"),
        severity = ProHostAlertSeverity.ERROR,
        icon = Icons.Default.CloudOff,
        modifier = modifier
    )
}
