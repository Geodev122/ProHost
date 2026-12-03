package com.example.ui.components

import androidx.compose.runtime.Composable

/**
 * "Save as" for a text file the app made ("Download my data", owner OK 3 Dec 2026). Returns a function to call with the suggested
 * file name and the text. Android: the system Save-as picker (`CreateDocument`), then "Saved."; iPhone: the share sheet with the
 * file (Save to Files, AirDrop, Mail); web: a browser download.
 */
@Composable
expect fun rememberSaveTextFile(mimeType: String): (fileName: String, content: String) -> Unit
