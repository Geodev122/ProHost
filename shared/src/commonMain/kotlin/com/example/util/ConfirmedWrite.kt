package com.example.util

import kotlinx.coroutines.withTimeoutOrNull

/** How long a screen waits for the server to confirm a saved or sent thing before it says so. */
const val WRITE_CONFIRM_MS = 12_000L

/**
 * Runs a server write and waits at most [timeoutMs] for its answer; null = not confirmed yet. Without internet a Firestore write
 * never answers: it stays queued on the phone and goes out when the connection is back, so a screen that just awaits it spins for
 * ever. On null the caller frees the screen and shows `saved_will_send_when_online` (never "try again": the write is queued and a
 * second one would be a duplicate). For a callable or an upload, which is not queued, show `no_internet_try_again` instead.
 */
suspend fun <T : Any> confirmedOrNull(timeoutMs: Long = WRITE_CONFIRM_MS, write: suspend () -> T): T? =
    withTimeoutOrNull(timeoutMs) { write() }
