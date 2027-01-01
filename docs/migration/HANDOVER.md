# ProHost: hand-over notes for the next session or model

Read this, then CLAUDE.md (hard rules) and the topic file in `docs/claude/` for the area you touch (KMP: `docs/claude/kmp-migration.md`), then the open items in `OWNER_QUEUE.md` and `docs/OWNER_TODO.md`.
Detailed history: `PROGRESS.md` (newest at the bottom), operations: `docs/OPS_LOG.md`, decisions: `DECISIONS.md`.

## Where things stand (11 Dec 2026) — read this block first; the older blocks below are history where they differ
- **24 Dec 2026:** backend redeployed (agent knows 1.0.62); **Premium · 1 listing $8.99 / $89.99** for new subscribers (Play
  now, App Store from 25 Dec; Unlimited unchanged). Records in OPS_LOG 24 Dec.
- **21 Dec 2026 release (owner's go + Allow, 16:16–16:19Z):** `main` = 0fe0c3c3 (backend deployed, `prodcheck` clean: 100
  functions, no errors in 6 h). **Android 1.0.62 (62)** released on Play production at 100 % (run 50848736291), **live
  on Google Play** (public page 1.0.62 on 24 Dec, probe 51563282224; `published.txt` = 1.0.62). **iOS 1.0.6 (build
  35) live** (READY_FOR_SALE 22 Dec, ios-inspect 51031268294; submitted with run 50858570729) on iPhone and iPad. In it: the five texts, Explore filters, Maximum capacity, the blurred photo
  from launch through every page, the tablet layout on (Android tablets + iPad; phones on their side stay phones).
- Google reinstated the project on 9 Dec ("fix any outstanding issues"): the remaining steps are the owner's console steps,
  parked with every other owner item in tracker **M6 "Remind me later"** (owner: remind him when the dev work is done).
  12 Dec: Cloud Logging read at every severity: no new demand (only the reinstatement's Access Transparency entry); Hosting
  serves; `GCP_IAM.md` 12 Dec. Forgot password no longer crashes for an unknown address (server).
- Android: **1.0.60 (60) live** on Google Play (public page 11 Dec; one-screen sign-up, two-step listing, the 10 Dec save
  fixes; it replaced 1.0.59, which never went public). `published.txt` = 1.0.60.
- iOS: **1.0.4 (build 33) live** on the App Store (READY_FOR_SALE, read 11 Dec 10:20 UTC) with the new store text (subtitle
  "Clinics, offices & coworking", no "studio"); the 4 subscriptions APPROVED. TestFlight builds 31 and 32 were never submitted.
- Backend deployed 10 Dec (dd8fde5), `prodcheck` clean (91 functions, 7 indexes, public pages, RTDN self-test). Owner listing
  saves are `mergeFields` (bookings-listings.md).
- Sales agent platform Part B (§132, 14 Dec): `salesAdapter` B1–B5, the phone join links (`claimJoinLink`, `/join`) and the B6
  push (`sales/salesPush.ts`) are deployed (97 functions, `prodcheck` clean). Contract `docs/SALES_API.md`. Waiting for Lead Engine:
  the console's runtime account and push URL (Maintenance `salesadapter caller … / push … apply`). Android 1.0.61 (released to Play
  production 14 Dec, in review) and iOS 1.0.5 (build 34, submitted for App Review 14 Dec) carry the join link and the agent-draft card.
- Website: 3D home page on `/` and `/ar` (`public/home3d.*`, `node scripts/website/check-home3d.js`), no "studio" wording;
  Netlify is the host (its HTTPS certificate waits for the domain's DNS records).
- Payments checked read-only 10 Dec: Play 4 base plans active + `red-december`; App Store 4 subscriptions approved + REDDECEMBER.
  A real purchase on each store is the owner's B2.
- The four §125 questions are answered (owner, 10 Dec; `DECISIONS.md`): no place line for a member without a place (done),
  admins keep editing booked divisions, the location text stays, no phone-only accounts exist. The unused Firebase phone sign-in
  provider is off since 19 Dec (owner's OK; Maintenance `authconfig retirephone`, run 50509567028).
- J6 done 12 Dec: the Instagram token renews itself again (social-agent 3abc77a), expires about 10 Feb 2027, studio copy
  handed over. Scheduled: E2 App Check 17 Jan (27 Dec: 20.7 %, mostly the iOS screenshot simulator; stays unenforced); B14 4 Jan. L7 done 1 Jan (Red December ended).

## Where things stood (2 Dec 2026)
- Android 1.0.57 live at 100 % (2 Dec, Android 17 location button); `published.txt` = 1.0.57. 1.0.58 (Download my data, Baseline Profile) released to production 3 Dec, in Google review; a check at 22:13 UTC bumps `published.txt` when the public page shows it.
- iOS 1.0.1 approved and live with the 4 subscriptions (1 Dec; the daily App Review watch was deleted). iOS 1.0.2 (build 29) approved and
  live 2 Dec (tracker B12). A non-first version can be submitted through the API (`ios-inspect` `newversion,build,submit`).
- Red December ENDED 31 Dec 2026 (L7 done 1 Jan 2027): Play offer INACTIVE, Apple code off, website without it, /reddecember → /get.
  No public promotion is live; the agent codes' discounts stay on. Instagram: the Red December grid row (English set) was posted through `igpublish` on 11 Dec with the owner's OK in chat; the owner boosts the ads on Meta (Arabic reel); the kit-december plan was cancelled (10 Dec); the API cannot delete media or change the bio.
- AI agent: runs in its own project social-agent-999 since 1 Dec (repo geodev122/social-agent); G4 clean-up here on 8 Dec (scheduled).
- Tracker rows added 2 Dec: B12-B14, C10-C12, D10, E8-E13, F3-F4, H3, J6-J8, K7, L7-L8, M1-M5 (area M = owner decisions).
- Scheduled in this session: G4 clean-up 8 Dec 07:17 UTC; App Check re-measure 13 Dec 10:07 UTC.

## Where things stood (29 Nov 2026)
- Branch for this work: `claude/sharp-clarke-w4rlh2`. After green checks, fast-forward `main` (`git push origin HEAD:main`, never force, no PR). Every push to `main` deploys functions, rules, indexes (incl. TTL `fieldOverrides`) and hosting (`build-and-deploy.yml`, gated on unit, rules and e2e tests; the deploy step retries functions that hit the update quota or an "Unable to set the invoker" IAM error) and the site + `/console` (`site-deploy.yml`).
- Live tracker: artifact https://claude.ai/artifact/EKxcJsvvHzHkxZLV4hQyx3 (db `tasks` rows by ID, `meta/state.now` = one-line "now"), mirrored in `docs/ROADMAP.md`. Update rows with ArtifactData + `if_version`; the page knows only the statuses `done · running · partial · todo · blocked`.
- Android: production 1.0.57 at 100 % (1.0.58 in Google review, 3 Dec). Owner rule: every Android release goes straight to production at 100 % (`release-bundle.yml` `play_track=production`, rollout 1; no testing track). Bump `versionCode` for every upload.
- iOS: 1.0 live; 1.0.1 (build 25) + the 4 subscriptions In Review since 29 Nov; TestFlight build 27 for testers. A daily scheduled task in this session (07:17 UTC, "App Review watch") reads `ios-inspect` `prepare=none`; delete it when 1.0.1 is approved. First-time subscriptions can only be added for review on the version page in the web UI (the API refuses with 409): never submit a version via the API before the owner ticks them.
- Backend: 101 functions; Maintenance `prodcheck` is strict (missing / inactive / wrong-runtime functions fail the run) and passes. App Check stays unenforced (29 Nov: 48.5 % verified; `docs/APP_CHECK.md`).
- Console (`pro-host.tech/console`): all tabs + Bookings, Diagnostics, Reports, Change price, payment reminder, notification bell, Edit listing (map blank on the web), "Grant Premium for free" (1 listing · Unlimited, branded email). Waits for the owner's walk-through (D7).
- AI agent: official `@anthropic-ai/sdk` (one request per reply, JSON-schema replies, cached prefix, `ai_daily_usd_cap`), measured with Maintenance `aitest` (42/42, ≈ $0.0004 per reply). LinkedIn Company Page functions (`liCommentPoll`, `liWebhook`, `liOauth`, `liTokenCheck`) live but not connected (owner steps: `docs/INSTAGRAM.md` "LinkedIn"). Control Room artifact https://claude.ai/artifact/DRoE6CSwogWWD9GzG3tntn (source `tools/control-room/`).
- Migration: repositories, view models, nav graph and the screens users see are in `:shared` and run on both phones; the Android admin stays until the console cutover (D9).
- Owner waits (tracker "Needs you"): B2 (TestFlight test purchase, steps in OWNER_TODO), C5, C6, D7, E6, G1, J3 (LinkedIn API connected 13 Dec and checked with social-agent `licheck`; owner builds the Page from the kit; Standard tier within 12 months) (B4 done, E5 removed, E7 needed nothing: 29 Nov).

## Owner rules for working (all from the owner, in force)
1. No change to UI, UX or behaviour unless the owner asked for it; anything else is listed in `DECISIONS.md` and asked.
2. No Before | After or image work: never fetch, view or publish render images. Verify by the Parity Gate's text result; intended screen changes go on `docs/migration/approved-changes.json` with a one-line reason.
3. Work on your own until the plan is done; collect what needs the owner in `OWNER_QUEUE.md`; record every change and lesson in `PROGRESS.md` / `OPS_LOG.md` / CLAUDE.md.
4. End every status report with the open owner items.
5. Secrets are named, never shown: GitHub secrets `FIREBASE_SERVICE_ACCOUNT`, `PLAY_APP_SIGNING_SHA1/256`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`, `APP_REVIEW_DEMO_USER/PASSWORD`, `APP_CHECK_DEBUG_TOKEN`, IG/Anthropic keys. Never print or commit values.

## CI with few tokens
- Latest run: `list_workflow_runs <file> perPage=1`. Jobs: `list_workflow_jobs` only for small runs (never the Parity Gate, 8+ jobs).
- Failure: `get_job_logs run_id failed_only tail_lines=1500` (it is saved to a file), then `python3 scripts/ci/errors.py <file> 60`. Small jobs: `get_job_logs job_id tail_lines<=90`.
- Wait with `send_later` (one-line prompt saying what to read and what to do next), never poll.
- No Android SDK in the sandbox: CI is the compiler. The Admin Web (wasm) build is the check that `commonMain` code is platform-free.
- Local checks before a push: `cd functions && npm test`; `node scripts/migration/export_vectors.js --check`; `python3 scripts/migration/gen_parity_table.py --check` (`--write` after adding/moving Kotlin files); `python3 scripts/legal/sync_legal_content.py --check`; after string changes `python3 scripts/i18n/to_compose_resources.py` and `python3 scripts/ios/strings_convert.py` (iOS CI fails on a stale `Localizable.xcstrings`).
- The e2e flows (`tests/e2e/flows.test.js`) run only on `main`; earlier tests in that file leave accepted bookings behind, so new dated tests pick dates past their terms.

## App Store Connect tooling
`ios-inspect.yml` (dispatch on the branch): `prepare=plan|apply`, `only=<sections>` (app, categories, info, age, version, review, capability, price, availability, testflight, subscriptions, betareview, tester, offers, screenshots, subreview). Metadata: `ios/store/metadata.json` (18+ is pinned there as `ageRatingOverride`). The readiness report runs at the end of every dispatch. Apple has no API for Agreements and App Privacy (both done by the owner).
