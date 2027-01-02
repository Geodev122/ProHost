package com.example.ui.components

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.SystemUpdate
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.window.DialogProperties
import com.example.shared.resources.Res
import com.example.shared.resources.update_now
import com.example.shared.resources.update_window_text
import com.example.shared.resources.update_window_title
import com.example.ui.util.appString

/** A newer version is in the store: one button, no way around it (owner, 2 Jan 2027). On Android it waits under Google Play's own screen. */
@Composable
fun UpdateWindow(onUpdate: () -> Unit) {
    TrackScreen("update_window", "Dialog")
    ProHostDialog(
        onDismissRequest = {},
        properties = DialogProperties(dismissOnBackPress = false, dismissOnClickOutside = false),
        modifier = Modifier.testTag("update_window"),
        icon = { Icon(Icons.Default.SystemUpdate, contentDescription = null) },
        title = { Text(appString(Res.string.update_window_title)) },
        text = { Text(appString(Res.string.update_window_text)) },
        confirmButton = {
            ProPrimaryButton(text = appString(Res.string.update_now), onClick = onUpdate, modifier = Modifier.fillMaxWidth().testTag("update_now"))
        }
    )
}
