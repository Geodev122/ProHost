# ProHost roadmap: to 100 % (Android + iOS in production, admin console on the web)

Updated 29 Nov 2026, 05:30 UTC. Status keys: ✅ done · ⏳ running · ◐ partly done · ☐ to do · ⛔ blocked (waits on another task) · 👤 needs the owner.
Each task has an ID (e.g. **B5**) so progress can be reported against it. Detail per unit: `docs/migration/PROGRESS.md`;
owner items: `docs/OWNER_TODO.md`; history: `docs/OPS_LOG.md`.
**Live progress page (phone):** https://claude.ai/artifact/EKxcJsvvHzHkxZLV4hQyx3 — source `docs/progress/prohost-progress.html`,
task rows in its database (collection `tasks`, doc id = task ID; Claude updates `status` with ArtifactData as work lands). The page
knows only the statuses `done · running · partial · todo · blocked` (anything else shows as "To do").

## Where we are

| Track | State | What finishes it |
|---|---|---|
| Android | production: 1.0.52 at 20 % (since 24 Nov) · internal: 1.0.54 (28 Nov fixes + launch prompts) | 👤 test 1.0.54 (C6) → release 1.0.54 staged 20 % → 100 % (C7) |
| iOS | 1.0 live; 1.0.1 (build 25) + the 4 subscriptions In Review (Apple started 29 Nov); TestFlight build 27 | Apple's approval (watched daily, B11) → phased release (B10); 👤 sandbox + device tests (B2, B4) |
| Admin console (web) | live at pro-host.tech/console: all tabs, Bookings, Diagnostics, Change price, header, free Premium grants | 👤 walk-through (D7) → fixes (D8) → Android admin removal (D9) |
| Backend | live (main ddb2588, 101 functions, strict prodcheck passes); deploy retries quota and IAM-invoker failures | App Check re-measure (E2, 48.5 % verified today), last service accounts (E4 after 👤 E6) |
| AI agent | cheaper calls live (aitest 42/42); LinkedIn functions live, not connected | 👤 LinkedIn setup (J3); output-token trim (J5); 👤 D8 move (G1) |

---

## The finish line: every remaining task

### A. Build, CI and checks (Claude) — ✅ all done
- ✅ **A1** NIGHTHAWK reads the moved `:shared` files (0 critical, 0 high). ✅ **A2** Parity warm-up retries the Robolectric download.
- ✅ **A3** `ADMIN_PARITY.md` Web column honest. ✅ **A4** Console Gradle cache repair; quota-redeploy step tolerant of no-change pushes.

### B. iOS to the App Store
- ✅ **B6** Real iPhone screenshots (EN + AR) on version 1.0.1 (28 Nov). ✅ **B7** App Review package (demo accounts, notes).
- ✅ **B8** Build 25 attached to 1.0.1. ✅ **B9** 👤 1.0.1 + the 4 subscriptions submitted (28 Nov, Waiting for Review).
- ⏳ **B11** App Review watch: a daily read-only `ios-inspect` check (07:17 UTC); any Apple message answered the same day; removed on approval.
- ☐ 👤 **B2** Install TestFlight build 27; buy each plan once with a sandbox Apple ID (1 listing monthly, Unlimited yearly); Restore; cancel in Settings.
- ⛔ **B3** After B2: Maintenance `applesync` shows synced ≥ 1, failed 0, and App Store notifications arrive (the 1-listing limit is covered by e2e).
- ☐ 👤 **B4** Device test on iPhone, build 27 (owner, Rewa, Rony): launch prompts (notifications, location), sign-in (email, Google, Apple),
  map, dated booking, push opens the right screen, links, Arabic + dark mode, Premium switch, delete account.
- ⛔ **B5** Fixes from B4, each in a new TestFlight build.
- ⛔ **B10** After approval: phased release over 7 days; Crashlytics and the App Store daily check watched for a week.

### C. Android to production
- ✅ **C3** Integration audit (22 Nov). ✅ **C4** NIGHTHAWK + `prodcheck` clean.
- ◐ 👤 **C5** Choose the next production release: 1.0.52 has been at 20 % since 24 Nov. Recommended: do not widen it; ship 1.0.54 after C6.
- ☐ 👤 **C6** Test 1.0.54 (internal track): launch prompts, a dated booking, switch a free slot off on a booked listing, tap a push, Premium page.
- ⛔ **C7** Release 1.0.54 to production: staged 20 %, 48 h of Play vitals and Crashlytics, then 100 %; bump `docs/release/published.txt`.

### D. Admin console on the web (then out of the Android app)
- ✅ **D1** Bookings + Diagnostics tabs. ✅ **D2** Change price. ✅ **D3** Payment reminder. ✅ **D5** Header (badges, notifications, online pill).
- ✅ **D6** Store and plan per subscription.
- ◐ **D4** Create / edit listing with the app's own wizard (live; the map in step 1 is blank on the web → D8). Waiting for an admin to try it.
- ☐ 👤 **D7** Walk the 70 items in `docs/migration/ADMIN_PARITY.md` at pro-host.tech/console; report what is missing or wrong.
- ⛔ **D8** Fix D7 findings (known: wizard map on the web).
- ⛔ **D9** Cutover: remove the admin screens from the Android app in one reviewed change; Android admins see "Admin tools are on the web".

### E. Backend and operations
- ✅ **E1** TTL policies ACTIVE; old pruner retired. ✅ **E3** Error alerts by email (3 alerts).
- ⛔ **E2** App Check (29 Nov: 48.5 % of 165 calls verified in 7 days → stay unenforced); re-measure 2 weeks after 1.0.54 + iOS 1.0.1; enforce only at ≥ 99 %.
- ◐ **E4** Own service account per server area: 73 functions moved (23 Nov); the Play-bound ones wait for E6.
- ☐ 👤 **E5** $50 monthly budget + billing export; API key restrictions (web, Android, Maps); Anthropic spending limit.
- ☐ 👤 **E6** Play Console › Users and permissions: invite `run-admin` with View app information, View financial data, Manage orders and subscriptions.
- ☐ 👤 **E7** One ACTIVE Google Play subscription is still on the retired plan, and its holder already has free Premium: cancel it (refund
  optional) in Play Console › Order management, or tell Claude to cancel it through the API.

### F. Legal and store compliance — ✅ done
- ✅ **F1** Retention sentence approved and published (22 Nov). ✅ **F2** Apple and Play privacy declarations match the app.

### G / J. AI agent
- ✅ **J1** Better answers, fewer tokens (official SDK, one request per reply, cached prompt, $2/day cap; aitest 42/42, ≈ $0.0004 per reply).
- ✅ **J2** One platform list (Instagram, WhatsApp, LinkedIn). ✅ **J4** Control Room "Start here" guide and easier screens.
- ☐ 👤 **J3** LinkedIn: be a Page admin, create the developer app with the Community Management API, redirect URL
  `https://pro-host.tech/li-oauth/callback`, Client ID + Secret in the Control Room, then "Connect LinkedIn" (steps in `docs/INSTAGRAM.md`).
- ☐ **J5** Shorter model replies (≈ 440 output tokens per call today), proven with `aitest` before/after.
- ☐ 👤 **G1** Decide D8 (new Google project + a quiet window for the Meta webhook switch); then Claude moves the agent.

### I. Debug round 28 Nov — ✅ all live
- ✅ **I2** Slots off only if unused · ✅ **I3** listing creation · ✅ **I4** booking life cycle · ✅ **I5** push cycle ·
  ✅ **I6** schema, security, architecture, deploy (strict `prodcheck` passes: 101 functions, none missing or inactive, Node 22).

### H. Hand-over hygiene (Claude)
- ☐ **H2** `docs/migration/HANDOVER.md` to the 28-29 Nov state (agent and LinkedIn, deploy hardening, tracker IDs, owner waits).
- ☐ **H1** CLAUDE.md slimmed to rules + pointers (topic files under `docs/`), no rule lost.

## Critical path
1. **Now (owner):** 👤 B2 + B4 (iPhone, build 27) · 👤 C6 (Android 1.0.54) · 👤 C5 choice.
2. **Now (Claude):** B11 daily review watch (1.0.1 In Review since 29 Nov) · H2 · H1 · J5.
3. **After Apple approves 1.0.1:** B10 phased release; B3/B5 as the tests report.
4. **Android production:** C7 after C5 + C6.
5. **Console completion:** 👤 D7 → D8 → D9 (next Android release without admin).
6. **Anytime (owner):** E5, E6, E7, J3, G1.

**Definition of done (100 %):** Android production on the shared code at 100 % rollout; iOS approved and released; every admin
task done from pro-host.tech/console and the admin screens removed from both apps; NIGHTHAWK 0 high; integration audit clean.

---

## History: what is already done
_Snapshot of 22 Nov, updated 29 Nov where it changed; every open item is tracked by ID in "The finish line" above._
### 1. Foundations — ✅ all done
- ✅ Golden baseline (280 screenshots), Parity Gate in CI (every Android change compared pixel by pixel)
- ✅ Shared test vectors Kotlin ↔ server (pricing, booking terms, dates, listing prices, legacy pricing, date slots)
- ✅ Toolchain: Kotlin 2.3.20, Compose Multiplatform 1.12.2, AGP 9.4.1, Gradle 9.7.1, Coil 3
- ✅ Migration skills, agents, scripts, CI (Migration Checks, iOS CI, Admin Web, TestFlight)

### 2. Shared app code — ✅ done (for everything users see)
- ✅ Theme, fonts, strings (English + Arabic), images, all components
- ✅ Data models, gateways (Auth, Functions, Firestore, Storage), repositories
- ✅ View models (Auth, ProHost, Discovery), billing logic over a platform seam
- ✅ All screens: sign-in + registration, Explore (list + map), listing page, availability + booking (dated slots),
  Saved, My Rentals, notifications, Profile, legal, report/block, Pro Host hub, listing wizard, Manage, Change price,
  requests, Renting progress, analytics, verification, Premium
- ✅ Navigation shell (`ProHostAppRoot`) shared; Android passes only splash + admin screens
- ☐ (after admin cutover) delete the Android admin files and their slots

### 3. Features added this cycle — ✅ done
- ✅ Dated booking (calendar picker, closed dates, booking window, Manage calendar, server checks)
- ✅ Report / block (app, server, admin Reports queue)
- ✅ Retention (Firestore TTL, Storage lifecycle), operator legal block, App Store listing
- ✅ Second tier "ProHost Premium · 1 listing" ($4.49 / $44.99): server (listing limit, publish check, rules), Play product
  `package_single_mrr` live (both base plans ACTIVE, 174 regions), App Store `prohost.single.*` ready to submit,
  app tier switch on Premium (ships with 1.0.50 / next TestFlight)
- ✅ Profile rework (compact live requests, profile details page), booking timing bullets, push on every device

### 4. Android to production
- ✅ 1.0.49 on the internal track (dated booking, report/block, closed dates)
- ✅ Backend live (deploys on every `main` push; last deploy 22 Nov 06:50 UTC)
- ✅ 1.0.51 and 1.0.52 shipped to production (1.0.52 at 20 % since 24 Nov); 1.0.53 and 1.0.54 on the internal track (28 Nov)
- ✅ Version 1.0.50 (50) from the current shared code on the internal track (22 Nov)
- ✅ Integration audit (C3) and NIGHTHAWK + `prodcheck` clean (C4)
- ◐ Staged production rollout: 1.0.52 at 20 %; next release 1.0.54 (C5-C7), then `docs/release/published.txt`
- ☐ (after admin cutover) Android release without the admin screens

### 5. iOS to the App Store
Done:
- ✅ Swift host + shared framework, TestFlight pipeline (temporary signing certificate, 6 GB release build, 120-min job)
- ✅ Firebase on iOS: Auth, Functions, Firestore, Storage, App Check (App Attest)
- ✅ Sign-in: email + password, Google (nonce-checked), Sign in with Apple
- ✅ Map (Google Maps SDK), photo / document / camera pickers, location, push notifications (server sends the iOS alert)
- ✅ App Store Connect: listing EN + AR, categories, age 18+, 175 countries, prices, subscriptions + launch offers,
  review contact, copyright, privacy answers published, mock-up screenshots uploaded

To do (code, Claude):
- ✅ CI for Sign in with Apple + StoreKit → `main` → TestFlight build 21
- ✅ Deep links: Universal Links + `prohost://`, push-tap → listing (code; CI running)
- ✅ Legal viewer in a WKWebView · ☐ legal PDFs
- ✅ Payment reminder to the calendar (EventKit) · ✅ haptics (success feedback), sounds (same WAVs, ambient session)
- ✅ Analytics consent + Crashlytics on iOS (opt-in like Android: Consent Mode denied in Info.plist, choice kept in NSUserDefaults)
- ✅ Arabic purpose strings (camera, location) — `InfoPlist.strings`
- ✅ Notification permission at the same moment as Android (after the analytics choice)
- ✅ Admin accounts on iPhone: "use the web console" screen (decision D1 default)
- ✅ Sign in with Apple token revocation on account deletion (Apple rule 5.1.1(v)): Firebase `revokeToken` before delete
- ✅ **Payments: StoreKit 2** in the app (prices/offers from StoreKit, buy, restore, manage, offer codes, both tiers)
  · ☐ 👤 sandbox purchase on TestFlight 21
- ✅ **Server: `verifyAppleTransaction` + App Store Server Notifications V2** (live)
  · ✅ the two notification URLs (production + sandbox) · ✅ daily Apple re-sync (`appleSyncJob`, In-App Purchase key in
  `app_config/apple_iap` via Maintenance `applekey`) · ✅ admin console shows the platform per subscription (D6)
- ☐ Integration audit + iOS-on-device pass (Arabic, dark mode, small phone, VoiceOver basics)
- ✅ Real iOS screenshots (EN + AR), review notes + demo accounts, build attached (B6-B8)
- ☐ 👤 Testers on TestFlight (owner, Rewa, Rony) report what differs from Android
- ✅ 1.0 approved; 1.0.1 + the 4 subscriptions in App Review since 28 Nov (B9, B11) → phased release (B10)

### 6. Admin console on the web
- ✅ `pro-host.tech/console` live (email + password, ADMIN claim, own page on the main site)
- ✅ Tabs: Users (+ dossier), Listings & Bookings, Packages (billing health, rescue, force upgrade), Analytics,
  Security (audit log, legal docs), Schema, Demo; Reports queue
- ◐ Admin-as-Pro-Host tools on the web: ✅ Bookings tab (all requests, all bookings, renting progress, search, CSV) ·
  ✅ change price, payment reminder (D2, D3) · ◐ create/edit listing (D4)
- ✅ Diagnostics tab (replaces the Android debug dialog: session, callables, Firestore, Play billing + heartbeat, queues; health score)
- ☐ 👤 Owner walk-through of all 70 items in `docs/migration/ADMIN_PARITY.md` (0 of 70 ticked so far)
- ☐ Fix whatever the walk-through finds
- ☐ Cutover: remove the admin from the Android app in one reviewed change (mobile admins see "use the web console")

### 7. Backend and operations
- ✅ Report/block, dated-booking checks, TTL, iOS push alert, admin console hosting
- ✅ Retire `pruneExpiredNotifications` once the TTL policy shows ACTIVE (22 Nov)
- ✅ Apple payments backend (verifyAppleTransaction, App Store notifications, daily applesync)
- ☐ App Check enforcement decision (≥ 99 % verified traffic)
- ☐ 👤 Cost and security items: $50 budget + billing export, API key restrictions, Anthropic cap, key/secret rotation

### 8. AI agent move (independent of the apps)
- ✅ Decoupled inside this repo (adapter interface, contract tests)
- ☐ 👤 Decision D8 (new Google project + quiet window for the Meta webhook cutover), then the move

---
