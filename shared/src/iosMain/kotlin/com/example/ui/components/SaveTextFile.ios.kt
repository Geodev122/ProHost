package com.example.ui.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import com.example.ios.presentAnchored
import com.example.ios.topViewController
import com.example.ui.util.UiMessages
import com.example.ui.util.sharedText
import kotlinx.cinterop.ExperimentalForeignApi
import kotlinx.cinterop.addressOf
import kotlinx.cinterop.usePinned
import platform.Foundation.NSData
import platform.Foundation.NSTemporaryDirectory
import platform.Foundation.NSURL
import platform.Foundation.create
import platform.Foundation.writeToFile
import platform.UIKit.UIActivityViewController

/** iPhone and iPad: writes the file to the app's temporary folder and opens the share sheet with it (Save to Files, AirDrop, Mail). */
@OptIn(ExperimentalForeignApi::class)
@Composable
actual fun rememberSaveTextFile(mimeType: String): (fileName: String, content: String) -> Unit = remember(mimeType) {
    { fileName, content ->
        val bytes = content.encodeToByteArray()
        val data = bytes.usePinned { NSData.create(bytes = it.addressOf(0), length = bytes.size.toULong()) }
        val path = NSTemporaryDirectory() + fileName.replace("/", "-")
        val top = topViewController()
        if (bytes.isNotEmpty() && data.writeToFile(path, atomically = true) && top != null) {
            val sheet = UIActivityViewController(activityItems = listOf(NSURL.fileURLWithPath(path)), applicationActivities = null)
            presentAnchored(top, sheet) // iPad: the sheet needs an anchor
        } else {
            UiMessages.show(sharedText("couldn_t_save_file_please_try_again"), long = true)
        }
    }
}
