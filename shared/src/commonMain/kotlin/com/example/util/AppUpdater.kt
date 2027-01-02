package com.example.util

import kotlinx.coroutines.flow.StateFlow

enum class UpdateState {
    /** Not checked yet. */
    IDLE,
    CHECKING,
    /** The store has a newer version: the update window is up and only updating leaves it (owner, 2 Jan 2027). */
    REQUIRED,
    FAILED,
    UP_TO_DATE
}

/**
 * The app's update window (owner, 2 Jan 2027: no ribbon inside the page; a window over the whole screen that only updating leaves).
 * Android: Google Play's own full-screen update (`InAppUpdateManager`), with [com.example.ui.components.UpdateWindow] under it for
 * whoever closes it. iPhone: Apple's own alert, which opens the App Store page (`IosAppUpdater`).
 * It shows only when the store itself says it has a newer version; with no connection, or no answer, nothing is shown.
 */
interface AppUpdater {
    val updateState: StateFlow<UpdateState>

    /** Asks the store; when it has a newer version its update screen opens by itself. */
    fun checkForAppUpdate()

    /** The update window's one button. */
    fun openStoreUpdate()

    /** True when the platform draws the window itself (Apple's alert), so the shared one stays away. */
    val drawsItsOwnWindow: Boolean get() = false
}

object UpdateRules {
    /** The app asks again when it comes back after this long; a short trip (photo picker, payment, a call) never interrupts. */
    const val AWAY_MILLIS = 10 * 60 * 1000L

    fun dueOnReturn(leftAtMillis: Long, nowMillis: Long): Boolean = leftAtMillis > 0 && nowMillis - leftAtMillis >= AWAY_MILLIS

    /** "1.0.10" is newer than "1.0.9" and than "1.0"; anything that isn't numbers and dots is never newer, so no one is stopped by it. */
    fun isNewer(inStore: String?, installed: String?): Boolean {
        val store = parts(inStore) ?: return false
        val mine = parts(installed) ?: return false
        for (i in 0 until maxOf(store.size, mine.size)) {
            val a = store.getOrElse(i) { 0 }
            val b = mine.getOrElse(i) { 0 }
            if (a != b) return a > b
        }
        return false
    }

    /** False when the store's version needs a newer phone system than this one: that person can't update, so they are not stopped. */
    fun runsHere(neededSystem: String?, thisSystem: String?): Boolean = !isNewer(neededSystem, thisSystem)

    private fun parts(version: String?): List<Int>? =
        version?.trim()?.takeIf { it.isNotEmpty() }?.split('.')?.map { it.toIntOrNull() ?: return null }
}
