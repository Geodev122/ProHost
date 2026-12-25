package com.example.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ContentPaste
import androidx.compose.material.icons.filled.LocalOffer
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import com.example.data.sales.AgentCodeState
import com.example.data.sales.AgentCodes
import com.example.shared.resources.Res
import com.example.shared.resources.agent_code_active
import com.example.shared.resources.agent_code_active_x
import com.example.shared.resources.agent_code_apply
import com.example.shared.resources.agent_code_discount_below
import com.example.shared.resources.agent_code_label
import com.example.shared.resources.agent_code_paste
import com.example.shared.resources.agent_code_question
import com.example.shared.resources.agent_code_use_another
import com.example.ui.theme.Spacing
import com.example.ui.util.appString
import com.example.ui.util.sharedText

/**
 * "Have a code?" on the Premium page (owner, 25 Dec 2026). Closed it is one quiet line; open it is a field. A code that came from an
 * agent's link shows filled in and locked: "Maya's code is active". [onApply] gets the typed code and answers the text to show under
 * the field, or null when the code was taken. [onPaste] reads the clipboard, where the link's page puts the code: an install from the App
 * Store can't carry it, and one from Google Play started inside a social app may lose it.
 */
@Composable
fun AgentCodeCard(
    state: AgentCodeState,
    discountShown: Boolean,
    onApply: (code: String, done: (errorText: String?) -> Unit) -> Unit,
    onPaste: (() -> String?)?,
    modifier: Modifier = Modifier,
    initiallyOpen: Boolean = false,
) {
    var open by rememberSaveable { mutableStateOf(initiallyOpen) }
    var input by rememberSaveable { mutableStateOf("") }
    var error by rememberSaveable { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    val scheme = MaterialTheme.colorScheme

    fun apply(raw: String) {
        if (busy) return
        val code = AgentCodes.normalize(raw)
        if (code == null) {
            error = sharedText("agent_code_invalid")
            return
        }
        busy = true
        error = null
        onApply(code) { text ->
            busy = false
            error = text
            if (text == null) { open = false; input = "" }
        }
    }

    if (state.isActive && !open) {
        ProCard(modifier = modifier, variant = CardVariant.Outlined, contentPadding = PaddingValues(Spacing.md)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.sm)) {
                Icon(Icons.Default.LocalOffer, contentDescription = null, tint = scheme.secondary, modifier = Modifier.size(20.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        if (state.label.isNotBlank()) appString(Res.string.agent_code_active_x, state.label)
                        else appString(Res.string.agent_code_active, state.code.orEmpty()),
                        style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = scheme.onSurface
                    )
                    if (discountShown) {
                        Text(appString(Res.string.agent_code_discount_below), style = MaterialTheme.typography.bodySmall, color = scheme.onSurfaceVariant)
                    }
                }
                Text(state.code.orEmpty(), style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold, color = scheme.onSurfaceVariant)
                if (state.locked) Icon(Icons.Default.Lock, contentDescription = null, tint = scheme.onSurfaceVariant, modifier = Modifier.size(16.dp))
            }
            // Filled in because the agent added this account; the person may still have someone else's code.
            if (!state.locked) TextButton(onClick = { open = true }) { Text(appString(Res.string.agent_code_use_another)) }
        }
        return
    }
    if (!open) {
        TextButton(onClick = { open = true }, modifier = modifier) {
            Icon(Icons.Default.LocalOffer, contentDescription = null, modifier = Modifier.size(18.dp))
            Text("  " + appString(Res.string.agent_code_question), fontWeight = FontWeight.SemiBold)
        }
        return
    }
    ProCard(modifier = modifier, variant = CardVariant.Outlined, contentPadding = PaddingValues(Spacing.md)) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.sm)) {
            InputField(
                value = input,
                onValueChange = { input = it.take(80); error = null },
                label = appString(Res.string.agent_code_label),
                modifier = Modifier.fillMaxWidth(),
                isError = error != null,
                errorMessage = error,
                enabled = !busy,
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters, autoCorrectEnabled = false, imeAction = ImeAction.Done),
                keyboardActions = KeyboardActions(onDone = { apply(input) }),
            )
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.sm)) {
                if (onPaste != null) {
                    OutlinedButton(
                        onClick = {
                            val code = AgentCodes.normalize(onPaste())
                            if (code == null) error = sharedText("agent_code_paste_empty") else { input = code; apply(code) }
                        },
                        enabled = !busy
                    ) {
                        Icon(Icons.Default.ContentPaste, contentDescription = null, modifier = Modifier.size(18.dp))
                        Text(" " + appString(Res.string.agent_code_paste))
                    }
                }
                Button(onClick = { apply(input) }, enabled = !busy && input.isNotBlank(), modifier = Modifier.weight(1f)) {
                    if (busy) CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp)
                    else Text(appString(Res.string.agent_code_apply))
                }
            }
        }
    }
}
