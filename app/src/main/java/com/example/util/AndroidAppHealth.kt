package com.example.util

import android.app.ActivityManager
import android.app.ApplicationExitInfo
import android.content.Context
import android.os.Build
import com.example.BuildConfig
import com.example.data.repository.RepositoryDefaults
import com.google.android.play.core.install.InstallException
import com.google.android.play.core.install.model.InstallErrorCode
import kotlin.concurrent.thread

/** Android part of [AppHealth]: the phone's technical name, crashes as they happen, and the ends the system tells of at the next start. */
object AndroidAppHealth {
    private const val STORE = "app_health_android"
    private const val SEEN = "exits_seen"

    fun install(context: Context) {
        // The unit tests start ProHostApplication too; they must never reach the live record.
        if (Build.FINGERPRINT == "robolectric") return
        AppHealth.install(
            HealthPhone(
                "android", if (BuildConfig.DEBUG) "debug" else "release", Build.VERSION.RELEASE.orEmpty(), "${Build.MANUFACTURER} ${Build.MODEL}"
            ) { com.example.ui.util.AppLanguage.current() },
            send = { RepositoryDefaults.functions().recordAppHealth(it) }
        )
        recordCrashes()
        val app = context.applicationContext
        if (Build.VERSION.SDK_INT >= 30) thread(name = "app-health", isDaemon = true) { runCatching { earlierEnds(app) } }
    }

    /** Before the handler that was there (Crashlytics, then the system), which still runs. */
    internal fun recordCrashes() {
        val next = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { thread, e ->
            AppHealth.crash(e.javaClass.simpleName)
            next?.uncaughtException(thread, e)
        }
    }

    /** A frozen app, a crash in native code or the system closing it in front of the person: nothing in the app itself sees these. */
    @androidx.annotation.RequiresApi(30)
    private fun earlierEnds(app: Context) {
        val store = KeyValueStores.open(STORE)
        val seen = store.getLong(SEEN, 0L)
        store.put(longs = mapOf(SEEN to nowMillis()))
        if (seen == 0L) return // the first run of a version that records
        val manager = app.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager ?: return
        manager.getHistoricalProcessExitReasons(null, 0, 10).filter { it.timestamp > seen }.forEach { end ->
            codeOf(end.reason, inFront = end.importance <= ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND)
                ?.let { AppHealth.crash(it, at = end.timestamp) }
        }
    }

    /** Null for an end that isn't a failure, or that [recordCrashes] has recorded. */
    internal fun codeOf(reason: Int, inFront: Boolean): String? = when (reason) {
        ApplicationExitInfo.REASON_ANR -> "NOT_RESPONDING"
        ApplicationExitInfo.REASON_CRASH_NATIVE -> "NATIVE_CRASH"
        ApplicationExitInfo.REASON_INITIALIZATION_FAILURE -> "START_FAILED"
        ApplicationExitInfo.REASON_LOW_MEMORY -> if (inFront) "LOW_MEMORY" else null
        else -> null
    }

    fun updateCheckFailed(context: Context, e: Exception) {
        val hasPlay = runCatching { context.packageManager.getPackageInfo("com.android.vending", 0) }.isSuccess
        when (val code = updateFailure(e, hasPlay)) {
            null -> AppHealth.user(HealthOp.UPDATE_CHECK)
            else -> AppHealth.failed(HealthOp.UPDATE_CHECK, code)
        }
    }

    /**
     * Null for a copy that didn't come from Google Play, or a phone without it: it can't be told of an update, which is not a failure.
     * Play's other exceptions have shortened class names ("zzy") that say nothing, so they get one name of ours.
     */
    internal fun updateFailure(e: Exception, hasPlay: Boolean): String? = when (val code = (e as? InstallException)?.errorCode) {
        InstallErrorCode.ERROR_APP_NOT_OWNED, InstallErrorCode.ERROR_API_NOT_AVAILABLE, InstallErrorCode.ERROR_PLAY_STORE_NOT_FOUND -> null
        null -> if (hasPlay) "PLAY_NO_ANSWER" else null
        else -> "PLAY_MINUS_${-code}"
    }
}
