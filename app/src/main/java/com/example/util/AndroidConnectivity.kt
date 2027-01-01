package com.example.util

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network

/** Android part of [Connectivity]: the system's default network, watched for the life of the app (ProHostApplication). */
object AndroidConnectivity {
    fun install(context: Context) {
        try {
            val manager = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return
            // The callback says nothing when the app starts without a network.
            Connectivity.report(offline = manager.activeNetwork == null)
            manager.registerDefaultNetworkCallback(object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) = Connectivity.report(offline = false)
                override fun onLost(network: Network) = Connectivity.report(offline = true)
            })
        } catch (e: Exception) {
            android.util.Log.w("AndroidConnectivity", "Connection watch unavailable: ${e.message}")
        }
    }
}
