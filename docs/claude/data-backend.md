# Data, rules, email, push and backend tests

<!-- Moved verbatim from CLAUDE.md on 29 Nov 2026 (tracker H1). CLAUDE.md keeps the hard rules and points here. -->

- People see server-assigned display codes, never Firebase UIDs/doc ids: `U-`/`L-`/`D-`/`B-` +
  6 Crockford chars (`functions/src/ids/displayCodes.ts`, registry `display_codes/{code}`).
  In Kotlin use the `publicCode` extensions. `displayCode` is server-only (rules protect it);
  the client never writes it at top level, only echoes `Subdivision.displayCode` because the
  subdivisions array is saved whole. Doc ids stay the internal keys.
- User-initiated `ProHostViewModel` actions must surface thrown exceptions via
  `reportFailure(appContext, e, R.string.fallback)` (a string resource: shown translated, `app_error` area from its
  English text), not only `Log.e`. Explore's load error comes from
  `ProHostRepository.spacesLoadError` (listener failures), never from `sessionRestoreError`.
- Admin Console is search-first and loads no collections: admins get the same listeners as everyone (public +
  own listings, own profile, own bookings) plus the audit log and a 50-row verification review queue. Totals,
  search, the per-user dossier (U- code + UID, package, listings with D- room codes, Play subscription history
  with order ids — no amounts, rentals) and the all-users CSV come from `functions/src/admin/adminDirectory.ts`
  (`adminCounts` / `adminSearch` / `adminUserDossier` / `adminExportUsers`; query classifier `adminQuery.ts`,
  unit-tested). Name/title prefix search uses the server-only `searchName` field kept by triggers
  (`backfillSearchNames` fills old docs). Never re-add admin collection listeners or client-side admin lists.
- No secrets in code or scripts (GA4 secret comes from the caller or `GA4_API_SECRET`), and push tokens are
  never logged — NIGHTHAWK "Secrets & Token Hygiene".
- Retired fields: `SpaceListing.rentalFormulas` and `subscriptionExpiryMillis` (listing and profile) are gone
  from the models. Pricing lives only in `pricing` / `Subdivision.pricing`; a not-yet-migrated document is still
  read through `RentalPricingConfig.fromLegacyFormula` (app) / `pricingFromLegacyFormula` (functions,
  `listings/legacyPricing.ts`, unit-tested — keep both identical). Admin › Demo tab › "Migrate Legacy Listing
  Fields" (`migrateLegacyListingFields`) writes `pricing` and deletes the old keys. `RentalFormula` itself stays:
  bookings record one (`representativeFormula`).
- Backend flows are end-to-end tested in the emulators (`tests/e2e/flows.test.js`, CI job "End-to-end Backend Flows",
  gates the deploy): request → code + host push, accept → occupancy, conflict guard, accepted edit, Change price,
  per-attendee auto-reject, withdraw/cancel pushes. firebase-tools proxies even localhost through `HTTPS_PROXY`, so in a
  proxied sandbox run it in CI, not locally. Production readiness: Maintenance task `prodcheck` (deployed functions vs
  exports, indexes, Cloud Billing, functions answering, public pages, audit); `authorphans` explains Auth users with no
  profile (abandoned Google registrations: the profile is created only when the registration form is submitted).
  Auth users with **no provider** in the console are legacy email 6-digit-code sign-ins (created with the Admin SDK and
  signed in by custom token, before 1.0.44); they get a `password` provider once they set a password. Inspect one account with Maintenance `authuser`
  (uid in `code`): Auth record, profile, audit log, sign-in calls around creation and a verdict; `audit` lists sign-in
  methods and any provider-less account that is not a verified-email code sign-in; `logerrors` (hours in `code`, default 48)
  groups function errors and warnings. GitHub keeps only 10 notices per step, so keep each task under 10.
  A deploy failing with Secret Manager "requires billing to be enabled" means the GCP billing account lapsed — every
  function bound to a secret (`assignInitialRole`) then 500s; re-enable billing and redeploy.
- Security rules are unit-tested in the emulator (`tests/rules`, CI job "Security Rules Tests"); add a test with
  every rules change. Bookings: create must be PENDING with no review/cancel state, on a bookable listing, and an
  edit (`replacesBookingId`) may only replace the caller's own booking; per-side transitions only (host
  PENDING→ACCEPTED/REJECTED, ACCEPTED→CANCELLED as PRO_HOST or superseded; practitioner →CANCELLED as SPECIALIST,
  even for a Pro Host's old rentals). Listings never write back counters, `publishBlockedReasons`,
  `verificationRequestedAt` or `ownerEmail`; the verification document is a private `gs://` reference opened via
  `adminVerificationDocUrl` — never store a download URL on a listing. Token claims are read with
  `token.get('x', default)` (a missing claim makes a direct read throw). Profile `phone` is the user's
  self-declared WhatsApp number (editable); `email` must equal the Auth email.
- Listing saves go through `SpaceListing.keepingServerOwnedFields(current)` in `ProHostRepository`
  (isVerified, subscription fields, isOwnerSuspended, isOwnerPackageLapsed, ownerId). Never echo
  those from a wizard-built listing: rules deny any save whose changed keys include them, which
  blocked hosts with a lapsed plan from even saving drafts.
- A host's listing save writes `SpaceListing.toOwnerWriteMap()` (the map without `SERVER_OWNED_KEYS`: isVerified,
  isActiveSubscription, isOwnerSuspended, isOwnerPackageLapsed) through `updateWorkspaceListingFields` (a merge), never
  `saveWorkspace(toFirestoreMap())`. Lesson (10 Dec 2026): `keepingServerOwnedFields(null)` keeps the model default
  isActiveSubscription=true on a new listing, the create rule accepts only false, so every Pro Host's first save of a new
  listing was refused, and an edit of a listing that never stored the flag was refused too. The payload is pinned by
  `tests/vectors/listing-owner-write.json` (`ListingWriteVectorTest`), replayed in the rules tests and in e2e through the rules
  with the host's token (the rest of e2e writes with the Admin SDK, which skips the rules). The web console editor sends the same map.
- Never `set(..., merge: true)` / batch-set a counter or flag onto a document that might not exist
  (a deleted listing): it recreates a ghost doc. Use `update()` and skip not-found
  (see `favoritesSync.ts`). Analytics and the admin feed ignore ownerless listing docs.
- Email: no mail server of ours (Hostinger retired). Auth mail (reset, verification, invites) is generated with the Admin SDK's
  action links and, like everything else, goes through `sendEmail()` → `mail/{id}` → the Trigger Email
  extension (installed from the console, not in firebase.json). Never add an SMTP client back. `docs/EMAIL.md`.
- Unauthenticated email callables (`sendPasswordResetLink`, legacy `sendEmailOtp`/`sendSignInEmailLink`) must call
  `takeEmailSendSlot` (5/hour per address) and throw `HttpsError` (never plain `Error`, which
  reaches users as a generic internal error). Throwing inside a Firestore transaction rolls its
  writes back — return an outcome and throw after commit. Server-only collections
  (`email_otps`, `email_send_limits`, `auth_password_invites`) need explicit deny rules.
- Push on every device: `fcmTokens` list + `fcmToken` (see `docs/DATA_MODEL.md`); Android notifications are grouped per category,
  keep one id per `notificationId` (no duplicates), localized action labels; a tray tap marks the inbox copy read
  (`ProHostRepository.markAlertOpenedFromTray`, Android `notification_id` extra, iOS `notificationId`). APNs: `thread-id` =
  category, `apns-collapse-id`, 48 h expiry like FCM `ttl`.
- In-app notification centre: `sendPushToUser` (`functions/src/lib/push.ts`) stores every push in
  `user_profiles/{uid}/notifications/{id}` (48 h `expireAt`, `read`) before sending FCM (with `notificationId`), even
  without a device token; the Firestore TTL policy on `ttlAt` deletes expired ones (`pruneExpiredNotifications` retired 22 Nov 2026 once TTL
  was ACTIVE; the `expireAt` collection-group index stays for Maintenance `ttl`'s backlog count). The app lists them from a live listener (`FirestoreService` → `ProHostRepository.onNotificationsSynced`),
  marks read in Firestore (owner may change only `read`/`readAt`), and "Open" routes like a push tap.
- Automatic notices (owner, 1 Jan 2027): rules and words in `functions/src/notifications/noticeRules.ts`, reading and sending in `notices.ts`
  (`sendNotices`, hourly, 9:00-19:59 in Beirut). Everything is off until `app_config/notices.on.<name>` is set (Maintenance `notices`; the
  owner's yes for each). Once only: `notice_log/{key}` is created before the send. The words people read are in `tests/vectors/notices.json`
  (checked by the server test, shown by `NoticesTest`). News about ProHost is sent with `{ announcement: true }`: on an iPhone it waits
  behind the bell and never shows as an alert (App Store Review Guideline 4.5.4 asks for an opt-in; the app has only an opt-out). Profile >
  Notifications > ProHost news turns these off (`announcementsOff` on the profile): neither push nor bell copy. Everything else always goes.
- A notification can open a page inside a tab: `NoticePages` (shared) names it. Older apps ignore an unknown name, so send it only to
  profiles whose `noticeLevel` (written by the app) is high enough.
- Push language (owner, 19 Dec 2026): every push to a person passes both languages, `tr(en, ar)` from `lib/push.ts`, and
  `sendPushToUser` stores and sends the one for the profile's `appLanguage` (`pushLanguage`; missing = English, so older apps
  are unchanged). Counted days use `arabicDays`, dates `pushDate` (Western digits, like the app). Names, date ranges, reasons
  and codes inside the text stay as stored. A new push without its Arabic is a bug; the e2e test "pushes follow the app
  language" guards the request push.
- Data model: `docs/DATA_MODEL.md` (collections, who writes/reads, whole place vs divisions). The Instagram agent reads app
  data and writes only `ig_*` + its `app_config/instagram*` docs — `instagram/readOnlyAccess.test.ts` fails otherwise.
  Since 10 Dec 2026 (G4) the agent and that test live in Geodev122/social-agent; in ProHost it only calls `agentAdapter`.
- Sales agent API collections (14 Dec 2026): `sales_api_log`, `sales_attributions/{uid}`, `sales_payments/{eventId}`,
  `sales_invites`, `sales_outbox`, `sales_rate` are server-only, admins included (rules + test "sales agent API collections are
  server-only"). The per-agent rate counter is a plain `tx.set` inside a transaction that read it first (never a merge onto a doc
  that might not exist). See `docs/SALES_API.md`.
