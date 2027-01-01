package com.example.util

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.withTimeoutOrNull

/** A picture upload stops waiting after this long (the storage SDK itself tries for about 10 minutes). */
private const val UPLOAD_LIMIT_MS = 60_000L

/**
 * Whether the phone has no connection at all (flight mode, no signal), as the system reports it. Android: `AndroidConnectivity`;
 * iOS: `ConnectivityWatch.swift`. Never true where nothing reports (web console, tests). A connection that doesn't reach the
 * internet still counts as one.
 */
object Connectivity {
    private val _offline = MutableStateFlow(false)
    val offline: StateFlow<Boolean> = _offline.asStateFlow()

    fun report(offline: Boolean) { _offline.value = offline }
}

/** Runs a picture upload; null when it failed, took over a minute or there is no connection (an upload is not queued like a Firestore write). */
suspend fun uploadOrNull(upload: suspend () -> String?): String? =
    if (Connectivity.offline.value) null else withTimeoutOrNull(UPLOAD_LIMIT_MS) { upload() }
