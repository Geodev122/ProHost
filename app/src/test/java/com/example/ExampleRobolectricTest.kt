package com.example

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class ExampleRobolectricTest {

  @Test
  fun `read string from context`() {
    val context = ApplicationProvider.getApplicationContext<Context>()
    val appName = context.getString(R.string.app_name)
    assertEquals("ProHost", appName)
  }

  /** The tests start the app's own Application class: their crashes must not reach the live dashboard. */
  @Test
  fun `crash reports are off in tests`() {
    assertFalse(com.google.firebase.crashlytics.FirebaseCrashlytics.getInstance().isCrashlyticsCollectionEnabled)
  }

  @Test
  fun `test financial calculations`() {
    val repo = hermeticRepository()
    assertEquals(1.80, repo.pricingState.value.baselineFeeUsd, 0.01)
  }
}

