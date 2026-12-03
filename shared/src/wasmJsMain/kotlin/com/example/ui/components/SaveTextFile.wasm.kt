package com.example.ui.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember

/** Web: a browser download of the text. */
@Composable
actual fun rememberSaveTextFile(mimeType: String): (fileName: String, content: String) -> Unit =
    remember(mimeType) { { fileName, content -> downloadTextFile(fileName, content, mimeType) } }

private fun downloadTextFile(name: String, text: String, mime: String) {
    js("var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name; document.body.appendChild(a); a.click(); a.remove();")
}
