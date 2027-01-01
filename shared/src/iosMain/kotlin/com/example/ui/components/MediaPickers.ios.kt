package com.example.ui.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import com.example.ios.IosPlatform
import com.example.ui.util.UiMessages
import com.example.ui.util.sharedPlural
import com.example.util.PickedFile

// iOS: PHPicker (images), UIDocumentPicker (documents), UIImagePickerController (camera) through IosPlatform.mediaPicker.

@Composable
actual fun rememberImagePicker(onPicked: (PickedFile) -> Unit): () -> Unit = rememberSinglePhoto(onPicked)

@Composable
actual fun rememberVisualMediaImagePicker(onPicked: (PickedFile) -> Unit): () -> Unit = rememberSinglePhoto(onPicked)

@Composable
actual fun rememberImagesPicker(onPicked: (List<PickedFile>) -> Unit): () -> Unit {
    val callback by rememberUpdatedState(onPicked)
    return remember {
        {
            IosPlatform.mediaPicker?.pickPhotos(0) { urls ->
                readablePhotos(urls).takeIf { it.isNotEmpty() }?.let { callback(it) }
            }
            Unit
        }
    }
}

@Composable
actual fun rememberDocumentPicker(onPicked: (file: PickedFile, displayName: String) -> Unit): () -> Unit {
    val callback by rememberUpdatedState(onPicked)
    return remember {
        {
            IosPlatform.mediaPicker?.pickDocumentFile { url, name ->
                if (url != null) callback(PickedFile(url), name?.takeIf { it.isNotBlank() } ?: "document")
            }
            Unit
        }
    }
}

@Composable
actual fun rememberCameraCapture(onCaptured: (PickedFile) -> Unit): () -> Unit {
    val callback by rememberUpdatedState(onCaptured)
    return remember {
        {
            IosPlatform.mediaPicker?.capturePhoto { url -> if (url != null) callback(PickedFile(url)) }
            Unit
        }
    }
}

@Composable
private fun rememberSinglePhoto(onPicked: (PickedFile) -> Unit): () -> Unit {
    val callback by rememberUpdatedState(onPicked)
    return remember {
        {
            IosPlatform.mediaPicker?.pickPhotos(1) { urls -> readablePhotos(urls).firstOrNull()?.let { callback(it) } }
            Unit
        }
    }
}

/** The photos of a pick that could be read; the others come as "" (still in iCloud and no internet), and the person is told. */
private fun readablePhotos(urls: List<String>): List<PickedFile> {
    val photos = urls.filter { it.isNotBlank() }.map { PickedFile(it) }
    val missing = urls.size - photos.size
    if (missing > 0) UiMessages.show(sharedPlural("photos_not_read", missing, missing), long = true)
    return photos
}
