package com.example.util

import android.content.Intent
import androidx.activity.ComponentActivity
import com.google.android.play.core.appupdate.testing.FakeAppUpdateManager
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/** Google Play's own full-screen update, with Google's pretend Play (owner, 2 Jan 2027: a window that only updating leaves). */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = android.app.Application::class)
class InAppUpdateManagerTest {
    private val activity = Robolectric.buildActivity(ComponentActivity::class.java).create().get()
    private val play = FakeAppUpdateManager(activity)
    private var time = 1_000_000L
    private val updates = InAppUpdateManager(activity, play) { time }

    private fun idle() = shadowOf(android.os.Looper.getMainLooper()).idle()
    private fun check() { updates.checkForAppUpdate(); idle() }

    @Test fun `nothing opens while Play has no newer version`() {
        check()
        assertEquals(UpdateState.UP_TO_DATE, updates.updateState.value)
        assertFalse(play.isImmediateFlowVisible)
    }

    @Test fun `a newer version opens Play's full-screen update, and closing it leaves the app's window`() {
        play.setUpdateAvailable(99)
        check()
        assertTrue(play.isImmediateFlowVisible)
        play.userRejectsUpdate()
        updates.onStop(); updates.onResume(); idle()
        assertEquals(UpdateState.REQUIRED, updates.updateState.value)
        assertFalse("closing Play's screen doesn't reopen it by itself", play.isImmediateFlowVisible)
        updates.openStoreUpdate(); idle()
        assertTrue("the window's button does", play.isImmediateFlowVisible)
    }

    @Test fun `the button opens the app's page in Play where Play can't show its screen`() {
        play.setUpdateAvailable(99, com.google.android.play.core.install.model.AppUpdateType.FLEXIBLE)
        check()
        assertEquals(UpdateState.REQUIRED, updates.updateState.value)
        assertFalse(play.isImmediateFlowVisible)
        com.example.ui.util.AndroidPlatformActions.attach(activity)
        updates.openStoreUpdate(); idle()
        val opened: Intent? = shadowOf(activity).nextStartedActivity
        assertEquals("https://play.google.com/store/apps/details?id=${activity.packageName}", opened?.dataString)
        com.example.ui.util.AndroidPlatformActions.detach(activity)
    }

    @Test fun `a short trip out of the app asks nothing, a long one asks Play again`() {
        check()
        play.setUpdateAvailable(99)
        updates.onStop(); time += UpdateRules.AWAY_MILLIS - 1; updates.onResume(); idle()
        assertEquals(UpdateState.UP_TO_DATE, updates.updateState.value)
        updates.onStop(); time += UpdateRules.AWAY_MILLIS; updates.onResume(); idle()
        assertEquals(UpdateState.REQUIRED, updates.updateState.value)
        assertTrue(play.isImmediateFlowVisible)
        assertNull(shadowOf(activity).nextStartedActivity)
    }

    @Test fun `a phone without Google Play, or a copy from elsewhere, is no failure of the update check`() {
        fun code(e: Exception, hasPlay: Boolean = true) = AndroidAppHealth.updateFailure(e, hasPlay)
        assertNull("no Google Play", code(IllegalStateException("Failed to bind to the service."), hasPlay = false))
        assertNull("not from Google Play", code(com.google.android.play.core.install.InstallException(-10)))
        assertEquals("PLAY_MINUS_100", code(com.google.android.play.core.install.InstallException(-100)))
        assertEquals("one name for Play's nameless exceptions", "PLAY_NO_ANSWER", code(IllegalStateException("x")))
    }
}
