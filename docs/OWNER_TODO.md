# Owner to-do list (things only the project owner can do)

**Rule for every Claude session:** read this file at the start, and end every status report with the open items below
(newest additions included) until the owner marks them done or decides otherwise. Add new items the moment they arise.
Update the status column and date when something changes. Never put secrets here.

Last updated: 14 Dec 2026

## New 14 Dec 2026 — URGENT: the ProHost repository is public (how key e5b6952d… leaked)
The stolen key was in `.env.example` (base64), committed on 5 Oct, in this **public** repo. Details: `docs/GCP_IAM.md` 14 Dec. In order:
| # | Step | Where |
|---|---|---|
| U1 | Delete key e5b6952d… (makes the public copy useless) | Cloud console › IAM & Admin › Service accounts › App Engine default › Keys › bin |
| U2 | Decide: make the repo private? Copies already taken stay out there. Private repos have limited free Actions minutes; this repo ran 485 runs in 3 weeks. Nothing depends on it being public | GitHub › ProHost › Settings › General › Danger Zone › Change visibility |
| U3 | Request an upload key reset: the keystore and its passwords are public. The new keystore goes into GitHub secrets, never the repo | Play Console › Test and release › App integrity › App signing |
| U4 | Regenerate or restrict `GOOGLE_API_KEY`, `GOOGLE_DEVELOPER_API_KEY`, `MAPS_API_KEY`, `PLACES_API_KEY`; restrict the Firebase key to the apps; delete the legacy FCM server key. Check whether any belongs to the AI Studio project "Huda" (suspended 16 Nov) | Cloud console › APIs & Services › Credentials |
| U5 | Delete the secret variables of the Claude Code environment "Setup" (or the environment) | claude.ai › Code › Settings › Environments |
| U6 | OK for Claude to blank the values in `.env.example` (no build reads it), and after U3 to move the keystore into a secret | tell Claude |

## New 14 Dec 2026 — sales agent platform (in the social agent, social-agent-999; its `docs/SALES_PLATFORM.md`)
No sign-up: you create each agent in Sales › Agents › "Add an agent" and give them the email and first password; they can change it
or reset it, and you can set a new one or force a reset (your words, 14 Dec). Claude couldn't switch the sign-in settings: the
social agent's accounts lacked the role (HTTP 403) until you granted it at ~16:48Z.
| # | Step | Where |
|---|---|---|
| S1 | ✅ Done 14 Dec ~16:53Z (Maintenance run 49340140399): Email/Password on (email link off), self sign-up off | — |
| S2 | ✅ Done 14 Dec ~16:48Z: you gave deploy@ and run-agent@ "Firebase Authentication Admin". run-agent@ keeps it; deploy@ may lose it after S3b | Cloud console › IAM |
| S3 | ✅ Done 14 Dec ~16:53Z: Identity Platform on (can't be undone), authenticator codes (TOTP) on | — |
| S3b | ✅ Done 16 Dec ~11:20Z: your code is set up and two-step is now required for you and the agents (social agent Maintenance run 49784359069). Optional: deploy@ may lose "Firebase Authentication Admin" | — |
| S4 | ✅ Done 16 Dec: Migration imported (about 2,043 rows read, 1,939 new, 94 merged, 10 left out); Claude checked the Lead Store | — |
| S5 | Later: confirm 35 days against Google Play payouts (wallet) | tell Claude |
| S6 | Part B app link, built 16 Dec and verified end to end (ProHost branch `claude/epic-sagan-641uup`, social agent branch `sales-platform`): the Paying rule is approved (your words 16 Dec: first real payment; nothing in a trial; flat fee and 4% from then, the 4% stops when they cancel). Waiting for your go to push both to main, then the switch-on: ProHost Maintenance `salesadapter caller run-agent@social-agent-999.iam.gserviceaccount.com apply` (also sets the audience) and `salesadapter push https://europe-west1-social-agent-999.cloudfunctions.net/salesEvents apply`; the social agent's `saleslink apply` and `saleslink adapter <salesAdapter URL> apply` | tell Claude "go" |

## New 13 Dec 2026 — prospect research agent (moved to the social agent; `docs/RESEARCH_AGENT.md`)
Done: the research_token (System User, never expires) is saved in the social agent console; Business Discovery, hashtag search, web
search and the sheet work; a dry run found 20 prospects (8 for the sheet) for $0.19. Nothing to create in ProHost: **no**
`META_SYSTEM_USER_TOKEN` or `ANTHROPIC_API_KEY` GitHub secret (delete them if already made).
1. Done 13 Dec 04:07Z: ON in dry-run (owner's "on"). Runs hourly 07:00–14:00 Beirut, digest 19:00 Beirut to admin@pro-host.tech.
2. Done 13 Dec 11:45Z: the digest goes to your Gmail too (`adaptermail add` here, `researchsetup to=…` in the social agent).
   Done 13 Dec (your "yes, build step 1"): LinkedIn company pages through web search, on in dry-run (company pages only,
   never a person; LinkedIn is never opened). Done 14 Dec (your "yes, do step 2"): leads from the Page button arrive marked LinkedIn.
   **Your step:** Page admin › Edit page › Header › Buttons › Custom button, "Visit website", link
   `https://pro-host.tech/list-your-office?utm_source=linkedin&utm_medium=page_button&utm_campaign=li_page` (kit item s13), then tick it.
   Not approved yet: LinkedIn lead forms + Lead Sync (step 3), and dropping the comment text from the interested-commenter email.
3. Check the dry-run digest for three days, then say "go live". After that: OK to delete the 10 old Lead Engine routines (all disabled).
4. Meta App Review for **Page Public Metadata Access** (Pages search; texts in the social agent's `docs/RESEARCH_AGENT.md`).
5. Optional: remove `run-triggers@prohost-f766f` from the ProHost Premium Leads sheet's sharing (it now uses `run-agent@social-agent-999`).

## New 10 Dec 2026
- **L9 Meta app campaign (10 Dec): done, ads in review.** Both ads published on the Arabic reel (Android 3 USD, iPhone 2 USD,
  11-13 Dec). Optional: Advantage+ creative extras (auto-crop, filters, text changes) are on; the text doesn't name REDDECEMBER;
  the iPhone ad set only reaches iOS 14.4 and older without the Meta SDK. Your Facebook authorisation of the older "ProHost" app
  (1093510090069240) was removed with the token; re-authorise in Graph API Explorer only if you use it.
- ✅ **J6 Instagram token: renewed, nothing to do.** The daily renewal never worked (it sent the token the wrong way); fixed 11 Dec,
  renewed on 12 Dec 06:00 UTC for 60 days (expires about 10 Feb 2027) and handed to the content studio. It now renews itself.
- **Optional, same page as E8:** Google Cloud console › IAM (project prohost-f766f) › `run-ig@…` › Edit › remove Storage Object User,
  Secret Manager Secret Accessor, Eventarc Event Receiver and Cloud Run Invoker › Save (it now runs only the agent's adapter; Claude
  cannot change IAM). You may also remove `run-ig` from the "ProHost IG Automations" Sheet's sharing.
- ✅ G4 done: the agent's old copy left ProHost (code, functions, data); the CI account's access to the agent project is gone.

## Remind me later (tracker M6 — your choice 10 Dec: Claude reminds you when the dev work is done)
**Reminded 10 Dec 2026:** the dev work is released (Android 1.0.60 on Play production at 100 %, iOS 1.0.4 submitted for App Review).
Google's outstanding items first (console steps; the CI account is not allowed to change IAM or keys; details in `docs/GCP_IAM.md` "10 Dec 2026"):
1. Delete the disabled key `e5b6952d…` of the App Engine default account (IAM & Admin › Service accounts › App Engine default › Keys).
2. E8: IAM › App Engine default service account › Edit › remove **Editor** › Save (keep Firebase Extensions Viewer).
3. Remove the temporary `claude-remediation` service account and the `claude-readonly` key `60ca2966…`.
4. Rotate EMAIL_VERIFICATION_SECRET, the SMTP password and BOOTSTRAP_SECRET (Claude gives the steps; values never in chat).
5. Billing › Budgets & alerts › create a monthly budget with email alerts.
6. Optional: turn off the Gemini/Cloud AI Companion APIs if unused; the `run-ig` trim (above).

Then the other parked items: delete the 42 old GitHub branches (list in `docs/OPS_LOG.md` 3 Dec) · Espy website (then its knowledge in
the console) · B2 iPhone test purchase · B13 a day on the iPhone app with the testers · C11 a 1-minute Play Console look · D7 the console
walk · J3 LinkedIn Page from the kit (API connected 13 Dec) · J9 Calendar buttons · K5, K9, K10 · Instagram bio link + archive the old Red December row ·
K7 say what to change in the console. Items 1–9 of "Your list" below stay valid.
The four app questions are answered (10 Dec, `docs/migration/DECISIONS.md`). One OK left from them: no phone-only accounts exist
(121 checked), but Firebase's phone sign-in is still switched on and unused. Say "OK, turn off phone sign-in" and Claude runs
Maintenance `authconfig retirephone` (refuses if any account still uses phone; undo is one switch in Firebase › Authentication).

## Your list (5 Dec 2026) — only what you do; same IDs as the live tracker and `docs/ROADMAP.md`
1. **LinkedIn Page, today (J3, posted by hand; the API is connected since 13 Dec and answers comments).** Open https://claude.ai/artifact/CwRooQ2drJBLTLhw44c29t:
   16 Page items (logo, cover, tagline, overview, website, industry, size, type, founded, specialties, **location Beirut, Lebanon**
   (the Page only), custom button, Arabic version, your Experience entry, P1 live and featured), each with the place in LinkedIn and a
   copy or save button; tick each one. Then 12 Page posts, Mon 7 to Wed 30 Dec at 10:00 Beirut (2 PDF documents, 4 videos, 4 images,
   2 text posts), each with media, caption, alt text or thumbnail or document title; schedule them with LinkedIn's clock and tick them.
2. **Founder post (your profile):** planned Tue 8 Dec 09:30, **only after all 16 Page items are ticked** (the page shows a gate).
   English and Arabic texts are on the page; add your own personal line only if you want and only if true.
3. **K8 WhatsApp:** you said on 5 Dec that you fixed the WABA ID and that you approve the practice texts. The records of 4 Dec show the
   front desk line already live and tested by you; the front-desk session checked on 5 Dec: the stored WABA ID is correct, number connected, quality green,
   messaging available ("send limited" only means WhatsApp calling is not set up; nothing to do). You confirmed on 5 Dec that
   WhatsApp works: nothing left for you here. The front-desk session is improving how it handles someone who taps all three brands.
4. ✅ **E10 uptime checks: on (5 Dec).** You granted the role; Claude created the three checks (pro-host.tech, /get, /console, every
   5 minutes from 3 regions) and the alert "ProHost site down", which emails you if a page fails for 10 minutes. Nothing to do.
5. **C11 Play Console: a 1-minute look (5 Dec).** You believe credential sharing and the location declaration are done. Claude checked
   what can be checked from outside: Google reads pro-host.tech's link file and finds both permissions (app links and shared sign-in)
   for all 6 app certificates, Play's 3 included; no Play email reports a location problem. Play Console has no API for these two
   switches, so look once: Grow users › Deep links shows credential sharing **On**, and Policy › App content › Location permissions
   shows **completed**. Say "C11 ok" and Claude closes it.
6. ✅ **L4 Instagram (12 Dec): done.** The ads run on Meta (Arabic reel, L9). Your Christmas banner (sample 12, torn wrapping paper)
   is the top row of @prohost.app; the 1 Dec posts were already gone. Two steps left for you: archive or delete the first Red December
   row (now row 2: Dg0dlVAiVSp, Dg0dY2Co9qW, Dg0dOX_CYXD) in the app, all three; and Instagram app › Edit profile › Links ›
   set `https://pro-host.tech/reddecember?utm_source=instagram&utm_medium=post&utm_campaign=red_december&utm_content=grid_row`
   (the captions say "Link in bio"; the API can't change the bio). Pin nothing above the row.
7. **D7** walk the 70 console items at pro-host.tech/console — waiting for you: you could not log in to the console from the web yet
   (5 Dec); tell Claude what the login screen shows and Claude helps.
8. **J9 Calendar tasks, once per page (5 Dec):** on ProHost on LinkedIn and ProHost on Instagram tap **Update my Calendar tasks**
   once; on ESPY Donors Management use **Create reminders** once; allow Google Calendar when asked. After that each page keeps your
   Calendar tasks in step whenever you open it and tick, approve, edit or mark Posted. The LinkedIn tasks and the Instagram
   review and Fri 11 Dec tasks are in your Calendar (10 Dec: the 18 old Instagram day tasks were removed with the cancelled plan).
9. **J3 LinkedIn: connected 13 Dec (done).** Claude checked it without posting (token 59 days and renewing itself, 3 permissions,
   the ProHost Page, switched on) and fixed the retired LinkedIn API version, the Channels card, post text and the reply path. The
   assistant now answers comments on Page posts every 90 minutes (Live mode); anything negative is flagged to you. Still yours: build
   the Page from the kit (item 1), and within 12 months: Developer Portal › My Apps › Products › Community Management API ›
   **Request upgrade** to the Standard tier (a form and a screen recording of the app in use).

**Explained, nothing to do:** E9 — Google **reinstated** the Cloud project ProHost (prohost-f766f) on 9 Dec (mail from Google Cloud
Compliance, 17:45 UTC). Firebase Hosting serves again; the website stays on Netlify (no DNS change). Google asks to fix any
outstanding issues: those are the first five items of "Remind me later" below.

**Done 3 Dec:** D8 (key restricted, map tested by you) · C8 not needed (Play updates again) · F3 · F4 sent · M1 keep the pictures
(exception to the no-country rule) · M3 Reel Studio producer deleted, Lead Engine stays off · M4 keep the column · M5 all defaults ·
M2 PRs merged.
- Standing items in the table below that are not marked done (Trust & Safety case, secret rotation, second owner, uptime URLs, App Check, temporary access).

| # | Open item | Why it matters | How to do it |
|---|---|---|---|
| 1 | **Resolve the Google Trust & Safety case** (appeal ticket **35DQMHFCOIBXT6BBR6KMUFHCXI**, "Appeal Received" email of 31 Oct promising an answer in about two business days; no decision email as of 6 Nov, still restricted: quota requests refused, Hosting "Site Not Found") (warning of 29 Oct, appeal already submitted) | Google confirmed on 5 Nov that the project has an **active policy restriction** (a quota increase was refused with that reason). It explains Hosting being down ("Site Not Found" even on prohost-f766f.web.app), so pro-host.tech, legal pages, Play domain checks, credential sharing and /listing deep links all fail | (a) Console > IAM & Admin > **Essential Contacts**: the notification with the appeal/remediation steps went to those contacts; check those inboxes incl. Spam. (b) Reply on the 29 Oct compliance thread: the 5 Vertex GPU jobs on 25 Oct were yours, stopped; Vertex disabled; moved provider; lip-sync pipeline removed; no Lyria/Imagen claims (they run on Vertex). (c) Console ribbon > Read more shows appeal status. Claude can draft the text. |
| 2 | **Play Console: finish domain verification, credential sharing and /listing deep links** (tracker C11; 2 Dec: pro-host.tech is served by Netlify again, so this can be done now) | All three failed only because https://pro-host.tech/.well-known/assetlinks.json returned "Site Not Found" while Hosting was down. The repo file already contains Play's 3 fingerprints (49:E8..A3:2D, 5B:A6..14:15, 7D:BC..85:AA), so nothing needs changing | After item 1 lifts the restriction and the URL opens in a browser: Play Console > Turn on credential sharing; Verify again on the /listing domain; then publish/update the app so users get verified links. |
| 3 | ~~Disable the appspot key e5b6952d...~~ **Owner decision 5 Nov: keep it enabled** (accepted risk) | Key was used 29 Oct to 2 Nov from two outside IPs (23.95.170.108, 185.121.179.67); unused since 2 Nov 05:21; the account still has Editor | No action. Claude will not raise it again unless asked. Option if ever wanted: disable (reversible) or narrow the Editor role. |
| 4 | ~~Delete/rotate firebase-adminsdk keys~~ **Owner decision 5 Nov: leave as is** | `02f9b0a5...` has 0 uses in 30 days; `16b78225...` is the live CI key | No action. |
| 5 | **Trim Play Console permissions** of run-billing and run-ig after everything is moved | They were invited with all permissions | Play Console > Users and permissions: keep View app information, View financial data, Manage orders and subscriptions; remove the rest. |
| 6 | **Maps API keys**: send Claude the Android package name, SHA-1 and the web domains | Keys are unrestricted; Claude will measure usage first, then restrict | Package is app.geonajjar.prohost; get the SHA-1 from Play Console > App signing. |
| 7 | **Rotate secrets** (EMAIL_VERIFICATION_SECRET, SMTP password, BOOTSTRAP_SECRET if used) | No rotation yet | Add a new secret version in Console > Secret Manager (never in chat); tell Claude, which redeploys. Rotating EMAIL_VERIFICATION_SECRET invalidates already-sent verification links. |
| 8 | **Accept the second-owner invitation: psy.geo.elnajjar@gmail.com** (**8 Nov: invitation sent, NOT accepted yet**: IAM shows `projectOwnerInvitee`) | Google refuses adding a Gmail account as Owner through the API (SOLO_MUST_INVITE_OWNERS); it must be an emailed invitation from the console | Console > IAM & Admin > IAM > Grant access > New principal psy.geo.elnajjar@gmail.com > role Owner > Save. The invite arrives by email; that person must open it and Accept. |
| 9 | ✅ **Uptime check URLs** | Done 5 Dec: checks on home, /get, /console and the alert "ProHost site down" (Maintenance `uptime apply`, run 47518006410) | Nothing. |
| 10 | **Quota increases** (Functions writes 60/min, Cloud Run writes 60/min, Cloud Run instances 100 per project; the 3-hourly watch re-requests 240/240/300 as soon as the restriction lifts) | Claude requested it on 5 Nov; Google blocked it because of the policy restriction (item 1) | Retried automatically by asking Claude after item 1; or Console > IAM & Admin > Quotas. |
| 11 | **App Check enforcement** decision | Unenforced on every service | Needs 99% verified traffic first (docs/APP_CHECK.md). Claude checks the numbers when asked. |
| 12 | **At the very end: remove temporary access** | Least privilege | Delete service account claude-remediation@prohost-f766f; remove env secret GOOGLE_REMEDIATION_CREDENTIALS_JSON; then tell Claude to delete the read-only audit key 60ca2966... |
| 16 | ~~Sheet access cleanup~~ **Done and verified 8 Nov** (only you and run-ig have access) - **Sheet access cleanup** ("ProHost IG Automations") | run-ig now has Editor (done). The default compute account no longer needs it. | Open the Sheet > Share > remove `646730915838-compute@developer.gserviceaccount.com`. (10 Dec: `igsetup` is gone and ProHost no longer uses the Sheet.) |
| 17 | **Play Console declarations** (answers ready in `docs/PLAY_DECLARATIONS.md`) (from the Play policy notes) | Required by the 29 Oct policy update | Fine-location declaration; Data safety update (no camera/photo-library permissions); trader status (due Nov 2026); Android 17 location button before 27 Jan 2027 (dev task). |
| 18 | **Create the billing budget with email alerts** | Claude enabled the Budget API but has no permission on billing account 0180BD-0CF1C4-55BA21 | Either: Console > Billing > Budgets & alerts > Create budget > scope project ProHost, amount per month (suggest 50 USD), alerts 50/90/100% + forecast, add email geo.elnajjar@gmail.com. Or: Billing > Account management > Add principal claude-remediation@prohost-f766f.iam.gserviceaccount.com with role Billing Account Costs Manager, tell Claude, and remove it afterwards. |
| 19 | **BOOTSTRAP_SECRET: disable, then delete** (verified 8 Nov: unused by code and services; the intruder's only reads on 5 Nov were refused) | Nothing uses it; disabling is reversible | Console > Secret Manager > BOOTSTRAP_SECRET > Versions > Disable; delete after a quiet week (docs/OWNER_GUIDE.md C6). |
| 20 | Optional: **WhatsApp alerts** (3 Dec: moved to the social agent, J7 above; /admin › WhatsApp alerts stays off) and a **refreshed Drive inventory doc** | Health row shows WhatsApp alerts OFF; the Drive "IAM inventory" copy is stale | /admin > WhatsApp alerts for the first; for the second paste docs/GCP_IAM.md into the Drive doc (the connector cannot overwrite content). |
| 21 | **DONE (checked 29 Nov: approach decided 8 Nov (Kotlin Multiplatform), Apple account set up)** **iOS: decide the approach and send Claude the basics** | Nothing can start without it. Plan: docs/IOS_PLAN.md (recommended: native SwiftUI on the existing backend) | Reply with: approach, Individual or Organization, Team ID (developer.apple.com > Membership details), bundle ID (suggest app.geonajjar.prohost), whether you have a Mac. |
| 22 | **DONE (checked 29 Nov: Paid Apps Agreement active, trader status declared)** **iOS: App Store Connect business setup** | Subscriptions cannot be sold without it | App Store Connect > Business: accept Paid Apps Agreement; banking and tax forms; declare trader status (EU). |
| 23 | **DONE (checked 29 Nov: App ID capabilities, APNs, App Store Connect and In-App Purchase keys in place)** **iOS: identifiers and keys** | Needed for sign-in, push, purchases, CI | developer.apple.com: create App ID with Sign in with Apple, Push Notifications, Associated Domains, In-App Purchase, App Attest; create APNs Auth Key, App Store Connect API key, In-App Purchase key (.p8 files: never in chat or repo; GitHub secrets / Secret Manager). |
| 24 | **DONE (checked 29 Nov: Firebase iOS app live (TestFlight builds sign in, push, App Attest))** **iOS: Firebase iOS app** | Links the app to your backend | Firebase console > add iOS app (bundle ID) > download GoogleService-Info.plist; Authentication > enable Apple (DONE 22 Nov 2026, button switched on in the app); Cloud Messaging > upload APNs key; App Check > App Attest. Note: Firebase changes may be blocked while the policy restriction (item 1) is active. |
| 25 | **DONE (checked 29 Nov: app record, 4 subscriptions, screenshots and review package done; 1.0 approved)** **iOS: App Store Connect app record, subscriptions and store assets** | Required before TestFlight/review | New app; subscription group ProHost Premium (Monthly 8.99, Yearly 79.99 with the Play intro offers); screenshots (6.9-inch iPhone); privacy/support URLs; App Privacy answers; demo account for App Review. |
| 26 | Optional: **check the billing account type and support plan** | Quotas do not depend on a plan, but a free-trial billing account has lower limits, and only paid Support plans give technical cases (a plan does not override the Trust & Safety review) | Console > Billing > Overview: if a banner says Free trial, press Activate/Upgrade. Console > Support > Compare plans (prices on cloud.google.com/support). |
| 27 | **SECURITY, needs a decision: the appspot key `e5b6952d...` is being used by someone** | On 6 Nov 13:07 to 13:12 UTC it was used from IP 198.23.132.121 (python-urllib / httpx) to **re-enable Vertex AI** (`aiplatform`), call Gemini `GenerateContent` (refused, status 7), list service accounts and request access tokens. The key was last used on 2 Nov before that (185.121.179.67). Vertex is enabled again right now (aiplatform, cloudaicompanion, geminicloudassist, firebasevertexai). This is the same kind of activity Google is reviewing, so it can keep the restriction in place or make it permanent. Owner's 5 Nov decision was to keep the key; this is new evidence. | Recommended: Console > IAM & Admin > Service accounts > prohost-f766f@appspot... > Keys > e5b6952d... > Disable (reversible), and re-disable the AI APIs (Maintenance `apis apply` or tell Claude). Reply "disable key" and Claude does both; also consider removing the Editor role from that account afterwards. | Full evidence: docs/INCIDENT_2026-11-appspot-key.md; the prepared fix package is docs/PENDING_IMPLEMENTATION.md (say GO IMPLEMENT). Use it in the Google appeal and report the abuse to RackNerd.

- [x] (added by the owner 21 Nov; iOS map works since build 25) Add GitHub repository secret MAPS_IOS_API_KEY (Maps SDK for iOS key, iOS-app restricted to app.geonajjar.prohost); the iOS map is blank without it (24 Nov 2026).

## Done
- 4 Nov: invited run-billing and run-ig in Play Console; shared the "ProHost IG Automations" Sheet with run-ig.
- 4 Nov 20:37Z: billing self-test pressed (lastSelfTestAt recorded): purchase notifications reach the function under run-billing.
- 5 Nov: duplicate SPF record removed; admin@pro-host.tech confirmed receiving mail; meta-ads-play key recognised (kept).

### Update 7 Nov 2026
- Item 27 (appspot key): DONE, key disabled. Watch alerts 7 days, then approve deletion. If any tool breaks, re-enable with `keys enable`.
- NEW 28: review drafts in `docs/drafts/` and decide whether to send abuse reports / appeal addendum (nothing sent).
- NEW 29: unsuspend/delete exploreprohost99 only if you recognise it (Auth console).
- Later: A3 audit `onAuthUserDeleted` then narrow appspot SA Editor; admin batch needs your "go admin".

### Google identity / legitimacy checklist (7 Nov 2026, owner steps, console only)
30. Google Auth Platform (console.cloud.google.com/auth/branding, project prohost-f766f): app name ProHost, logo, support email, authorized domain `pro-host.tech`, homepage `https://pro-host.tech`, privacy `/privacy`, terms `/terms`; then "Verify branding". Needs the domain verified in Search Console by the owner account.
31. Cloud Console > IAM > Essential Contacts: add geo.elnajjar@gmail.com (Legal, Security, Technical) and the second owner. (The API is disabled for the CI account, so I could not read it.)
32. Business details: Billing/Support profile with the real business name, address and website matching the Play developer account.
33. AI disclosure: attach `docs/GEMINI_USE.md` facts to the appeal if you decide to send the addendum (`docs/drafts/`). AI in use: Claude (Anthropic API) for our own Instagram/WhatsApp assistant (says it is AI, opt-out, kill switch); Cloud Text-to-Speech for our own narration. No Google generative text, image, video or music.

### Auth Platform branding (7 Nov 2026)
34. OAuth warning "not configured to use secure OAuth flows": Google Auth Platform > Clients. Each Android client: "Enable custom URI scheme" OFF. Web client: remove any `http://` / `localhost` origins or redirects (keep the two `/__/auth/handler` https entries). Do not delete any client (7 SHA-1 entries are in use). Tell me which client the warning's "Learn more" names.
35. Branding URLs stay `https://pro-host.tech`, `/privacy`, `/terms` (authorised domains: pro-host.tech, prohost-f766f.web.app, prohost-f766f.firebaseapp.com). Function URLs (`cloudfunctions.net/legalDocumentPage/...`) work for Play and iOS but cannot be used for OAuth branding (Google-owned domain). Press "Verify branding" only when `pro-host.tech/privacy` returns 200. Verify `pro-host.tech` as a Domain property in Search Console (DNS TXT).

### Branding verification fix (7 Nov 2026)
36. **DONE 8 Nov 2026 (verified, 12 of 12 probes on https://pro-host.tech incl. www and http redirects).** Serve pro-host.tech from Netlify (free), deployed automatically from this repo (replaces the Cloudflare/drag-and-drop ideas). Steps in `docs/OWNER_GUIDE.md` B2: Netlify account (not via GitHub) > personal access token > GitHub Actions secret `NETLIFY_AUTH_TOKEN` > Hostinger `A @ 75.2.60.5` and `CNAME www prohost-tech-site.netlify.app` (keep MX/SPF/DKIM). I run the workflow and probe.
37. Then Auth Platform > Branding: privacy `https://pro-host.tech/privacy` (not the cloudfunctions.net URL), Save, Verify branding. Add the Search Console Domain property.

### iOS (7 Nov 2026) - supersedes items 21-25; full plan and how/where for each step in `docs/IOS_PLAN.md` section A
38. Send now: Team ID, confirm bundle ID `app.geonajjar.prohost`, iPhone model + iOS version + tester Apple ID, enrollment status (Individual, 2FA on).
39. Create the App Store Connect API key (Users and Access > Integrations, role App Manager) and add GitHub secrets `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8_B64`, `APPLE_TEAM_ID` (never paste the .p8 in chat).
40. Create the App Store Connect app record (name ProHost, SKU `prohost-ios`, English (U.K.), Business); I give exact values.
41. Later (needed by M1-M5): App ID capabilities, APNs + Sign in with Apple + In-App Purchase keys, Firebase iOS app + Apple sign-in + APNs upload + App Attest, Paid Apps Agreement + bank/tax + EU trader status + Small Business Program, subscription group and products, decisions 12(a)-(c), review demo accounts.

### iOS progress (7 Nov 2026)
- Done: Team ID received (`884APQLMP4`), account active, 2FA on, legal name confirmed.
- Next: register the Bundle ID `app.geonajjar.prohost` (Identifiers), then App Store Connect > New App (Name ProHost, SKU `prohost-ios`, English (U.K.), Full Access); request API access and create the App Store Connect API key; decide how to test without an iPhone (borrow one, or a paid cloud device service).

### iOS M0 (7 Nov 2026)
42. Add GitHub secrets (repo > Settings > Secrets and variables > Actions): `ASC_KEY_ID` = HF7C34HW38, `ASC_ISSUER_ID` = 1d848c92-ff55-45cd-9071-e70a7837ee5d, `APPLE_TEAM_ID` = 884APQLMP4, and `ASC_KEY_P8` = the full text of the .p8 (open it in Notepad, copy everything from `-----BEGIN PRIVATE KEY-----` to `-----END PRIVATE KEY-----`, paste as the secret value). Never paste the key in chat. Then run Actions > "iOS TestFlight" > Run workflow.
43. Borrow an iPhone for TestFlight tests (needed from M2/M3): install TestFlight, sign in with the tester Apple ID (psy.geo.elnajjar@gmail.com) and I add it as an App Store Connect user.

### iOS status 7 Nov 2026 (evening) - replaces the key steps of item 42
- Run `iOS TestFlight` (branch `ios-beta/1`) failed only at "Check secrets": ASC_KEY_ID, ASC_ISSUER_ID, APPLE_TEAM_ID, ASC_KEY_P8 are not in GitHub yet. This session cannot set them (the sandbox proxy blocks the Actions secrets API).
- The `.p8` (key HF7C34HW38) was attached in chat, so it is exposed: in App Store Connect > Users and Access > Integrations > App Store Connect API, **revoke HF7C34HW38 and create a new key (App Manager)**, then put the NEW Key ID, Issuer ID, Team ID and the new key's text into the four GitHub secrets yourself. Never attach or paste a .p8 again.
- Then re-run: push any commit to a branch named `ios-beta/<n>` (tell me) or, once merged to main, Actions > iOS TestFlight > Run workflow.
- Upload `GoogleService-Info.plist` (Firebase iOS app is registered; the plist is not secret) as a chat attachment.

### iOS (7 Nov 2026, later)
- `GoogleService-Info.plist` received and committed at `ios/ProHost/GoogleService-Info.plist` (config file, same status as `google-services.json`; Firebase iOS app id 1:646730915838:ios:b816bc76af193424c8eaaf, analytics off until consent).
- Owner decision: keep ASC key HF7C34HW38 (not revoked) even though its .p8 was attached in chat. Risk accepted by the owner; revisit at the first key rotation. Still never attach or paste key files again.

### iOS TestFlight status (7 Nov 2026, 18:12 UTC)
- Secrets now found (Actions secrets); key parses; unsigned archive SUCCEEDS on the runner. Export/upload fails with "Cloud signing permission error": the App Manager API key cannot create the cloud-managed distribution certificate/profile.
- Owner step 44: create a NEW App Store Connect API key with role **Admin** (Users and Access > Integrations > App Store Connect API > "+"), then update GitHub Actions secrets `ASC_KEY_ID` (new Key ID) and `ASC_KEY_P8` (new key text, pasted in GitHub only). Issuer ID and Team ID stay the same. Tell me, I rerun (`ios-beta/<n>` branch push). The old key may stay or be revoked: owner's choice.

### iOS status 7 Nov 2026 (19:00 UTC) - items 42-44 are DONE (secrets, Admin key, first upload)
- TestFlight build 1.0.0 (9) is VALID in App Store Connect (visible under TestFlight once you have a device to install on).
- Still needed from you for sign-in: Firebase console > Authentication > Sign-in method > enable **Apple**; upload the **APNs key** (Cloud Messaging) and register **App Attest** (App Check). The Sign in with Apple key (.p8) and APNs key (.p8) come from developer.apple.com > Keys; paste them only into the Firebase console, never in chat.
- Borrowed iPhone (item 43) still needed from the first interactive build.

### Consolidated guide (7 Nov 2026, night)
- Everything open is now explained step by step in `docs/OWNER_GUIDE.md` (A iOS, B Google/site, C housekeeping). Blockers first: A1 (Firebase Apple provider, APNs key, App Attest), A2 (Google Maps iOS key — secret `MAPS_IOS_API_KEY` added 21 Nov 2026, done), A3 (borrowed iPhone + TestFlight group).
- Decisions 7 Nov: Google Maps SDK for iOS; no Admin Console on iOS. Old item 3 (appspot key) is superseded: the key was disabled on 7 Nov by "GO IMPLEMENT".

### Audit of 8 Nov 2026 (read from the live systems; owner statements marked "owner")
| Item | Status |
|---|---|
| Essential Contacts "API disabled" | Explained: the API is switched off in the project (not your account); the console enables it when you add a contact |
| Apple sign-in provider in Firebase | Done (verified) |
| Apple keys (SIWA, APNs), App Attest in App Check, tester team | Done (owner) |
| **APNs key uploaded to Firebase Cloud Messaging** | **Please confirm** (Project settings > Cloud Messaging > Apple app configuration) |
| Maps iOS key restricted | Done (verified) |
| **Firebase "iOS key (auto created by Firebase)" restriction** | **Not applied (verified)**: the API still shows no application restriction. Open the key > Application restrictions > iOS apps > add `app.geonajjar.prohost` > Save, then check the key list |
| Instagram AI-presenter check | Done (owner) |
| Suspicious user disabled | Done (verified) |
| **Second owner** | **Done (verified 8 Nov: both accounts hold roles/owner)** |
| Billing budget | Done (owner; I cannot see billing) |
| **BOOTSTRAP_SECRET** | Safe to disable then delete (verified) |
| Sheet access | Done (verified) |
| **Pull request for the 25 commits not on main** | I open it; you press Merge (item C1) |
| TestFlight (verified 8 Nov via `ios-inspect/2`) | App ProHost exists; builds v1 and v13 VALID; bundle ID has Sign in with Apple, Push, App Attest, In-App Purchase; internal group "Team" has 1 tester, state **INVITED** (the tester has not accepted the TestFlight invitation yet; fine while the iPhone test is postponed) |
| Apple "certificate revoked" email | Expected: each TestFlight build creates a temporary Apple Distribution certificate and deletes it at the end; Apple mails the account holder on revocation. Apple now lists one leftover DEVELOPMENT certificate "Created via API" (valid to Nov 2027, from the cloud-signing step) and no distribution certificate, so nothing needs action; if the email names a different certificate, forward it to me |
| Hosting | **LIVE on pro-host.tech via Netlify (verified 8 Nov, 08:40 UTC)**; earlier: deployed and tested on Netlify (8 Nov 08:21 UTC, run 42462564247: ten probes OK on https://prohost-tech-site.netlify.app, domain attached). Only the Hostinger DNS change is left (item 36, docs/OWNER_GUIDE.md B2 step 4: `A @` 199.36.158.100 -> 75.2.60.5, `CNAME www` -> prohost-tech-site.netlify.app) |
| APNs "certificates" in Firebase | Skip: the uploaded authentication key covers development and production |
| Essential Contacts | Recommended: steps in docs/OWNER_GUIDE.md B1 |
| Google restriction (items 1, 2, 10) | Unchanged: quota requests refused, Hosting "Site Not Found" |

### Legal texts and Apple (8 Nov 2026)
44. **DONE (29 Nov check: 14 Nov: operator name and address in the legal pages).** **Send me the operator's legal name and postal address** (the same text you declared as trader to Google). I insert it into the Privacy Policy (section 1), Terms (1.1 and the Apple developer-contact line in 15.3) and the in-app copy. Until then those lines are absent.
45. **DONE (29 Nov check: 9 Nov: trader status declared).** **Apple trader status** (Account Holder, App Store Connect > Business > Compliance > Digital Services Act > Trader status; same answers as Google). Steps in `docs/APPLE_DECLARATIONS.md` section 1.
46. **Read the rewritten Privacy Policy, Terms and Delete-account pages** on pro-host.tech (live after the deploy) and tell me anything that is not true for your business. Facts I could not verify and assumed: retention of assistant chats/leads (until you ask to delete), reports (as long as needed), 8-week backup roll-off (from the Firestore backup schedule), the six-month appeal window, the 24 h report acknowledgement (a promise you must be able to keep), Netlify and Anthropic as processors. A lawyer should review the texts (EU representative under GDPR Art. 27, DSA, Lebanese law).
47. **Existing users:** the changes apply to them from 22 Nov 2026 (14 days' notice promised in both documents). Send the notice before then: a short email from the /admin mailing console to subscribers and an in-app announcement if you want one. I can draft the wording.
48. **DONE (29 Nov check: 1.0.51 / 1.0.52 shipped with the new legal text).** **Android release** with the new in-app legal text and consent version "November 8, 2026" (code is on `main`; ships with the next Android build). Until you ship it, the app still shows the old in-app text.
49. **Before the iOS release (engineering, mine):** in-app Report/Block on Android and iOS (App Review 1.2), Sign in with Apple token revocation on account deletion, privacy manifest and permission strings (`docs/APPLE_DECLARATIONS.md` sections 6, 7, 9, 10).

### KMP + Compose Multiplatform decision (8 Nov 2026) - supersedes the SwiftUI items above
50. **Review and approve `docs/migration/MASTER_PLAN.md`** (phases P0-P10), then answer the open decisions in `docs/migration/DECISIONS.md` (mobile admin account behaviour, admin quirks, report/block UI, legal PDF, Roboto on iOS).
51. **DONE (29 Nov check: superseded 9 Nov: the console is pro-host.tech/console, no subdomain).** **Admin web hosting:** create the second Netlify site and DNS record for `admin.pro-host.tech` at Hostinger (steps will be added to `docs/OWNER_GUIDE.md` when P1.0 starts); add the domain to Firebase authorized domains and the OAuth web client.
52. **AI agent project:** decide the new Google project and billing account; later, an agreed window to repoint the Meta webhook callback URLs.
53. **DONE (29 Nov check: testers Rony and Rewa, APNs key and iOS key restriction, Apple business items all done).** **Still needed:** a borrowed iPhone for TestFlight, the pending Apple/Firebase confirmations (APNs key upload, Firebase iOS key restriction), and the Apple business items (Paid Apps Agreement, trader status).

54. **DONE 21 Nov 2026 (owner saved new `NETLIFY_AUTH_TOKEN` + `NETLIFY_SITE_ID`; site deploy run 44888702006 green, `/console` live).** Netlify token for the website deploy (since 15 Nov 10:26 UTC): every "Site deploy" run on `main` stops at "Find or create the Netlify site", which means the GitHub secret `NETLIFY_AUTH_TOKEN` is missing or no longer valid. The live site keeps its last deploy, but new site changes (the admin console at `/console`, page edits) are not published. Netlify → User settings → Applications → Personal access tokens → New access token; then GitHub repo → Settings → Secrets and variables → Actions → `NETLIFY_AUTH_TOKEN` → Update (or New). Tell Claude, who re-runs the deploy.

- (21 Nov) iPhone testers Rewa and Rony (23 Nov: Rony accepted and is in TestFlight; Rewa still to accept): each must accept Apple's e-mail "You have been invited to join a development team" (sent to rewarammal@gmail.com and ronybraidi@gmail.com; instructions e-mailed to both). Tell Claude when they reply "accepted"; Claude then adds them to TestFlight with the iOS Apple inspect workflow (`only=tester`).

## 22 Nov 2026
- ✅ pro-host.tech verified in Search Console (owner). ✅ Auth Platform branding verified (owner, 22 Nov) — items 30/37 done.
- ✅ **In-App Purchase key** saved as GitHub secrets (owner, 22 Nov); stored server-side by Maintenance `applekey`. Was: (for the daily App Store subscription re-sync): App Store Connect › Users and Access ›
  Integrations › In-App Purchase › "+" (name "ProHost server") › Generate › Download the `.p8` (only once) and note the Key ID.
  GitHub › Settings › Secrets and variables › Actions: `APPLE_IAP_KEY_ID` = the Key ID, `APPLE_IAP_KEY_P8` = the whole file
  text (BEGIN/END lines included). The Issuer ID is the one already in `ASC_ISSUER_ID`. Never paste the key in chat.
- ☑ **E3 error alerts (done 22 Nov, run 203: Function-errors, AppStore-sync-failed, Play-sync-failed):** Monitoring AlertPolicy Editor + NotificationChannel Viewer granted (owner, 22 Nov). `alerts apply` (run 202)
  then needed one more permission (`logging.notificationRules.create`, log-based alerts): same IAM page › same account › Edit ›
  Add role **Logs Configuration Writer** › Save. Then Claude re-runs `alerts apply` (function errors, App Store and Play sync
  failures emailed to you, max one per hour each).


- (Claude, by Apr 2027) Build iOS with the iOS 27 SDK: Apple requires it for uploads from April 2027 (Xcode warning on build 29, 1 Dec 2026). Needs a runner image with Xcode 27.
