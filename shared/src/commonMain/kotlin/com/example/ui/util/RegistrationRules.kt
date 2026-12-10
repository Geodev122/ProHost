package com.example.ui.util

/**
 * Client copy of the server's registration name rule (functions/src/roles/registrationDraft.ts
 * checkRegistrationDraftFormat: 2..100 characters after trimming), so Finish stays off until the server would accept it.
 */
object RegistrationRules {
    const val NAME_MIN = 2
    const val NAME_MAX = 100

    fun isValidFullName(name: String): Boolean = name.trim().length in NAME_MIN..NAME_MAX
}
