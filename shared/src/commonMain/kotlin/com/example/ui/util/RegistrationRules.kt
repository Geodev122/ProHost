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

    /**
     * What stops Profile details from being saved, as a string resource name, or null: the sign-up checks for the fields the member
     * changed. An emptied name once counted as "never registered" and brought the sign-up form back; an emptied number was stored as
     * the bare country code.
     */
    fun profileFormError(storedName: String, name: String, storedPhone: String, phone: String): String? = when {
        name != storedName && !isValidFullName(name) -> "name_length_error"
        phone != storedPhone && !com.example.data.model.isPlausibleE164(phone) -> "please_enter_your_whatsapp_number_with_its"
        else -> null
    }
}
