# ProHost — Agent Notes

Hard rules first; the full detail (every rule, path and lesson, moved verbatim on 29 Nov 2026) lives in `docs/claude/*.md`.
**Before you change anything in an area, read its topic file.** `python3 scripts/docs/check_claude_rules.py` proves nothing was lost.

## Start of every session
- Read `docs/migration/HANDOVER.md` (state, owner rules, CI recipe), the live tracker (artifact https://claude.ai/artifact/EKxcJsvvHzHkxZLV4hQyx3,
  rows by ID, mirrored in `docs/ROADMAP.md`) and `docs/OWNER_TODO.md`. End every status report with the owner's open items.
- Record every change, improvement and lesson in `docs/migration/PROGRESS.md`, `docs/OPS_LOG.md` and the right topic file.
- Owner rules: no UI/UX/behaviour change unless the owner asked (otherwise list it in `docs/migration/DECISIONS.md` and ask); no
  Before | After or image work (verify by the Parity Gate's text result; intended changes go on `docs/migration/approved-changes.json`).
- Secrets are named, never shown: never print, log, commit or put key material in docs, Drive, the Sheet or chat. No secrets in code or
  scripts; push tokens are never logged.

## Topic files (read the one you touch)
| Topic | File | Read before touching |
|---|---|---|
| Billing (Play + App Store) | `docs/claude/billing.md` | `data/billing/`, `functions/src/billing/`, Premium screen, admin grants |
| Sign-in, accounts, verification | `docs/claude/auth.md` | auth screens/view models, `functions/src/auth/`, `assignInitialRole` |
| Data, rules, email, push, tests | `docs/claude/data-backend.md` | `firestore.rules`, `tests/`, `lib/email.ts`, `lib/push.ts`, repositories |
| Listings, bookings, pricing, saves | `docs/claude/bookings-listings.md` | pricing/booking utils, wizard, Manage, Change price, Saved |
| App shell, navigation, permissions | `docs/claude/app-ui.md` | nav graph, bottom pill, Explore header, listing page, prompts |
| Design system and languages | `docs/claude/design-i18n.md` | any UI, strings, plurals, tokens |
| Kotlin and Compose hygiene | `docs/claude/kotlin-compose.md` | any Kotlin |
| KMP migration (shared/, iOS, admin web) | `docs/claude/kmp-migration.md` | `shared/`, `ios/`, `adminWeb/`, seams, Gradle |
| Website and SEO | `docs/claude/website.md` | `public/`, `scripts/website/`, legal pages |
| AI agent (Instagram, WhatsApp, LinkedIn) | `docs/claude/agent.md` | `functions/src/adapter/`, `functions/src/sales/`, `website/officeLeads.ts` (the agent itself: repo Geodev122/social-agent) |
| Prospect research agent | `docs/RESEARCH_AGENT.md` | the agent (now in Geodev122/social-agent), Maintenance `adaptermail` / `researchpurge` |
| Instagram content studio | `docs/claude/content-studio.md` | `marketing/studio/`, studio skills, `captions.json`, `igpublish`, `iginsights` |
| Releases, build and CI | `docs/claude/build-release.md` | Gradle, workflows, release scripts, deploys |
| Analytics, Crashlytics, App Check | `docs/claude/analytics-appcheck.md` | `analytics/`, `lib/ga4.ts`, `lib/callable.ts` |
| App health (what works, what fails) | `docs/claude/app-health.md` | `AppHealth.kt`, `RecordedGateways.kt`, `functions/src/health/`, any new save, server call or function |
| Play policy, Google Cloud, signing | `docs/claude/policy-gcp-signing.md` | manifest permissions, IAM, keys |

## Hard rules by area (one line each; details in the topic file)

### Billing — `docs/claude/billing.md`
- Google Play and the App Store are the only billing authorities. Products: `package_pro_mrr` (Unlimited) and `package_single_mrr`
  (1 listing); App Store `prohost.premium.*` / `prohost.single.*`. Never reintroduce local plans, prices, durations, `package_plans` or
  `grantPackageToUser`. Retired plans (`package_growth_mrr`, `package_enterprise_mrr`) are ignored on every path.
- Tell plans apart by kind/tier (`PlayCatalog.PlanKind`, `tierOf`), never by an exact base-plan id list.
- Prices, periods, trials and "Save XX%" come only from the store SDK (`PlayOfferText`); never an invented price. The client never grants,
  acknowledges or sets a role: purchases go to `verifyAndRestorePurchase` / `verifyAppleTransaction`.
- Plan switches: to yearly `CHARGE_FULL_PRICE` (never `CHARGE_PRORATED_PRICE`), to monthly `DEFERRED`; members switching never see offers.
- Never map every Play failure to `unavailable`; never demote a Play subscriber blindly (`expiryLogic.ts`).
- Admin "Grant Premium for free" = `forceProHostUpgrade` (`admin_forced` / `admin_forced_single`), branded email, never quotes prices.
- Every billing outcome goes through `PlayBillingManager.billingMessages` → `BillingController`; never only to Logcat.
- First-time App Store subscriptions can only be added for review on the version page in the web UI (API answers 409).

### Sign-in and accounts — `docs/claude/auth.md`
- One completeness rule: `AppUser.isProfileComplete()`; never a `phone.isBlank()` gate. Decide registration from the stored profile.
- Sign-in is email + password, Google (nonce-checked) or Apple. Email enumeration protection stays on; Forgot password always answers
  "if an account exists". Never show Firebase's English text or a raw `e.message` (`AuthError`, `toUserMessage()`).
- Never bring back the email code / magic-link sign-in, phone sign-in, `verifyPhoneNumber`, SMS codes, the session lock or `FLAG_SECURE`.
- Email verification never blocks. People see display codes (`U-`/`L-`/`D-`/`B-`), never UIDs; `displayCode` is server-only.
- Backups stay off (`allowBackup=false`, no `<include>`); system CAs only.

### Data, rules and backend — `docs/claude/data-backend.md`
- Add a rules test with every rules change; read token claims with `token.get('x', default)`.
- Listing saves go through `keepingServerOwnedFields`; never echo server-owned fields from the wizard.
- Never `set(..., merge: true)` a counter or flag onto a document that might not exist: `update()` and skip not-found.
- No mail server of ours: all mail is `sendEmail()` → `mail/{id}` → Trigger Email; never add an SMTP client. Escape user values with `esc()`.
  Links that act confirm on GET and act only on POST.
- Unauthenticated email callables call `takeEmailSendSlot` and throw `HttpsError`, never plain `Error`.
- Admin Console loads no collections: search-first server callables only; never re-add admin collection listeners.
- User-initiated `ProHostViewModel` actions surface failures with `reportFailure(...)`, not only `Log.e`.

### Listings, bookings, pricing — `docs/claude/bookings-listings.md`
- Price units only through `SpaceCalculationUtils` helpers; never hard-code "/mo".
- Per-attendee rooms: never display or charge slot prices (`AttendeePricing`, mirrored in `lib/attendeePricing.ts`). Booking docs store
  `totalAmountUsd`.
- `startDate` is always an ISO date. Mirrored Kotlin/TypeScript logic (terms, prices, price change, date slots, slot usage) changes only
  with its shared vectors.
- Change price is written only by the `changeSlotPrice` callable. Pro Hosts cannot create bookings.
- Never re-add a fixed `.limit(200)` on Explore; never list `RentalStrategyType.entries` as Explore filters.
- Saves are per room (`"<listingId>#<roomId>"`); a whole place keeps `"<listingId>"`.

### App shell and permissions — `docs/claude/app-ui.md`
- Specialist tabs Explore · Saved · My Rentals · Profile (no drawer); Pro Host tabs Listings · Explore · Rentals · Profile.
- Never `.background(premiumBackgroundBrush())` a screen; use `proHostScreenBackground()`. Brand blue is `#2B5A8C`; never `#246BEE`.
- Never resize a sheet's content height while it is open.
- Permission prompts look native (`SystemStylePermissionDialog`); launch prompts only through `LaunchPermissionPrompts`.
- No camera / photo-library permissions: system pickers and `TakePicture` only.

### Design and languages — `docs/claude/design-i18n.md`
- Follow `.claude/skills/prohost-design/`. Tokens only; one of each component; feedback through `UiMessages.show`.
- Never remove `FontScaleCap` (1.15). Every new string in English and Arabic with identical keys and placeholders; never split a sentence
  into two resources. Text fields are `InputField`.

### Kotlin and Compose — `docs/claude/kotlin-compose.md`
- Never `as List<T>` on Flow/Firestore emissions; `typealias` only at top level; no unused generic parameters on extensions.
- Helpers that call composables are `@Composable`; constants are not. No duplicate local names in one composable.

### KMP migration — `docs/claude/kmp-migration.md`
- One app on Kotlin Multiplatform + Compose Multiplatform; Admin Console is the web app `adminWeb` (`pro-host.tech/console`); the AI agent
  moves to its own project behind an adapter. Never add SwiftUI screens or design-system files to `ios/`.
- No `Context`, `Uri`, `java.*`, `R.*` or `android.*` in code meant for `shared/`. A `:shared` file never shares package + file name with
  an `:app` file. Use `nowMillis()`, kotlinx-datetime, `Res.*` and the seams.
- Swift implements only plain callback interfaces; never construct Kotlin box classes in Swift.
- Never drop Coil's `imageDecoderEnabled(false)` without a Parity Gate run.
- Do not touch the Android admin until the console passes `docs/migration/ADMIN_PARITY.md`.

### Website and SEO — `docs/claude/website.md`
- The website names no country or city. Generated pages are edited in `scripts/website/seo-pages.js`, never by hand.
- Legal text single source: `public/privacy.html`, `terms.html`, `delete-account.html` → `scripts/legal/sync_legal_content.py`.
- Never remove or edit `public/google74844ccf6165ffc0.html`.

### AI agent — `docs/claude/agent.md`
- The social agent lives in its own repo and project (Geodev122/social-agent, social-agent-999) since 1 Dec 2026; its code left
  ProHost on 10 Dec (G4). ProHost keeps only `agentAdapter` (the agent's one way in) and the website lead hand-over; change the agent
  in its repo. ProHost's CI account has no access to that project any more.
- No AI-presenter video or synthetic people. Instagram has no API to like comments: never promise likes.
- The sales console (Lead Engine) reaches ProHost only through `salesAdapter` (`docs/SALES_API.md`): no publish, delete or price
  change, never an account not linked to an agent; `user_id` is the display code; payments only from the verified `sales_payments`.

### Prospect research agent — `docs/RESEARCH_AGENT.md`
- Moved to the social agent (Geodev122/social-agent, `functions/src/research`) on 13 Dec 2026: change it there. ProHost keeps only the
  adapter ops it calls (`sendAdminMail` for the digest, `suppressed` for opt-outs) and `adaptermail` (who the digest may reach).
- Lebanon only. Contacts only as published, never guessed or built; it never messages anyone and never reads ProHost's database; it runs
  on the Anthropic API (never Vertex/Gemini). Rows reach ProHost Premium Leads only in `live` mode (dry-run keeps them `pending`).
- Never re-add `META_SYSTEM_USER_TOKEN` / `ANTHROPIC_API_KEY` to ProHost: the agent's Meta token is its console's `research_token`, else
  its WhatsApp System User token. Maintenance logs carry counts, never names or contacts.

### Instagram content studio — `docs/claude/content-studio.md`
- Everything the studio can do is listed in `marketing/studio/CAPABILITIES.md` (keep it current); start content jobs with `content-studio`.
- Stills default to the @prohost.app grid look (`marketing/studio/kit/grid.css`), alternating navy/paper with the newest live tile.
- `igpublish` publishes only after the owner's explicit OK for that item (dry run first); `iginsights` / `igmedia` are read-only.

### Releases, build and CI — `docs/claude/build-release.md`
- Release builds keep `isMinifyEnabled`, `isShrinkResources`, `ndk.debugSymbolLevel = "FULL"` and the Crashlytics Gradle plugin.
- Android releases go straight to production at 100 % (owner, 29 Nov 2026): no internal/testing track, no staged rollout
  (`release-bundle.yml` `play_track=production`, rollout 1). Bump `versionCode` for every upload and `docs/release/published.txt` with each release.
- Unit tests stay hermetic (`hermeticRepository()`); never `ProHostRepository()` in tests.
- CI Gradle version equals the wrapper; keep `android.newDsl=false` while `kotlin.android` is applied.
- Run NIGHTHAWK (`node scripts/prohost-debugger.js`) before tagging a release.

### Analytics, Crashlytics, App Check — `docs/claude/analytics-appcheck.md`
- Analytics is opt-in; never flip the manifest defaults; log only through `AnalyticsTracker`; no PII; GA4 `user_id` is the display code.
- Never `setUserId` in Crashlytics. Every callable uses `onCall` from `lib/callable.ts`; enforce App Check only at ≥ 99 % verified.

### Play policy, Google Cloud, signing — `docs/claude/policy-gcp-signing.md`
- Never re-grant Editor to the functions' service account; update `docs/GCP_IAM.md` with any IAM change.
- Re-adding photo, contacts, SMS or similar permissions needs a Play Console declaration first.
- Android 17+: precise location only through the system location button (`LocateMeButton`); never request fine location at runtime on API 37+.
- The upload keystore is in this repo by the owner's choice; the repo is PUBLIC (found 14 Dec 2026): never copy its values anywhere.

## Branch policy

Direct pushes and merges to `main` are allowed. Feature branches (e.g.
`claude/mobile-app-analysis-sqxny6`) may still be used for larger or
in-progress work, but merging or pushing straight to `main` no longer
requires opening a PR first.
