# ProHost iOS host (Compose Multiplatform)

State, runbook and secret names: `docs/IOS_PLAN.md`. The screens come from `:shared` (Compose); this folder holds only the host app and Swift bridges. The Xcode project is generated (`brew install xcodegen && cd ios && xcodegen generate`); never commit `*.xcodeproj` or `ProHost/Info.plist`.
CI: `.github/workflows/ios-ci.yml` (framework link, simulator build, shared tests on the simulator, launch smoke; no secrets). TestFlight: `ios-testflight.yml` (manual, needs the Apple secrets).
Status: live on the App Store (1.0.2, build 29, 3 Dec 2026).
