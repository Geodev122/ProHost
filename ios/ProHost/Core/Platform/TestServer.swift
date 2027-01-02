import FirebaseAuth
import FirebaseCore
import FirebaseFirestore
import FirebaseFunctions
import FirebaseStorage
import Foundation
import ProHostShared

/// The app's storage bucket, and (debug builds only) the local test server: when a UI test launches the app with
/// PROHOST_TEST_SERVER set, Firebase is set up for the made-up project "demo-prohost" on that machine's emulators, so the real
/// project can't be reached at all. Release builds contain none of it (`.github/workflows/ios-pages.yml`, `tests/iphone`).
enum TestServer {
    static let liveBucket = "gs://prohost-f766f.firebasestorage.app"

    #if DEBUG
    private static let host = ProcessInfo.processInfo.environment["PROHOST_TEST_SERVER"].flatMap { $0.isEmpty ? nil : $0 }
    static var bucket: String { host == nil ? liveBucket : "gs://demo-prohost.appspot.com" }

    /// True = Firebase now talks to the local emulators only.
    static func configure() -> Bool {
        guard let host else { return false }
        let options = FirebaseOptions(googleAppID: "1:100000000000:ios:0000000000000000000000", gcmSenderID: "100000000000")
        options.apiKey = "A" + String(repeating: "x", count: 38)
        options.projectID = "demo-prohost"
        options.storageBucket = "demo-prohost.appspot.com"
        options.bundleID = Bundle.main.bundleIdentifier ?? ""
        FirebaseApp.configure(options: options)
        Auth.auth().useEmulator(withHost: host, port: 9099)
        // On iPhone the emulator's address alone isn't enough: the connection stays encrypted, and the emulator can't answer that.
        let firestore = FirestoreSettings()
        firestore.host = "\(host):8080"
        firestore.isSSLEnabled = false
        firestore.cacheSettings = MemoryCacheSettings()
        Firestore.firestore().settings = firestore
        Functions.functions(region: "europe-west1").useEmulator(withHost: host, port: 5001)
        Storage.storage(url: bucket).useEmulator(withHost: host, port: 9199)
        return true
    }

    /// The records part of the UI test: the app ends a few seconds after it opened, in the shared code or outside it.
    static func crashWhenAsked() {
        guard host != nil, let kind = ProcessInfo.processInfo.environment["PROHOST_TEST_CRASH"], !kind.isEmpty else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 5) {
            if kind == "shared" { IosPlatform.shared.crashForTest() } else { fatalError("crash for the test") }
        }
    }
    #else
    static func crashWhenAsked() {}
    static var bucket: String { liveBucket }
    #endif
}
