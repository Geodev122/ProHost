// C12 (3 Dec 2026): generates app/src/main/baseline-prof.txt on an emulator (workflow baseline-profile.yml).
// Included only with -PwithBaselineProfile (settings.gradle.kts), so normal and release builds never configure it.
plugins {
  id("com.android.test")
}

android {
  namespace = "com.example.baselineprofile"
  compileSdk = 37

  defaultConfig {
    minSdk = 28
    targetSdk = 37
    testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
  }

  buildTypes {
    create("benchmark") {
      isDebuggable = true
      signingConfig = getByName("debug").signingConfig
      matchingFallbacks += listOf("release")
    }
  }

  targetProjectPath = ":app"
  experimentalProperties["android.experimental.self-instrumenting"] = true

  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_11
    targetCompatibility = JavaVersion.VERSION_11
  }
}

androidComponents {
  beforeVariants(selector().all()) { it.enable = it.buildType == "benchmark" }
}

dependencies {
  implementation(libs.androidx.benchmark.macro.junit4)
  implementation(libs.androidx.test.ext.junit)
}
