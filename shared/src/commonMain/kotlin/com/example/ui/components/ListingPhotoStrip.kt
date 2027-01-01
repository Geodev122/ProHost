package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AddAPhoto
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.unit.dp
import coil3.compose.AsyncImage
import com.example.data.gateway.StorageGateway
import com.example.shared.resources.Res
import com.example.shared.resources.add
import com.example.shared.resources.add_room_image
import com.example.shared.resources.remove_image
import com.example.ui.theme.Spacing
import com.example.ui.util.appString
import com.example.ui.util.sharedText
import com.example.util.PickedFile
import com.example.util.confirmedOrNull

/**
 * A row of photo thumbnails, each with a remove button, and an "Add" tile at the end (the division sheet and the wizard's
 * whole-place step use the same row). [error] is the last upload's failure, shown under the row.
 */
@Composable
fun ListingPhotoStrip(
    urls: List<String>,
    isUploading: Boolean,
    error: String?,
    onAdd: () -> Unit,
    onRemove: (String) -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.xs)) {
        LazyRow(horizontalArrangement = Arrangement.spacedBy(Spacing.sm)) {
            items(urls) { url ->
                Box(modifier = Modifier.size(72.dp)) {
                    AsyncImage(model = url, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                    IconButton(
                        onClick = { onRemove(url) },
                        modifier = Modifier.align(Alignment.TopEnd).size(32.dp)
                    ) {
                        Icon(Icons.Default.Close, contentDescription = appString(Res.string.remove_image), modifier = Modifier.size(14.dp))
                    }
                }
            }
            item {
                Surface(
                    modifier = Modifier
                        .size(72.dp)
                        .clickable(enabled = !isUploading, onClick = onAdd),
                    shape = MaterialTheme.shapes.medium,
                    color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        if (isUploading) {
                            CircularProgressIndicator(modifier = Modifier.size(20.dp))
                        } else {
                            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                Icon(
                                    Icons.Default.AddAPhoto,
                                    contentDescription = appString(Res.string.add_room_image),
                                    modifier = Modifier.size(20.dp),
                                    tint = MaterialTheme.colorScheme.primary
                                )
                                Text(appString(Res.string.add), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary)
                            }
                        }
                    }
                }
            }
        }
        if (error != null) {
            Text(error, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.error)
        }
    }
}

/** One photo may take this long on a slow connection; the storage library itself keeps trying for about 10 minutes offline. */
const val PHOTO_UPLOAD_LIMIT_MS = 60_000L

/** A verification document (a scan can be several MB). */
const val DOCUMENT_UPLOAD_LIMIT_MS = 120_000L

/** What [limitedUpload] brought back: the address, or null, and whether it was given up because nothing answered in time. */
data class UploadOutcome(val url: String?, val timedOut: Boolean = false)

/** Runs one upload for at most [limitMs]: without internet it never answers, and the screen would spin for minutes. */
suspend fun limitedUpload(limitMs: Long, upload: suspend () -> String?): UploadOutcome =
    confirmedOrNull(limitMs) { UploadOutcome(upload()) } ?: UploadOutcome(null, timedOut = true)

/**
 * Uploads [files] one by one with [upload] (which returns the download URL, or null on failure) and returns the URLs that
 * worked plus the message for the ones that did not (null when all worked). A photo that gets no answer within [limitMs] ends the
 * round: the rest would only wait as long again.
 */
suspend fun uploadPickedPhotos(
    files: List<PickedFile>,
    storage: StorageGateway,
    limitMs: Long = PHOTO_UPLOAD_LIMIT_MS,
    upload: suspend (imageId: String, bytes: ByteArray) -> String?
): Pair<List<String>, String?> {
    val urls = mutableListOf<String>()
    var failureCount = 0
    for (file in files) {
        val bytes = com.example.util.FileAccess.require().readBytes(file)
        val outcome = if (bytes != null) limitedUpload(limitMs) { upload(com.example.util.Ids.uuid().take(8), bytes) } else UploadOutcome(null)
        if (outcome.timedOut) {
            val missing = files.size - urls.size
            val noInternet = sharedText("no_internet_try_again")
            return urls to if (urls.isEmpty()) noInternet else sharedText("x_of_x_photos_failed_to_upload_x", missing, files.size, noInternet)
        }
        if (outcome.url != null) urls += outcome.url else failureCount++
    }
    if (failureCount == 0) return urls to null
    val detail = storage.lastUploadFailure ?: sharedText("check_your_connection_and_try_again")
    val message = if (failureCount == files.size) {
        if (files.size == 1) sharedText("couldnt_upload_that_photo_x", detail) else sharedText("couldnt_upload_those_photos_x", detail)
    } else {
        sharedText("x_of_x_photos_failed_to_upload_x", failureCount, files.size, detail)
    }
    return urls to message
}
