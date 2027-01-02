package com.example.util

import kotlin.concurrent.Volatile

/**
 * Why the last write to Firestore was refused. The gateways answer only true or false (every screen is written for that), so a save
 * that the server refuses looked like a bad connection and left no trace anywhere. The gateways note the SDK's error here; a screen
 * that needs the difference reads it right after a `false`.
 */
object SaveFailures {
    const val REFUSED = "PERMISSION_DENIED"

    @Volatile
    private var pending: String? = null

    /** The code of the latest failed save and how many there were, for [AppHealth]; [take] doesn't change them. */
    @Volatile
    var last: String = "UNKNOWN"
        private set

    @Volatile
    var count: Int = 0
        private set

    /** Called by the gateways with the SDK's message: Android "PERMISSION_DENIED: …", iPhone "Missing or insufficient permissions." */
    fun note(message: String?) { codeOf(message).let { pending = it; last = it }; count++ }

    /** The last noted code, once: a later failure without a note must not inherit it. */
    fun take(): String = (pending ?: "UNKNOWN").also { pending = null }

    fun codeOf(message: String?): String {
        val text = message.orEmpty()
        return when {
            text.contains("PERMISSION_DENIED") || text.contains("insufficient permissions", ignoreCase = true) -> REFUSED
            text.contains("UNAUTHENTICATED") -> "UNAUTHENTICATED"
            text.contains("UNAVAILABLE") || text.contains("offline", ignoreCase = true) -> "UNAVAILABLE"
            text.contains("INVALID_ARGUMENT") || text.contains("maximum size", ignoreCase = true) || text.contains("too large", ignoreCase = true) -> "INVALID_ARGUMENT"
            text.contains("RESOURCE_EXHAUSTED") || text.contains("quota", ignoreCase = true) -> "RESOURCE_EXHAUSTED"
            text.contains("NOT_FOUND") || text.contains("No document to update") -> "NOT_FOUND"
            text.contains("FAILED_PRECONDITION") -> "FAILED_PRECONDITION"
            text.contains("DEADLINE_EXCEEDED") -> "DEADLINE_EXCEEDED"
            text.contains("ABORTED") -> "ABORTED"
            text.contains("INTERNAL") -> "INTERNAL"
            else -> "UNKNOWN"
        }
    }
}
