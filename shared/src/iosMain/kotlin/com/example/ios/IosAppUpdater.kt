package com.example.ios

import com.example.ui.util.sharedText
import com.example.util.AppInfo
import com.example.util.AppLog
import com.example.util.AppUpdater
import com.example.util.UpdateRules
import com.example.util.UpdateState
import com.example.util.nowMillis
import kotlin.experimental.ExperimentalNativeApi
import kotlinx.cinterop.ExperimentalForeignApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import platform.Foundation.NSData
import platform.Foundation.NSJSONSerialization
import platform.Foundation.NSLocale
import platform.Foundation.NSLocaleCountryCode
import platform.Foundation.NSNotificationCenter
import platform.Foundation.NSOperationQueue
import platform.Foundation.NSProcessInfo
import platform.Foundation.NSURL
import platform.Foundation.NSURLRequest
import platform.Foundation.NSURLRequestReloadIgnoringLocalCacheData
import platform.Foundation.NSURLSession
import platform.Foundation.currentLocale
import platform.Foundation.dataTaskWithRequest
import platform.UIKit.UIAlertAction
import platform.UIKit.UIAlertActionStyleDefault
import platform.UIKit.UIAlertController
import platform.UIKit.UIAlertControllerStyleAlert
import platform.UIKit.UIApplication
import platform.UIKit.UIApplicationDidBecomeActiveNotification
import platform.UIKit.UIApplicationDidEnterBackgroundNotification
import platform.UIKit.UIColor
import platform.UIKit.UIDevice
import platform.UIKit.UISceneActivationStateForegroundActive
import platform.UIKit.UIViewController
import platform.UIKit.UIWindow
import platform.UIKit.UIWindowLevelAlert
import platform.UIKit.UIWindowScene
import platform.darwin.dispatch_async
import platform.darwin.dispatch_get_main_queue

/**
 * iPhone's update window (owner, 2 Jan 2027): Apple's own alert over the whole app, with one button that opens ProHost's page in the App
 * Store; it is there again when the person comes back without updating. Apple has no update screen of its own inside an app, so the
 * version comes from Apple's public lookup of the store, in the phone's country: nothing shows before Apple has listed the new version
 * for 24 hours (every person's own App Store has it by then), nor when Apple can't be reached, gives no release date, or the new version
 * needs a newer iOS ([UpdateRules.fromAppStore]).
 * A build made for testing (debug) never asks Apple: its version number isn't a real one.
 */
internal object IosAppUpdater : AppUpdater {
    private const val APP_ID = "6831983164"
    private const val STORE_PAGE = "https://apps.apple.com/app/id$APP_ID"

    private val _updateState = MutableStateFlow(UpdateState.IDLE)
    override val updateState: StateFlow<UpdateState> = _updateState.asStateFlow()
    override val drawsItsOwnWindow = true

    private var started = false
    private var leftAt = 0L
    private var window: UIWindow? = null

    /** The store's version in a UI test on a local server (tests/iphone), where the App Store doesn't exist. */
    private val testStoreVersion: String? =
        (NSProcessInfo.processInfo.environment["PROHOST_TEST_STORE_VERSION"] as? String)?.takeIf { it.isNotEmpty() }
    private val testReleasedAt: String? = (NSProcessInfo.processInfo.environment["PROHOST_TEST_STORE_RELEASED"] as? String)

    @OptIn(ExperimentalNativeApi::class)
    private val asksApple = !Platform.isDebugBinary

    /** Once, from MainViewController: asks at the start, and again when the app comes back after a while. */
    fun start() {
        if (started) return
        started = true
        val center = NSNotificationCenter.defaultCenter
        center.addObserverForName(UIApplicationDidEnterBackgroundNotification, null, NSOperationQueue.mainQueue) { _ -> leftAt = nowMillis() }
        center.addObserverForName(UIApplicationDidBecomeActiveNotification, null, NSOperationQueue.mainQueue) { _ ->
            val due = UpdateRules.dueOnReturn(leftAt, nowMillis())
            leftAt = 0L
            if (_updateState.value == UpdateState.REQUIRED) showWindow()
            if (due || _updateState.value == UpdateState.REQUIRED) checkForAppUpdate()
        }
        checkForAppUpdate()
    }

    override fun checkForAppUpdate() {
        if (testStoreVersion != null) return answer(InStore(testStoreVersion, null, testReleasedAt))
        if (!asksApple) { _updateState.value = UpdateState.UP_TO_DATE; return }
        if (_updateState.value != UpdateState.REQUIRED) _updateState.value = UpdateState.CHECKING
        val country = (NSLocale.currentLocale.objectForKey(NSLocaleCountryCode) as? String)?.lowercase()
        com.example.util.AppHealth.started(com.example.util.HealthOp.UPDATE_CHECK)
        lookup(country) { found ->
            if (found == null && country != null) lookup(null) { answer(it) } else answer(found)
        }
    }

    override fun openStoreUpdate() {
        NSURL.URLWithString(STORE_PAGE)?.let {
            UIApplication.sharedApplication.openURL(it, options = emptyMap<Any?, Any?>(), completionHandler = { opened ->
                if (!opened) AppLog.w("IosAppUpdater", "the App Store page didn't open")
            })
        }
    }

    private class InStore(val version: String?, val neededSystem: String?, val releasedAt: String?)

    private fun answer(app: InStore?) {
        val means = UpdateRules.fromAppStore(
            app?.version, app?.neededSystem, app?.releasedAt, AppInfo.versionName, UIDevice.currentDevice.systemVersion, nowMillis()
        )
        com.example.util.HealthOp.UPDATE_CHECK.let {
            if (means == UpdateState.FAILED) com.example.util.AppHealth.failed(it, "UNAVAILABLE") else com.example.util.AppHealth.ok(it)
        }
        // No answer changes nothing for a window that is already up.
        if (means == UpdateState.FAILED && _updateState.value == UpdateState.REQUIRED) return
        _updateState.value = means
        if (means == UpdateState.REQUIRED) showWindow() else hideWindow()
    }

    /** What Apple lists for ProHost now, on the main thread; null = no answer, or not in that country's store. */
    @OptIn(ExperimentalForeignApi::class)
    private fun lookup(country: String?, done: (InStore?) -> Unit) {
        val place = country?.let { "&country=$it" } ?: ""
        val url = NSURL.URLWithString("https://itunes.apple.com/lookup?id=$APP_ID$place&t=${nowMillis()}") ?: return done(null)
        val request = NSURLRequest(uRL = url, cachePolicy = NSURLRequestReloadIgnoringLocalCacheData, timeoutInterval = 15.0)
        NSURLSession.sharedSession.dataTaskWithRequest(request) { data: NSData?, _, error ->
            if (error != null) AppLog.w("IosAppUpdater", "store lookup: ${error.localizedDescription}")
            val root = data?.let { NSJSONSerialization.JSONObjectWithData(it, 0uL, null) } as? Map<*, *>
            val app = (root?.get("results") as? List<*>)?.firstOrNull() as? Map<*, *>
            val found = app?.let { InStore(it["version"] as? String, it["minimumOsVersion"] as? String, it["currentVersionReleaseDate"] as? String) }
            dispatch_async(dispatch_get_main_queue()) { done(found) }
        }.resume()
    }

    /** In a window of its own above everything, so an open sheet or picker can't close it. */
    private fun showWindow() {
        if (window != null) return
        val scene = UIApplication.sharedApplication.connectedScenes.filterIsInstance<UIWindowScene>()
            .firstOrNull { it.activationState == UISceneActivationStateForegroundActive } ?: return // shown when the app is in front again
        val over = UIWindow(windowScene = scene)
        over.windowLevel = UIWindowLevelAlert + 1.0
        over.backgroundColor = UIColor.clearColor
        over.rootViewController = UIViewController()
        over.makeKeyAndVisible()
        window = over
        presentAlert(over)
    }

    private fun presentAlert(over: UIWindow) {
        val alert = UIAlertController.alertControllerWithTitle(
            title = sharedText("update_window_title"), message = sharedText("update_window_text"), preferredStyle = UIAlertControllerStyleAlert
        )
        alert.addAction(UIAlertAction.actionWithTitle(title = sharedText("update_now"), style = UIAlertActionStyleDefault) { _ ->
            openStoreUpdate()
            // The button closes Apple's alert: it is put back at once, so it is there for whoever returns without updating.
            dispatch_async(dispatch_get_main_queue()) { if (window === over) presentAlert(over) }
        })
        over.rootViewController?.presentViewController(alert, animated = true, completion = null)
    }

    private fun hideWindow() {
        window?.hidden = true
        window = null
    }
}
