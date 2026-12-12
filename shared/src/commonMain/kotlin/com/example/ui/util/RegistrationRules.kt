package com.example.ui.util

/**
 * Client copy of the server's registration name rule (functions/src/roles/registrationDraft.ts
 * checkRegistrationDraftFormat: 2..100 characters after trimming), so Finish stays off until the server would accept it.
 */
object RegistrationRules {
    const val MIN_NAME_LENGTH = 2
    const val MAX_NAME_LENGTH = 100

    /** Trimmed like JavaScript's `String.prototype.trim` (it also strips U+FEFF, which Kotlin's `trim()` keeps). */
    fun trimLikeServer(name: String): String = name.trim { it.isWhitespace() || it == '\uFEFF' }

    fun isValidFullName(name: String): Boolean = trimLikeServer(name).length in MIN_NAME_LENGTH..MAX_NAME_LENGTH
}
