package com.example.ui.components

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import com.example.ui.util.UiMessages
import com.example.ui.util.sharedText

/** Android: the Storage Access Framework Save-as picker, like the admin exports (`FileExportLauncher`). */
@Composable
actual fun rememberSaveTextFile(mimeType: String): (fileName: String, content: String) -> Unit {
    val context = LocalContext.current
    var pendingContent by remember { mutableStateOf<String?>(null) }
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument(mimeType)) { uri: Uri? ->
        val content = pendingContent
        pendingContent = null
        if (uri == null || content == null) return@rememberLauncherForActivityResult
        try {
            context.contentResolver.openOutputStream(uri)?.use { it.write(content.toByteArray(Charsets.UTF_8)) }
            UiMessages.show(sharedText("saved"))
        } catch (e: Exception) {
            UiMessages.show(com.example.util.friendlyErrorMessage(e, sharedText("couldn_t_save_file_please_try_again")), long = true)
        }
    }
    return { fileName, content ->
        pendingContent = content
        launcher.launch(fileName)
    }
}
