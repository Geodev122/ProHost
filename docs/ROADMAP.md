# ProHost roadmap: to 100 % (Android + iOS in production, admin console on the web)

Updated 10 Dec 2026, 10:30 UTC (Android, iOS and Backend rows; the rest as of 2 Dec unless a row says otherwise). Status keys: ✅ done · ⏳ running · ◐ partly done · ☐ to do · ⛔ blocked (waits on another task) · 👤 needs the owner.
Each task has an ID (e.g. **B5**) so progress can be reported against it. Detail per unit: `docs/migration/PROGRESS.md`;
owner items: `docs/OWNER_TODO.md`; history: `docs/OPS_LOG.md`.
**Live progress page (phone):** https://claude.ai/artifact/EKxcJsvvHzHkxZLV4hQyx3 — source `docs/progress/prohost-progress.html`,
task rows in its database (collection `tasks`, doc id = task ID; Claude updates `status` with ArtifactData as work lands). The page
knows only the statuses `done · running · partial · todo · blocked` (anything else shows as "To do").

## Where we are

| Track | State | What finishes it |
|---|---|---|
| Android | production: **1.0.60 live** (11 Dec: one-screen sign-up, two-step listing, save fixes; replaced 1.0.59); every release goes straight to production at 100 % (owner) | 👤 leave the test program on your phone (C8); Android 17 location button before 27 Jan 2027 (C10) |
| iOS | **1.0.4 live** (build 33, approved and READY_FOR_SALE 11 Dec; subtitle "Clinics, offices & coworking"); the 4 subscriptions APPROVED | 👤 test purchase (B2) → sync proof (B3); 👤 real-iPhone check (B13) |
| Admin console (web) | live at pro-host.tech/console: all tabs, Bookings, Diagnostics, Change price, header, free Premium grants; listing-wizard web map live 3 Dec, blank until 👤 the key `MAPS_WEB_API_KEY` is added; every admin rules path tested | 👤 walk-through (D7) → fixes (D8, D10) → Android admin removal (D9) |
| Backend | live (main, deployed 10 Dec, strict prodcheck passes; listing saves replace sent fields with `mergeFields`); Red December offers in both stores; deploy retries quota and IAM-invoker failures; cold starts ~0.3 s (3 Dec); uptime checks on (E10, 5 Dec) | App Check re-measure (E2, 27 Dec; 13 Dec 60.7 %); 👤 security clean-up (E8); cost and resilience backlog (E12) |
| AI agent | own project social-agent-999 since 1 Dec (1-hour check clean); console app is the main console | G4 clean-up done 10 Dec (agent code out of ProHost, temporary access ended); LinkedIn connected 13 Dec, posts P1, P2 and P4 live (J3; 👤 build the Page from the kit); 👤 try the redesigned console (K7) |
| Marketing | Red December ended 31 Dec (L7 done 1 Jan: stores, website, agent); no public promotion live; boost ad live on Meta (owner, Arabic reel) and the 3-tile grid row posted 11 Dec (L4 ✅); December kit plan cancelled | 👤 set the bio link to /get |

---

## The finish line: every remaining task

### A. Build, CI and checks (Claude) — ✅ all done
- ✅ **A1** NIGHTHAWK reads the moved `:shared` files (0 critical, 0 high). ✅ **A2** Parity warm-up retries the Robolectric download.
- ✅ **A3** `ADMIN_PARITY.md` Web column honest. ✅ **A4** Console Gradle cache repair; quota-redeploy step tolerant of no-change pushes.

### B. iOS to the App Store
- ✅ **B6** Real iPhone screenshots (EN + AR) on version 1.0.1 (28 Nov). ✅ **B7** App Review package (demo accounts, notes).
- ✅ **B8** Build 25 attached to 1.0.1. ✅ **B9** 👤 1.0.1 + the 4 subscriptions submitted (28 Nov, Waiting for Review).
- ✅ **B11** App Review watch: 1.0.1 and the 4 subscriptions approved (READY_FOR_SALE, 1 Dec); the daily check was deleted.
- ✅ **B12** iOS 1.0.2 (build 29, Red December, What's New EN/AR) approved and READY_FOR_SALE (read 2 Dec 21:30 UTC).
- ✅ **B16** iOS 1.0.4 (build 33: one-screen sign-up, two-step listing; subtitle "Clinics, offices & coworking") approved and READY_FOR_SALE (read 11 Dec 10:20 UTC).
- ⏸ 👤 **B13** Use the iPhone app for a day with the testers; report differences → B5. Remind later (owner, 3 Dec; reminder 10 Dec, row M6).
- ☐ **B14** Build with the iOS 27 SDK before April 2027 (Xcode warning on build 29).
- ✅ **B4** 👤 Device test on iPhone, build 27 (owner, 29 Nov).
- ⏸ 👤 **B2** Test purchase on iPhone with TestFlight (free) with an account without free Premium. Remind later (owner, 3 Dec; row M6).
- ⛔ **B3** After B2: Maintenance `applesync` shows synced ≥ 1, failed 0 (29 Nov: checked 0, because no test purchase was made yet).
- ☐ **B5** Fixes from the device test (nothing reported yet), each in a new TestFlight build.
- ✅ **B10** 1.0.1 released (1 Dec); no crashes in the first days.

### C. Android to production
- ✅ **C3** Integration audit (22 Nov). ✅ **C4** NIGHTHAWK + `prodcheck` clean.
- ✅ **C5** 👤 Owner chose 1.0.54 for production at 100 % (29 Nov). ~~C6 phone test~~ dropped by the owner.
- ✅ **C7** 1.0.54 (54) promoted to production at 100 % (29 Nov 17:34 UTC, `release-bundle` `promote`), `published.txt` = 1.0.54.
- ✅ **C9** Map markers design F "Rooms ring" (owner, 30 Nov): Android 1.0.55 to production at 100 %, TestFlight build 28.
- ✅ 1.0.56 (56, Red December) released to production at 100 % on 1 Dec, live the same day; `published.txt` = 1.0.56.
- ☑ **C8** Not needed (owner, 3 Dec): the phone updates ProHost from the Play Store again.
- ⏳ **C10** Android 17 location button (Play requirement for API 37): built and released in **1.0.57** (production 100 %, 2 Dec
  23:10 UTC, waiting for Google's review); then 👤 the precise-location declaration in Play Console (C11) uses the text in
  `docs/PLAY_DECLARATIONS.md` §2.
- ◐ 👤 **C11** Play Console: domain verification and listing deep links, credential sharing, fine-location declaration. 5 Dec: owner believes both are done;
  site side verified (Google reads `handle_all_urls` and `get_login_creds` for all 6 certificates, Play's 3 included; no Play email about location).
  👤 one look in Play Console (Deep links: credential sharing On; App content: Location permissions completed), then close.
- ✅ **C12** Baseline Profile (faster start), generated on an emulator in CI (31,700 startup rules; live in 1.0.58 on both stores).
- ✅ **C13** Android 1.0.60 (one-screen sign-up, two-step listing, save fixes) live on Google Play at 100 % (public page 11 Dec; replaced 1.0.59).

### D. Admin console on the web (then out of the Android app)
- ✅ **D1** Bookings + Diagnostics tabs. ✅ **D2** Change price. ✅ **D3** Payment reminder. ✅ **D5** Header (badges, notifications, online pill).
- ✅ **D6** Store and plan per subscription.
- ◐ **D4** Create / edit listing with the app's own wizard (edit live; create added 10 Dec, D10 #65; the map in step 1 is blank on the web → D8). Waiting for an admin to try it.
- ☐ 👤 **D7** Walk the 70 items in `docs/migration/ADMIN_PARITY.md` at pro-host.tech/console; report what is missing or wrong. (5 Dec: the
  owner can't log in to the web console yet; waiting for the owner.)
- ☑ **D8** Web map in the console wizard: key live and restricted to the website + Maps JavaScript API, tested by the owner (3 Dec).
- ⛔ **D9** Cutover: remove the admin screens from the Android app in one reviewed change; Android admins see "Admin tools are on the web".
- ◐ **D10** (10 Dec: create listing on the web (#65, the app's wizard, the admin as owner), the avatar on user cards and the price on listing cards; #56, #58, #66-#70 closed as N/A with reasons; left: #4 Security ID and #6 analytics events, which needs the owner (M6).) Console gaps (`ADMIN_PARITY.md` Web column: 12 not built, 2 partial): admin profile, messages/error texts, admin analytics
  events, demo data (decision M5), GA4 secret screen (stays command line); partial tab badges/filter and admin-as-Pro-Host tools;
  known differences (no avatar, listing price/photos, analytics dates as text, audit log not live); positive admin rules tests.

### E. Backend and operations
- ✅ **E1** TTL policies ACTIVE; old pruner retired. ✅ **E3** Error alerts by email (3 alerts).
- ⛔ **E2** App Check (29 Nov: 48.5 % of 165 calls; 30 Nov: 54.1 % of 148; 13 Dec: 60.7 % of 61; 27 Dec: 20.7 % of 184 verified in 7 days, the iOS store-screenshot simulator's demo account made 83 % of the unverified calls → stay unenforced); re-measure 17 Jan 2027; before enforcing: a CI simulator debug token, a web provider or exception, a platform field on the log; enforce only at ≥ 99 %.
- ✅ **E4** Own service account per server area: all functions on group accounts; the last four Play-bound ones on `run-admin` (29 Nov,
  after E6; Play catalog, purchases and Integrity proven under it; no errors after the deploy).
- ✅ **E6** 👤 `run-admin` invited in Play Console (29 Nov).
- ✅ **E7** Retired-plan Play subscription: Google's live state (29 Nov, Maintenance `retiredsubcancel`) = expired 4 Nov, not renewing;
  nothing billed, nothing to cancel (the stored ACTIVE was stale; re-checked live 2 Dec: still EXPIRED, autoRenew false). ~~E5~~ removed by the owner (29 Nov).
- ⏸ 👤 **E8** Remove Editor from the App Engine account (owner click; CI got 403, `iamtrim` verifies) + security clean-up (OWNER_TODO). Remind later (owner, 3 Dec; row M6).
  deleting the disabled old key; Essential Contacts, billing profile details, OAuth "secure flows" warning; optional Android Firebase key
  restriction; at the very end remove the temporary remediation access and the read-only audit key (`docs/OWNER_TODO.md`).
- ⛔ **E9** Google policy restriction on prohost-f766f (stolen key, 25 Oct); appeal received 31 Oct, no answer (3 Dec: web.app still "Site Not Found"). Effects: Hosting off (site on Netlify), quota increases refused. Explained to the owner 3 Dec; nothing to do unless Google writes.
- ✅ **E10** Uptime checks on (5 Dec): home, /get, /console every 5 min from 3 regions + alert "ProHost site down" by email (owner granted the role; Maintenance `uptime apply` run 47518006410). ✅ **E11** Reminder email sent 2 Dec to 33 of the 34 unfinished sign-ups (1 undeliverable address; Maintenance `profilereminder`).
- ◐ **E12** (10 Dec: every scheduled job on one instance; retried triggers drop stale events (favorites 1 h, Play RTDN 6 h); CI cost guard already in place through path filters. Budgets need the owner (M6).) (2 Dec: cache headers already in place: listing share pages 5 min browser / 15 min CDN, sitemap 1 h CDN, images and media 7 days, CSS 1 day) Cost and resilience backlog (`docs/migration/BACKLOG_BACKEND_COST.md`): cache headers, instance limits, CI cost, logs,
  images/CDN, Firestore efficiency, audit-log retention, restore drill, SLOs, DR runbook, Terraform.
- ✅ **E13** "Download my data": server callable `exportMyData` live (2 Dec); the Profile › Privacy row shipped in 1.0.58 / iOS 1.0.3 (owner's OK, DECISIONS 11).

### F. Legal and store compliance
- ✅ **F1** Retention sentence approved and published (22 Nov). ✅ **F2** Apple and Play privacy declarations match the app.
- ☑ 👤 **F3** (done 3 Dec) Read the rewritten Privacy, Terms and Delete-account pages; lawyer review (GDPR Art. 27 representative, DSA, local law).
- ☑ **F4** Notice to existing users sent 3 Dec (73 emails, 76 pushes); new versions apply to existing users from 17 Dec 2026.

### G / J. AI agent
- ✅ **J1** Better answers, fewer tokens (official SDK, one request per reply, cached prompt, $2/day cap; aitest 42/42, ≈ $0.0004 per reply).
- ✅ **J2** One platform list (Instagram, WhatsApp, LinkedIn). ✅ **J4** Control Room "Start here" guide and easier screens.
- 🔄 **J3** LinkedIn: app created and verified, IDs saved (29 Nov); Community Management API "Under review" (5 Dec), **granted at the
  Development tier** (owner, 13 Dec; no email came; the daily Gmail check is turned off). Claude deployed the poller budget first
  (social-agent 0db6d84, Deploy 49094948111: 4 calls every 90 minutes, at most 70 of the member's 100 a day); `lipublish`'s token source
  was already right since the 10 Dec move. **Connected 13 Dec** (owner pressed Connect; read-only `licheck`: token 59 days + refresh,
  3 scopes, organization, switched on); Claude fixed the retired API version (426 on every call → 202607), a stale Channels card,
  post-text escaping and the reply path (social agent deea9e0, f923cb0); the assistant answers Page comments every 90 minutes (Live).
  Comments were refused (403) until Connect asked for the two `_feed` permissions (acea855); owner reconnected 14 Dec, 5 of 5 scopes.
  Posted through the API with the owner's yes: P1 PDF (13 Dec, urn:li:ugcPost:7537954424518811648) and P2 video 1 (14 Dec 10:00,
  urn:li:ugcPost:7538151057697304577; video posts added in 0e4d59d). P4 PDF "One clinic, five ways to rent it" (16 Dec,
  urn:li:ugcPost:7538923255634534402). 👤 Standard tier within 12 months
  (Developer Portal › Products › Request upgrade: form + screen recording). Meanwhile (5 Dec, no Orshot): 👤 Page kit + 12 Page posts 7–30 Dec posted by hand
  from https://claude.ai/artifact/CwRooQ2drJBLTLhw44c29t (`marketing/linkedin/`); Page location Beirut, Lebanon (Page only); founder post
  only after the Page is complete.
- ✅ **J9** Content pages ↔ Calendar tasks (5 Dec): ProHost on LinkedIn, ProHost on Instagram and ESPY Donors Management keep the owner's
  Google Calendar tasks (rollover format) in step at each tick, approval or Posted mark (`tools/tasksync/`); what goes out reaches the
  social agent through the content desk, Maintenance `contentfeed` and the adapter `knowledge` op (`agentContent.ts`).
- ✅ **J5** Shorter model replies (29 Nov): only the long fields optional; aitest 42/42, output 440 → 322 tokens per reply, $0.00032 per reply.
- ✓ **G1/G3** Agent move done 1 Dec 2026 (04:42–05:00 UTC): ProHost's agent paused, 153 documents copied (0 failed), pro-host.tech/ig-webhook, /wa-webhook, /li-webhook and /li-oauth point to social-agent-999, agent active there with lead hand-over; igsmoke and officeleadsmoke green; 1-hour check clean.
- ✅ **G4** (10 Dec): agent code, functions, Maintenance tasks and Control Room copy removed from ProHost; `agentcleanup` done (access gone); `run-ig` trimmed; owner chose to delete ProHost's old `ig_*` copy (Maintenance `igpurge`). Follow-up 10 Dec: the 6 Dec errors were an outside scan (2 GETs on every callable at 09:45, 30 token-less calls to `billingSyncJob` at 10:15 in under a second); our functions refused them (400 / 401), none since, nothing to fix.
- ✅ **J6** Instagram token renews itself again (fix 11 Dec: token sent as the access_token parameter); renewed 12 Dec, expires ~10 Feb 2027. ◐ **J7** WhatsApp alerts to you: all 5 templates approved, test alert sent 4 Dec; 👤 confirm it arrived, then Claude switches alerts on.
- ◐ **J8** Agent upkeep: docs and alert texts refreshed 2 Dec (social-agent d4afcbd); left: Android/iPhone builds of the console, optional WhatsApp templates; 👤 Meta App Review for public accounts when ready.

### K. Agent console app (owner, 30 Nov)
- ✅ **K1** Claude environment "social-agent" with the agent's memory and skills.
- ✅ **K2** Console first batch (Flutter web, social-agent-999.web.app): overview, live inbox, leads, voice/chat operator.
- ✅ 👤 **K3** Google sign-in switched on for the console (30 Nov).
- ☐ 👤 **K4** Next batches (owner took over the app, 30 Nov): agent settings, rules, knowledge, brand, platforms, simulator, posts.
- ◐ 👤 **K5** App is the main console since 30 Nov (everything imported); the Sheet is a mirror; the old Control Room retires on your word.
- ✅ **K7** Console redesigned and live (4 Dec, plan §116 C): Home · Conversations · Configuration · Settings · More, unified inbox, phone and web layouts, three looks. 👤 try it and say what to change.
- ✅ **K8** WhatsApp front desk live on main (4 Dec): menu first with 3 buttons, crisis check before any choice, Espy on holding, practice Live with AI; crisis text approved; front-desk test 105/105.
  5 Dec: owner confirms WhatsApp works. Next (front-desk session): someone tapped all three brands and the agent got lost; better handling of that and similar cases.
  5 Dec: owner says the WABA ID is fixed and approves the practice texts; the front-desk session verified it the same day (read-only `wasetup`): stored ID correct, business verified, webhook active,
  number connected, quality green, messaging available ("send limited" only because calling over SIP is not set up).
- ◐ **K9** Practice calendar synced with Google Calendar (4 Dec, live): free times offered as a list, holds you confirm (console or "OK A12"), Google event + confirmation, 24 h reminders, two-way sync. 👤 share a "Practice" calendar and your main calendar (free/busy) with run-agent@social-agent-999.iam.gserviceaccount.com, paste both IDs, add places and hours.

### L. Red December (owner, 1 Dec) — ended 31 Dec 2026
- ✅ **L1** Live in both stores: Play offer `red-december` (1-listing yearly, 1 year free, new customers) and App Store offer code
  REDDECEMBER (1 year free, new + lapsed, until 31 Dec); one link pro-host.tech/reddecember (/rd).
- ✅ **L2** Every other promo off (Play offers, Apple intro offers, PROHOST2026; website and email texts). ✅ **L3** Both stores
  everywhere (website, /get routing, agent texts). ✅ **L6** One push sent 1 Dec (69 accounts, 27 with a device).
- ✅ **L5** Android 1.0.56 and iOS 1.0.2 live (Red December card and banner). ✅ **L4** Instagram (11 Dec): the 1 Dec items were already gone (3 Dec). 10 Dec: owner cancelled the December kit plan (nothing from it was posted; its 18 Calendar day tasks removed). New: Red December
  boost ad (EN + AR, 9:16) and a 3-tile grid row (`marketing/red-december-boost/`) on the approval page, Calendar tasks Fri 11 Dec; the
  owner approves, posts and boosts (Ads Manager). Ad v2 the same day (Lebanese voice and words, 3D). 11 Dec: the owner
  boosted the Arabic reel on Meta (L9); Claude posted the English grid row through `igpublish` with the owner's OK in chat
  (03, 02, 01; top row checked with `igmedia`). Owner: set the bio link.
- ☑ **L9** Meta app campaign (10 Dec; done: 2 install ads published on the Arabic reel, 5 USD, 11-13 Dec): the owner links ProHost in Meta (business portfolio, App Dashboard with Android + iOS IDs
  (done: app ProHost, App ID 2128164094482376), ad account authorised, app Live) and saves a token in the environment settings
  (never in chat) or builds the campaigns by hand; Claude otherwise creates 2 campaigns PAUSED with
  `marketing/meta-ads/create.js` (Android installs EN + AR; iPhone traffic to the code page, since iPhone install ads need the Meta SDK).
- ✅ **L7** (1 Jan 2027) Ended: Play `red-december` INACTIVE (53107915765, agent offers untouched, lint clean), Apple REDDECEMBER off
  (53106375381), website without it and /reddecember → /get (034a0df5, site + backend deploys green), agent and app stop by date.
  Was: **Leave the agent codes' offers ON** (Play `agent-first-month` / `agent-first-year`, tag `agent-code`;
  App Store introductory offers of `prohost.single.*`): they are not Red December. End the campaign after 31 Dec (Play offer `red-december` only, Apple code, /reddecember page, website texts, agent; the app card/banner stop by themselves).
- ✅ **L8** Older videos and voiceovers in `marketing/` (folders 01-06, old voiceovers) marked RETIRED (README + RETIRED.txt); post from `kit-december/`.

### M. Your decisions (defaults apply when unanswered)
- ☑ **M1** Website hero and link-preview pictures: keep (owner, 3 Dec), recorded as an exception to the no-country rule.
- ☑ **M2** Pull request geodev122/prohost#27 "Lead engine": merged 3 Dec (owner). PR #53 merged the same day.
- ☑ **M3** Old routines: Reel Studio producer deleted (3 Dec); Lead Engine tasks stay switched off.
- ☑ **M4** Keep the "iOS sheet" column in `PARITY.md` (owner, 3 Dec).
- ☑ **M5** Minor defaults approved (owner, 3 Dec): D12, D14 (free only), D15, D17, demo data only in debug builds.
- ⏸ 👤 **M6** Remind me later (10 Dec): Google's console steps (key, E8, temporary accounts, secrets, budget), old GitHub
  branches, Espy website, B2, B13, C11, D7, J3, J6, J9, K5, K7, K9, K10, L4, and an OK to turn off the unused phone sign-in
  (`authconfig retirephone`; the four app questions were answered 10 Dec).

### I. Debug round 28 Nov — ✅ all live
- ✅ **I2** Slots off only if unused · ✅ **I3** listing creation · ✅ **I4** booking life cycle · ✅ **I5** push cycle ·
  ✅ **I6** schema, security, architecture, deploy (strict `prodcheck` passes: 101 functions, none missing or inactive, Node 22).

### H. Hand-over hygiene (Claude)
- ✅ **H2** `docs/migration/HANDOVER.md` at the 29 Nov state.
- ✅ **H1** CLAUDE.md slimmed (29 Nov): 134 lines of hard rules + topic table; full text verbatim in `docs/claude/` (CI-checked).
- ◐ **H3** (10 Dec: the golden screenshots are re-rendered with a frozen clock (`golden-v1058p`, photos pinned); `PlayOfferText` / `PlayPromo` are already shared code with no `java.util.Calendar`; the billing date maths stays an expect/actual seam on purpose, because its Android clock-change behaviour is the spec (`BillingDatesCharacterizationTest`).) Cross-platform migration, what is left: 48 Android-only files (mostly the Android side of shared code: Firestore, Functions,
  billing, storage, drawer) + 16 admin files removed at D9; re-capture the reference screenshots with a frozen clock; payment
  calendar schedule to shared code; `docs/IOS_PLAN.md` rewritten as state + runbook; KMP checks in NIGHTHAWK.

## Critical path
1. **Dated:** E2 App Check 17 Jan · J6 Instagram token ~29 Dec · C10 Android 17 button before 27 Jan 2027 · B14 iOS 27 SDK before April 2027.
2. **Now (owner):** 👤 Instagram bio link for the Red December grid row · 👤 B2 iPhone test purchase · 👤 D7 console walk-through · 👤 C8 · 👤 E8 security clean-up · 👤 M1–M5.
3. **Now (Claude):** D10, E12, E13, H3 as capacity allows (nothing user-visible without your OK).
4. **After D7:** D8 → D9 (next Android release without admin).
5. **Waiting on others:** Google Trust & Safety (E9). LinkedIn (J3) answered 13 Dec (Development tier); connected the same day.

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
- ✅ Legal viewer in a WKWebView · ✅ legal PDFs (`shared/src/iosMain/.../IosLegalPdfs.kt`)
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
- ✅ 1.0 approved; 1.0.1 + the 4 subscriptions approved 1 Dec (B9, B11, B10); 1.0.2 approved and live 2 Dec (B12)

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
