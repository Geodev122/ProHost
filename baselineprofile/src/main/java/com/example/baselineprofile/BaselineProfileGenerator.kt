package com.example.baselineprofile

import androidx.benchmark.macro.junit4.BaselineProfileRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * C12: records which classes and methods ProHost runs from a cold start until the first screen settles. The output replaces
 * the hand-written startup part of app/src/main/baseline-prof.txt (the workflow merges both, so nothing already listed is lost).
 * It only launches the app: it never signs in, taps or sends anything.
 */
@RunWith(AndroidJUnit4::class)
class BaselineProfileGenerator {

  @get:Rule
  val rule = BaselineProfileRule()

  @Test
  fun startup() = rule.collect(packageName = "app.geonajjar.prohost", includeInStartupProfile = true) {
    pressHome()
    startActivityAndWait()
    device.waitForIdle()
    Thread.sleep(4_000)
  }
}
