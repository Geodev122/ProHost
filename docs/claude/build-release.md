# Releases, build and CI

**Owner rule (29 Nov 2026): every Android release goes straight to production at 100 %. The internal/testing track is closed:
`release-bundle.yml` has no `internal` option any more and the rollout default is 1. Text below that mentions the internal track or
staged rollouts is history.**

<!-- Moved verbatim from CLAUDE.md on 29 Nov 2026 (tracker H1). CLAUDE.md keeps the hard rules and points here. -->

## Google Play releases

- `docs/release/published.txt` = the version live on Play production. The Instagram agent's release knowledge
  (`gen-agent-release.js`) only describes notes up to it, so bump it when a release reaches production, never before.
- `release-bundle.yml` (manual): `play_track` none = build only; probe = read Play tracks, their Google Group testers and the
  public store page (no build, no change; the tracks are what was submitted, the public page is what is live);
  close-testers = remove Google Group testers from every testing track (email lists are Play Console-only);
  internal / production = build, upload the `.aab` + R8 mapping + native symbols, release with
  `docs/release/<version>-notes.txt` (a listing language without its exact note takes the same base language, e.g.
  en-GB ← en-US; the store listing currently has only en-GB) — production as a staged rollout
  (`rollout`, default 0.2). Script: `scripts/release/play-publish.js`. It uses the CI service account, which must be invited
  in Play Console › Users and permissions with release permissions; a 403 names the account. A version code Play has
  seen before is refused: bump `versionCode` for every upload.

## App Store releases

- App Store text (`ios/store/metadata.json`, What's New above all) has no emoji: Apple answers 409 INVALID_CHARACTERS
  (1.0.3, 3 Dec 2026) and `asc_prepare.py` `store_text_ok` then skips that locale, so the version keeps the previous What's New.
  Play notes may have emoji; when copying the Android notes into `nextVersion.whatsNew`, drop them (1.0.4, 10 Dec 2026).
- A new version: `ios-testflight` (`marketing_version`), wait until the build reads `processing=VALID` in the `ios-inspect`
  snapshot, then `ios-inspect` `prepare=apply`, `only=newversion,info,version,build,submit`, `build_number=<n>`. Apple copies the
  previous version's subtitle, keywords and description into a new version: without `info,version` the store text changed in
  `metadata.json` does not ship (1.0.4 went out with "studios" and was withdrawn and resubmitted, 10 Dec 2026). To fix a version
  waiting for review: `only=withdraw`, then the same apply run.
  Section `reviewnote` adds the last paragraph of `reviewNotes` to the notes on file and keeps the demo logins stored there.

## Build & release engineering

- Release build type requires `isMinifyEnabled = true` and `isShrinkResources = true`
  (`app/build.gradle.kts`) — already set, do not disable.
- Never remove the **Crashlytics Gradle plugin** (`alias(libs.plugins.firebase.crashlytics)` in both
  build files, plus the release `CrashlyticsExtension` block) while `firebase-crashlytics` is a
  dependency: without it there is no Crashlytics build ID and the SDK throws during Firebase startup —
  v1.0.33 crashed on launch for every user. NIGHTHAWK's Gradle audit flags it as CRITICAL.
- Unit tests must stay hermetic: build repositories with `hermeticRepository()`
  (`app/src/test/.../TestFixtures.kt` → `FirestoreService.localOnly()` + `FakeFunctionsClient`), never
  `ProHostRepository()`, which talks to production Firestore and hung CI for 6 h per run. Gradle caps
  each test task at 15 min and the CI Android job at 45 min.
- Play app-signing fingerprints live only in the repo secrets `PLAY_APP_SIGNING_SHA1` / `PLAY_APP_SIGNING_SHA256`.
  The release workflow fails unless that SHA-1 is a `certificate_hash` in `app/google-services.json` (registered in
  Firebase; Google sign-in and phone-auth app verification need it). Never write the values into code or docs.
- Keep `ndk { debugSymbolLevel = "FULL" }` in the release build type, and upload the generated
  `native-debug-symbols.zip` to Play Console with every `.aab`.
- **Always run `node scripts/prohost-debugger.js` (NIGHTHAWK) before tagging a release.** The
  script currently runs 32 checks — Cloud Function consistency, Firestore rules coverage, forced
  unwraps, coroutine error handling, screen loading/error/empty states, deep links, TypeScript
  safety, payment/billing plumbing, Android Vitals (StrictMode/LeakCanary/instrumentation),
  performance profiling, app size, localization, accessibility, Kotlin type safety, Android
  Lint, Detekt, manifest security, Gradle config audit, code style, and analytics hygiene. Reports are written to
  `scripts/nighthawk-report.{json,html}`.
- Keep `android.newDsl=false` (with `DEPRECATED_DSL` suppressed) in `gradle.properties` while the build
  applies `org.jetbrains.kotlin.android` (`android.builtInKotlin=false`): `newDsl=true` makes that plugin
  fail with `ApplicationExtensionImpl cannot be cast to BaseExtension` (broke main run 11, 2026-10-03).
- CI (`.github/workflows/*.yml`) installs Gradle itself: keep `gradle-version` equal to
  `gradle/wrapper/gradle-wrapper.properties` (wrapper and CI are on 9.7.1 since Nov 2026; AGP 9.4 needs at least 9.6.0). A mismatch broke every
  CI build from 2026-10-01; earlier pushes also failed. Functions run on Node 22.
- Deploy quota (22 Nov 2026): with ~90 functions, Cloud Functions' "mutation requests per minute per region" quota made 14 updates fail
  ("Quota exceeded") while `firebase deploy` still exited 0, so those functions kept running OLD code (incl. `onMaintenanceRequest`:
  Maintenance said "unknown task"). `build-and-deploy.yml` step "Redeploy functions that did not update (quota)" compares
  updating/created lines with "Successful" lines in the deploy log and redeploys the rest in batches of 6 with pauses; it fails the
  job if any stay on old code. A new server task answering "unknown task" = check that step first.
- Maintenance output and secret masking (13 Dec 2026): GitHub masks a multi-line secret (the `FIREBASE_SERVICE_ACCOUNT` JSON) line by
  line, so a bare `{` or `}` in a job log turns into `***`, and even base64 lines can hit a masked fragment. To keep exact data
  from a run (e.g. `logerrors rangejson` audit entries), write it to a file and let the workflow commit it, masked first in code. The repo and its Actions logs are public: mask a
  person's email and IP too, not only secrets (14 Dec 2026: the owner's IP reached the log and a committed file once).
  Actions artifacts are not reachable from Claude sessions: their storage host is blocked. Public RDAP: `rdap.org` answers 403
  to GitHub runners; `ipwhois` asks the registry named in IANA's bootstrap (`data.iana.org/rdap/ipv4.json`).
- A function whose Cloud Run service still binds a secret the code no longer declares (the retired
  `HOSTINGER_SMTP_API_KEY`) fails every deploy with "Permission denied on secret" and keeps running old code — this
  froze the email callables on Hostinger SMTP until Oct 2026. Maintenance task `clearstalesecrets` removes such bindings.
- CI deploys functions + rules + hosting on every push to `main`. The deploy fails with
  `firebaseextensions.instances.list` 403 unless the CI service account
  (`FIREBASE_SERVICE_ACCOUNT` secret) has the **Firebase Extensions Viewer** role — firebase-tools
  checks it whenever the functions SDK manifest has an `extensions` key, which it always does.
  Until that IAM role is granted, nothing in `functions/`, `firestore.rules` or `storage.rules`
  reaches production (this is why `sendSignInEmailLink`/`deleteOwnAccount` returned NOT_FOUND).
- Purchases started outside the app (promo codes redeemed in the Play Store) have no
  `obfuscatedExternalAccountId`: RTDN acknowledges + parks them, `verifyAndRestorePurchase` claims the
  token for the first account that restores it (`billing/purchaseLinks.ts`, `play_purchase_links`), and
  renewals resolve through that link. The app root auto-restores on resume for members without a plan.
  Promo links: `pro-host.tech/redeem?code=` (public/redeem.html), in-app `prohost://redeem?code=`.
  Monetization checks + campaign playbook: `docs/MONETIZATION.md`.
- Server Play lookups use `purchases.subscriptionsv2.get` (`billing/playSubscription.ts`, v1 only as a
  fallback for unknown legacy tokens) and classify failures: 401/403 = `config` (functions service
  account not invited in Play Console › Users and permissions, or the Android Publisher API disabled),
  400/404/410 = `invalid`, else `transient`. Never map every Play failure to `unavailable` again — that
  showed paid users "Can't reach the server" (Oct 2026). Activation lives in `billing/activatePurchase.ts`;
  failed or unacknowledged paid purchases are parked in `play_billing_pending` and retried every 15 min by
  `retryPendingPlayActivations` (before Play's 3-day refund). RTDN runs with `retry: true` and throws on
  config/transient Play errors.
- `expirePackages` decides per profile with `packages/expiryLogic.ts` (unit-tested): a Play subscriber is demoted
  only when Play says the subscription ended (or doesn't know the token); config/transient Play errors are skipped and
  retried next hour — never demote blindly. Cursor-paged, 540 s, deleted Auth users just get their expiry cleared.
- `retryPendingPlayActivations` queries only `needsAdmin == false` rows (composite index) and closes `needsAdmin` rows
  older than 4 days as `expired_unclaimed`. `parkPendingActivation` returns new/existing; admin pushes go out once.
- Admin Revoke Pro Host (`revokeProHostRole`) lapses the host's listings (`isOwnerPackageLapsed`) and marks the Play
  subscription `adminRevoked` in `subscriptions/{id}`, so `syncSubscription` never re-grants it; an admin Activate in the
  billing rescue panel clears the flag. An unchanged re-grant still finishes a half-done grant (lapsed listings, parked draft).
- Email bodies escape every user-supplied value with `esc()` (`lib/emailTemplates.ts`). Links that act (`passwordSetupLink`,
  legacy `clickEmailOtpLink`) show a confirm page on GET and act only on POST, because mail scanners open links.
- `grantProHost`/`removeProHost` return early for deleted accounts (no ghost profile, no RTDN retry storm) and write
  with `update()`; a PRO_HOST claim whose profile `role` mirror lagged is repaired on the next sync.
- Only `package_pro_mrr` exists (`isSupportedProduct`). Retired plans are ignored everywhere with no admin alert; the client
  also skips purchases tagged (`obfuscatedAccountId`) for another ProHost account, so a shared device never raises
  OWNERSHIP_MISMATCH for someone else's purchase.
- Billing rescue (`billing/billingRescue.ts`, Admin › Packages + the user dossier): `billingHealthCheck`
  (probes subscriptionsv2 with a dummy token — 400/404 = credentials OK, 401/403 = Play Console access missing;
  RTDN heartbeat in `app_config/billing_health`: `lastRtdnAt` only from Play-published messages, `lastSelfTestAt` from the
  admin "Send server self-test" button → `billingRtdnSelfTest`, which proves topic → function. Play needs
  `google-play-developer-notifications@system.gserviceaccount.com` as Pub/Sub Publisher on `play-billing-rtdn`), `adminBillingPending` (parked + unlinked purchases, hours left
  before Play's 3-day refund) and `adminActivatePurchase` (Retry / Activate for an account, with explicit
  confirmation when the purchase is tagged for another account). A purchase tagged for another ProHost account is
  parked with `needsAdmin` (never silently dropped) and admins get an `OWNERSHIP_MISMATCH` push. An admin
  assignment is an `adminOverride` link in `play_purchase_links`, which `resolvePurchaseUid` and
  `activatePlayPurchase` honour before Play's account id. Runbook: `docs/MONETIZATION.md`.
- The "Activating your subscription" banner shows only after Play returns PURCHASED and clears on any
  billing message (cancel, pending, error) or server answer. `toUserMessage` passes a function's own
  UNAVAILABLE message through; only transport failures get the generic connection text.
- NIGHTHAWK's "Orphaned Module" MEDIUMs (billingHelpers, purchaseLinks, playCatalog, playCatalogLive, offerClaims, sitemapXml, priceChange, every `research/*` module behind `research/jobs`, …) and "compileSdk below 34" are
  false positives (both are imported by other modules; compileSdk is 37), as is "Screen Loading State" on
  `SpaceDetailsScreen` (the nav graph opens it only with an already-loaded listing).
- `main` history shows NIGHTHAWK checks are sometimes extended directly on `main` (not always
  routed through a feature-branch PR) — before adding new checks or fixing findings on a
  feature branch, `git fetch origin main` and check `git merge-base --is-ancestor <branch-tip>
  origin/main` to see if your branch is already behind. If so, merge/fast-forward first so you
  aren't duplicating check numbers or fixes already on `main`.
- Lesson (30 Nov 2026): an account still opted in to a test program keeps a "You're a tester" note and can be offered a stale
  version from the Play Store cache even after production moved on. Check `probe` first (public page = live version); the fix is on
  the account: leave the program (https://play.google.com/apps/testing/app.geonajjar.prohost), untick the email lists, clear the
  Play Store cache.
- CI installs firebase-tools for the emulator jobs (rules tests, e2e) pinned to `@15` (19 Dec 2026): firebase-tools 16 (16 Dec)
  refuses Java below 25 and every rules/e2e job failed with "no longer supports Java version before 25". Move to 16 only together
  with `java-version: "25"` in those jobs. Deploys stay on `firebase-tools@14`.
- The iPhone app on a local server (2 Jan 2027): Actions > "iOS pages on a local server" signs made-up members in on the simulator,
  English and Arabic, against the emulators, presses through the pages (`tests/iphone/LocalServerTests.swift`, `seed.js`) and then
  reads what reached the server (`check.js`). Debug builds only: `PROHOST_TEST_SERVER` makes `TestServer.swift` set Firebase up for the
  made-up project `demo-prohost`. Lessons: on iOS `Firestore.useEmulator` keeps encryption on, so set `FirestoreSettings` with
  `isSSLEnabled = false`; the simulator app needs ad-hoc signing for the keychain; the first keyboard shows a tip that eats the first tap.
- Update window (owner, 2 Jan 2027: no ribbon; only updating leaves it): `AppUpdater`. Android = Google Play's immediate update
  (`InAppUpdateManager`), with `UpdateWindow` under it for whoever closes Play's screen. iPhone = Apple's alert in its own window
  (`IosAppUpdater`), fed by `itunes.apple.com/lookup` in the phone's country, release builds only, and
  only 24 hours after the `currentVersionReleaseDate` in the same answer (no date = no window): a person's own App Store can take a day to show a
  version that list already has, and the button would open a page that still says "Open". Asked at start and when the app comes back after
  10 minutes. So: **every release must raise the version people see** (`marketing_version`, `versionName`), and a release that only some phones may
  get must not be the one in the store. A Play staged rollout stops only the people it reached. There is no way to switch the window off from the
  server: a bad release is answered with a newer one. Tests: `InAppUpdateManagerTest` (Google's
  pretend Play), `UpdateRulesTest`, `test6UpdateWindow` in `tests/iphone` (`PROHOST_TEST_STORE_VERSION`, `PROHOST_TEST_STORE_RELEASED`).
