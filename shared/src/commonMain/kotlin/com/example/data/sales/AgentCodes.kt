package com.example.data.sales

import com.example.util.KeyValueStores
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * A sales agent's personal code (docs/SALES_API.md, "Agent codes"). It comes from the agent's link (https://pro-host.tech/c/{CODE}), from
 * Google Play's install referrer when the app was installed through that link, or is typed or pasted on the Premium page. The server
 * alone decides what it does (`claimAgentCode`); the prices come only from the store.
 */
object AgentCodes {
    /** Same shape the server checks (functions/src/sales/agentCodes.ts normalizeCode; shared cases in AgentCodesTest). */
    private val CODE = Regex("^[A-Z]{2,10}[0-9]{2,5}$")
    private val LINK = Regex("/c/([^/?#\\s]+)", RegexOption.IGNORE_CASE)

    /** "MAYA27" from "maya 27", "Maya-27" or a text holding the link; null when it can't be an agent code. */
    fun normalize(raw: String?): String? {
        if (raw == null) return null
        val body = LINK.find(raw)?.groupValues?.get(1) ?: raw
        return body.uppercase().filterNot { it.isWhitespace() || it == '-' || it == '_' }.takeIf { CODE.matches(it) }
    }

    /** The code in Google Play's install referrer (`utm_source=agent&…&utm_campaign={CODE}`, set by the link's page); null for any other. */
    fun fromInstallReferrer(referrer: String?): String? {
        val params = referrer.orEmpty().split('&').mapNotNull {
            val i = it.indexOf('=')
            if (i <= 0) null else it.substring(0, i) to it.substring(i + 1)
        }.toMap()
        return if (params["utm_source"] == "agent") normalize(params["utm_campaign"]) else null
    }
}

/** What the Premium page shows, as the server answers it. [locked]: a code was already used on this account. */
data class AgentCodeState(val code: String?, val label: String, val eligible: Boolean, val locked: Boolean) {
    /** A code is active and the store's new-customer offer may be shown. */
    val isActive: Boolean get() = eligible && code != null

    companion object {
        val NONE = AgentCodeState(null, "", eligible = false, locked = false)
    }
}

/** One answer of `claimAgentCode`: [outcome] is null when the call only read the state. */
data class AgentCodeReply(val outcome: String?, val state: AgentCodeState) {
    companion object {
        const val LINKED = "linked"
        const val ALREADY_LINKED = "already_linked"
        const val LOCKED = "locked"
        const val NOT_NEW = "not_new"
        const val INVALID = "invalid"

        fun from(data: Map<*, *>?): AgentCodeReply = AgentCodeReply(
            outcome = data?.get("outcome") as? String,
            state = AgentCodeState(
                code = data?.get("code") as? String,
                label = data?.get("label") as? String ?: "",
                eligible = data?.get("eligible") == true,
                locked = data?.get("locked") == true,
            )
        )

        /** The text to show for an outcome that didn't activate the code (string resource name); null when it did. */
        fun errorText(outcome: String?): String? = when (outcome) {
            LINKED, ALREADY_LINKED -> null
            LOCKED -> "agent_code_locked"
            NOT_NEW -> "agent_code_not_new"
            INVALID -> "agent_code_invalid"
            else -> "agent_code_try_again"
        }
    }
}

/** A code that came by link or install, kept on this device until the person is registered and the server took it (30 days at most). */
object PendingAgentCode {
    private const val STORE = "sales"
    private const val KEY = "agent_code"
    private const val KEY_AT = "agent_code_at"
    private const val KEEP_MS = 30L * 24 * 3600 * 1000

    private val _code = MutableStateFlow<String?>(null)
    val code: StateFlow<String?> = _code.asStateFlow()

    /** Loads a code saved before the app was closed (once the platform's stores are installed). */
    fun restore(nowMillis: Long) {
        val store = KeyValueStores.open(STORE)
        val saved = AgentCodes.normalize(store.getString(KEY)) ?: return
        if (nowMillis - store.getLong(KEY_AT, 0L) > KEEP_MS) clear() else _code.value = saved
    }

    /** The newest link wins. */
    fun offer(raw: String?, nowMillis: Long) {
        val code = AgentCodes.normalize(raw) ?: return
        KeyValueStores.open(STORE).put(strings = mapOf(KEY to code), longs = mapOf(KEY_AT to nowMillis))
        _code.value = code
    }

    fun clear() {
        KeyValueStores.open(STORE).put(strings = mapOf(KEY to ""), longs = mapOf(KEY_AT to 0L))
        _code.value = null
    }
}
