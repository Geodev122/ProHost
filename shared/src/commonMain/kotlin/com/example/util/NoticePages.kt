package com.example.util

/**
 * Pages inside a tab that a notification can open by name (`targetTab` in functions/src/notifications/noticeRules.ts). The shell goes to
 * the tab, then the tab's screen opens the page once. An app without a page's name ignores the tap, so the server sends these only to an
 * app that says it knows them: [LEVEL] is saved as `noticeLevel` on the profile. Raise it when a page is added.
 */
object NoticePages {
    /** The incentive program's page, over Profile. */
    const val INCENTIVE_PROGRAM = "incentive_program"
    /** The wizard for a new place, over My Listings. */
    const val ADD_LISTING = "add_listing"
    const val LEVEL = 1

    /** The tab [target] opens over, or null when it is a tab itself. */
    fun tabOf(target: String): String? = when (target) {
        INCENTIVE_PROGRAM -> "pro_profile"
        ADD_LISTING -> "manage_listings"
        else -> null
    }
}
