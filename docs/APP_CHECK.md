# App Check

**Current state (2026-10-05): every service is UNENFORCED** (Authentication, Firestore, Storage) — the
owner turned enforcement off because verified traffic was below 98%. The app works fully without
enforcement: App Check only attaches tokens; callables keep `ENFORCE_APP_CHECK=false` and just log
`app_check_unverified`.

## Why traffic was unverified
1. **Tester builds (debug APKs from App Distribution)** use the App Check *debug* provider. Firebase had
   **no debug token registered**, so every tester request was rejected (most of the failures were one
   tester's OnePlus). Fixed 2026-10-05: one shared token "CI tester builds (shared)" is registered; CI
   bakes it into every debug APK from the `APP_CHECK_DEBUG_TOKEN` GitHub secret
   (`app/build.gradle.kts` → `ProHostApplication.seedSharedDebugToken`).
   **Owner:** GitHub › geodev122/prohost › Settings › Secrets and variables › Actions ›
   `APP_CHECK_DEBUG_TOKEN` → paste the registered token (given privately), then rebuild.
2. **Release (Play) builds** use Play Integrity. They pass only if:
   - Play Console › your app › **Release › App integrity › Play Integrity API** › *Link Cloud project* →
     `prohost-f766f` (646730915838);
   - Firebase Console › Project settings › your Android app has the **App signing key SHA-256** from Play
     Console › App integrity › App signing (it is registered — 8 SHA-256 certs present).
3. Old app versions installed before App Check was added send no token at all.

## Re-enforcing (later)
Firebase Console › App Check › APIs › each service shows *Verified / Unverified (outdated client /
unknown origin / invalid)* for the last 7 days. Enforce a service only when **≥ 99%** is verified and
the remaining unverified traffic is not real users. Then (optional) set `ENFORCE_APP_CHECK=true` for
callables in a later release — see CLAUDE.md for why it was reverted once.

## Play Integrity on sign-in (server)
Separate from App Check: `assignInitialRole` sends the app's Play Integrity token to
`functions/src/lib/playIntegrity.ts`, which decodes it with Google's `decodeIntegrityToken` and blocks
`UNRECOGNIZED_VERSION` / `UNLICENSED` / wrong package or nonce / stale tokens on release builds.
- Until 1.0.44 every decode returned **403**: the call used firebase-admin's credential token, which is not scoped
  for the Play Integrity API, and a decode failure lets sign-in through — so nothing was enforced. It now uses a
  googleapis `GoogleAuth` token with scope `https://www.googleapis.com/auth/playintegrity`.
- Logs: `play_integrity_ok` (verdicts) on success; `play_integrity_decode_failed {status, body}` on failure (body
  truncated, never the token). Maintenance `logerrors` groups them.
- Check it any time with Maintenance **`integrity`**: API state, then a dummy-token decode with the functions' own
  credentials — **400 = OK** (credentials and Play Console link fine, the token is just fake), 403 = the project
  isn't linked in Play Console (step 2 above) or the API is off (`code=enable` turns it on).

## Measurement 29 Nov 2026 (Maintenance `appcheck 7`, run 46229173310) — decision: stay unenforced
- 165 callable calls in 7 days, **48.5 % verified** (target ≥ 99 % before enforcing). Lowest: `changeSlotPrice` 0 % of 8 and
  `sendPasswordResetLink` 0 % of 4 (the web console and web fallbacks carry no App Check token), `assignInitialRole` 53 % of 76,
  `recordClientAuditLog` 53 % of 75 (debug / TestFlight builds and older app versions).
- Enforcing now would refuse about half of all calls. Re-measure two weeks after Android 1.0.54 and iOS 1.0.1 are out (tracker E2).
  Any future enforcement needs an exception (or a web App Check provider) for the console's callables.

## Measurement 30 Nov 2026 (Maintenance `appcheck 7`, run 46397390689) — decision: stay unenforced
- 148 callable calls in 7 days, **54.1 % verified** (up from 48.5 % on 29 Nov; target ≥ 99 %). Lowest: `sendPasswordResetLink` 0 % of 4,
  `changeSlotPrice` 0 % of 8, `reportContent` 0 % of 1, `sendVerificationEmailLink` 0 % of 1 (web console / web fallbacks send no
  token), `assignInitialRole` 58 % of 64, `recordClientAuditLog` 61 % of 70 (debug / TestFlight builds, app versions before
  Android 1.0.54 and iOS 1.0.1). Re-measure around 13 Dec, once 1.0.54 and 1.0.1 have replaced the older versions.

## Measurement 13 Dec 2026 (Maintenance `appcheck 7`, run 49149789078) — decision: stay unenforced
- 61 callable calls in 7 days, **60.7 % verified** (29 Nov 48.5 %, 30 Nov 54.1 %; target ≥ 99 %). Android 1.0.60 and iOS 1.0.4 have
  been live only since 11 Dec, so most of the window is older installs.
- Below 99 %: `changeSlotPrice` 0 % of 8, `sendPasswordResetLink` 0 % of 2, `sendVerificationEmailLink` 0 % of 1 (web console and the
  web/fallback paths send no token; the 10 Dec reset call carried a malformed token, "Decoding App Check token failed"),
  `websiteOfficeLead` 0 % of 1 (the website: no App Check by design), `assignInitialRole` 68 % of 22 and `recordClientAuditLog` 81 % of 26
  (older app versions, debug / TestFlight builds). `exportMyData` 100 % of 1.
- Enforcing now would refuse about 4 in 10 calls. Re-measure 27 Dec (scheduled), two weeks after 1.0.60 / 1.0.4. Enforcement would still
  need an exception, or a web App Check provider, for the console, the website lead form and the web reset fallback.
