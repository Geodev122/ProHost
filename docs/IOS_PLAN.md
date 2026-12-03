# iOS: state and runbook (rewritten 3 Dec 2026)

The original 7 Nov plan (native SwiftUI, milestones M0-M7, owner steps) is kept as history in `docs/archive/IOS_PLAN_2026-11-07.md`.
Its UI approach was replaced on 8 Nov 2026 by Kotlin Multiplatform + Compose Multiplatform (`docs/claude/kmp-migration.md`).

## State
- **Live on the App Store:** ProHost 1.0.2 (build 29). 1.0.1 (build 25) was the first release, approved 1 Dec 2026 together with the
  four subscriptions. Listing, review details, privacy answers and screenshots: `docs/APP_STORE_PREP.md`.
- **App:** the same Compose UI as Android, from `:shared` (framework `ProHostShared`). `ios/` is only the host: XcodeGen project
  (`ios/project.yml`, never commit `*.xcodeproj` or `ProHost/Info.plist`), `ProHostAppDelegate` (Firebase, App Check / App Attest,
  APNs), and thin Swift bridges in `ios/ProHost/Core/` (Auth incl. Sign in with Apple and Google, Functions, Firestore, Storage,
  push, Google Maps view). Never add SwiftUI screens or design-system files there.
- **Payments:** StoreKit 2. Products `prohost.premium.monthly|yearly` (Unlimited) and `prohost.single.monthly|yearly` (1 listing).
  Every purchase goes to `verifyAppleTransaction`; App Store Server Notifications V2 → `appStoreNotifications`; daily
  `appleSyncJob`. Prices and offers only from StoreKit. Red December (offer code REDDECEMBER on `prohost.single.yearly`, until
  31 Dec 2026) is the only promo. Rules: `docs/claude/billing.md`.
- **Fixed IDs (not secret):** bundle `app.geonajjar.prohost`, App Store app id 6831983164, Team `884APQLMP4`, Firebase iOS app
  `1:646730915838:ios:b816bc76af193424c8eaaf`.

## Runbook
| Job | How |
|---|---|
| Check a change builds on iOS | Push the branch: **iOS CI** (`ios-ci.yml`) links the framework, builds for the simulator, runs the shared tests on the simulator and a launch smoke test. No secrets. |
| Upload a TestFlight build | Actions → **iOS TestFlight** (`ios-testflight.yml`) on `main`, input `marketing_version` (and the build number it asks for). It makes a temporary signing certificate and revokes it at the end, so Apple e-mails "certificate revoked" after every upload. That e-mail is expected. |
| Read App Store Connect state | Actions → **iOS Apple inspect** (`ios-inspect.yml`), `prepare=none`. Read-only. |
| Change listing / submit | Same workflow, `prepare=plan` then `apply`, `only=` the sections needed (e.g. `newversion,build,submit` for a new version with its build). Listing text lives in `ios/store/metadata.json`; the tool is `scripts/ios/asc_prepare.py`. |
| First-time subscriptions or in-app purchases | Apple's API refuses them (HTTP 409). Tick them on the version page in the App Store Connect web UI before **Add for Review** (owner). |

Secrets (names only): `ASC_KEY_ID`, `ASC_ISSUER_ID`, `APPLE_TEAM_ID`, `ASC_KEY_P8` / `ASC_KEY_P8_B64`, `MAPS_IOS_API_KEY`, and the App
Review contact/demo values described in `docs/APP_STORE_PREP.md`. Never print them or put them in the repo, Drive, the Sheet or chat.

## Open
- **B14:** build with the iOS 27 SDK before April 2027 (Xcode warned on build 29); needs a GitHub macOS runner with Xcode 27.
- **B2 (owner):** one sandbox purchase on an iPhone to prove the App Store path end to end.
- **H3:** the remaining Android-only files and the frozen-clock reference screenshots (tracker H3, `docs/migration/PROGRESS.md`).
