# Analytics, Crashlytics and App Check

<!-- Moved verbatim from CLAUDE.md on 29 Nov 2026 (tracker H1). CLAUDE.md keeps the hard rules and points here. -->

## Analytics (GA4)

- Opt-in only: the manifest keeps `firebase_analytics_collection_enabled=false` and Consent Mode
  denied; `AnalyticsConsent` (first-launch `AnalyticsConsentDialog`, Profile › Privacy toggle) turns it
  on. Ads consent is always denied; `AD_ID` is removed from the merged manifest. Don't flip these.
- Log only through typed functions on `com.example.analytics.AnalyticsTracker` — never
  `FirebaseAnalytics`/`logEvent` elsewhere (NIGHTHAWK "Analytics Hygiene"). No PII params; listing/room
  ids are `publicCode`s. GA4 `user_id` is the display code (`U-…`), never the UID. Crashlytics stays
  without a user id.
- Screens: the shell's page name comes only from `analytics/ScreenNames.kt` (never a raw tab id); every sheet, dialog or
  step calls `TrackScreen(name)` (`ui/components/TrackScreen.kt`), which stacks on the page and re-reports the page when it
  closes. Funnel: `begin_checkout` on the listing page's Request tap, `requirements_shown`/`kyc_start` from
  RequirementsSheet. Autosaves and camera moves are never events.
- Log at ViewModel success/failure points, not in UI, except UI-only moments (screen views in
  `ProHostAppRoot`, availability sheet, booking dialog). `reportFailure` also logs `app_error`.
- Server events: `functions/src/lib/ga4.ts` `sendGa4Event(uid, …)` — consent-gated on
  `user_profiles.analyticsConsent`/`gaAppInstanceId`, never throws. Its API secret lives in the
  server-only doc `app_config/ga4` (not `defineSecret`, so a missing secret can't break deploys).
  Purchases use `transaction_id = sha256(orderId)[0:24]` on both sides so GA4 dedupes.
- Event catalogue, console setup (custom definitions, key events, BigQuery): `docs/ANALYTICS.md`.

## Crashlytics & App Check

- Crashlytics is on in debug and release (testers get debug APKs via App Distribution). Don't
  call `setUserId` or log PII — `public/privacy.html` promises crash logs are anonymised.
- App Check is UNENFORCED on every Firebase service (2026-10-05, below 98% verified). Tester builds share one
  registered debug token (GitHub secret `APP_CHECK_DEBUG_TOKEN`). Re-enforce only at ≥ 99% verified —
  `docs/APP_CHECK.md`.
- Every callable must use `onCall` from `functions/src/lib/callable.ts`, not
  `firebase-functions/v2/https`. That wrapper applies `ENFORCE_APP_CHECK` and logs
  `app_check_unverified` for calls without a valid token. Only flip `ENFORCE_APP_CHECK` to `true`
  after those logs show real app traffic is verified. It was flipped to `true` on main (v1.0.26)
  and reverted to `false`: testers' debug APKs carry no Play Integrity token, so enforcement
  rejects every callable for them (delete account, role assignment, email sign-in).
- Play Integrity (`lib/playIntegrity.ts`, called by `assignInitialRole`): the decode uses a token scoped to
  `https://www.googleapis.com/auth/playintegrity` (googleapis `GoogleAuth`) — firebase-admin's unscoped token got 403 on
  every decode, so integrity was never enforced before 1.0.44. Decode failures still allow sign-in but log
  `play_integrity_decode_failed {status, body}`; success logs `play_integrity_ok`. Maintenance `integrity` checks the API
  and decodes a dummy token (400 = credentials and Play Console link OK, 403 = not linked / no access; `code=enable`).
- Our own record of which functions work or fail (no account, no consent needed): `docs/claude/app-health.md`.
