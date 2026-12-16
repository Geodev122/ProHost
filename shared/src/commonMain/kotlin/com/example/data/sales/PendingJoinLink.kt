package com.example.data.sales

import com.example.util.KeyValueStores
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * A sales agent's WhatsApp join link (https://pro-host.tech/join/{token}, docs/SALES_API.md B3) that opened the app. The token is
 * kept on this device until the person is signed in with a complete profile; then [com.example.ui.viewmodel.ProHostViewModel]
 * hands it to the `claimJoinLink` callable once, which links the account to that agent. Nothing is shown: the link only says
 * which agent helped. The server accepts a link for 24 h from when the agent made it; the device forgets it after a week.
 */
object PendingJoinLink {
    private const val STORE = "sales"
    private const val KEY = "join_token"
    private const val KEY_AT = "join_token_at"
    private const val KEEP_MS = 7L * 24 * 3600 * 1000

    private val _token = MutableStateFlow<String?>(null)
    val token: StateFlow<String?> = _token.asStateFlow()

    /** Loads a token saved before the app was closed (once the platform's stores are installed). */
    fun restore(nowMillis: Long) {
        val store = KeyValueStores.open(STORE)
        val saved = store.getString(KEY)?.takeIf { it.isNotBlank() } ?: return
        if (nowMillis - store.getLong(KEY_AT, 0L) > KEEP_MS) clear() else _token.value = saved
    }

    /** [token] comes from the router (already checked); the newest link wins. */
    fun offer(token: String?, nowMillis: Long) {
        if (token.isNullOrBlank()) return
        KeyValueStores.open(STORE).put(strings = mapOf(KEY to token), longs = mapOf(KEY_AT to nowMillis))
        _token.value = token
    }

    fun clear() {
        KeyValueStores.open(STORE).put(strings = mapOf(KEY to ""), longs = mapOf(KEY_AT to 0L))
        _token.value = null
    }
}
