import com.google.firebase.crashlytics.buildtools.gradle.CrashlyticsExtension
import java.time.Duration
import java.util.Properties
import java.io.FileInputStream
import com.google.gms.googleservices.GoogleServicesPlugin.MissingGoogleServicesStrategy

plugins {
  alias(libs.plugins.android.application)
  alias(libs.plugins.kotlin.compose)
  alias(libs.plugins.google.services)
  // Required while firebase-crashlytics is a dependency: it generates the build ID the SDK
  // checks at startup. Removing it crashed v1.0.33 on launch.
  alias(libs.plugins.firebase.crashlytics)
}

android {
  namespace = "com.example"
  compileSdk = 37

  defaultConfig {
    applicationId = "app.geonajjar.prohost"
    minSdk = 24
    targetSdk = 37
    versionCode = 64
    versionName = "1.0.64"

    testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    
    val localProperties = Properties()
    val localPropertiesFile = rootProject.file("local.properties")
    if (localPropertiesFile.exists()) {
        localProperties.load(FileInputStream(localPropertiesFile))
    }
    
    // A missing GitHub secret arrives as "" (not null): treat blank as missing too.
    val mapsApiKey = System.getenv("MAPS_API_KEY")?.takeIf { it.isNotBlank() }
        ?: localProperties.getProperty("MAPS_API_KEY")?.takeIf { it.isNotBlank() }
        ?: ""
    if (mapsApiKey.isBlank()) logger.warn("MAPS_API_KEY is not set: maps will render blank in this build.")
    manifestPlaceholders["MAPS_API_KEY"] = mapsApiKey
  }

  signingConfigs {
    val localProperties = Properties()
    val localPropertiesFile = rootProject.file("local.properties")
    if (localPropertiesFile.exists()) {
        localProperties.load(FileInputStream(localPropertiesFile))
    }

    create("release") {
      val keystorePath = System.getenv("KEYSTORE_PATH") ?: localProperties.getProperty("keystore.path") ?: "${rootDir}/my-upload-key.jks"
      storeFile = rootProject.file(keystorePath.removePrefix("${rootDir}/").removePrefix("C:\\:/Users/Psy/StudioProjects/ProHost/").removePrefix("C\\:/Users/Psy/StudioProjects/ProHost/"))
      storePassword = System.getenv("STORE_PASSWORD") ?: localProperties.getProperty("keystore.password")
      keyAlias = System.getenv("KEY_ALIAS") ?: localProperties.getProperty("key.alias") ?: "upload"
      keyPassword = System.getenv("KEY_PASSWORD") ?: localProperties.getProperty("key.password")
    }
    val rootDebugKeystore = file("${rootDir}/debug.keystore")
    if (rootDebugKeystore.exists()) {
      create("debugConfig") {
        storeFile = rootDebugKeystore
        storePassword = "android"
        keyAlias = "androiddebugkey"
        keyPassword = "android"
      }
    }
  }

  packaging {
    jniLibs {
      keepDebugSymbols.add("**/*.so")
    }
  }

  buildTypes {
    release {
      ndk {
        debugSymbolLevel = "FULL"
      }
      isCrunchPngs = false
      // Was false with proguardFiles(...) already configured below — dead
      // configuration that shipped every release build fully unobfuscated and
      // unshrunk. proguard-rules.pro's enum-safety rules below specifically
      // protect this app's heavy reliance on Enum.valueOf(String) round-
      // tripping every Firestore-stored field (SpaceListing/AppUser/BookingRequest
      // etc. all decode via `runCatching { SomeEnum.valueOf(str) }` in their
      // fromFirestoreMap functions) — R8 can otherwise optimize small enums into
      // plain ints, breaking that lookup silently at runtime. A real on-device
      // release build + full manual smoke test (registration, listing publish,
      // booking request/accept, Whish payment, Admin Console) is required before
      // this is trusted — this environment has no Android SDK to run R8 itself.
      isMinifyEnabled = true
      // Paired with isMinifyEnabled — confirmed via repo-wide grep that the app
      // never looks up a resource dynamically by name (Resources.getIdentifier),
      // so there's no reflective-by-name resource this could strip unexpectedly.
      // Same standing caveat as isMinifyEnabled above: needs a real release build
      // to confirm nothing is missing at runtime.
      isShrinkResources = true
      proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
      signingConfig = signingConfigs.getByName("release")
      // Release builds attest with Play Integrity only; never a debug token.
      buildConfigField("String", "APP_CHECK_DEBUG_TOKEN", "\"\"")

      // Upload Proguard/R8 mapping file to Firebase Crashlytics (enabled during CI/CD)
      configure<CrashlyticsExtension> {
          mappingFileUploadEnabled = System.getenv("CI") == "true" || System.getenv("GITHUB_ACTIONS") == "true"
      }
    }
    // C12 (3 Dec 2026): only for generating the Baseline Profile (workflow baseline-profile.yml, -PwithBaselineProfile).
    // Release-like (not debuggable) but not minified, so the profile names real classes; R8 rewrites it in the release build.
    if (providers.gradleProperty("withBaselineProfile").isPresent) {
      create("benchmark") {
        initWith(getByName("release"))
        isMinifyEnabled = false
        isShrinkResources = false
        isDebuggable = false
        signingConfig = signingConfigs.findByName("debugConfig") ?: signingConfigs.getByName("debug")
        matchingFallbacks += listOf("release")
        configure<CrashlyticsExtension> { mappingFileUploadEnabled = false }
      }
    }
    debug {
      signingConfig = signingConfigs.findByName("debugConfig") ?: signingConfigs.getByName("debug")
      // One shared App Check debug token for every tester's debug APK (CI secret
      // APP_CHECK_DEBUG_TOKEN, registered once in Firebase console > App Check >
      // Manage debug tokens). Empty = each install generates its own token.
      val localProps = Properties()
      rootProject.file("local.properties").takeIf { it.exists() }?.let { f ->
          FileInputStream(f).use { localProps.load(it) }
      }
      val appCheckDebugToken = System.getenv("APP_CHECK_DEBUG_TOKEN")
          ?: localProps.getProperty("APP_CHECK_DEBUG_TOKEN") ?: ""
      buildConfigField("String", "APP_CHECK_DEBUG_TOKEN", "\"$appCheckDebugToken\"")
    }
  }
  // The debug app for the local test server only (workflow android-records.yml); every other build is untouched.
  if (providers.gradleProperty("withTestServer").isPresent) {
    sourceSets.getByName("debug") {
      manifest.srcFile("src/testServer/AndroidManifest.xml")
      java.srcDir("src/testServer/java")
      res.srcDir("src/testServer/res")
    }
  }
  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_11
    targetCompatibility = JavaVersion.VERSION_11
    // kotlinx-datetime (IsoDate) wraps java.time, which Android only has from API 26; minSdk is 24, so desugar it (API 24-25 would crash otherwise).
    isCoreLibraryDesugaringEnabled = true
  }
  kotlin {
    compilerOptions {
      jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_11)
      freeCompilerArgs.addAll(
        "-Xskip-metadata-version-check",
        "-Xno-call-assertions",
        "-Xno-param-assertions",
        "-Xno-receiver-assertions"
      )
    }
  }
  buildFeatures {
    compose = true
    buildConfig = true
  }
  lint {
    checkReleaseBuilds = false
    abortOnError = false
    disable.add("InvalidFragmentVersionForActivityResult")
  }
  testOptions {
    unitTests {
      isIncludeAndroidResources = true
      // The whole-app tests (ui/navigation) keep two phones in memory; Gradle's 512 MB ran out on the last classes.
      all { it.maxHeapSize = "2g" }
    }
  }
  dependenciesInfo {
    includeInApk = false
    includeInBundle = true
  }
}

googleServices { missingGoogleServicesStrategy = MissingGoogleServicesStrategy.WARN }

// Some unused dependencies are commented out below instead of being removed.
// This makes it easy to add them back in the future if needed.
dependencies {
  coreLibraryDesugaring(libs.desugar.jdk.libs)
  // Compose (runtime, foundation, material3, ui, icons) comes from :shared as Compose Multiplatform (api), one set for every platform.
  implementation(project(":shared"))
  implementation(platform(libs.firebase.bom))
  implementation(libs.androidx.activity.compose)
  implementation(libs.androidx.compose.ui.tooling.preview)
  implementation(libs.androidx.core.ktx)
  implementation(libs.androidx.core.splashscreen)
  implementation(libs.androidx.lifecycle.runtime.compose)
  implementation(libs.androidx.lifecycle.runtime.ktx)
  implementation(libs.androidx.lifecycle.viewmodel.compose)
  // implementation(libs.firebase.ai)  // unused — auto-inits and may crash without config
  // Uncomment to use Firestore:
  implementation(libs.firebase.firestore)
  implementation(libs.firebase.crashlytics)
  implementation(libs.firebase.analytics)
  implementation(libs.firebase.messaging)
  implementation(libs.firebase.storage)

  // Firebase Auth: email link/code, phone-number SMS OTP (KYC);
  // Google Sign-In (play-services-auth) for one-tap sign-in via Google account.
  implementation(libs.firebase.auth)
  implementation(libs.play.services.auth)
  implementation(libs.firebase.functions)
  implementation(libs.androidx.credentials)
  implementation(libs.androidx.credentials.play.services)
  implementation(libs.google.identity)
  implementation(libs.firebase.appcheck.playintegrity)
  debugImplementation(libs.firebase.appcheck.debug)
  implementation(libs.kotlinx.coroutines.android)
  implementation(libs.kotlinx.coroutines.core)
  implementation(libs.kotlinx.datetime)
  implementation(libs.kotlinx.serialization.json)
  implementation(libs.play.app.update)
  implementation(libs.play.app.update.ktx)
  implementation(libs.play.billing)
  implementation(libs.play.billing.ktx)
  implementation(libs.play.installreferrer)
  implementation(libs.play.integrity)
  implementation(libs.play.services.location)
  implementation(libs.maps.compose)
  implementation(libs.play.services.maps)
  testImplementation(libs.androidx.compose.ui.test.junit4)
  testImplementation(libs.androidx.core)
  testImplementation(libs.androidx.junit)
  testImplementation(libs.junit)
  testImplementation(libs.kotlinx.coroutines.test)
  testImplementation(libs.robolectric)
  testImplementation(libs.roborazzi)
  testImplementation(libs.roborazzi.compose)
  testImplementation(libs.roborazzi.junit.rule)
  androidTestImplementation(libs.androidx.compose.ui.test.junit4)
  androidTestImplementation(libs.androidx.espresso.core)
  androidTestImplementation(libs.androidx.junit)
  androidTestImplementation(libs.androidx.runner)
  debugImplementation(libs.androidx.compose.ui.test.manifest)
  debugImplementation(libs.androidx.compose.ui.tooling)
}

// A unit test that blocks (e.g. awaiting a real network call) fails fast instead of
// hanging the CI job until GitHub's 6-hour limit. Recording the design screenshots (every screen,
// sheet and dialog in five variants) legitimately takes longer.
// The Roborazzi Gradle plugin is not applied (it needs AGP's old DSL, which the shared module's plugin does not use); the Roborazzi
// library is all the harness needs: DesignScreenshotTest renders only when -Proborazzi.test.record=true and writes to build/design-shots.
val recordingScreenshots = providers.gradleProperty("roborazzi.test.record").orElse("false").map { it == "true" }
val designOnly = providers.gradleProperty("designOnly").orElse("")
tasks.withType<Test>().configureEach {
  timeout.set(Duration.ofMinutes(if (recordingScreenshots.get()) providers.gradleProperty("designTimeoutMin").orElse("60").get().toLong() else 15))
  systemProperty("roborazzi.test.record", recordingScreenshots.get().toString())
  // DesignScreenshotTest: -PdesignOnly=screen1,screen2 renders only those.
  systemProperty("design.only", designOnly.get())
  // -PdesignShard=i/n: one slice of the renders (CI runs them as parallel jobs).
  systemProperty("design.shard", providers.gradleProperty("designShard").orElse("").get())
  // -PdesignData=tutorial: the YouTube guide's screens with neutral sample data (design/TutorialData.kt) instead of the design set.
  systemProperty("design.data", providers.gradleProperty("designData").orElse("").get())
  // -PdesignTablet=true: the tablet renders (TabletScreenshotTest, 834 x 1194 dp upright and on its side) instead of the phone set.
  systemProperty("design.tablet", providers.gradleProperty("designTablet").orElse("").get())
  // Several screens print today's date or time (Manage listing's next 7 dates, Premium's "regular price starts", a request's
  // "Submitted" time), so renders drifted from the golden as days passed. When libfaketime is installed (the CI render steps
  // install it) the screenshot test JVM, and only it, runs at the golden's capture time; Gradle keeps the real clock.
  // Mock listing photos downloaded by CI before the render (scripts/migration/fetch_design_photos.sh); absent locally = network as before.
  layout.buildDirectory.dir("design-photos").get().asFile.takeIf { it.isDirectory }?.let { systemProperty("design.photoDir", it.path) }
  // -ProbolectricMirror=1 (CI warm-up retries from attempt 3): Robolectric fetches android-all from Google's Maven Central mirror
  // instead of repo1.maven.org, which throttles six shards downloading the same jar at once (28 Nov: shard 4 failed 5 tries).
  if (providers.gradleProperty("robolectricMirror").isPresent) {
    systemProperty("robolectric.dependency.repo.url", "https://maven-central.storage-download.googleapis.com/maven2")
  }
  val faketimeLib = file("/usr/lib/x86_64-linux-gnu/faketime/libfaketime.so.1")
  // -PdesignRealTime=1 skips the frozen clock: CI uses it for a one-screen warm-up so Robolectric downloads its android-all jar
  // over TLS at the real time (under the frozen date a certificate issued after it is "not yet valid"); later runs read ~/.m2.
  val realTime = providers.gradleProperty("designRealTime").isPresent
  if (recordingScreenshots.get() && faketimeLib.exists() && !realTime) {
    environment("LD_PRELOAD", faketimeLib.path)
    environment("FAKETIME", providers.gradleProperty("designFreezeTime").orElse("@2026-11-08 11:16:00").get())
    environment("DONT_FAKE_MONOTONIC", "1") // the JVM's timed waits need the real monotonic clock
    environment("NO_FAKE_STAT", "1")        // file timestamps stay real (Gradle's up-to-date checks)
    environment("TZ", "UTC")
    // Under the frozen clock any TLS certificate newer than the golden date is "not yet valid", so Robolectric must not download
    // its runtime here: CI's warm-up (real clock) copies the android-all jars into build/robolectric-deps and the render runs offline.
    layout.buildDirectory.dir("robolectric-deps").get().asFile.takeIf { it.isDirectory }?.let {
      systemProperty("robolectric.offline", "true")
      systemProperty("robolectric.dependency.dir", it.path)
    }
  }
}
