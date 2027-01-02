package com.example.ios

import com.example.data.repository.RepositoryDefaults
import com.example.util.AppHealth
import com.example.util.AppInfo
import com.example.util.HealthPhone
import com.example.util.KeyValueStores
import com.example.util.nowMillis
import platform.Foundation.NSBundle
import platform.UIKit.UIDevice
import kotlin.experimental.ExperimentalNativeApi

/** iPhone part of [AppHealth]: the phone's technical name, and crashes (Kotlin's as they happen, any other at the next start). */
internal object IosAppHealth {
    private const val STORE = "app_health_ios"
    private const val NOTED = "crash_noted"
    private var installed = false

    @OptIn(ExperimentalNativeApi::class)
    fun install(device: String, endedInACrash: Boolean) {
        if (installed) return
        installed = true
        KeyValueStores.open = { name -> IosKeyValueStore(name) }
        (NSBundle.mainBundle.objectForInfoDictionaryKey("CFBundleShortVersionString") as? String)?.let { AppInfo.versionName = it }
        AppHealth.install(
            HealthPhone("ios", if (Platform.isDebugBinary) "debug" else "release", UIDevice.currentDevice.systemVersion, device) { IosSeams.language() },
            send = { RepositoryDefaults.functions().recordAppHealth(it) }
        )
        val store = KeyValueStores.open(STORE)
        if (endedInACrash && store.getString(NOTED).isNullOrEmpty()) AppHealth.crash("APP_CRASH", at = nowMillis())
        store.put(mapOf(NOTED to ""))
        // Kotlin calls this for an exception nobody caught; the app then ends exactly as it did without it, and Crashlytics has the details.
        setUnhandledExceptionHook { e ->
            AppHealth.crash(e::class.simpleName ?: "KOTLIN_CRASH")
            store.putNow(mapOf(NOTED to "1")) // on the disk before the app ends, or the next start would count this crash again
            terminateWithUnhandledException(e)
        }
    }
}
