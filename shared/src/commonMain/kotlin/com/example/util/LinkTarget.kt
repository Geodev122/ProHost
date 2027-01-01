package com.example.util

/**
 * Where the last notification tap or link should land. Both phones keep one and hand it to the shell (`ProHostAppRoot`), which
 * opens each [nonce] once.
 */
data class LinkTarget(
    val tab: String? = null,
    val bookingId: String? = null,
    val spaceId: String? = null,
    val roomId: String? = null,
    val emailVerified: Boolean = false,
    /** Grows on every tap or link that names a page, so a second tap to the same page opens it again. */
    val nonce: Long = 0L
) {
    /**
     * A new tap or link replaces the one before, so a listing link never goes to an older push's page first. One that names no page
     * (a join link, the email return, the launcher icon) keeps what still waits for a sign-in.
     */
    fun next(
        tab: String? = null, bookingId: String? = null, spaceId: String? = null, roomId: String? = null, emailVerified: Boolean = false
    ): LinkTarget {
        val verified = emailVerified || this.emailVerified
        if (tab.isNullOrBlank() && bookingId.isNullOrBlank() && spaceId.isNullOrBlank()) return copy(emailVerified = verified)
        return LinkTarget(
            tab = tab?.takeIf { it.isNotBlank() },
            bookingId = bookingId?.takeIf { it.isNotBlank() },
            spaceId = spaceId?.takeIf { it.isNotBlank() },
            roomId = roomId?.takeIf { it.isNotBlank() },
            emailVerified = verified,
            nonce = nonce + 1
        )
    }
}
