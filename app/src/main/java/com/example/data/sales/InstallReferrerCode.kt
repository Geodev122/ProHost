package com.example.data.sales

import android.content.Context
import com.android.installreferrer.api.InstallReferrerClient
import com.android.installreferrer.api.InstallReferrerStateListener
import com.example.util.AppLog
import com.example.util.KeyValueStores

/**
 * A sales agent's code that travelled through the Google Play install: the agent's link page sends people to the store with
 * `referrer=utm_source=agent&…&utm_campaign={CODE}`, and Google Play hands that text to the app. Read once per install; any other
 * referrer is ignored. Only the code is kept ([PendingAgentCode]).
 */
object InstallReferrerCode {
    private const val STORE = "sales"
    private const val KEY_DONE = "install_referrer_read"

    fun readOnce(context: Context) {
        val store = KeyValueStores.open(STORE)
        if (store.getLong(KEY_DONE, 0L) != 0L) return
        val client = InstallReferrerClient.newBuilder(context.applicationContext).build()
        try {
            client.startConnection(object : InstallReferrerStateListener {
                override fun onInstallReferrerSetupFinished(responseCode: Int) {
                    try {
                        when (responseCode) {
                            InstallReferrerClient.InstallReferrerResponse.OK -> {
                                val code = AgentCodes.fromInstallReferrer(client.installReferrer.installReferrer)
                                // A link opened since then is newer than the install.
                                if (code != null && PendingAgentCode.code.value == null) PendingAgentCode.offer(code, System.currentTimeMillis())
                                markRead()
                            }
                            // Not installed from Google Play, or a Play Store too old for it: it will never answer.
                            InstallReferrerClient.InstallReferrerResponse.FEATURE_NOT_SUPPORTED -> markRead()
                            else -> Unit // tried again at the next start
                        }
                    } catch (e: Exception) {
                        AppLog.w(TAG, "Install referrer not read: ${e.message}")
                    } finally {
                        runCatching { client.endConnection() }
                    }
                }

                override fun onInstallReferrerServiceDisconnected() = Unit
            })
        } catch (e: Exception) {
            AppLog.w(TAG, "Install referrer service not reachable: ${e.message}")
        }
    }

    private fun markRead() = KeyValueStores.open(STORE).put(longs = mapOf(KEY_DONE to 1L))

    private const val TAG = "InstallReferrerCode"
}
