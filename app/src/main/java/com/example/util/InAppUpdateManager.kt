package com.example.util

import android.app.Activity
import android.util.Log
import androidx.activity.ComponentActivity
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts
import com.google.android.play.core.appupdate.AppUpdateInfo
import com.google.android.play.core.appupdate.AppUpdateManager
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.UpdateAvailability
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * Google Play's own full-screen update ("immediate" in-app update): Play downloads, installs and restarts the app itself. Play answers
 * "available" only for a version this phone can really get. Whoever closes Play's screen finds [com.example.ui.components.UpdateWindow],
 * whose button opens it again.
 */
class InAppUpdateManager(
    private val activity: ComponentActivity,
    private val play: AppUpdateManager = AppUpdateManagerFactory.create(activity),
    private val now: () -> Long = ::nowMillis
) : AppUpdater {
    private val tag = "InAppUpdateManager"
    private val _updateState = MutableStateFlow(UpdateState.IDLE)
    override val updateState: StateFlow<UpdateState> = _updateState.asStateFlow()
    private var leftAt = 0L

    private val updateResultLauncher: ActivityResultLauncher<IntentSenderRequest> =
        activity.registerForActivityResult(ActivityResultContracts.StartIntentSenderForResult()) { result ->
            // Closed or failed: the state stays REQUIRED, so the app's own window is what they come back to.
            if (result.resultCode != Activity.RESULT_OK) Log.w(tag, "Update screen closed: ${result.resultCode}")
        }

    override fun checkForAppUpdate() = check(openPlay = true)

    override fun openStoreUpdate() {
        play.appUpdateInfo
            .addOnSuccessListener { info -> if (!needed(info)) _updateState.value = UpdateState.UP_TO_DATE else startUpdate(info) }
            .addOnFailureListener { openStorePage() }
    }

    private fun check(openPlay: Boolean) {
        if (_updateState.value != UpdateState.REQUIRED) _updateState.value = UpdateState.CHECKING
        AppHealth.started(HealthOp.UPDATE_CHECK)
        play.appUpdateInfo.addOnSuccessListener { info ->
            AppHealth.ok(HealthOp.UPDATE_CHECK)
            if (needed(info)) {
                _updateState.value = UpdateState.REQUIRED
                if (openPlay && info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE)) startUpdate(info)
            } else {
                _updateState.value = UpdateState.UP_TO_DATE
            }
        }.addOnFailureListener { e ->
            Log.w(tag, "Check for update failed: ${e.message}")
            AndroidAppHealth.updateCheckFailed(activity, e)
            if (_updateState.value != UpdateState.REQUIRED) _updateState.value = UpdateState.FAILED
        }
    }

    private fun needed(info: AppUpdateInfo) = info.updateAvailability().let {
        it == UpdateAvailability.UPDATE_AVAILABLE || it == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS
    }

    private fun startUpdate(info: AppUpdateInfo) {
        val started = runCatching {
            info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE) &&
                play.startUpdateFlowForResult(info, updateResultLauncher, AppUpdateOptions.newBuilder(AppUpdateType.IMMEDIATE).build())
        }.onFailure { Log.w(tag, "Update screen didn't open: ${it.message}") }.getOrDefault(false)
        if (!started) openStorePage()
    }

    /** Play can't show its screen over the app on this phone: the app's page in Play has the same Update button. */
    private fun openStorePage() {
        com.example.ui.util.AndroidPlatformActions.openUrl("https://play.google.com/store/apps/details?id=${activity.packageName}", newTask = true)
    }

    /** An update already under way continues; coming back after a while asks Play again. Closing Play's screen alone doesn't reopen it. */
    fun onResume() {
        val due = UpdateRules.dueOnReturn(leftAt, now())
        leftAt = 0L
        when {
            _updateState.value == UpdateState.REQUIRED -> play.appUpdateInfo.addOnSuccessListener { info ->
                if (info.updateAvailability() == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS) startUpdate(info)
                else if (!needed(info)) _updateState.value = UpdateState.UP_TO_DATE
            }
            due -> checkForAppUpdate()
        }
    }

    fun onStop() { leftAt = now() }
}
