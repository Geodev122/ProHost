# Migration progress log

One entry per executed step, newest at the bottom. Every step names its evidence (CI run, file) and the unit protocol outcome (learn → plan → execute → compare → confirm). Plan: `MASTER_PLAN.md`; decisions and findings: `DECISIONS.md`; per-file tracker: `PARITY.md`; spike results: `SPIKE_REPORT.md`.

Gate tooling in place (8 Nov 2026): `Parity Gate` workflow (build + unit tests + R8 + 280-render diff vs `refs/design-shots/golden-v1047`, never deploys), `Migration Checks` (shared TS/Kotlin test vectors, parity-table check, diff-tool tests), `scripts/migration/{diff_shots,fetch_ref,compare_android_ios,export_vectors,gen_parity_table,web_smoke}`.

### 1 Jan 2027 — One way to join the incentive program: app, website and shared links (owner; branch `claude/incentive-join-web`, live nowhere)
- New page `/refer` (Arabic, English, phone first): conditions, form, email code, the request with its own number, initials and signature on
  the screen, then its status. Same words as the app's sheet. Linked from `/`, `/ar` and the footers.
- The app's sheet opens that page with the account's details (`incentiveProgram {start}` → `url`); the card refreshes on return. Six strings changed
  (EN, AR, iOS catalogue). `adminIncentiveRequests`, `resolveIncentiveRequest` and the web admin's `IncentiveRequestsCard` are gone: requests are
  decided in the sales console only. `services.map` -2; new server-only `incentive_passes` (rules, rules test, account deletion).
- `salesAdapter`: `joinPass`, `joinStatus`; `paperMail`: `join_code`, `join_received`, `join_accepted`, `join_declined`, and the account email's code and link.
- Needs, in order, on the owner's yes: these functions, then the console's `salesJoin`, then the site, then the app release.

### 1 Jan 2027 — Automatic notices and two announcements (owner, on a call; branch claude/app-notices, switched off, nothing sent)
- Five reminders he picked: a request the host hasn't answered for a day, a booking that starts tomorrow (both sides), a monthly rental in its
  last week, a place started and not published for three days, a new place in the professional's city (once a week at most). Two announcements:
  the incentive program (everyone) and publishing a place (hosts with a plan and no published place).
- A draft reaches the server 3 seconds after a name or an address is typed. A host who leaves before that is known by `listingStartedAt`.
- The function needs `services.map` +1 (`sendnotices triggers`) and nothing else; no new index, no rules change (default deny covers both collections).

### 2 Jan 2027 — the owner's answers to the ten choices (branch `claude/feature-check`, in neither store)
- Shared UI: `PastBookings` + `PastBookingsList`, `HouseRulesLine`, `UpdateWindow` (`InAppUpdateBanner` is gone), Undo on the paid marks, overnight
  shifts through `DateSlots` ↔ `dateSlots.ts`. iPhone only: `IosAppUpdater` (Apple's alert, Apple's public lookup). Legal pages open at the app's
  language (`legalUrlInLanguage`). Tests beside each; on the simulator `test6UpdateWindow` and the paid mark taken back in `test3Host`.

### 1 Jan 2027 — every function of the app checked, both sides (owner; branch `claude/feature-check`, in neither store)
- About 280 functions traced from screen to rules; faults fixed with a test each (list in `docs/OPS_LOG.md`, same day). New tests that
  drive the real screens: `PublishFlowTest`, `PublishRefusalTest`, `BookingPageTest`, `HostPagesTest`, `TwoPhonesTest` (a host and a
  professional over one database in memory, English and Arabic, every page opened); server: `tests/e2e/publish-payloads.test.js`.
- Visible changes, all corrections: listing page availability and prices, reasons on My Rentals, hour and month pickers in the wizard,
  counts on the host's pages, Arabic where English was left, iPhone dates, bell and Legal.
- Second round: `PhonesHarness` (two phones, one database) now also drives `EveryPageTest`; new `SignInPagesTest`. The iPhone app runs
  against the local emulators (`tests/iphone`: made-up accounts, a UI test, and a check of what reached the server). The contract
  template shows an error when its PDF can't be made or opened. Renting progress names a month's or a date's own time. iPhone: the map
  names the country under its middle (`CountryLookup.named`, shared with Android). A tapped push or link closes an open menu.

### 1 Jan 2027 — "Make money by referring": a request to join the incentive program (owner; on the branch, in neither store)
- Profile page, professionals and hosts (not admins): `IncentiveProgramCard` + `IncentiveProgramSheet` (shared UI), state from the new
  callable `incentiveProgram` (`functions/src/sales/incentiveProgram.ts`, contract in `docs/SALES_API.md` "Requests to join"). The card
  is hidden until the server answers, so it needs the functions deployed first. Web admin: Users › `IncentiveRequestsCard`.
- Wording checked against App Review Guidelines 3.2.2(x), 5.6, 5.6.3 and Google Play's ratings, reviews and installs policy: no amount,
  no promised income, nothing earned for downloads, sign-ups, ratings or reviews.
- New server-only collection `incentive_requests` (rules + rules test), in account deletion and the data export; `services.map` +3.
- Owner, same day: the Ready to book / Ready to host card and every bottom sheet are no longer grey-blue; he tried a cream and
  turned it down, then picked look 4 of five: white with a navy band behind the title (`brandBandBrush()`, `ProHostSheetHeader`), the pop-ups (`ProHostDialog`) and the plan choice (`PlanTierSwitch`) too;
  dark mode gets the same band over its own dark surfaces.
- Verified is an icon, never words (`VerifiedMark`): listing cards, the listing page and its host card, My Spaces (beside the title), the host
  performance card and the admin tabs. Screen readers still say "Verified". The filter "Verified only" and "Earn Verified Badge" keep their words: they are actions.
- The listing page's bottom bar is white in light mode too (it still had the grey-blue tint). The host card shows verified once, as the tick on the photo.
- An amount names its currency once: Arabic says "1800 دولار" or "$350/مناوبة", no longer both. An account with no name yet reads "ProHost member" on its card.
- Joining ships closed: the card needs `app_config/incentive_program.open = true` (Maintenance `incentive`), and the website's links to `/refer` wait in
  their own commit, which is reverted on opening day.
- Host performance card: its title is no longer cut (the badge stands under the subtitle, `ProSectionHeader(trailingBelow)`) and a long tile title
  no longer squeezes its icon (`ProMetricTile`).
- The incentive card is mint green with three steps (share, subscribe, earn) and a dark green button (`mintCardColors()`), his pick of five designs.
- Renders: `profile_ready_host`, `profile_host`, `profile_incentive`, `profile_incentive_host`, `incentive_sheet`, `incentive_sheet_2` (new).

### 16 Dec 2026 — sales API step 4: status events to the sales console (backend only, no app change; live 16 Dec, see below)
- B6 gains invited, activated and listing published events on the existing `sales_outbox` (rules `functions/src/sales/salesStatusEvents.ts`,
  triggers `salesStatus.ts`, queue and body `salesPush.ts`; contract `docs/SALES_API.md` "Status events"). Only server-side state of
  accounts linked to an agent; event ids hash ProHost ids with agent and lead (no UID or listing id leaves ProHost). A listing is
  re-checked before sending (publish validation can demote it). Evidence: functions `npm test` 277/277, sales tests 44/44,
  runtime-group test with the 3 new functions in `services.map`. No rules change (no new collection).
- Lesson: an event that depends on another trigger's outcome (publish validation demoting a listing) waits and re-checks at send time,
  rather than racing that trigger.

### 13 Dec 2026 — research agent moves to the social agent's project (backend only, no app change)
- agentAdapter `suppressed` op (version 2) + Maintenance `adaptermail`, so the agent's copy of the research agent can drop unsubscribed
  addresses and email its digest through ProHost. Evidence: adapter tests 6/6, functions `npm test`. Next: the agent copy (Geodev122/
  social-agent), then ProHost's copy is removed (`docs/RESEARCH_AGENT.md`).
- Done: the agent copy runs in social-agent-999 (its tests 349/349; uses the existing WhatsApp System User token, so no new GitHub
  secret). ProHost's copy removed: `functions/src/research`, exports, `research_*` rules (closed-paths rules test kept), `services.map`
  lines, `research*` Maintenance tasks and workflow secrets, `@anthropic-ai/sdk`; `fndelete` + new `researchpurge` clean the deployed
  leftovers. Evidence: functions `npm test` 231/231, `check_claude_rules.py` OK. `docs/RESEARCH_AGENT.md` is now a pointer.
- Config only (no code): ON in dry-run since 04:07Z; the digest goes to admin@ and the owner's Gmail since 11:45Z (`adaptermail add`
  here, `researchsetup to=…` there). Evidence: both Maintenance runs' masked output lists the two recipients.

### 12 Dec 2026 — prospect research agent (backend only, no app change)
- `functions/src/research/` replaces the Lead Engine artifact: daily Lebanon prospect search (Instagram Business Discovery, hashtags and
  Facebook Pages search after Meta App Review, Claude web search, public website contacts) → High/Medium rows in ProHost Premium Leads
  (`Leads` A–O) in live mode, evening digest email. Runs as `run-triggers` (`services.map` updated), `research_*` server-only with a rules
  test, Maintenance `research*` tasks. Evidence: functions `npm test` green (research: 69 tests), NIGHTHAWK 0/0. `docs/RESEARCH_AGENT.md`.

### 10 Dec 2026 — §125 step 2: sign-up is one screen (owner: "Name + WhatsApp")
- `LoginAuthScreen` registration = `REG_PROFILE` "About you" only: full name (prefilled from Google/Apple and, new, from the
  account's display name on a resumed sign-up: `SignedInUser.displayName`, iOS `AuthBridge.currentDisplayName`) + WhatsApp (SIM
  picker offered once on Android), Finish, terms line under it. `REG_PLACE` / `REG_WHATSAPP` removed (`authStepFromSaved` maps them
  to `REG_PROFILE`); `RegistrationRules.isValidFullName` (2..100) gates Finish; profiles store a blank country/city/profession.
- `RequirementsSheet` (hosting) gains "Use my current location" (`ui/util/PlacePrefill.kt`, moved from sign-up) and starts from the
  device country. An empty place shows as before (an empty line; a dash is proposed in DECISIONS.md, owner to decide). 2 strings added, 1 reworded, 10 unused removed (EN+AR; Compose resources and
  the iOS catalog regenerated, parity 0/0). Tests: `RegistrationRulesTest`, `AuthViewModelTest` (one-screen payload),
  `ScreenNamesTest`. Renders `registration*` and `requirements_host*` approved (`approved-changes.json`, `DECISIONS.md`).

### 10 Dec 2026 — §125 step 1b: consent on a resumed sign-up (server only)
- `functions/src/roles/registrationDraft.ts` (pure: format check, `consentFields`, `shouldMailVerification`) used by both
  `assignInitialRole` branches; the existing-role branch (a resumed sign-up) now stamps `tosAcceptedAtMillis` / `consentVersion` once
  and mails one verification link. Unit tests `registrationDraft.test.ts` (functions 222/222); e2e "a resumed sign-up…" (19/19)
  failed on the old function ("consent recorded") and passes now. Ships with the next deploy of `main`, no app release.

### 10 Dec 2026 — §125 step 0–1: Google reinstated the project; new-listing save fixed (launch blocker)
- Google (9 Dec): project reinstated; the outstanding items are owner console steps (`GCP_IAM.md` "10 Dec 2026", tracker M6,
  `OWNER_TODO` "Remind me later"). Read-only `hostingcheck` / `keysecurity` / `iamaudit` / `activityaudit` on `main`: Hosting serves
  again, no unknown principal in 7 days.
- **Bug:** a Pro Host's first save of a new listing (draft auto-save or Publish) sent `isActiveSubscription=true` (model default kept by
  `keepingServerOwnedFields(null)`); the create rule accepts only false, so it was refused. An edit of a listing that never stored the
  flag was refused for the same reason (echoing `true` changes a server field).
- **Fix:** `SpaceListing.toOwnerWriteMap()` (map without `SERVER_OWNED_KEYS`) written with `updateWorkspaceListingFields` (merge) by
  `addSpaceListing`, `saveListingDraft`, `updateSpaceListing`, `saveUpdatedSpace` and the web console editor; the wizard no longer sets
  the flag; the console reads a missing flag as true. No rules change.
- **Evidence:** new vector `tests/vectors/listing-owner-write.json` pinned by `ListingWriteVectorTest`; rules tests 61/61 (3 new: draft
  create → edit → publish, one-save publish, old payload refused, edits of listings storing true or nothing); e2e 18/18 (new: the
  app's payload through the rules with the host's token: old payload 403, draft 200, publish 200, stays ACTIVE with an L- code);
  functions 218/218; vectors, parity table and rules index checks OK (all run locally in the emulators).

### 10 Dec 2026 — G4: the agent code left ProHost
- Week check (social-agent `health` + `igsmoke`, ProHost `logerrors 168`): agent healthy, no adapter errors.
- `agentcleanup social-agent-999`: the CI account's temporary Owner removed, re-check refused = access gone.
- Removed `functions/src/instagram/**` (73 files), 11 functions (agent + `onOfficeLeadSaved`), `tools/control-room/`, the hosting
  rewrites, Maintenance `igsetup`/`igsmoke`/`igtest`/`aitest`/`lipublish` and `agentmove.js`. Kept `agentAdapter` (types and release
  text moved into `functions/src/adapter/`), new op `studioToken` (the agent hands its renewed Instagram token to the studio).
- Website leads: hand-over to the agent; on failure recorded directly. `officeleadsmoke` rewritten for that path.
- `iamtrim run-ig` (storage.objectUser, secretmanager.secretAccessor, eventarc.eventReceiver, run.invoker) and `igpurge` (owner OK
  8 Dec) added. Deploy 48478835849 green (11 functions deleted); `fndelete` removed the left-over `igSheetSync`; `igpurge apply`
  deleted 148 docs + 3 config docs + 9 key fields (recount 0); `iamtrim run-ig apply` refused (403, owner click, `GCP_IAM.md`).
  After the deploy: social-agent `health` adapter round trip OK, `officeleadsmoke` OK, `iginsights` reads the studio token.

### 5 Dec 2026 — content pages ↔ Calendar tasks, content feed for the social agent
- LinkedIn, Instagram and ESPY donor pages keep the owner's Google Calendar tasks in step (`tools/tasksync/`, tested); Instagram
  approval page source in the repo with per-day Posted marks; content desk + Maintenance `contentfeed` + adapter `knowledge`
  (`agentContent.ts`) tell the social agent what went out. E10 uptime checks on. Records corrected: the owner approved 4 Instagram
  items, not 26; K8 needs nothing more from him.

## P0 (freeze, knowledge, tooling) — 8 Nov 2026
| Step | Result | Evidence |
|---|---|---|
| Golden baseline of the untouched app (280 renders) | done; reproducible (3 renders, 280/280 identical with 2 masked dynamic regions) | `refs/design-shots/golden-v1047` (commit `d841ccc`), runs 42474484795 / 42475366438 / 42476676584 |
| Shared Kotlin/TypeScript test vectors (booking terms, listing prices, legacy pricing) | done; Kotlin and TypeScript both pass | `tests/vectors/*.json`, Migration Checks run 42476213531 |
| **Fix requested by the owner:** server booking end dates now clamp to the last day of the month like the app | done; 12 month-end cases pass on both sides; app code unchanged; goes live when merged to `main` | commit `e9aff19`, `DECISIONS.md` |
| Skills, subagents, scripts, parity tables (147 files, 70 admin items) | done | `.claude/skills/*`, `.claude/agents/*`, `PARITY.md`, `ADMIN_PARITY.md` |
| Toolchain spike (rounds 1-4) | Kotlin 2.3.20 + CMP 1.12.2 + AGP 9.4.1 + Gradle 9.7.1 builds Android, iOS (+ simulator tests), wasmJs, JVM host; Arabic resources pass | run 42478543724, `SPIKE_REPORT.md` |
| Spike rounds 5-6 (Splash parity, font cap, web + Firebase JS) | done: web + Firebase JS PASS; Splash identical except the spinner's animation phase; Compose-level font cap does not reach dialogs/sheets (Android unaffected, shared code needs per-window cap) | `SPIKE_REPORT.md` (final), runs 42496806490 / 42499263477 / 42500151896 |
| **P0 closed**: spike code (`spike/`, `spike-kmp.yml`) deleted, report final, GO | done | this commit |

## P2 (de-Android the Android app in place, no visible change)
### P2.1 Remove dependencies nothing uses — executed locally, awaiting Parity Gate
- **Learn:** `app/build.gradle.kts` declared Navigation-Compose, Room (runtime + ktx), KSP with two processors (Room compiler, Moshi codegen) and the serialization compiler plugin. Greps over `app/src` (main, test, androidTest): no import of `androidx.navigation`, `androidx.room`, `com.squareup.moshi`, `retrofit2`, `androidx.camera`, `androidx.datastore`; no `@Entity`/`@Dao`/`@Database`/`@JsonClass`/`@Serializable` anywhere, so KSP had nothing to process. `kotlinx.serialization.json` **is** used (by `VectorsTest`) and is kept; OkHttp is on the classpath through Coil, so its `-dontwarn` stays.
- **Plan / Execute:** removed the 3 `implementation` lines, 2 `ksp` lines, 2 plugin aliases (app + root), stale commented camera/datastore lines, 16 unused version-catalog entries and 14 unused library aliases; proguard: removed only keeps for classes no longer on the classpath (Room, Moshi, Retrofit), kept all `-keepattributes` and `-dontwarn` guards. A script confirmed every `libs.*` alias used by the build files still exists in the catalog.
- **Compare, run 1 (42480395541, head 5f1826e):** compile debug + release, all unit tests and the **R8 release shrink PASS**; 280 renders: **275 identical, 5 differ** (`request_detail_*`, 0.011-0.017 %, ≈300-450 px), 0 missing/extra/resized. Those are the clock-time renders already masked in a 59x46 px box, so the residue is probably the clock text spilling past the mask, not P2.1 (no Kotlin source changed). Not ticked: the claim is checked, not assumed.
- **Next:** `diff_shots.py` now prints the bounding box of every changed file (unit-tested), so the next gate log shows where the residue is. Same box on the clock line ⇒ enlarge only that mask to the full clock text and record the evidence in `golden-masks.json`/DECISIONS.md; anywhere else ⇒ real regression, bisect. Tolerance is never widened.
- **Compare, run 2 (42497373827, head be45113; now with bbox):** the 5 `request_detail_*` differences are 19x29 px (small: 24x36) boxes **directly left of the existing mask, on the same text line**: the clock text is wider at some times of day (extra digit), so its first digit falls outside a box measured at another time. Evidence, not assumption: masks widened leftwards to contain the whole text (`golden-masks.json`). New in this run: `explore_list_light` differed by 17.6 % because **both listing photos had not loaded** (grey placeholders instead of the golden's photos; every label, price, button and layout identical, see the Before|After sheet); the first gate run on the same P2.1 tree rendered it identically, so it is the network-photo race already recorded under "golden determinism", not P2.1 (Coil/OkHttp untouched).
- **Gate hardened (no tolerance change):** a render that differs is re-rendered alone once; only a difference that reproduces fails (`Reproduce the differences` step). Every changed render also gets a Before | After | Difference sheet (`refs/design-shots/parity-<branch>`; `show` input adds identical screens).
- **Compare, run 3 (42499034990, head 34db15a = P2.1 + mask fix + reproduce step + P2.2a): GREEN.** Compile, unit tests, R8, first pass 279/280 identical (all five `request_detail_*` clock renders now identical); the one difference, `explore_list_light`, did not reproduce on a re-render (photo race) ⇒ final **280/280 identical**.
- **Confirm: P2.1 ✔ (8 Nov 2026).**

### P2.2b Migrate the 85 `UiMessages.show(context, …)` call sites — ✔ 8 Nov 2026 (Parity Gate run 42500218936: compiled, 280/280 identical on the first pass)
- **Learn:** first arguments were `context` 48, `appContext` 31, `activity` 2, `it` 1 (inside `context?.let`, kept), three multi-line calls; no test touches the Toast. **Execute:** one scripted rewrite of all 85 (20 files) to `UiMessages.show(text, …)` and the old `show(context, …)` overload **deleted**, so the compiler proves no call site was missed (a `Context` is not a `CharSequence`). The message text expressions are unchanged (`context.getString(…)` stays until P2.2c). **Compare:** Parity Gate (compile, tests, R8, 280 renders). **Confirm:** ✔ gate green, nothing visible changed.

### P2.2a `UiMessages` without Context — ✔ 8 Nov 2026
- **Learn/Plan:** unit card `units/P2.2-context-free.md`. **Execute:** `show(text, long, actionLabel, onAction)` + `init(applicationContext)` (Toast fallback registered in `ProHostApplication.onCreate`); the old `show(context, …)` overload stays and toasts on that context's application context exactly as before. **Compare:** new `UiMessagesTest` (blank ignored, Toast fallback + long flag, Snackbar path with Undo and no Toast, no-fallback drops safely) + the same gate run as above (280/280). **Confirm:** ✔ no visible change (no render differs).

## Open owner items created by this work
See `docs/OWNER_TODO.md` items 50-53 and `DECISIONS.md` "Open owner decisions".

### P2.2c Strings in view models: `context.getString` → `uiText` — ✔ 8 Nov 2026 (Parity Gate run 42501454570: compiled, equivalence tests green, 280/280 identical first pass)
- **Learn:** 40 `getString` calls in `ui/viewmodel` (29 `appContext` — the Application's own `Resources`, the very object `UiText` holds, so provably identical; 8 `context`, 1 `it`, 2 `activity` — one-line messages shown through `UiMessages`; `MainActivity` is a plain `ComponentActivity`, so Activity and Application resources follow the same app language). **Execute:** scripted rewrite to `uiText(...)` (imports already present). **Compare:** new `UiTextParityTest` (Robolectric: `uiText` == `context.getString` in English and Arabic for plain, one-argument and two-argument keys; the two languages really differ) + Parity Gate. **Confirm:** ✔.

### P2.2d Drop the `Context` parameter where nothing uses it — ✔ 8 Nov 2026 (Parity Gate run 42502576496: compiled, all tests incl. the new intent tests, 280/280 identical first pass)
- **Learn:** after P2.2a-c, 13 view-model functions kept `context` only to build an `appContext` that nothing read any more or to pass it to `reportFailure`: `updateAddress`, `resendEmailVerification`, `sendPaymentReminder`, `rejectBookingRequest`, `cancelBookingRequest`, `acknowledgePayment`, `cancelAcceptedBooking`, `changeSlotPrice`, `setListingStatus`, `addBlackoutSlot`, `removeBlackoutSlot`, `addSubdivision`, `removeSubdivision`; `reportFailure(appContext, …)` ignored its first parameter (12 call sites). **Kept on purpose** (real Android work, P2.2e/P2.4): `refreshEmailVerification` (Firebase auth service), `updateProfilePhoto`/`acceptBookingRequest` (picked-file reads), `launchWhatsAppToPractitioner`, `submitBookingRequest` (WhatsApp launch), `shareExportData`, `shareListing`, `copyListingLink`.
- **Execute:** parameters and dead locals removed, 12 callers in 8 screens updated (gate green). `toggleSavedSpace(spaceId, context?)` used `context` only as an "announce" switch (non-null ⇒ show the failure message and "Removed from saved · Undo"): now `announce: Boolean`, the two Favorites callers pass `true` (formerly: a context), every other caller keeps the silent default (formerly: none) — same behaviour. **Compare:** compile + all tests + 280 renders. **Confirm:** tick after the gate.

### P2.2e Platform actions behind a seam — ✔ 8 Nov 2026 (Parity Gate run 42509654585: compile, all tests, R8 with kotlinx-datetime + desugaring, 280/280 identical first pass)
- **Learn:** the four actions that kept a real `Context`: WhatsApp to a specialist (`ACTION_VIEW` wa.me link), share export, share listing (both `ACTION_SEND` text/plain inside `Intent.createChooser`), copy listing link (clipboard + message). All are started from the **Activity** the screens passed (`LocalContext.current`), so chooser/task/transition behaviour must not change.
- **Tests first (step 0, gate run 42502576496 green against the unchanged code):** `PlatformIntentsTest` asserts action, chooser title, inner intent type/subject/text, wa.me URL (+ URL-encoded message), clip label/text, "no number starts nothing", "copy starts no activity".
- **Execute:** `PlatformActions` (`openUrl`, `shareText`, `copyText`; failures thrown as before so the callers' try/catch fallbacks stay) in `ui/util/PlatformActions.kt`; `AndroidPlatformActions` starts intents from the Activity that `MainActivity` attaches (weak reference; detached in `onDestroy` only if still the same instance) and only without an Activity falls back to the application context with `FLAG_ACTIVITY_NEW_TASK`. `ProHostApplication` registers it. The four view-model functions and their 5 callers lose `context`. **Assertions of the test are unchanged**; only its arrangement (register the Activity) and call helpers changed.
- **Still `Context`-bound on purpose (next units):** `submitBookingRequest` (WhatsApp inquiry util, P2.5), `refreshEmailVerification`, `updateProfilePhoto`, `acceptBookingRequest` (file reads, P2.4).
- **Compare:** Parity Gate (compile, tests, R8, 280 renders). **Confirm:** tick after the gate.

## P2.3 Replace JVM-only APIs (`Calendar`, `SimpleDateFormat`, `UUID`, `String.format`, `Locale`, …) — in sub-steps
Learn (8 Nov 2026, non-admin code): `Calendar.` 107 lines in 12 files (SpaceCalculationUtils 30, RentalBookingDialog 25, ManageListingScreen 11, OwnerAnalytics 8, DrawerDialogsHandler 7, PriceChange 6, PlayOfferText 5), `SimpleDateFormat` 44 lines in 18 files, `UUID.` 22/8, `String.format`/`.format(` 56/21, `NumberFormat|DecimalFormat` 6/4, `MessageDigest` 3/2, Base64 4/3, `TimeZone` 19/6, `Locale.` 53/23, `System.currentTimeMillis` 65/22 (portable via a clock seam later). No `java.time` anywhere. Public functions of `SpaceCalculationUtils` take/return `Calendar` (`resolveStartDate`, `nextDateForWeekday`, `calculateRentalCost`), so the date arithmetic moves first behind string/`LocalDate`-based helpers and the `Calendar` adapters are removed when their callers (RentalBookingDialog, ManageListingScreen, …) are migrated.

### P2.3a ISO-date helper on kotlinx-datetime + first consumers — ✔ 8 Nov 2026 (Parity Gate run 42509654585: compile, all tests, R8 with kotlinx-datetime + desugaring, 280/280 identical first pass; desugaring added for minSdk 24)
- **Execute:** dependency `kotlinx-datetime 0.6.2` (stable, pure Kotlin; moves with the Kotlin bump in P3); `ui/util/IsoDate.kt` (`parse`, `addDays`, `addMonths` with month-end clamp, `todayIso`/`todayDate`, `dayAbbreviation`, `nextDay`); `SpaceCalculationUtils.bookingTerm`, `todayIso`, `bookingCoversDate`, `weekOccupancy` use it (the `Calendar`/`SimpleDateFormat` code there is gone).
- **Compare:** `IsoDateEquivalenceTest` compares `IsoDate` with the old Calendar/SimpleDateFormat code, verbatim, for every day of 2024-2031 × 8 month steps and 5 day steps (+ `EEE` names for every day, month-end clamp cases); the shared vectors (`booking-terms.json`) keep guarding `bookingTerm`; Parity Gate (compile, tests, R8 with the new library, 280 renders).
- **Known divergence, listed not hidden:** malformed dates (`2026-02-30`, `2026-13-01`) were rolled over by the lenient `SimpleDateFormat` and are now rejected (`null` ⇒ the same fallbacks as an unparseable start date). The app only stores valid ISO dates (CLAUDE.md: "`startDate` is always an ISO date").
- **Confirm:** tick after the gate.

### P2.3b UTC dates: `PriceChange` + `SaveStats` on `IsoDate` — ✔ 8 Nov 2026 (Parity Gate run 42509654585: compile, all tests, R8 with kotlinx-datetime + desugaring, 280/280 identical first pass)
- **Execute:** `IsoDate` gains UTC helpers (`todayUtcIso`, `weekdaySunday0`, `plusDays`, `firstOfNextMonth`, `monthKeyUtc` computed from `year*12+month` so no day-of-month clamp can matter); `PriceChange.todayIso/weekdayOf/nextTermStart/pad` and `SaveStats.monthKey` lose `SimpleDateFormat`, `Calendar`, `TimeZone`, `Locale`, `String.format`.
- **Compare:** `UtcDatesEquivalenceTest` (old UTC Calendar code verbatim as the reference): every day of 2024-2031 for `weekdayOf` (also with `T…Z` suffixes) and `nextTermStart` (monthly + three weekly kinds), ~85 instants × 7 month steps between 1970 and 2100 plus month boundaries to the millisecond for `monthKey`; the existing `PriceChangeTest` (mirrors `functions/src/bookings/priceChange.ts`), `SaveStatsTest` and the Parity Gate. **Confirm:** tick after the gate.
- **Locale note (listed, not hidden):** the old `SaveStats.monthKey` formatted with the device locale (`"%04d%02d".format(...)` without `Locale.US`). On a locale that prints non-ASCII digits that key could never match the server's ASCII `favoritesByMonth` keys; the new code is locale-independent (always ASCII), i.e. exactly the server's format. No effect where the old code already printed ASCII digits (all cases the tests run).

### P2.3a follow-up: core-library desugaring (found while learning P2.3c)
- **Finding:** `kotlinx-datetime` on Android wraps `java.time`, which exists natively only from API 26; the app's `minSdk` is **24** and had no desugaring, so `IsoDate` would have thrown `NoClassDefFoundError` on API 24-25 devices. The Parity Gate cannot see this (Robolectric runs at SDK 34, unit tests on a modern JVM). **Fix:** `isCoreLibraryDesugaringEnabled = true` + `coreLibraryDesugaring(desugar_jdk_libs 2.1.5)`; the R8 release step of the gate proves the build still shrinks. **Rule for later steps:** any new `java.time`-backed API (kotlinx-datetime) is only safe because desugaring is on; keep it on while `minSdk < 26`. A real check on an API 24/25 emulator belongs to the internal-testing smoke (owner/CI follow-up in P2 gate).

### Gate hardening #2 (8 Nov 2026, run 42506130370)
- First run of the P2.3 stack: compile, all 432 tests and R8 (with `kotlinx-datetime` + desugaring) passed; the render diff showed ONE file, `explore_map_ar`, differing both in the first pass (around the map-centre chip) and in the single re-render (inside the two network listing photos of the bottom strip, see the Before|After sheet): different places each time, no visual change, and the screen had been identical in every earlier green run, so a timing/fade race of the harness, not a regression. A single re-render was too weak: the gate now re-renders still-differing screens **up to 3 times** and passes only on an exact match (a deterministic regression can never match). No tolerance, no mask.

### P2.3c Billing dates: NOT ported (decision from evidence) — `PlayOfferText.regularPriceStartsAt`, `PlayPromo.endOfDayBeirut`
- **What happened:** the port to kotlinx-datetime was written and tested against the old `Calendar` code (8 time zones, 87,600 + 2,976 cases). Gate run 42507779609 failed exactly those two new tests; everything else (433 tests) passed. Reproducing both implementations on the JDK (`java.time` is what kotlinx-datetime wraps) shows a **real one-hour difference in clock-change overlaps**: `Calendar` resolves a repeated wall-clock time to the LATER (standard-time) occurrence, `java.time` to the EARLIER. `endOfDayBeirut`: 8 of 2,976 dates differ, always the Saturday before Beirut's clocks go back (e.g. `ends-20261024`: a port ends the promo an hour early); `regularPriceStartsAt`: 4 of 87,600 cases (Europe/Berlin, result in the repeated 02:xx hour).
- **Decision (no behaviour change):** revert the port. These two functions live in Android-only billing code (Play Billing types) and only become shared with the common offer model in P5, so nothing is gained now. `BillingDatesCharacterizationTest` pins the current behaviour, edge cases included (values verified on the JDK: 20261024 → 1792879199000; Berlin 2026-07-25 02:02:03 + 3 months → 2026-10-25T01:02:03.456Z), as the spec the P5 port must reproduce (resolve an overlap to the later offset explicitly).
- **Rule learned for all remaining date work (P2.3d+):** any function whose result is a *time of day* in a DST zone can differ by one hour from `Calendar` in an overlap; date-only functions (ISO strings, UTC) are safe. Equivalence tests must include overlap/gap days in zones with midnight transitions (Beirut) and must be reproduced on the JDK before porting.

### P2.3d `RentalBookingDialog` UTC date helpers → `BookingDates` on `IsoDate` — ✔ 8 Nov 2026 (Parity Gate run 42509654585: compile, all tests, R8 with kotlinx-datetime + desugaring, 280/280 identical first pass)
- **Learn:** the dialog's top block (weekday of a UTC-millis, ISO string of a UTC-millis, weekday of an ISO date, "midnight UTC tomorrow", weekly occurrences until a date) plus the `+7 days` default custom start and the duplicated "tomorrow" block in the date-picker section: all **date-only** (UTC or local calendar date, no time-of-day result), so the DST-overlap difference found in P2.3c cannot occur. Not in this step: `startDate: Calendar` / `resolveStartDate` / `calculateRentalCost` / `nextDateForWeekday` (Calendar-typed public API of `SpaceCalculationUtils`, next step).
- **Execute:** helpers moved to `ui/util/BookingDates.kt` (testable, `internal`), implemented with `IsoDate` (+ `dateFromUtcMillis`, `todayUtcDate`, `startOfDayUtcMillis`, `dateOrNull`); the dialog's private functions delegate; the duplicated tomorrow block calls the helper; default start = `IsoDate.addDays(todayIso(), 7)`.
- **Compare:** `BookingDatesEquivalenceTest` (old Calendar code verbatim as the reference): every UTC day of 2024-2031 at 00:00 / 12:00 / 23:59:59.999 for weekday and ISO string, weekday-from-ISO for every day + junk + non-padded numbers, 7 weekdays × 59 "until" dates for weekly occurrences, tomorrow, +7 days; Parity Gate (the booking dialog renders: `rental_booking*` overlays × 5 variants). **Known divergence, as in P2.3a:** a date that does not exist (`2026-02-30`) falls back ("Mon" / empty list) instead of rolling into March; the dialog only passes picker-produced dates. **Confirm:** tick after the gate.

### P2.3e `SpaceCalculationUtils` Calendar-typed API → `LocalDate` — ✔ 8 Nov 2026 (Parity Gate run 42510835185: compile, all tests incl. `StartDateEquivalenceTest`, 280/280 identical first pass)
- **Learn:** `resolveStartDate` (returned a `Calendar`), `nextDateForWeekday(from: Calendar)`, `countRecurrenceOccurrences(startDate: Calendar)`, `calculateTotalRentalPrice(startDate: Calendar)` and the `referenceMonth/Year` defaults of `buildBookableSlots` are all **date-only, local-zone** logic (midnight-local, add days/months, weekday), so the clock-change overlap difference of P2.3c cannot occur. Callers: only `RentalBookingDialog` (`startDate` + one `SimpleDateFormat` of it) and two `nextDateForWeekday(day)` calls in `SpaceDetailsScreen` (default argument).
- **Execute:** `startDate` is now a `kotlinx.datetime.LocalDate`; optional `today` / `from` parameters (default = today) make the functions testable on any day; `SpaceCalculationUtils` has no `java.util.Calendar` or `SimpleDateFormat` left; the dialog formats `startDate.toString()`.
- **Compare:** `StartDateEquivalenceTest` (old Calendar code verbatim as the reference, "now" fixed at 15:30 local on each day): every day of 2024-2031 × 3 device zones (UTC, Beirut with its midnight clock-change gap, New York) for all four start-date presets + six custom inputs (incl. leap day, non-padded, junk, empty), `nextDateForWeekday` × 10 weekday inputs, weekly occurrence counts for every 3rd start day × 5 weekdays × 6 term lengths; Parity Gate (booking dialog renders, space details). **Known divergence (same as P2.3a/d):** a custom date that does not exist (`2026-02-30`) falls back to tomorrow instead of rolling into March; the dialog only passes picker-produced dates. **Confirm:** tick after the gate.

### P2.3f Manage page, strategy editors, My Bookings: date-only logic on `IsoDate` — ✔ 8 Nov 2026 (Parity Gate run 42512940110: compile, all tests, 280/280 identical first pass)
- **Learn (remaining `Calendar` users classified):** (a) *date-only / wall-clock* → port now; (b) *wall-clock → instant* (`ManageListingScreen` start of this/last month millis, `OwnerAnalyticsScreen` month starts) → separate step with gap/overlap-tested conversion (the P2.3c lesson); (c) *locale-aware names/digits* (`"EEE d MMM"` in the app language, `HH:mm` with `Locale.getDefault()`) → a formatter seam (P2.5/P3), isolated now in `ui/util/DateLabels.kt`; (d) **admin code** (`DrawerDialogsHandler` audit dialog, `DateRangePickerRow`, `AdminAnalyticsScreen`, admin tabs) → **not touched** (owner rule: Android admin stays as is until the web console passes ADMIN_PARITY 70/70).
- **Execute:** Manage page: current month/year, the 7 upcoming days (ISO + English weekday via `IsoDate`, label via `DateLabels.dayLabel`), and its private copy of `bookingCoversDate` now delegates to `SpaceCalculationUtils.bookingCoversDate` (identical rule, was duplicated); `RentalStrategyEditors`: current month/year; My Bookings: the "has started" rule is `BookingDates.hasStarted(startDate)` (testable).
- **Compare:** `ManageDatesEquivalenceTest` (old code verbatim as the reference): day labels for every day of 2024-2031 × English/Arabic × UTC/Beirut/New York; `hasStarted` for starts −3..+3 days around every day × 3 zones + time suffixes + non-dates; `bookingCoversDate` for every 5th start day × 5 term lengths × 13 probe dates + legacy/junk starts; Parity Gate (manage listing, my bookings, strategy editor renders). **Known divergence (as before):** non-existent dates (Feb 30) no longer roll into the next month. **Confirm:** tick after the gate.

### P2.3g Month boundaries (wall-clock → instant) without Calendar: `MonthBoundaries` + `IsoDate.localMillis` — ✔ 8 Nov 2026 (Parity Gate run 42512940110: compile, all tests, 280/280 identical first pass; equivalence test over all 604 JDK zones; first run failed to compile on a missing `offsetAt` import, fixed)
- **Learn:** `ManageListingScreen` (start of this / last month) and `OwnerAnalyticsScreen` (current month start, same day last month, last month start) turn a local date into an **instant**: the class where `Calendar` and `java.time` can differ (P2.3c). Measured on the JDK before writing Kotlin: local midnight of every date 2024-2032 in all 604 zones = 1,985,952 comparisons, **27 differences, all in Cuba/America/Havana and Atlantic/Azores** (a repeated midnight: `Calendar` takes the LATER occurrence, `java.time` the earlier); the full old chains over 11.9 million (zone, instant) pairs additionally showed that the old "1st of last month" **inherits the time of day of "the same day last month"** (01:00 when that midnight fell into a clock-change gap: Cairo/Egypt, Havana/Cuba, Santiago/Chile, Beirut, Azores).
- **Execute:** `IsoDate.localMillis(dateTime, zone)` resolves a wall-clock time like Calendar (gap ⇒ forward by the gap; repeated time ⇒ later occurrence); `MonthBoundaries.manage/analytics` reproduce the old chains including the inherited time of day; both screens use it, no `Calendar` left in them. The algorithm was first validated in Java on `java.time` (the same semantics as kotlinx-datetime): **0 differences in 11,884,304 comparisons over all 604 zones**.
- **Compare:** `MonthBoundariesEquivalenceTest` repeats that in CI (old Calendar chains verbatim; every JDK zone × instants every ~29 h over 2025-2027, hourly scans in the clock-change-at-midnight zones, local midnight of every date 2024-2032 in 8 zones, Havana 2026-11-01 pinned to the later midnight 05:00Z); Parity Gate (manage listing + owner analytics renders). **No behaviour difference to list.** **Confirm:** tick after the gate.

### P2.3h `UUID.randomUUID()` → `Ids.uuid()` (kotlin.uuid) — ✔ 8 Nov 2026 (Parity Gate run 42514110593: compile, all tests incl. `IdsTest`, 280/280 identical; the one first-pass difference, `explore_list_light`, matched on re-render 1: photo race)
- **Learn:** 22 uses in non-admin code, all `UUID.randomUUID().toString()` (sometimes `.take(n).uppercase()` / `.replace("-", "")`): the value is random, so only its **form** matters (canonical lowercase version-4, secure random source). **Left on purpose:** admin code (`AdminViewModel`, owner rule), `PlayIntegrityManager` (Android-specific, security nonce), `ProHostMessagingService` (Android service).
- **Execute:** `com.example.util.Ids.uuid()` (the single opt-in site for experimental `kotlin.uuid.Uuid`); `DataModels` (10 defaults), `ProHostRepository`, `BookingsRepository`, `CreateListingDialog`, `SubdivisionForm` use it; unused `java.util.UUID` imports removed.
- **Compare:** `IdsTest`: 2,000 values match the v4 regex and `java.util.UUID.fromString(...).version() == 4`, derived ids keep their shape (`SUB-XXXXXX`, `REQ-` + 10 hex), 100,000 values are unique; Parity Gate (compile of the data models + renders). **Confirm:** tick after the gate.

### P2.3i `String.format` in non-admin code: fixed-format US numbers behind `NumberFormats`, hex byte pure Kotlin — ✔ 8 Nov 2026 (Parity Gate run 42515515888: compile, all tests, 280/280 identical first pass). **P2.3 is complete** for non-admin code (open: device-locale format sites, listed above)
- **Learn (classification of the 13 relevant uses):** (a) **fixed US format** (`Locale.US`): `ChangePriceSheet.formatUsd`, `AttendeePricing.formatUsd`, Manage page "vs last month", Owner Analytics accepted value and average group; (b) **device-locale** format: Manage page "this month's yield" (`"%,.0f".format(x)`), availability sheet total (`String.format("%.2f", x)`), `SpaceCalculationUtils.hourLabel` and `RentalStrategyEditors` hour (`%02d`); (c) **hex**: `AnalyticsTracker.transactionId`. Payment calendar uses `NumberFormat.getCurrencyInstance(Locale.US)` (Android-only calendar feature, left).
- **Finding that shapes the design:** Java's `%.Nf` rounds half up on the *shortest decimal digits* of the double (`String.format("%.2f", 1.005)` is `1.01` on OpenJDK; a naive `(x*100).roundToLong()/100` gives different results for values like 1.115), and Android's own `Formatter` implementation is not guaranteed to round identically to the OpenJDK one the unit tests run on. So "equal to `String.format` on the JVM" would not prove "equal to what Android users see". **Decision:** Android keeps its own formatter, unchanged, behind a seam; no re-implementation now.
- **Execute:** `com.example.util.NumberFormats` (`usdAuto`, `usdWhole`, `plainAmount`, `oneDecimal`: the same `String.format(Locale.US, …)` calls as before) is the seam that becomes `expect`/`actual` in P3 (iOS actual: round half up on the shortest decimal digits, validated against the JDK rule then); `Hex.of(byte)` replaces `"%02x".format(byte)` (locale-independent). 6 call sites switched.
- **Compare:** `NumberFormatsTest` pins known (non-boundary) outputs and proves `Hex.of` equals `"%02x".format` for all 256 byte values; Parity Gate (change-price sheet, manage page, owner analytics, attendee pricing renders). **No behaviour change.**
- **Open observation, not changed (owner decision later):** the device-locale sites (b) print digits and separators of the person's language, e.g. Arabic-Indic digits where the platform does that; `hourLabel` builds slot-time strings with that format, whereas `PriceChange.pad` (also slot times) is explicitly `Locale.US`. If a device ever formatted `%02d` with non-Latin digits the two would disagree; this is the current behaviour and I have not verified what Android prints for Arabic locales. Candidate for a Robolectric check in the Arabic variant before anything is touched.

## P2.4 Picked files without `Uri` / `ContentResolver` in view models and shared code — in sub-steps
Learn (non-admin): 24 files touch `Uri`/`ContentResolver`; the core flow is picker (`DocumentPickerField`, `PickVisualMedia`/`GetContent`/`TakePicture` → `Uri`) → `FileUtils.guessFileExtension` / `FirebaseStorageService.upload*(Uri)` (platform gateway, P5) → `ProHostViewModel.updateProfilePhoto` / `acceptBookingRequest`, plus direct UI calls to the storage service (`ListingVerificationDialog`, `SpecialistProfileScreen`), registration (`AuthViewModel`, `SessionFinisher`), listing photos (`CreateListingDialog`, `SubdivisionForm`) and the WhatsApp inquiry intent in the view model (P2.5).

### P2.4a `PickedFile` + `FileAccess` seam; `updateProfilePhoto` / `acceptBookingRequest` lose `Context`/`Uri` — ✔ 8 Nov 2026 (Parity Gate run 42521527057: compile, all tests, R8, 280/280 identical first pass)
- **Execute:** `PickedFile(handle: String)` (Android: the URI string) and `FileAccess.extension(file, fallback)` in `util/PickedFile.kt`; `util/AndroidFiles.kt` has `Uri.toPickedFile()`, `PickedFile.toUri()` and `AndroidFileAccess`, which **delegates to the existing `guessFileExtension`** (one implementation, so no behaviour change by construction); registered in `ProHostApplication`. `FirebaseStorageService` gains `PickedFile` overloads of `uploadProfilePicture` / `uploadBookingAgreement` that call the unchanged `Uri` versions (the profile photo upload used `context.applicationContext`, which is the same object as the service's default `FirebaseApp` application context). `ProHostViewModel.updateProfilePhoto(file)` and `acceptBookingRequest(requestId, agreement)` no longer take a `Context` or a `Uri`; `RequirementsSheet` and `OwnerIncomingRequestsView` wrap the picked URI.
- **Compare:** `PickedFileAccessTest` (Robolectric, a fake content provider that reports MIME types): `AndroidFileAccess.extension` equals the old `guessFileExtension` for 11 handles × 3 fallbacks (provider types, file names, no extension, empty, `file://`, `https://`), known cases pinned, and a URI survives the `PickedFile` round trip; Parity Gate (compile + renders). **No behaviour change.** **Confirm:** tick after the gate.

### P2.4b-1 Listing photos, picker state and verification upload on `PickedFile` — ✔ 8 Nov 2026 (Parity Gate run 42521527057: compile, all tests, R8, 280/280 identical first pass)
- **Execute:** `FileAccess` gains `readBytes` and `sizeBytes` (Android: the same `runCatching { openInputStream(...).readBytes() }` and `OpenableColumns.SIZE` query that the dialogs ran inline, still on the IO dispatcher); `CreateListingDialog` (cover photo: 15 MB check + bytes) and `SubdivisionForm` (division photos) call them; `DocumentPickerState.uri: Uri?` is now `file: PickedFile?` (the platform picker converts at the boundary; the saved-state format is unchanged: the saved string is the handle = the URI string); `OwnerIncomingRequestsView` and `ListingVerificationDialog` use `state.file`; `FirebaseStorageService.uploadListingVerificationDocument` has a `PickedFile` overload.
- **Compare:** `PickedFileAccessTest` (+2: registered bytes are read, malformed handle ⇒ null, unknown size ⇒ null) and the earlier equivalence test; Parity Gate (compile of all touched screens + renders). **No behaviour change.** Next (b-2): registration photo (`AuthViewModel`/`SessionFinisher`/`LoginAuthScreen`/`ProfilePicturePickerField`) and the profile-screen photo upload. **Confirm:** tick after the gate.

### P2.4b-2 Registration photo and profile-screen photo upload on `PickedFile` — ✔ 8 Nov 2026 (Parity Gate run 42521527057: compile, all tests, R8, 280/280 identical first pass). **P2.4 complete**: view models and shared logic no longer touch `Uri`/`ContentResolver`; only the Android picker widgets, camera capture and the storage gateway do (P2.5 / P5)
- **Execute:** `AuthViewModel.RegistrationInput.profilePictureUri: Uri?` → `profilePicture: PickedFile?`; `SessionFinisher.uploadProfilePicture(file: PickedFile)` (its implementation calls the storage `PickedFile` overload); `LoginAuthScreen` keeps its Android picker state (`rememberSaveable` `Uri`, Parcelable) and converts at the boundary (`regProfilePicUri?.toPickedFile()`); `SpecialistProfileScreen` converts its pending picture the same way before the storage call; `AuthViewModelTest`'s fake finisher and input follow. `AuthViewModel` and `SessionFinisher` no longer import `android.net.Uri`.
- **Compare:** the existing `AuthViewModelTest` (registration routing, photo missing/uploaded paths) is unchanged except for the type; Parity Gate (login, registration and profile renders). **No behaviour change.** The Android picker widgets (`ProfilePicturePickerField`, `DocumentPickerField` internals, camera capture via `FileProvider`) stay Android UI: they become the `MediaPicker` seam in P2.5. **Confirm:** tick after the gate.

## P2.5 Remaining Android seams in the UI layer — in sub-steps
### P2.5a WhatsApp inquiry to a host and booking submission through `PlatformActions` — ✔ 8 Nov 2026 (Parity Gate run 42523465206: compile, all tests, R8, 280/280 identical (the one first-pass difference, explore_list_light, matched on re-render 1: photo race; Arabic/RTL renders identical))
- **Tests first (gate run 42521527057 green against the unchanged code):** `PlatformIntentsTest` +2: a space with a host number opens `https://wa.me/<number>?text=…` with `*Space:* <title>` and the listing code in the message; no number starts nothing.
- **Execute:** `launchWhatsAppInquiry` builds the same URL and calls `PlatformActions.require().openUrl(url)` (inside the same try/catch, so a failure still shows the "showing copied message" fallback); it and `submitBookingRequest` lose their `Context` parameter; the 6 UI callers and the booking dialog's two named arguments follow; the view model no longer imports `Intent` or `Uri`. **Assertions of the new tests are unchanged**; only the arrangement helper changed.
- **Compare:** the two new tests + Parity Gate (space details, favorites, my bookings, discovery, booking dialog renders). **No behaviour change.** **Confirm:** tick after the gate.

#### P2.5 plan (from a survey of the UI layer, non-admin)
`LocalContext` in 35 files; the UI calls `context.getString` 34×, `context.startActivity` 11× (legal document, privacy link, app settings ×2, calendar insert, support contact, plan link, availability), clipboard 2×, `findActivity` 2× (Google sign-in, owner hub), `packageName` 3×, a few resolver calls (picker widgets), 16 `rememberLauncherForActivityResult` (pickers, permissions). Order: **b** `context.getString` → `uiText` (below); **c** `startActivity` / clipboard through `PlatformActions` (+ `openAppSettings`, `addToCalendar`, legal document opening); **d** pickers + camera as a `MediaPicker` seam; **e** permissions + location (`rememberLocationAccess`), **f** map views, **g** sounds/haptics.

### P2.5b UI `context.getString` → `uiText` (34 calls, 12 files) — ✔ 8 Nov 2026 (Parity Gate run 42523465206: compile, all tests, R8, 280/280 identical (the one first-pass difference, explore_list_light, matched on re-render 1: photo race; Arabic/RTL renders identical))
- **Why equal:** `uiText` reads the Application's `Resources`, `LocalContext` is `MainActivity` (a `ComponentActivity` wrapped only for the font-scale cap); the strings do not depend on font scale, density or night mode (no `values-night` strings) and both follow the same app language. Proven for the view models in P2.2c (`UiTextParityTest`); here the **Arabic and RTL renders of the golden set** check it pixel by pixel wherever a screen renders such text.
- **Compare:** Parity Gate (compile + 280 renders incl. ar/rtl). **No behaviour change.** **Confirm:** tick after the gate.

### P2.5c-1 `startActivity` / clipboard sites through `PlatformActions` — ✔ 8 Nov 2026 (Parity Gate run 42525502899: compile, all tests, R8, 280/280 identical first pass)
- **Execute:** `PlatformActions` gains `openUrl(url, newTask)`, `sendMail(mailtoUri)` (ACTION_SENDTO), `openAppSettings()` and `openAppLanguageSettings()` (API 33+: per-app locale screen with the package, else device locale screen); the Android implementation builds exactly the intents the call sites built. Switched: legal admin-PDF link, consent dialog privacy link (**`FLAG_ACTIVITY_NEW_TASK` kept** via `newTask = true`), My Bookings agreement link, availability-sheet WhatsApp link (still inside its try/catch fallback), permission settings (new task), app-language row, support email (`launchSupportEmail(user, role)` loses `Context`; 2 callers), promo-code copy in Owner Subscriptions and in `BillingController.launchPromoCheckout`. 10 sites; `PermissionPrompts`, `SupportContact` no longer use `startActivity`.
- **Compare:** `AndroidPlatformActionsTest` (Robolectric): for each method the started intent `filterEquals` the old call site's intent and has the same flags; API 34 vs API 30 language settings; without an attached Activity the application context is used with NEW_TASK; Parity Gate (compile of 9 files + renders). **No behaviour change.**
- **Left for c-2:** `PaymentCalendar` (calendar insert chooser) and the legal PDF generation/opening (`LegalPdfGenerator`, FileProvider): platform document APIs, own seam. **Confirm:** tick after the gate.

### P2.5c-2 Payment calendar insert through `PlatformActions.addCalendarEvent` — ✔ 8 Nov 2026 (Parity Gate run 42525502899: compile, all tests, R8, 280/280 identical first pass)
- **Execute:** `PlatformActions.addCalendarEvent(chooserTitle, title, description, allDayStart, allDayEnd, rrule?)` (Android: the same `ACTION_INSERT` intent with the same extras inside the same chooser; the old `if (context !is Activity) chooser.addFlags(NEW_TASK)` is now the seam's general rule: NEW_TASK only when no Activity is attached); `PaymentCalendar.addPaymentReminders(booking, ref)` keeps its schedule and description logic and loses `Context`; the caller in My Bookings follows.
- **Compare:** `AndroidPlatformActionsTest` (+2): the started chooser's inner intent `filterEquals` the old intent and every extra is equal (title, description, all-day, begin/end, availability, alarm, RRULE), no NEW_TASK from an Activity, no RRULE when null; `PaymentCalendarIntentTest`: a 3-month FULL_MONTH lease starts at UTC midnight of the start date (2026-10-15T00:00Z = 1792022400000 verified independently) with `FREQ=MONTHLY;COUNT=3`, a single payment has no rule, no start date starts nothing; Parity Gate. **No behaviour change.** Left for c-3: legal PDF generation/opening (`LegalPdfGenerator`: `PdfDocument` + `FileProvider`). **Confirm:** tick after the gate.

### P2.5c-3 Legal PDF generation and opening behind `LegalPdfs` + `PlatformActions.openFile` — ✔ 8 Nov 2026 (Parity Gate run 42526620601: compile, all tests, R8, 280/280 identical; first-pass difference explore_list_light matched on re-render 1: photo race). **P2.5c complete**
- **Execute:** `LegalPdfs.generate(document): PickedFile?` (interface in `legal/`; `AndroidLegalPdfs` wraps the **unchanged** `LegalPdfGenerator.generate`, registered in `ProHostApplication`; iOS will use its own PDF renderer); `PlatformActions.openFile(file, mimeType)` builds exactly the old `buildOpenIntent` (FileProvider URI `${packageName}.fileprovider`, `ACTION_VIEW`, `application/pdf`, `FLAG_ACTIVITY_NEW_TASK | FLAG_GRANT_READ_URI_PERMISSION`); `LegalDocumentDialog` uses both and no longer touches the generator or `startActivity`; `LegalPdfGenerator.buildOpenIntent` is removed (replaced by the seam).
- **Compare:** `AndroidPlatformActionsTest` (+1): the started intent `filterEquals` the old `buildOpenIntent` result for a file in the app's `documents/` directory, same flags, authority `<package>.fileprovider`; the PDF drawing itself is untouched code; Parity Gate (legal dialog renders). **No behaviour change.** Remaining `startActivity` in non-admin UI after this: none except the picker/camera widgets (P2.5d). **Confirm:** tick after the gate.

### P2.5d Pickers and camera as composable functions returning `PickedFile` (`MediaPickers.kt`) — ✔ 8 Nov 2026 (Parity Gate run 42529021729: compile, all tests incl. picker tests, R8, 280/280 identical first pass)
- **Learn (16 launchers, classified):** media/document pickers → this step (single image `GetContent`, photo picker `PickVisualMedia`, multiple images, document `GetContent("application/pdf,image/*")` with display name, camera `TakePicture` into a `FileProvider` temp file, profile picture picker); the save-a-file launcher `rememberFileExportLauncher` is already seam-shaped (`(fileName, content) -> Unit`, no `Uri` leaks) and stays; the phone-number hint, permission/location launchers and the map screens are P2.5e/f.
- **Execute:** `ui/components/MediaPickers.kt`: `rememberImagePicker`, `rememberVisualMediaImagePicker`, `rememberImagesPicker`, `rememberDocumentPicker`, `rememberCameraCapture`: each returns an "open it" function, hands the result back as `PickedFile`, calls nothing on cancel / empty selection, uses the same system contracts, MIME filters and the same "no camera app" message as before; it becomes the `expect`/`actual` `MediaPicker` seam in P3 (iOS: PHPicker, document picker, camera). Switched: `RequirementsSheet`, `CreateListingDialog` (cover photo), `SubdivisionForm` (division photos), `DocumentPickerField` (document + camera + profile picture picker; its parameter is now `pictureFile: PickedFile?`), `LoginAuthScreen` (registration photo state is a `PickedFile` with `PickedFileSaver`), `SpecialistProfileScreen`. No screen holds an `ActivityResultLauncher` or a `Uri` for these any more (Google's own `profilePictureUri` credential field is converted at the boundary).
- **Compare:** `MediaPickersTest` (Robolectric + compose test rule + a fake `ActivityResultRegistry`): MIME filters (`image/*`, `application/pdf,image/*`), photo picker asks for `ImageOnly`, results arrive as `PickedFile` in order, cancel and empty selection call nothing, document name falls back to the last path segment, camera target is a `<package>.fileprovider` URI and only success reports; Parity Gate (document picker field in the verification dialog, requirements sheet, create listing, registration renders). **No behaviour change.** **Confirm:** tick after the gate.

### P2.5e Reading the device position behind `LocationProvider` (`util/LocationProvider.kt`) — ✔ 8 Nov 2026 (Parity Gate run 42531590069: compile, all tests incl. LocateTest/MapModelsTest/GeocodingTest/SoundPlayerTest, R8, 280/280 identical; the one first-pass difference, explore_list_light, matched on re-render 1: photo race)
- **Learn:** three direct users of Google's fused location client: `ListingLocationMapPicker` (fresh high-accuracy fix, no fallback; failure → "GPS signal unavailable"), `LebanonMapCanvas` (fresh fix, else last known, else "cannot determine location"; failure → "GPS signal unavailable"; a failed last-known read is silent), `PhoneCountryDetector` (last known only, any failure → null). Permission asking and "turn location on" stay in `rememberLocationAccess` (Android implementation of a permission seam, P2.5e-2 with the iOS design); the phone-number hint stays Android-only.
- **Execute:** `GeoPoint` (common), `LocationProvider` (`hasPermission`, `currentLocation`, `lastLocation`; Android implementation `AndroidLocationProvider`, registered in `ProHostApplication`), and `locate(provider, fallbackToLast, onFreshFixDone)` returning `LocateResult` (Found / NoFix / Unavailable / Silent): the decision both screens implemented inline. The screens map each outcome to what they always did (same zoom 15 / 14, same two messages, same spinner timing via `onFreshFixDone`). The fresh fix now also cancels its token when the screen leaves (no visible effect).
- **Compare:** `LocateTest` (decision table: fresh fix wins and the last known is not read; fallback on/off; nothing known; failed fresh fix = Unavailable with or without fallback; failed fallback = Silent; cancellation never swallowed; spinner callback order); Parity Gate (map and Explore renders). **No behaviour change.** Left for P2.5f: `LatLng`/`CameraUpdate`/`GoogleMap` (map view seam) and `Geocoder` (reverse/forward geocoding seam).

### P2.5f Maps and geocoding without Android types in logic and state — in sub-steps
#### P2.5f-1 Camera and pin as platform-neutral models — ✔ 8 Nov 2026 (Parity Gate run 42531590069: compile, all tests incl. LocateTest/MapModelsTest/GeocodingTest/SoundPlayerTest, R8, 280/280 identical; the one first-pass difference, explore_list_light, matched on re-render 1: photo race)
- **Execute:** `MapCamera(target: GeoPoint, zoom, tilt, bearing)` replaces Google's `CameraPosition` in `DiscoveryViewModel`/`DiscoveryScreen` (Explore remembers the camera across a visit to a listing); the wizard's pin (`pickedLatLng`) is a `GeoPoint` saved with `GeoPointSaver` (latitude, longitude) instead of a Parcelable `LatLng`. Conversions live only at the Android map boundary (`ui/components/MapConversions.kt`).
- **Compare:** `MapModelsTest` (LatLng⇄GeoPoint exact; camera keeps target/zoom/tilt/bearing and equals `fromLatLngZoom` for the default; saver round-trips a pin, no pin and garbage). Parity Gate (Explore map/list, wizard renders). **No behaviour change.**
#### P2.5f-2 Geocoding behind `Geocoding` (`util/Geocoding.kt`) — ✔ 8 Nov 2026 (Parity Gate run 42531590069: compile, all tests incl. LocateTest/MapModelsTest/GeocodingTest/SoundPlayerTest, R8, 280/280 identical; the one first-pass difference, explore_list_light, matched on re-render 1: photo race)
- **Learn:** `android.location.Geocoder` is used by the listing map picker (reverse in the app's language, then English; forward for a typed address), the wizard's fallback pin from a typed address, and `PhoneCountryDetector` (reverse for the country code / country name).
- **Execute:** `PlaceHit` (neutral match), `Geocoding` (`reverse`, `forward`, `englishCountryName`; Android implementation `AndroidGeocoding` on the same legacy blocking calls, on the IO dispatcher, every failure = no match), `ResolvedAddress` moved to common, and the mapping rules (`toResolvedAddress`, `resolvePin`, `resolveTypedAddress`) as pure code over `PlaceHit`. Locales travel as BCP-47 tags (the app language is read where it always was, from the screen's resources).
- **Compare:** `GeocodingTest`: the old mapping copied verbatim over `android.location.Address` gives the identical `ResolvedAddress` for all 49 local×English combinations (Arabic, bare, blank parts, no/unknown country code); lookup order (English app: one lookup; Arabic app: Arabic then English, falling back to the local match; typed address: English forward lookup then the pin path). Parity Gate. **No behaviour change.** One edge, same as before in practice: a locale is rebuilt from its language tag (`ar-LB` stays `ar-LB`; Geocoder only reads language and country). Left for P2.5f-3: the `GoogleMap` view itself (`LebanonMapCanvas`, `ListingLocationMapPicker`) as a `MapView` seam.

### P2.5g Sounds and the confirm haptic behind seams — ✔ 8 Nov 2026 (Parity Gate run 42531590069: compile, all tests incl. LocateTest/MapModelsTest/GeocodingTest/SoundPlayerTest, R8, 280/280 identical; the one first-pass difference, explore_list_light, matched on re-render 1: photo race)
- **Learn:** four branded sounds (listing published, new booking request, booking accepted/rejected, purchase success) were played by three screens, each with its own copy of the `MediaPlayer` code (notification usage, sonification, released on completion, failures only logged). Haptics: five uses of Compose's `LocalHapticFeedback` (already common) and one Android-only CONFIRM/CONTEXT_CLICK tick on "Request sent".
- **Execute:** `AppSound` + `SoundPlayer` (`util/SoundPlayer.kt`; Android `AndroidSoundPlayer` keeps the exact attributes, completion release and log tag; registered in `ProHostApplication`); the three screens call `SoundPlayer.require().play(...)` at the same trigger points (the "when" logic is untouched). The CONFIRM tick is `rememberConfirmHaptic()` (`ui/util/Haptics.kt`). iOS later: `AVAudioPlayer` and `UIImpactFeedbackGenerator`.
- **Compare:** `SoundPlayerTest` (each sound → the raw file it always played, all distinct; playing never throws); Parity Gate (these screens' renders: no sound or haptic is visible). **No behaviour change.** That ends the Android-type removal inside UI logic except the `GoogleMap` view itself (P2.5f-3) and the Android permission/location-settings dialogs, which stay the Android implementation of the permission seam.

#### P2.5f-3 The `GoogleMap` view itself — deferred to P6-W2 (planned there in MASTER_PLAN)
Nothing in logic or state refers to Google Maps types any more (camera, pin, bounds helpers aside, see below); what remains is the composable that draws the map (`LebanonMapCanvas`, `ListingLocationMapPicker`: `GoogleMap`, markers with drawn bitmaps, clusters, `LatLngBounds` for "Search this area"). Turning that into a `MapView` seam is a UI port with a per-platform actual (Android Maps Compose, iOS Google Maps SDK in `UIKitView`, the P0 spike's open item), so it belongs with the Explore wave (P6-W2) where its parity is checked against the golden map renders and on a device, not here. Until then it stays Android-only code in `ui/components`, moving to `androidMain` in P3.

### P2 phase end
**P2.1–P2.5 complete (8 Nov 2026).** Integration audit: `docs/migration/audits/P2.md` (no drift; one pre-existing gap F1 carried to P1.4; the month-end clamp on the server waits for merge to `main`). Next: P3 (Gradle module split on Kotlin 2.3.20 / CMP 1.12.2 / AGP 9.4.1).

## P3 Gradle and toolchain — in sub-steps
- **P3.1 Kotlin 2.2.10 → 2.3.20 in place — ✔ 8 Nov 2026** (shared gate with P3.2: Parity Gate run 42533531524, 280/280 identical first pass).
- **P3.2a App on AGP's built-in Kotlin and the new DSL — ✔ 8 Nov 2026** (same run): removed `org.jetbrains.kotlin.android`, `android.builtInKotlin=false`, `android.newDsl=false`. First attempt (run 42533303203) failed because the **Roborazzi Gradle plugin 1.40.0 needs the old DSL** (`TestedExtension`).
- **P3.2b Roborazzi plugin dropped — ✔ 8 Nov 2026:** the library stays; record mode is `-Proborazzi.test.record=true` on `:app:testDebugUnitTest` (output unchanged: `build/design-shots`); workflows `parity-gate.yml` and `design-screenshots.yml` updated. Owner queue D10.
- **P3.3 `:shared` Kotlin Multiplatform module — ✔ 8 Nov 2026** (Parity Gate run 42534700749, 280/280 identical first pass): android library (`com.android.kotlin.multiplatform.library`) + iOS targets (compiled on macOS runners only); first four pure files moved with their packages unchanged (`AnalyticsEvents`, `PendingPromoCode`, `ListingDeepLink`, `PasswordRules`). The application module stays `:app` (owner queue D11).
- **P3.4a Compose Multiplatform 1.12.2 for the app — ✔ 9 Nov 2026 (Parity Gate run 42584584467: compile, all tests, R8, 280/280 compared with golden-v1047 on the first pass, with the documented masks and tolerances below; see "P3.4 result"):** the app's own `androidx.compose.*` dependencies and the BOM (2025.02) are replaced by `:shared`'s `api(compose.runtime/foundation/material3/ui)` + `material-icons-extended 1.7.3`; Android Compose test/tooling artifacts pinned to 1.12.1. No source change, so the 280-render diff measures the Material 3 / Compose drift (1.7 → 1.12) on its own. Anything that differs is fixed in tokens/components, never accepted silently.

### Backlog added (9 Nov 2026, owner request while the parity gate runs)
`docs/migration/BACKLOG_BACKEND_COST.md`: quick wins Q1-Q8 (CDN cache for public pages, Firestore TTL, adaptive Instagram pollers, `maxInstances`, budgets and billing export, prompt caching, CI cost guard, log hygiene), Firestore efficiency (data bundles, incremental sync, index exemptions, rules audit), images and CDN, functions hygiene, integrations, deep links and deferred links, security and operations, a scaling ladder; new phase **P11 Backend efficiency**. Owner decisions D13-D18 and manual jobs M6-M9 are in `OWNER_QUEUE.md`.


### P3.4 result — Compose 1.7 / Material 3 1.3 → Compose Multiplatform 1.12.2 / Material 3 1.4, ✔ 9 Nov 2026
The upgrade changed how the app draws; the first gate after it differed in 191 of 280 renders. Causes found by reading both Material versions' sources in CI and fixed in the app (so the app looks as before), not by loosening the diff:
| Cause (Material 3 1.3 → 1.4) | Fix in the app |
|---|---|
| Outlined text field with a label: top padding from the theme's body-small line height (18 sp) instead of the 8 sp token → every labelled field 1 dp lower | `InputField` takes the difference back out with the same rounding (`outlinedLabelTopPaddingFix`) |
| Outlined button label/outline default colours (`primary`/`outline` → `onSurfaceVariant`/`outlineVariant`) | `OutlinedButton` wrapper (`ui/components/ProHostButtons.kt`) with the old colours; call sites import it |
| Filled button disabled colours (12 % container, `onSurface` label → 10 %, `onSurfaceVariant`) | `Button` wrapper + `ProHostButtonDefaults.buttonColors` with the old disabled colours |
| Filter / assist / input chip unselected outline (`outline` → `outlineVariant`) | `FilterChip`, `AssistChip`, `InputChip` wrappers with the old outline |
Rule for new code: **do not import `androidx.compose.material3.{Button,OutlinedButton,FilterChip,AssistChip,InputChip}` directly in non-admin UI; use the ones in `com.example.ui.components`** (explicit import where the file is outside that package, otherwise the star imports are ambiguous). The Android admin screens keep Material's new defaults (admin code is untouched until the web console passes ADMIN_PARITY; they are not in the golden).
What the gate still tolerates, each recorded and listed for the owner (OWNER_QUEUE D13):
- `docs/migration/overlay-dim.json`: ≤ 16 levels per channel on 22 overlay screens (the dim behind sheets/dialogs is 4-6 % lighter under Compose 1.12 in Robolectric; nothing moves).
- `docs/migration/golden-masks.json`: Google Maps stub text (listing wizard 1, edit listing, explore map), explore map card photos, splash spinner phase, the 0 % progress bar's end dot, the renewal date on premium plans (moves with the day), and the clipped edges of two scrolled sheets.
- `docs/migration/scroll-offset.json`: four scrolled sheets (edit booking / re-book, small and Arabic) sit 4 px lower / 1 px higher because the test framework's scroll-to-node aligns differently; the region must match exactly after shifting (unit-tested in `test_diff_shots.py`).
Harness changes that came with it (test infrastructure only): `-PdesignShard=i/n` runs the renders as six parallel jobs (the gate is now `build` + 6 `render` shards + `diff`); `DesignScreenshotTest` writes `_last_<shard>.txt`, restores the automatic clock after each render and has optional `DESIGN_EXTRA_SETTLE_MS`; the Roborazzi Gradle plugin is replaced by `-Proborazzi.test.record=true`; Gradle steps retry on transient download errors and the jobs save the Gradle cache. A manual-clock "golden-v2" was tried and dropped (the manual clock does not render sheet windows); `golden-v2.yml` stays only as a record of the experiment and can be deleted.
To do at the P4 re-baseline: freeze the clock and preload images in the harness, recapture the golden once, and delete the date/photo/spinner masks.

### P4.1 Theme tokens in `:shared` — ✔ 9 Nov 2026 (Parity Gate run 42587092971: compile, tests, R8, 280/280 identical)
`Color`, `Elevation`, `Radius`, `Shape`, `Spacing`, `ProHostColors` moved to `shared/src/commonMain` (packages unchanged; the two palettes became public because they now cross a module boundary). What is left in `:app` depends on Android resources (`R.string`, fonts, drawables), `Context`/Firebase, Coil 2 or the other not-yet-ported seams; the next shared candidates are the pure components (`ChoiceCard`, `ResizableBottomSheet`, `AutofillHints`, `ProHostButtons`), then **string resources → Compose resources** (1,225 strings + plurals in en/ar, the gate for almost everything else).

### P4.2 Pure components in `:shared` — ✔ 9 Nov 2026 (Parity Gate run 42589110694: 280/280 identical)
`ChoiceCard`, `AutofillHints` and the Material wrappers (`ProHostButtons.kt`) moved. `ResizableBottomSheet` stayed (depends on `ProHostBottomSheet` in `ProHostBrandComponents.kt`); `SelectField` stays until `InputField` moves.

### P4.3a Compose resources generated from the Android strings — ✔ 9 Nov 2026 (Parity Gate run 42590095761: compile, tests, R8, 280/280 identical)
`scripts/i18n/to_compose_resources.py` writes `shared/src/commonMain/composeResources/values{,-ar}/strings.xml` (1,225 strings + 10 plurals; Arabic 1,224 as on Android) with `--check` in the gate. Not used by screens yet; the Android XML stays the source of truth until a screen moves into `:shared`, and **the strings of each screen switch to `Res.string` when that screen moves** (a mass switch of 1,327 references is not needed up front). Known points for that switch: Compose resources read `Locale.getDefault()` (the harness sets the Arabic locale on the activity's `Resources` only → set `Locale.setDefault` for the `ar` renders; on a device per-app language already sets it); `ResourceEnvironment`'s constructor is internal, so `UiText`'s English lookup (analytics keys) keeps using Android resources for now; `uiText(...)` outside composition needs a blocking `getString` with a cache; manifest and notification strings stay Android resources.

### P11.1 (first item) Mail documents get `expireAt` — ✔ 9 Nov 2026 (functions: 257/257 tests pass locally; deploys on merge to `main`)
`sendEmail` now writes `expireAt` = queued + 30 days (`MAIL_RETENTION_DAYS`, owner queue D16) so a Firestore TTL policy on `mail.expireAt` can delete delivered mail (recipient addresses and bodies are not kept for ever). Additive: the Trigger Email extension ignores the field. The TTL policy itself is owner job M7. Backlog correction: Q1 (CDN caching of sitemap and listing pages) and Q4 (`maxInstances: 10` global) were already in the code.

### P11.1 (Q2) Firestore TTL: `ttl` Maintenance task (9 Nov 2026)
Owner approved TTL for notifications (48 h) and mail (30 d). Finding: `notifications.expireAt` is epoch millis (the app compares it as a number), and Firestore TTL only deletes on a Timestamp, so a policy on it would never fire. Added an additive Timestamp mirror `ttlAt` in `notificationDoc` (old apps ignore it; owner may still change only `read`/`readAt`). Maintenance `ttl` (dry run prints policy state + expired backlog; code `apply` PATCHes `ttlConfig` on `notifications.ttlAt` and `mail.expireAt`). Deploys on merge to `main`; run `ttl` dry run, then `ttl apply`, then retire `pruneExpiredNotifications` once state is ACTIVE.

### P11.3 (Q-retention) Storage lifecycle: `lifecycle` Maintenance task (9 Nov 2026)
Owner decision D16: verification documents and booking agreements are deleted 1 year after review. Maintenance `lifecycle` (dry run prints the bucket's current rules; code `apply` appends two Delete rules, age 365 d, prefixes `listing_verification_docs/` and `booking_agreements/`; existing rules are kept, idempotent). Caveat recorded in OWNER_QUEUE: age counts from upload. Still needed: retention sentence in `public/privacy.html` (owner review, then `scripts/legal/sync_legal_content.py`). Needs the CI account to hold `storage.buckets.update` (if the dry run/apply answers 403, add Storage Admin on that bucket deliberately and note it in `docs/GCP_IAM.md`).

### P11.1/P11.3 applied (9 Nov 2026, Maintenance runs 182/183)
`ttl apply`: TTL policies on `notifications.ttlAt` and `mail.expireAt` requested (state CREATING; expired backlog 0). `lifecycle apply`: 2 Delete rules (age 365 d) added to bucket `prohost-f766f.firebasestorage.app` (`listing_verification_docs/`, `booking_agreements/`; the bucket had no rules before). Follow-ups: merge to `main` deploys the `ttlAt` field; check `ttl` dry run shows ACTIVE; retire `pruneExpiredNotifications` after that; privacy retention sentence waits for owner review. Owner TODO line: `docs/OPS_LOG.md` appended.

### P1.0 adminWeb skeleton (9 Nov 2026)
`:adminWeb` (Kotlin/Wasm, Compose for Web) + `wasmJs` target in `:shared` (only adminWeb consumes it). Firebase JS behind `AdminGateway`: email + password, `assignInitialRole`, forced token refresh, `claims.role == "ADMIN"` guard, 7-tab shell (Users shows live `adminCounts`; others "not ported"), 900 dp content width, `index.html` noindex, no Analytics. Workflow `admin-web.yml` builds and smoke-tests in Chromium. Next: read the build, then site-deploy step (`public/console/`, `_headers`), then P1.1 tabs.

### Gate fix (9 Nov 2026): render shards must never come from the Gradle build cache
`cache-read-only: false` (added so feature branches stop re-downloading the Kotlin compiler) also saves/restores the local build cache. When a push changed no app input (only `settings.gradle.kts`, `adminWeb`, workflows), `:app:testDebugUnitTest` was restored `FROM-CACHE` in 27 s: Roborazzi's PNGs are side-effect files, not task outputs, so every render was MISSING. The render/reproduce steps now pass `--no-build-cache`. Admin Web (run 42623532587, with the Node/Yarn repository fix) is green; the `:app` build, unit tests and R8 were green in run 42623532701.

### P1.0/P1.1 status (9 Nov 2026, 13:55 UTC)
- Parity Gate run 42625305727 (head 6dd5880: `wasmJs` target in `:shared`, repositories `PREFER_PROJECT`, render steps `--no-build-cache`): **SUCCESS, 280/280 identical**. The web target and the repository mode do not change the app.
- Admin Web run 42626950807 (Users tab): build + Chromium smoke green.
- `site-deploy.yml` now builds `:adminWeb:wasmJsBrowserDistribution` into `public/console/` (deploys only on merge to `main`; headers noindex/no-cache/DENY framing, `/console` redirect, live probe `/console/`). No CSP yet: add one after a live sign-in test, because a wrong CSP would break Firebase calls.
- ADMIN_PARITY items 18-21 (tiles, search, role chips, user card): built, compiled and smoke-tested but NOT yet exercised against the live backend, so the Web/Proof boxes stay unticked until an admin signs in on the deployed page. Next: 22 (dossier), 23-28 (actions, export).

### P9 step 1 done (9 Nov 2026): ProHost no longer imports the agent (except the wiring file)
`dmOwner` and `OWNER_INSTAGRAM` moved to `functions/src/instagram/ownerDm.ts`; `recordOfficeLead(lead, now, channels)` takes the owner-DM channel as an injected `OwnerChannels` (default: not configured). `website/officeLeadSync.ts` is the one composition root that passes `dmOwner`. New guard `functions/src/instagram/boundary.test.ts`: (1) only `index.ts` and `website/officeLeadSync.ts` may import `instagram/`; (2) the agent may import only the 10 listed ProHost seams (`AGENT_SEAMS`: playCatalogLive, email, emailTemplates, sitemapXml, listingLocation, listingPrices, occupancyProjection, officeLeadFields, whatsappAlerts, runtimeIdentity) — the list may shrink, never grow. Next (step 2): `AppAdapter` interface (`searchListings`, `accountInsight`, `offers`, `leadSink`, `adminNotify`, `knowledge`, `health`) with a ProHost implementation, retarget `aiListings`/`aiOffers`/`notify`/`aiAccountInsight`, then delete each seam from `AGENT_SEAMS`.

### P9 step 2 (9 Nov 2026): AppAdapter, four seams closed
`functions/src/instagram/appAdapter.ts` defines the agent's host-app interface (`readOffers`, `loadListings`, `lookupInsight`, `sendAdminMail`, `escapeHtml`; neutral types `OfferBasePlan`, `ListingRow`, `Insight`, `AdminMail`); `setAppAdapter`/`appAdapter()` registry. ProHost's implementation is `functions/src/adapter/prohostAdapter.ts` (+ `listingRows.ts`, `accountInsight.ts`), registered by `index.ts`. `aiOffers`, `notify`, `aiListings`, `aiAccountInsight` no longer import ProHost modules (`AGENT_SEAMS` in `boundary.test.ts` now: `lib/officeLeadFields` (pure lead field rules, shared with the website), `lib/whatsappAlerts` (health row parse), `lib/runtimeIdentity` (deployment identity)). 259 functions tests green. Remaining for P9: step 3 move hard-coded ProHost strings into `BrandProfile`, step 4 per-brand lead recording, step 5 contract tests (agent mock vs ProHost implementation), then the repo/project move (owner decision D8).

### P9 step 5 (9 Nov 2026): contract tests
`functions/src/adapter/contract.test.ts` pins the AppAdapter contract: a listing row has exactly the contract fields and no owner id/email/phone; ProHost rows feed the agent's pure matching; Play's live catalogue is assignable to the neutral `OfferBasePlan` (compile-time) and formats the same; the registry throws without an adapter. A future HTTPS adapter implementation must pass the same shapes.

### P9 steps 3-4 deferred on purpose (9 Nov 2026)
Step 3 (hard-coded ProHost wording → `BrandProfile`: `FALLBACK_REPLY`, goodbyes, comment DM hook, `LISTING_BASE`, `aiKnowledge`, insight text, subject tags) and step 4 (lead recording for other brands: `ig_brands/{id}/leads` has no recording trigger) change nothing for ProHost today and carry real risk for the live agent's wording; they are only needed when a second brand goes live. They are bundled with the go-live decision D8 (new Google project, Meta webhook window) and listed in OWNER_QUEUE. The seams that must move first are already closed (AppAdapter, boundary test).

### P5 unit: schema models + default catalogue to :shared (9 Nov 2026)
`SchemaCategory`, `SchemaItem`, `AttendeePackage`, `SpaceArchitectureSchema` (moved out of `DataModels.kt`, same package `com.example.data.model`) and `createDefaultSchema()` (`DefaultSchema.kt`, now public, package `com.example.data.repository`) live in `shared/src/commonMain` so the admin web console edits the same schema with the same mappers and built-in catalogue. No behaviour change for the app; verified by the Parity Gate (280/280, run 42643686558 on 6755c51 after the `AttendeePricing.tierFor` local-copy fix for the cross-module smart cast) and unit tests. ✔ ticked 9 Nov 2026. `gen_parity_table.py --write` refreshed (17 new `ui/util`/`util` rows, 14 moved rows dropped).

### P11.5 (partial) dead Maintenance entries removed (9 Nov 2026)
`aiprobe` / `aiquota` (Vertex tasks with no handler) removed from the Maintenance workflow description; `aitest` text says Claude (not Gemini); `docs/INSTAGRAM.md` no longer lists `geminiprobe`; CLAUDE.md correction note updated.

### P11.6 (partial) positive admin rules cases (9 Nov 2026)
`tests/rules/firestore.rules.test.js` gained "admin console direct writes (positive cases)": schema_architecture, legal_documents (+ immutable versions), audit_security_logs (admin read, nobody writes), user_profiles (admin read + contact-field update, no protected keys), admin deletes of workspace_listings and user_profiles, and the review-queue read. These pin every direct Firestore path the web console uses. They run in the emulator in CI ("Security Rules Tests"; not runnable in this sandbox).


### Token-usage strategy (owner request, 9 Nov 2026)
Grep/offset-limit instead of re-reading files; CI logs via `failed_only` + `tail_lines<=60`; one push per logical batch with cheap local checks first (`node --test`, `tsc`, `export_vectors --check`, `gen_parity_table --check`); write whole files once; delegate wide reads to Explore/auditor subagents; keep CLAUDE.md to durable rules, details here; use `send_later` wakes instead of polling. Full list: plan file §23.

### P5/P4 unit batch: PlayCatalog, FirestoreSchema, Countries, AppNavTab to :shared (14 Nov 2026)
Pure files (no Android/JVM imports, no nullable public properties, no `internal`), moved with `git mv`, same packages. Gate result recorded below when read. Also: `main` merged into the branch (another session's SwiftUI "iOS S2" under `ios/` — conflicts with the cancelled SwiftUI port; left untouched, flagged in OWNER_QUEUE).

### P11.4 (part 1) shared deep-link routing (14 Nov 2026)
`shared/.../util/DeepLinkRouter.kt` (pure: `Link(scheme, host, path, room, code)` → `Route(source, analyticsTarget, tab, listing, emailVerified, isRedeem, promoCode)`) now holds the routing that lived inline in `MainActivity.handleIncomingIntent` / `logIncomingIntent`; MainActivity only splits the `Uri` and applies the route (same order: extras first, then link). Cases: `tests/vectors/deep-links.json` (18, hand-written; no server twin), run by `DeepLinkRouterTest`; the iOS host must run the same file. One hardening: query parameters are read only from hierarchical URIs (the old code would throw on an opaque one; no intent filter delivers those). Still open in P11.4: Universal Links (`apple-app-site-association`), Play Install Referrer.

### 14 Nov 2026 status notes
- Migration Checks run 43561142478 (head 6e6a790): success, all jobs (the 9 Nov 'failure' with 2 of 3 jobs was a job that never started, not a test failure).
- TTL policies ACTIVE (Maintenance run 184). Retire `pruneExpiredNotifications` only after merge to main + 48 h.
- D6 mockups published (OWNER_QUEUE G2); build waits for approval.

### 14 Nov 2026 decisions and lessons
- Owner approved D6 report/block as shown and "keep Swift plumbing, drop SwiftUI screens" (OWNER_QUEUE G1/G2). Road-to-launch milestones A-H and owner task list: plan section 25 (summary in OWNER_QUEUE H).
- P5 data models unit: `DataModels.kt` + `Ids` in `:shared`, `nowMillis()` (kotlin.time.Clock) replaces `System.currentTimeMillis()`. First compile listed exactly 3 cross-module smart casts (fixed with local copies).
- **Lesson:** the Parity Gate compiles only the Android target, which accepts JVM APIs inside `commonMain` (`Character.toChars` in `Countries.kt` passed). The **Admin Web (wasm) build is the commonMain purity check** — read it after every move to `:shared`. Before moving a file grep it for `Character\.|String\(|java\.|System\.|String.format|Locale`.
- **Tool:** `python3 scripts/ci/errors.py <saved get_job_logs result> [max]` prints the unique error lines of a CI log (use it instead of reading logs).

### E1 report/block: backend done (14 Nov 2026), UI not started
Callables `reportContent`, `blockUser`, `unblockUser`, `adminResolveReport` (`functions/src/reports/`), booking auto-reject for blocked pairs, rules (`reports` admin-read only; `blocks` owner-read; `blockedUserIds` server-only), two composite indexes on `reports`, rules tests, 6 unit tests (269 functions tests green locally). Deploys only on merge to `main`. Next: app UI per the approved mockups (three-dot menus, report sheet, block dialog, Blocked people page; strings EN + AR; new overlays in the design harness), Explore filter for blocked hosts, admin web Reports queue in the Security tab, admin push category `ADMIN_REPORT`.

### Screenshot harness: date frozen with libfaketime (14 Nov 2026)
Gate runs 88 and 89 (after the models move, and again after restoring `System.currentTimeMillis()` on Android) showed the same 15 changed renders with identical pixel counts: `manage_listing_*`, `premium_plans_*`, `request_detail_*`. All three screens print today's date/time (`ManageListingScreen` next 7 dates from `IsoDate.todayDate()`, Premium's regular-price date, the request's "Submitted" time); the last green gate was 9 Nov. Fix (harness only): when libfaketime is installed, `app/build.gradle.kts` runs the screenshot test JVM at `@2026-11-08 11:16:00` UTC (`-PdesignFreezeTime` overrides); the render steps of `parity-gate.yml` and `design-screenshots.yml` install it. No mask or tolerance changed. Result of the first run with it: see next entry.

### Booking on real dates: plan and mockups (14 Nov 2026)
Owner reported that the availability sheet shows weekday slots with no date step. Confirmed in code (`SpaceDetailsScreen.kt` `sendMultiSlotRequest` uses `nextDateForWeekday`; `isSlotLocked` ignores dated bookings; Monthly is offered per weekday; host blackouts are never applied). Plan = plan file section 28 (steps B0-B7); decisions in OWNER_QUEUE I. Mockups published (I1). This is an owner-requested UX change: affected goldens are replaced after his Before | After approval; all other renders stay identical.
- Harness date freeze (B0): libfaketime works in CI (all six render shards completed under it, run 43566210308); diff result recorded in the next entry.
- Token note: never call `list_workflow_jobs` on the gate (8 jobs = very large output); use `list_workflow_runs perPage=1` and `scripts/ci/errors.py`.

### Harness: date freeze result and local photos (14 Nov 2026)
Gate run 43566210308 (first with libfaketime at 2026-11-08 11:16 UTC): `manage_listing_*`, `premium_plans_*`, `request_detail_*` are identical to the golden again → the 15 differences of runs 88/89 were **date drift, proven**. New differences appeared only on renders with listing photos (`explore_list`, `filters`, `saved`, `listing_edit`, `share_menu`, `availability_sheet`, `redeem_code_light`): the three Unsplash photos of the mock listings did not load, because TLS certificates issued after the frozen date are "not yet valid" in that JVM. Fix (harness only): `scripts/migration/fetch_design_photos.sh` downloads them before the render (real clock) into `app/build/design-photos`; `DesignScreenshotTest.useLocalPhotos()` installs a Coil interceptor that reads those files. This also removes the network timing the gate had to re-render around.
- Owner approved the dated-booking mockups with all six defaults (14 Nov): calendar first, 3-month default window, 12-month monthly cap, same-day booking, old bookings untouched, Manage month calendar.

### Dated booking B2 (server) + B3 (14 Nov 2026)
`functions/src/bookings/dateSlots.ts` (engine: `offeredSlots`, `dayView`, `occupiedOn` incl. legacy bookings, `bookedSlotsProblem`, `monthlyProblem`, `maxMonthlyMonths`), `datedBookingCheck.ts` (trigger validation behind `dateModel: 2`), exact clash in `findConflict`, `bookedSlots` in the occupancy projection; vectors `tests/vectors/date-slots.json` (30 day cases, 10 monthly cases) written by the TS test (`UPDATE_VECTORS=1`). 280 functions tests green. Still to do: Kotlin mirror + models (B2 app half), price change for dated slots, emails/push texts with dates, e2e flows, then UI (B4/B5).

### Gate run 43569027425 (frozen date + local photos): 278/280, two harness artifacts (14 Nov 2026)
Before | After images read from `refs/design-shots/parity-claude-sharp-clarke-w4rlh2`. All date screens and all photo screens but one variant equal the golden, so today's moves (PlayCatalog/FirestoreSchema/Countries/AppNavTab, DeepLinkRouter, DataModels + Ids + `nowMillis`) show no visual change. Left: `redeem_code_light` = extra "Couldn't load Premium plans from Google Play" banner (real Billing client callback racing the capture; `PlayBillingManager.kt:168`) → the harness now dismisses an already-arrived billing message before capturing; `listing_edit_small` = the cover photo differs by resampling noise only (photo decoded from a local file instead of the network stream) → needs the "harness v2" baseline (same app at 6755c51 rendered with the new harness, plan section 30) before the gate can be 280/280 again. Units are ticked when that baseline exists.

### Dated booking B2 app half (14 Nov 2026)
`:shared` gains kotlinx-datetime; `IsoDate`, `BookingDates` (now public), `MonthBoundaries` moved to `shared/.../ui/util`; models: `BookedSlot`, `BookingRequest.bookedSlots` + `dateModel`, `SpaceOperatingSchedule.closedDates`, `RentalPricingConfig.bookingHorizonMonths`, `DEFAULT_BOOKING_HORIZON_MONTHS = 3` (new keys are written only when set, so existing documents stay byte-identical); `shared/.../ui/util/DateSlots.kt` mirrors the server engine; `DateSlotsVectorsTest` runs `tests/vectors/date-slots.json` and the map round-trips.

### App Store Connect preparation (14 Nov 2026)
Owner asked for all App Store requirements to be prepared now. Read-only report `scripts/ios/asc_store_status.py`; `scripts/ios/asc_prepare.py` (plan/apply from `ios/store/metadata.json`); run through `ios-inspect.yml` input `prepare` (a new workflow file cannot be dispatched until it is on `main`; `ios-store-prepare.yml` is ready for after the merge). Applied (run 43580173336): listing EN + AR, categories, content rights, age rating, availability (175), Associated Domains, TestFlight info, subscription group + two products. Lessons: a subscription needs `subscriptionAvailabilities` before prices (409 UNSUPPORTED_TERRITORY otherwise); the app price schedule already existed (free). Open items and owner steps: `docs/APP_STORE_PREP.md`.

### Owner answers applied (14 Nov 2026)
Operator block inserted at the `<!--OPERATOR-->` markers (privacy 1, terms 1.1, terms 15.3 Apple clause) and `LegalContent.kt` regenerated (`sync_legal_content.py --check` passes; legal + website tests green). Published only on merge to `main`; owner review pending (OWNER_QUEUE J-review). App Store tool extended: review and beta-review contact from workflow inputs, 18+ override, TestFlight tester invitation, launch offers; dispatched with yearly $79.99 and first-year $39.99. Token lesson: `get_job_logs` with a big `tail_lines` returns the whole log inline when it is under the size limit — always ask for ≤ 90 lines on small jobs.

### App Store: state after owner answers; repository side (14 Nov 2026)
Run 43582432455 applied: copyright, review + beta-review contact, 18+ override (legacy field shows SEVENTEEN_PLUS), yearly $79.99 and both launch offers in 175 countries. Rewa has a pending *team* invitation at Apple (she accepts it, then section `tester` adds her to TestFlight). Repository: `PrivacyInfo.xcprivacy` now declares the 13 collected data types exactly as the App Privacy table plus four required-reason APIs (to re-check against the Compose iOS binary with Xcode's privacy report); `public/.well-known/apple-app-site-association` (team 884APQLMP4, `/listing/*`) with JSON content type on both hosts; review notes in `ios/store/metadata.json`. Decision: no placeholder screenshots — the Play screenshot source is an Android mock; Apple needs captures of the iOS app, so screenshots come with the first Compose iOS build.

### Dated booking B4 part 1: calendar-first availability sheet (14 Nov 2026) — not yet compiled in CI when written
`ui/components/DateSlotPicker.kt` (`DateSlotPicker` for hourly / shift / day rooms, `MonthlyPeriodPicker` for monthly rooms, month calendar with free / full / closed dates, per-date cards, same-day past hours hidden); `AvailabilitySheet.kt` rewritten around it (room tabs, attendee block, summary + total, Request / WhatsApp, confirm dialog with dated lines); `SpaceDetailsScreenContent`: `datedSelection`, `monthlyStart`, `monthlyMonths` state and `sendDatedRequest` (client-side `DateSlots` checks, then `createBookingRequest(..., bookedSlots, dateModel = 2)`); repository plumbing; `DateSlots.ranges/describe`; 24 new strings + 3 plurals (EN, AR) and regenerated compose resources. Expected in the gate: `availability_sheet_*` renders change (owner-approved redesign). Still to do in B4: Re-book / Edit dialog on the same picker, dated lines in My Rentals / host cards; then B5 host tools.

### 14 Nov, 10:50 UTC — dated booking B4 (parts 1-2), gate "approved changes"
- Gate run 43584358245 (calendar-first availability sheet): compiled, all unit tests pass; only `availability_sheet_*` (intended) and `listing_edit_small` (harness photo artifact) differ. Sheet reviewed against the mockup in light and Arabic.
- `diff_shots.py --approved docs/migration/approved-changes.json`: renders changed on purpose are reported as APPROVED and do not fail the gate (changed only; missing/resized still fail). Remove entries when the next golden is captured.
- Re-book / Edit (`RentalBookingDialog.kt`): the 1,230-line weekday dialog is replaced by a 300-line sheet on `DateSlotPicker` / `MonthlyPeriodPicker`; requests carry `bookedSlots` + `dateModel 2` through `BookingSubmissionRequest`; an edit is not blocked by the booking it replaces.
- Owner: App Privacy answers published in App Store Connect; review notes applied (run 43583967508).
- B5 (part 1): `ClosedDatesEditor` (listing wizard step 2, saved in `schedule.closedDates`) and `BookingWindowStepper` (division "More options", `pricing.bookingHorizonMonths`, kept when the rental type is switched). Strings EN + AR. Still to do in B5: Manage month calendar, edit protection for booked slots, validation fixes.
- Gate run 43614657670 (cacecd8 + 2bb6b0f): compiled, unit tests pass; changed renders = `availability_sheet_*`, `rebook_*`, `edit_booking_*` (approved list) and `listing_wizard_2_*` (closed-dates calendar). Re-book render checked: calendar, legend, notes, both buttons. The wizard calendar pushed Facilities / House rules far down, so it is now folded behind a "No closed dates · Choose" row; `listing_wizard_2_` added to the approved list.
- B5 (part 2, 14 Nov 21:40 UTC): Manage page gains a read-only month calendar per hourly/shift/day division (`OccupancyMonthCalendar`: free / fully booked / closed from `DateSlots.dayView`); a division with live bookings keeps its rental type (`strategyLocked`, message `rental_type_locked`); price fields accept decimals (`rememberPriceText`, was `toInt()`); a monthly window ending before it starts blocks Save with its own hint. App Store: 18+ override kept in `ios/store/metadata.json`.
- Dated lines (14 Nov 21:55 UTC): a dated request's schedule reads as its real dates ("2026-11-17 10:00-12:00; …", monthly "2026-12-14 → 2027-01-13" via `DateSlots.describeMonthly`) in My Rentals, the host's request detail and Renting Progress; push and e-mail already use `selectedDateTimeRange`. Still weekday-based for dated requests: the two WhatsApp texts in `ProHostViewModel` and the Profile request list. Backend deploy on `main` green (run 43641247695); 18+ override had been reset by an earlier tool run and is re-applied + pinned in metadata; iOS CI failure = stale `Localizable.xcstrings` (regenerated: run `python3 scripts/ios/strings_convert.py` after every string change).
- 15 Nov: owner rule: no Before | After work (see CLAUDE.md); B6 approval step dropped. Dated requests now also read as real dates in the two WhatsApp texts (`ProHostViewModel`) and the Profile request list. `main` = 2b1d587 (gate 43642417170 green).
- 15 Nov — report / block app UI: `ui/components/ReportBlock.kt` (`ReportBlockMenu`: menu items, report sheet with the six server reasons, "Report sent", block confirmation; `BlockedPeopleSheet`), three-dot menu on the listing page (signed-in, not the owner, not admin) and in the host's request detail, Profile › More › Blocked people, Explore hides listings of `AppUser.blockedUserIds` (read-only field). Callables `reportContent` / `blockUser` / `unblockUser` in `FirebaseFunctionsClient`. 32 strings EN + AR. Not yet: report/block from My Rentals (specialist reporting a host from a booking), harness overlays for the new sheets.
- 15 Nov — gate 43679006442 green (report/block UI), `main` = 47dea1c. Price change for dated bookings: `datedMatches` in `priceChange.ts` and `PriceChange.kt` (a dated booking is matched and counted by its date + slot pairs: hourly "Mon|9" = hour 9 on a Monday, shift = its name, day = "DAY" on that weekday; hourly cells are now dated units, so "Next term" works for them); shared case added to both test files (functions 281 tests pass).
- 15 Nov — e2e flow "dated requests" added (`tests/e2e/flows.test.js`: valid date + slot stays pending; wrong price and a day not offered are rejected by the system). Found on the way: the server date engine treated a listing with no `schedule.operatingDays` as closed every day, while the app model defaults to Mon-Sat; `dateSlots.ts` now uses the same default (the e2e listing has no schedule, so it covers this).
- 15 Nov — gate 43680910700 green; `main` = 0a6215a. Integration check (by grep): `reportContent` / `blockUser` / `unblockUser` exported and called by the app, `adminResolveReport` exported and called by the admin web; `docs/DATA_MODEL.md` lists the report/block and dated-booking fields. Version 1.0.49 (49) for an internal-track build.
- 15 Nov (model hand-over) — `main` deploy runs 336/337 were blocked: PARITY.md lacked `ReportBlock.kt` (regenerated) and the e2e dated test used a Monday still held by earlier weekly test bookings (now six weeks out). Report/Block from My Rentals (booking menu → report sheet / block dialog, `ReportBlockFlows`). Milestone A batch 1: `AttendeePricing`, `ListingDivisions`, `ScreenNames` and `NumberFormats` (`expect fun formatFixed`) moved to `:shared`. Hand-over notes: `docs/migration/HANDOVER.md`; kmp-migration skill updated with the lessons.
- 15 Nov — milestone A batch 2: language seam `AppLanguage.current` (shared; Android sets it from `UiText.resources` in `ProHostApplication`, "" before that = English, as before). `LocalizedLabels.kt` (`localizedLabel`, `timeRange`) and `PriceChange.kt` moved to `:shared`; new shared `BookingTerms` (term, hasEnded, termsOverlap, bookingCoversDate, unit labels) with same-signature delegates in `SpaceCalculationUtils`. `ListingLocation` also moved, country names behind `LocaleNames.country` (Android: `java.util.Locale` display name, set in `ProHostApplication`). `DateLabels` stays in `:app` as the date-name seam.
- 15 Nov — milestone A gateways, step 1: shared `data/gateway/FunctionsGateway` (the 12 non-admin callables the app uses; admin calls stay out, they belong to the web console) with `SlotPriceChangeResult`; `FirebaseFunctionsClient` implements it. Next: view models and repositories take the interface instead of the class; then Auth, Firestore and Storage gateways.
- 15 Nov — e2e dated test fixed for real: the earlier Change price test moves Room A's morning price from $20 to $25, so a $20 dated request was correctly auto-rejected ("price changed"). The test now reads the room's current price and fails with the rejection reason instead of a bare timeout.
- 15 Nov — `main` = 1f158a5. ProHostViewModel, AuthViewModel, `FirebaseSessionFinisher` and `AuthFlow` now depend on `FunctionsGateway` (the shared interface); `ProHostRepository` keeps the concrete client because it still calls admin callables (`setListingVerification`, `setListingSubscriptionActive`, `updatePricing`) until the admin cutover.
- 15 Nov — `AuthGateway`, `AuthOutcome` and `AuthError` (codes + pure `fromCode`) moved to `:shared` (`data/auth/AuthGateway.kt`); the app keeps the Android parts as extensions in `AuthErrors.kt`: `AuthError.message` (string resource) and `AuthError.Companion.from(Throwable)` (Firebase SDK exceptions). `FirebaseAuthService` stays the Android implementation.
- 15 Nov — backend live again (`main` 1f158a5 deployed). Shared strings seam: `SharedText` / `sharedText(name, …)` / `sharedPlural(...)` look texts up by resource name; Android implementation in `ProHostApplication` via `Resources.getIdentifier` over `UiText.resources` ("" before init, like `UiText.get`). Only code moved to `:shared` uses it; existing `uiText(R.string.x)` call sites stay. (Resource shrinking keeps names that appear as string literals in code, which is how shared code passes them.)

## C0 — iOS host on Compose (15 Nov 2026)
Owner asked to resume iOS. Order changed to "iOS host first": `:shared` now builds the static framework `ProHostShared`; the Swift app hosts `MainViewController()` (shared theme + splash). Theme body (colour schemes, page background, `ProHostThemeBase`), `proHostTypography(display, body)` and `SplashContent` moved to `:shared`; Android passes its own `R` fonts/splash through thin wrappers (expected pixel-identical, proved by the Parity Gate). iOS-only resources in `shared/src/iosMain/composeResources` (Manrope, Roboto for body text = decision 7, splash light/dark). SwiftUI DesignSystem/MainShell/SplashView, DesignTokensTests, generated `LocalizedLabels.swift`, the icon asset catalog and `build_icons.py`/`build_labels.py` removed (G1 answer). iOS CI/TestFlight install JDK 21 + Gradle 9.7.1. Next: TestFlight build, then C1 Swift gateways and A-rest (repositories/view models).

## C1 step 1 — Cloud Functions on iOS (16 Nov 2026)
iOS CI green on f555b6b/fd00871: the iPhone app builds with the shared Compose UI (splash); first TestFlight upload dispatched from `main`.
Shared `CallableFunctionsGateway` (commonMain) implements `FunctionsGateway` over a callback `CallableTransport` (Swift can implement it; Kotlin `Result`/suspend cannot be implemented from Swift), with exactly the Android client's payloads — `CallableFunctionsGatewayTest` (app unit test) pins every callable name, payload, timeout and result read. iOS: `FirebaseCallableTransport.swift` (europe-west1, Android error-code names) installed by `ProHostAppDelegate` into `IosPlatform` (iosMain). `AccountSuspendedException` moved to `:shared`. Next: Auth, Firestore, Storage gateways the same way (Kotlin gateway over a small Swift bridge).
C1 step 2 — Auth on iOS: shared `BridgedAuthGateway` implements `AuthGateway` over a callback `AuthBridge` (outcomes = Android `FirebaseAuthService`, incl. the WEAK_PASSWORD message rule; `BridgedAuthGatewayTest`). Swift `FirebaseAuthBridge.swift` (email/password, Google credential, reset mail, reload + forced token refresh) reports Android error-code names via `AuthError.codeName(forFirebaseCode:)`; installed into `IosPlatform.auth`. Apple sign-in joins when the auth screens move (needs Firebase Apple provider enabled by the owner).
C1 step 3 — Firestore on iOS: shared `BridgedFirestoreGateway` implements `FirestoreGateway` over a callback `FirestoreBridge` (listen/get/query/set/update/delete/batch + `FieldOp` increment/arrayUnion/arrayRemove), repeating every Android query, filter, limit, merge flag and written field; `BridgedFirestoreGatewayTest` pins them. Swift `FirebaseFirestoreBridge.swift` converts Timestamps to millis, numbers to Kotlin Long/Double/Boolean, drops nulls, maps `FieldOp` to `FieldValue`; installed into `IosPlatform.firestore`.
C1 step 4 — Storage on iOS: shared `BridgedStorageGateway` (Android paths, content types, 1600 px / JPEG 82 rule, gs:// for verification docs, `BridgedStorageGatewayTest`) over `StorageBridge`; iOS `IosStorageBridge` (ByteArray↔NSData, one copy) over Swift `FirebaseStorageBridge.swift` (`IosStorageNative`); installed into `IosPlatform.storage`. Also e89b40e: `KotlinValues` + `BoolCallback` (link fix) and the XCUITest launch smoke.

- 16 Nov 2026, C1 step 4 fixes: iOS `IosStorageNative.deletePrefix(path, onDone)` (the `completion` label clashed with `StorageBridge.deletePrefix` and was exported as `completion_`); Parity Gate renders failed with `CertificateNotYetValidException` (Robolectric downloads android-all inside the frozen-clock JVM; Maven Central's certificate is newer than 8 Nov) → warm-up render at the real time (`-PdesignRealTime=1`) before the frozen render in parity-gate.yml and design-screenshots.yml. Harness only, no app code.
- 16 Nov 2026, C1 seams: `PlatformActions` interface and `UiMessages` moved to `:shared` (same package and API; Android implementation `AndroidPlatformActions.kt`, Toast fallback `AndroidUiMessages.init`); iOS implementations in `shared/src/iosMain/.../IosSeams.kt` (open URL / mail / settings via `UIApplication.openURL`, share and open file via `UIActivityViewController`, clipboard via `UIPasteboard`, picked files from `file://` URLs, app language from `NSLocale.preferredLanguages`, country names via `NSLocale`, `SharedText` from `Res.allStringResources` / `allPluralStringResources`), installed once by `MainViewController`. Calendar handoff on iOS throws until EventKitUI (P7).
- 16 Nov 2026: build-and-deploy retries the Android unit-test step once when the test JVM crashes with no failing test (3rd occurrence on main, run 43890780669); real test failures still fail at once.
- 16 Nov 2026, A-rest R1/R2 (repositories toward :shared): shared `AppLog` (Android sink = android.util.Log via `AndroidAppLog.install`) replaces the repositories' two Log calls; callable error texts (`toUserMessage`, `isCallableUnavailable`) moved to shared `CallableErrorText.kt` over a `CallableFailures.describe` hook (Android registers `FirebaseFunctionsException` in `AndroidCallableFailures.install`, called by ProHostApplication and the Functions client's init; same texts and codes). Unused java.text/java.util imports dropped from the three repositories.
- 17 Nov 2026, A-rest R3/R4: `FunctionsGateway` gained the repository's three admin callables (Android client methods now `override`; `CallableFunctionsGateway` with the same payloads, pinned in `CallableFunctionsGatewayTest`); `ProHostRepository.functionsClient` is typed `FunctionsGateway`; push token behind shared `PushTokens` (Android = Firebase Messaging, set in ProHostApplication). Decision recorded: admin repository methods compile in :shared until P1.F (DECISIONS.md).
- 17 Nov 2026, A-rest R5: shared `RepositoryDefaults` (live Firestore/Functions/Storage gateways installed by ProHostApplication with the same singletons as before), `ioDispatcher` expect/actual (Dispatchers.IO on Android/iOS, Default on web), `RegistrationDetails` and `DemoDataGenerator` (clock via nowMillis) in :shared; the repositories no longer name FirestoreService/FirebaseFunctionsClient/FirebaseStorageService. Left for R6: `synchronized` singleton → common lock, the move itself.
- 17 Nov 2026: Parity Gate render shards run Robolectric offline under the frozen clock (warm-up copies android-all jars to app/build/robolectric-deps; a warm-up failure is now fatal). Shard 4 of run 44021297347 had still downloaded and hit CertificateNotYetValidException.
- 21 Nov 2026, A-rest R6: `ProHostRepository`, `ProfilesRepository`, `BookingsRepository` and `RepositoryCsv` moved to `shared/src/commonMain/.../data/repository/` (same package and API; former `internal` members public because the app and its tests are another module). Singleton: `lazy` instead of the synchronized double-check; clock: `nowMillis()` (Android = System.currentTimeMillis); CSV dates: `IsoDate.localDateTimeText` (pinned to SimpleDateFormat by `LocalDateTimeTextTest` over 5 zones and every clock change in 2026). Admin methods ride along until P1.F (DECISIONS.md).
- 21 Nov 2026: R6 compile fix (leftover `kotlinx.coroutines.tasks.await` import in the moved BookingsRepository). Owner added GitHub secret `MAPS_IOS_API_KEY` (wired in at W2).
- 21 Nov 2026: R6 fix 2 (`lazy` singleton property renamed `sharedInstance`: a property named `instance` gets the JVM getter `getInstance()`, which clashed with `fun getInstance()`). Analytics to :shared: `AnalyticsTracker` and the `AnalyticsSink` interface moved (Android: `FirebaseAnalyticsSink.kt` + `AndroidAnalytics.init(context, buildType)` installs the sink, the saved consent and the Firebase error codes via `AnalyticsTracker.platformErrorCode`); `synchronized` → shared `AppLock` (ReentrantLock / NSRecursiveLock), `MessageDigest` → pure Kotlin `Sha256` (pinned to the JDK by `Sha256Test`, lengths 0-300), clock → `nowMillis()`.
- 21 Nov 2026, A-rest V1: `DiscoveryViewModel` moved to `shared/src/commonMain/.../ui/viewmodel/` (multiplatform `androidx.lifecycle.ViewModel` from org.jetbrains.androidx.lifecycle:lifecycle-viewmodel 2.9.6, the version CMP 1.12.2 already pulls; `uiText(R.string.per_attendee_per_person)` → `sharedText("per_attendee_per_person")` (same Android resource lookup); Log → AppLog; former `internal` helpers public for the app's ExploreAutoLoadTest).
- 21 Nov 2026: `MapCamera`, `GeoPointSaver` (MapModels.kt) and `GeoPoint` moved to `:shared` util (pure; needed by the shared DiscoveryViewModel). `LocationProvider` + its Android implementation stay in the app.
- 21 Nov 2026: iOS fix: shared `GeoPoint` made Swift's `GeoPoint` ambiguous in FirebaseFirestoreBridge.swift → `FirebaseFirestore.GeoPoint` (lesson in CLAUDE.md interop rules). Parity Gate, Admin Web, Migration Checks were green on 3edb314.
- 21 Nov 2026, S1/S4 (plan §68): shared `appString(Res.string.x, …)` / `appPlural(Res.plurals.x, n, …)` (expect/actual; Android resolves the same key in Android resources, so locale, per-app language and formatting are unchanged; iOS/web read Compose resources) and the codemod `scripts/migration/shared_strings.py` (stringResource/pluralStringResource/uiText/uiPlural with R → shared forms, imports fixed, leftovers listed; `--self-test`, `--check`). Proof files: OfflineStatusBanner, MultiSelectDropdownField, OperatingScheduleEditorSection. `res/raw/keep.xml` keeps every string/plural through shrinkResources (by-name lookups). S4: 15 unused `val context = LocalContext.current` removed (admin files untouched; 4 wrongly removed ones restored after 2114153 — the check had stripped comments with a DOTALL `//.*`, which ate everything after the first `//` such as `https://`).
- 21 Nov 2026, S3 + codemod batch 1: `:shared` gains lifecycle-viewmodel-compose / lifecycle-runtime-compose 2.9.6 and ui-backhandler 1.12.2 (versions CMP 1.12.2 already resolves). Strings switched to `appString`/`appPlural`/`sharedText` in CancelAcceptedBookingDialog, KycCompletionBanner, SpaceAvailabilityCalendarView, MyFavoritesScreen, KycScreen, DivisionCards, CountryPickers, OwnerRentalRequestsScreen, RentalStrategyEditors, ReportBlock (14 Int ids passed as parameters stay R until the file moves).
- 21 Nov 2026, codemod batch 2: DateRangePickerRow, ChangePriceSheet, ListingVerificationDialog, OwnerIncomingRequestsView, RentalBookingDialog (R.drawable.ic_whatsapp stays), PromoCountdownCard, AnalyticsConsentDialog, DrawerIdentityCard, InAppUpdateBanner, EditListingDialog.
- 21 Nov 2026, codemod batch 3a: SpaceDetailsScreen, RoomCards, AvailabilitySheet (4 Int ids stay), DiscoveryScreen, ManageListingScreen, MyBookingsScreen, OwnerAnalyticsScreen, OwnerRentingProgressScreen.
- 21 Nov 2026: codemod fix: fully qualified `androidx.compose.ui.res.pluralStringResource(…)` / `com.example.ui.util.uiText(…)` calls kept their package prefix (AvailabilitySheet didn't compile); the patterns now consume the prefix (self-test case added).
- 21 Nov 2026, codemod batch 3b: OwnerHubScreen, AuthSteps, DrawerDialogsHandler, PaymentCalendar, CommonComponents, ProHostBrandComponents, SpecialistProfileScreen, OwnerSubscriptionsScreen, LoginAuthScreen, SubdivisionForm, CreateListingDialog, SupportContact (Int ids passed as parameters, drawables and the generated default_web_client_id stay R).
- 21 Nov 2026, S2 images: shared `appPainter(AppImage.X)` (Android loads its own `res/drawable*` file by name, so the APK carries no copies and pixels are unchanged; iOS bundles copies in `shared/src/iosMain/composeResources/drawable`; web = transparent) for the 7 UI images (login lockup, checkmark logo, owner hero, WhatsApp, brand logo, Google, auth background); keep.xml keeps them through shrinkResources. Call sites: GoogleSignInButton (+ its string), CommonComponents, RentalBookingDialog, OwnerHubScreen, AuthSteps.
- 21 Nov: Coil 2.7 → Coil 3.4.0 (+ coil-network-ktor3, Ktor 3.1.3 engines okhttp/darwin/js) in `:shared`; 10 image call sites `coil.` → `coil3.`; harness loader ported (`SingletonImageLoader.setUnsafe`, `coroutineContext(Main.immediate)`, `chain.withRequest(...).proceed()`); R8 keeps the ServiceLoader fetcher/engine. Coil 3 compose sets INEXACT precision for unsized requests like Coil 2.
- 21 Nov: A2.1 part 1: `GoogleNonce` (kotlin.io.encoding Base64, `secureRandomBytes` expect: SecureRandom / SecRandomCopyBytes / wasm unsupported, constant-time compare), `SessionFinisher` interface, `AuthFlow` (over `SignedInUser`, push token via `PushTokens`, `AppLog`) in `:shared`; Android keeps `FirebaseSessionFinisher` + `FirebaseUser.toSignedInUser()` (role claim read exactly as before).
- 21 Nov: A2.1 part 2: `AuthViewModel` in `:shared` (defaults from `AuthDefaults` / `RepositoryDefaults`, installed by ProHostApplication; push token via `PushTokens`; strings via `sharedText`; `AuthError.messageKey` replaces the Int resource map, test checks every key exists). Android keeps `AuthError.from` (Firebase exception types) as `AuthDefaults.classify`.
- 21 Nov: A2.2 part 1 (ProHostViewModel stays in `:app` until BillingController moves): strings via `sharedText`, `reportFailure(e, key)` with `sharedEnglish` for the analytics area (new `SharedText.english` seam), `AppLog`, WhatsApp links via shared `formUrlEncode` (= URLEncoder UTF-8, `FormUrlEncodingTest`), consent mirror and blocked list through new `FirestoreGateway.updateUserProfileDocument` (plain update) / `listBlockedPeople` (Android + bridged).
- 21 Nov: A2.2 part 2: ProHostViewModel's Firebase Auth uses go through the shared `SessionAuth` seam (currentUser as `SignedInUser`, refreshIdToken, signOut, clearCredentials; Android installs the same calls), FCM via `PushTokens`, `refreshEmailVerification()` uses `AuthDefaults.gateway()` (nav graph call updated), functions via `RepositoryDefaults`. Only `BillingController` (A2.3) keeps the view model in `:app`.
- 21 Nov: A2.2 part 3: `ProHostViewModel` in `:shared`. Billing behind `AppBilling` / `BillingDefaults.create` (Android installs BillingController; the app keeps reading `viewModel.billing` through an extension in `BillingAccess.kt`; iOS = `NoBilling` until StoreKit). `AnalyticsConsent` in `:shared` over a new `KeyValueStore` seam (`AndroidKeyValueStore` = same SharedPreferences file and keys). Import-only changes in 3 UI files + the design test.
- 21 Nov: CI lesson: the first Coil 3 gate died on Maven Central 429 (seven jobs fetching the new libraries at once), and the diff job then re-rendered every missing screen for 20 min while holding the concurrency group. Warm-up now retries 429/resolve failures (3 attempts, 30/60 s), and the diff job runs only when all render shards succeeded.
- 21 Nov: Coil 3 decoder: Parity Gate on a0e4cf1 was 276/280 (listing_edit cover photo, 4 variants): Coil 3 uses ImageDecoder on API 29+, Coil 2 BitmapFactory. `imageDecoderEnabled(false)` on the app's singleton loader and the harness loader.
- 21 Nov: W1 batch 1: CommonComponents, CountryPickers, ProHostBrandComponents + 13 files they unblocked (CancelAcceptedBookingDialog, GoogleSignInButton, KycCompletionBanner, MultiSelectDropdownField, OfflineStatusBanner, OperatingScheduleEditorSection, RentalStrategyEditors, SelectField, SpaceAvailabilityCalendarView, TrackScreen, DrawerIdentityCard, OwnerAnalyticsScreen, PickedFileSaver) moved to `:shared`. New expect/actual `PlatformLook`: `rememberCountryDisplayName()` (Android = the exact old Locale code, iOS NSLocale, web = name) and `rememberReducedMotion()` (Android = Settings animator scale, iOS Reduce Motion). The one ManropeDisplay use reads the theme's titleLarge font family (same Manrope). Movable-set script: scratchpad tools/movable.py logic (file-level dependency closure).
- 21 Nov: Parity Gate on 9c08030 = SUCCESS (280/280: Coil 3 with BitmapFactory decoding + W1 batch 1 identical). Admin Web/iOS failed on 2 common-code calls the Android build accepts: `.format(hour)` → `formatTwoDigits` expect/actual (Android = the same String.format), `System.currentTimeMillis()` → `nowMillis()`. Lesson: the movable scan must also flag `System.`, `.format(`, `String.format`.
- 21 Nov: W1 batch 2: ReportBlock, RoomCards, AuthSteps, ChangePriceSheet, DivisionCards to `:shared` (string ids as values → `Res.string` via the new `shared_strings.py --ids` mode; Coil `LocalPlatformContext`; `uppercase()` replaces `uppercase(Locale.US)`, same result; former `internal` declarations the app uses are public).
- 21 Nov: W1 batch 2 (cont.): `DateLabels` is a shared hook (Android installs `AndroidDateLabels` = the old SimpleDateFormat code; equivalence test now targets it); `IsoDate.usShortDate` replaces SimpleDateFormat("MMM d, yyyy", Locale.US) (`UsShortDateTest`: 1,600 instants in 4 zones); DateRangePickerRow moved. Next blockers: DocumentPickerField (MediaPickers/AndroidFiles), DateSlotPicker (needs a locale date-format seam, W3), PhoneNumberHint, LebanonMapCanvas (map seam, W2), CreateListingDialog.
- 21 Nov: W1 batch 3: PhoneNumberHint is expect/actual (Android = the Play services code unchanged; iOS/web `phoneNumberHintAvailable = false`, so UseDeviceNumberButton draws nothing there); `rememberScreenHeightDp()` seam; ResizableBottomSheet and KycScreen moved to `:shared`. Shared androidMain now depends on activity-compose + play-services-auth (same versions as the app).
- 21 Nov: W1 batch 4: MediaPickers are expect/actual (Android = the same contracts; iOS/web launchers are no-ops until C3); DocumentPickerField, OwnerIncomingRequestsView, OwnerRentalRequestsScreen moved; `IsoDate.usShortDateTime` replaces SimpleDateFormat("MMM d, yyyy · HH:mm", Locale.US) (covered by UsShortDateTest). Shared androidMain + core-ktx.
- 21 Nov: 84e7376: Admin Web/iOS failed on one JVM-only call, `MutableMap.putIfAbsent` (ChangePriceSheet) → `if (key !in map) map[key] = …` (values non-null: identical).
- 21 Nov: W2 steps 1-2: `LocationProvider` interface + `LocateResult` + `locate()` in `:shared` (AndroidLocationProvider stays in the app, own file); `CountryLookup.atPoint` hook (Android installs PhoneCountryDetector.detectCountryAtCoordinates with the application context: same Geocoding + default locale as before).
- 21 Nov: W2 step 3: PermissionPrompts split: SystemStylePermissionDialog + permissionTitle in commonMain, `rememberLocationAccess` expect/actual (Android = today's code: system prompt, rationale, open-settings, Play services turn-on-location; iOS/web stub calls onReady until C3). AnalyticsConsentDialog moved. Shared androidMain + play-services-location.
- 21 Nov: CI: warm-up now retries ANY failure twice (30/60 s): a whole shard once failed its splash warm-up with all 280 design tests failing in 2 min while 5 shards passed the same code (environment flake).
- 21 Nov: W2 step 4: shared map seam `ui/map/PlatformMap.kt` (GeoBounds with LatLngBounds' contains/center rules, MapIcon Pin/Cluster, MapMarkerSpec, expect PlatformMapState + rememberPlatformMapState + PlatformMap). Android actual = the old GoogleMap/Marker code and marker bitmaps verbatim (one icon cache keyed by MapIcon); iOS/web = blank map until C3. `parseColorOrNull` (Android = Color.parseColor). LebanonMapCanvas, DiscoveryScreen, MyFavoritesScreen moved to `:shared`; MapConversions in shared androidMain; maps-compose + play-services-maps in shared androidMain.
- 21 Nov: W2 step 4 fixes: MyFavoritesScreen `toSortedMap()`/`firstKey()` (JVM-only) → `toList().sortedBy { it.first }.toMap()` / `keys.first()` (same order); missing `x_workspaces_here` import; iOS/web PlatformMapState exposes camera as a val over private state (expect val ≠ actual var).
- 21 Nov: W2 step 5: ListingLocationMapPicker on PlatformMap (mapToolbarEnabled = true there, as before; no markers, zero padding); Geocoding interface + PlaceHit/ResolvedAddress helpers in `:shared` (AndroidGeocoding stays in the app); `rememberAppLanguageTag()` seam (Android = Configuration locale toLanguageTag, as the picker read it). main ← 58b40f6 (shared map, Explore, Saved; gate 280/280).
- 21 Nov: W3/W5 batch 1: `LocaleDates` seam (`format(date, java.time pattern, languageTag)`, `weekdayShort`; Android `AndroidLocaleDates` = the old `DateTimeFormatter.ofPattern(p, locale)` / `DayOfWeek.getDisplayName(SHORT)` calls, installed in ProHostApplication), `IsoDate.daysInMonth` / `nowHour`; `PlatformBackHandler` + `FullScreenDialogWindowSetup` expect/actual (Android = the old BackHandler / dialog-window code verbatim, iOS/web no-op); `StorageGateway.lastUploadFailure`. Moved to `:shared`: DateSlotPicker, CreateListingDialog, SubdivisionForm, EditListingDialog, RentalBookingDialog, AvailabilitySheet (`toSortedMap` → `entries.sortedBy`, URLEncoder → `formUrlEncode`, `String.format(US, "%.2f")` → `formatFixed`). Lesson: the movable scan's `.format(` flag also hits `LocaleDates.format(` (false positive). ManageListingScreen waits: `"%,.0f".format()` uses the device locale (Arabic digits on Android) and needs a locale number seam.
- 21 Nov: W3/W5 batch 2: `rememberConfirmHaptic` expect/actual (Android actual = the old Haptics.kt verbatim, iOS/web no-op until C3), `formatGroupedDeviceLocale` (Android `"%,.Nf".format(v)` in the device locale, kept because Arabic devices show Arabic-Indic digits there). Moved to `:shared`: RequirementsSheet, SpaceDetailsScreen (Coil request context → `LocalPlatformContext`), ManageListingScreen (`nowMillis()`).
- 21 Nov: W4 batch 1: `SoundPlayer`/`AppSound` interface to `:shared` (AndroidSoundPlayer stays in the app, `AndroidSoundPlayer.kt`); `PaymentReminders.add` hook (Android = `PaymentCalendar.addPaymentReminders`, unchanged; iOS EventKitUI in C3). Moved to `:shared`: MyBookingsScreen, OwnerRentingProgressScreen (`nowMillis()`). New scratch check `appdeps.py` lists app-only names a moved file still uses (same-package references are not imported, so the import check misses them).
- 21 Nov: W4/W5 batch 2: `LegalContent.kt` → `shared/src/commonMain/kotlin/com/example/legal/` (sync script `scripts/legal/sync_legal_content.py` repointed, `--check` passes); `LegalPdfs` interface to `:shared` (`AndroidLegalPdfs.kt` stays); `HtmlDocumentView(html, url, modifier)` expect/actual (Android = the dialog's two WebView `AndroidView`s, iOS/web empty until WKWebView in C3); `PlatformActions.openUrlFromScreen` (Android: start ACTION_VIEW from the attached Activity, false on none/failure; used for the Pro Host renewal → Play subscription centre with the same fallback). Moved to `:shared`: LegalDocumentDialog (`Dispatchers.IO` → `ioDispatcher`), ListingVerificationDialog (`RepositoryDefaults.storage()`), OwnerHubScreen (`nowMillis()`).
- 21 Nov: `AppUpdater` interface + `UpdateState` in `:shared` (Android `InAppUpdateManager : AppUpdater`, unchanged logic); NavGraph and Profile take `AppUpdater?`; InAppUpdateBanner moved to `:shared`. Remaining app-only UI after this: SpecialistProfileScreen, OwnerSubscriptionsScreen, PromoCountdownCard (billing → A2.3), LoginAuthScreen (Credential Manager), ProHostNavGraph, drawer/dialogs (admin-mixed), SplashScreen wrapper, FileExportLauncher (admin).
- 21 Nov, plan for A2.3 (billing to `:shared`, next): (1) common Play product model (`PlayProduct` → base plans → offers: id, tags, token, `Phase` list; description) with an Android mapper from `ProductDetails`; `PlayOfferText`/`PlayPromo` take it and move to `:shared` with their tests (`PlayOfferTextTest`, `PlayPromoTest`); the two DST-sensitive time-of-day functions (`regularPriceStartsAt`, `endOfDayBeirut`) become expect/actual with the Android actual = today's `Calendar` code (`BillingDatesCharacterizationTest` stays the spec). (2) `AppBilling` grows the state the screens read (products as `PlayProduct`, connected, active purchases as a small common type, error/success/activation/KYC flows) and the actions with an opaque `PurchaseHost` (Android: the Activity) instead of `Activity`/`Context`. (3) `BillingController : AppBilling` unchanged inside; screens switch from `viewModel.billing` to `viewModel.platformBilling`. Then SpecialistProfileScreen, OwnerSubscriptionsScreen, PromoCountdownCard move.
- 21 Nov: A2.3 step 1: shared `PlayProduct`/`PlayOffer` (Android mapper `ProductDetails.toPlayProduct()` + `phaseOf` in `PlayProductMapper.kt`); `PlayOfferText` and `PlayPromo` moved to `:shared` and read `PlayProduct`; their three JVM spots are expect/actual in `data/billing/BillingPlatform.kt` (Android actuals = the old `Calendar.add`, non-lenient Beirut `Calendar` and `NumberFormat.getCurrencyInstance()` code, so `BillingDatesCharacterizationTest` and `PlayOfferTextTest` still pin them; iOS/web kotlinx-datetime). `BillingController.playProducts` mirrors `playBillingProducts`; the Premium screen reads it; checkout keeps the same offer token (`preferredOffer` → matching `SubscriptionOfferDetails` by token).
- 21 Nov, A2.3 step 2 plan (precise, from the code): (a) move `OfferChoice` (pure sealed interface, now in `PlayBillingManager.kt`) to `:shared`; (b) shared `PurchaseHost(val platform: Any)` + `@Composable expect fun rememberPurchaseHost(): PurchaseHost?` (Android actual = the screen's current `LocalActivity.current ?: context.findActivity()` lookup, lines 108-115 of OwnerSubscriptionsScreen); (c) `AppBilling` gains, with defaults so `NoBilling` stays one line: `playProducts`, `playBillingConnected`, `activePurchases: StateFlow<List<ActivePurchase(products, isAutoRenewing)>>` (the screen reads only those two fields), `billingError`, `billingSuccess`, `billingActivationPending`, `kycPromptAfterActivation`, `clearBillingMessages()`, `dismissBillingActivationPending()`, `consumeKycPromptAfterActivation()`, and actions over `PurchaseHost`: `launchSubscription(host, basePlanId, offerChoice)`, `launchPromoCheckout(host, promo)`, `openManageSubscriptions(host, productId)`, `openPlayOrderHistory(host)`, `openRedeemPromoCode(host, code)`, `showBillingInAppMessages(host)`, `refreshPurchases(host, userInitiated, forceServerSync)`, `retryBillingQuery(host)`; `BillingController` implements them by unwrapping `host.platform as Activity` and calling its existing methods (no logic change); (d) screens switch `viewModel.billing.X` → `viewModel.platformBilling.Y`; (e) OwnerSubscriptionsScreen's three `SimpleDateFormat(...).format(Date(...))` (lines ~578, 992, 1025) go through `LocaleDates.format` with the same pattern + `rememberAppLanguageTag()` (check the exact pattern and locale they use first; the Android actual must give the same text), `System.currentTimeMillis()` → `nowMillis()`; then OwnerSubscriptionsScreen, PromoCountdownCard and SpecialistProfileScreen (also needs `launchSupportEmail` → PlatformActions, `friendlyErrorMessage` → shared, `FirebaseStorageService` → `RepositoryDefaults.storage()`) move. One push per letter group: (a)-(c), (d), (e)+moves.
- 21 Nov: A2.3 step 2 (a)-(c): `OfferChoice` → `:shared` (`data/billing/OfferChoice.kt`); `PurchaseHost(platform)` + `ActivePurchase(products, isAutoRenewing)` and the full `AppBilling` surface the billing screens use, every member with a do-nothing default (NoBilling stays one line); `rememberPurchaseHost()` expect/actual (Android = the Premium screen's Activity lookup verbatim; iOS/web null until StoreKit); `BillingController` overrides delegate to its existing Activity/Context methods (no logic change; `refreshPurchases`/`retryBillingQuery` fall back to the app context remembered by `initPlayBilling`). Screens still call `viewModel.billing` (step d next).
- 21 Nov: A2.3 step (d): OwnerSubscriptionsScreen (and PromoCountdownCard, which needed none) and SpecialistProfileScreen's two "Manage subscription" calls now use `viewModel.platformBilling` + `rememberPurchaseHost()` instead of `viewModel.billing` + the Activity (same calls underneath; refresh/retry passed the screen's Context only to initialise billing, which reads the application context). Remaining for the moves: OwnerSubscriptionsScreen's `SimpleDateFormat`/`Date`/`System.currentTimeMillis` (step e); SpecialistProfileScreen's InAppUpdate (done via AppUpdater), `launchSupportEmail`, `friendlyErrorMessage`, `FirebaseStorageService`, `SimpleDateFormat`.
- 21 Nov: A2.3 step (e): `formatMillisDate(millis, pattern, languageTag?)` expect/actual (Android = `SimpleDateFormat(pattern, tag ?: default locale).format(Date(millis))`, the Premium page's four calls verbatim; iOS/web English "MMM d, yyyy"); `System.currentTimeMillis()` → `nowMillis()`. OwnerSubscriptionsScreen (Premium) and PromoCountdownCard moved to `:shared`. Next: SpecialistProfileScreen (support e-mail, friendlyErrorMessage, storage, date format), then LoginAuthScreen (Credential Manager seam) and the nav graph.
- 21 Nov: Profile batch: `parseMillisDate` (Android = the lenient `SimpleDateFormat("yyyy-MM-dd", US).parse`), `friendlyErrorMessage` → `:shared` with `FriendlyErrors.callableMessage` (Android installs the `FirebaseFunctionsException.toUserMessage` branch), `uriEncode` (= `android.net.Uri.encode`, pinned by `UriEncodingTest` under Robolectric) and `PlatformActions.isNoHandler` (Android: `ActivityNotFoundException`) so `SupportContact` moves; profile photo upload via `RepositoryDefaults.storage()`. SpecialistProfileScreen moved to `:shared`.
- 22 Nov: lesson: the pre-push reference check (imports + `com.example.<pkg>.<Name>`) missed `com.example.BuildConfig` (root package, no sub-package); also grep moved files for `com\.example\.[A-Z]` before pushing. Fixed with shared `AppInfo.versionName` (installed from `BuildConfig.VERSION_NAME`).
- 22 Nov, plan for LoginAuthScreen (next unit): shared `AuthCredentials` interface + `@Composable expect fun rememberAuthCredentials(): AuthCredentials?` with (1) `suspend fun googleSignIn(nonce): GoogleSignInOutcome` (Success(idToken, displayName, pictureUri) / Cancelled / NoCredential / Failed) — Android actual = today's One Tap → `GetSignInWithGoogleOption` fallback code verbatim (lines ~167-240), nonce check stays common (`GoogleNonce`); (2) `suspend fun offerSaved(): SavedCredential?` (saved password or authorized Google account, lines ~336-360); (3) `suspend fun savePassword(email, password)` (line ~315); `default_web_client_id` read inside the Android actual. Device country for the WhatsApp prefill → `CountryLookup.device` hook (Android `PhoneCountryDetector.detectCountry(context)`); BackHandler → `PlatformBackHandler`; Google picture → `PickedFile(uri)`. iOS actual returns null until Sign in with Apple / Google iOS (C2).
- 22 Nov: LoginAuthScreen → `:shared` over the new `AuthCredentials` seam (`requestGoogle(nonce)` → Token/Cancelled/Unavailable/Error/NotGoogle, `offerSaved(nonce)` → saved password or authorized Google account, `savePassword`); Android actual `AuthCredentials.android.kt` = the screen's Credential Manager code verbatim (One Tap → Sign in with Google sheet fallback, same logs; `default_web_client_id` via `sharedText`); nonce checks, analytics and messages stay in the common screen unchanged. `CountryLookup.device` (Android `PhoneCountryDetector.detectCountry`), `PlatformBackHandler`, Google picture as `PickedFile(uri)`, `viewModel { AuthViewModel() }` (same default key as `viewModel()`). `:shared` androidMain gained `androidx.credentials` + `googleid` (same versions as the app). iOS returns no credentials until C2.
- 22 Nov, plan for ProHostNavGraph (last big app-only UI unit): it references app-only AdminConsoleScreen, AdminAnalyticsScreen, AdminDrawerContent, DrawerDialogsHandler (+ SystemDebuggerDialog), SplashScreen (Android R wrapper) and `viewModel.billing`/`uiText`. Move it to `:shared` with those passed in as composable slots from the app (`ProHostAppRoot(..., adminConsole = { … }, adminAnalytics = { … }, adminDrawer = { … }, drawerDialogs = { … }, splash = { … })`), so admin code stays in the app untouched until the P1.F cutover; split `AppDrawerContent.kt` so `SpecialistDrawerContent`/`ProHostDrawerFooter`/`DrawerSignOutButton` move while `AdminDrawerContent` stays. `uiText(R…)` → codemod; `viewModel.billing` → `platformBilling`.

### 22 Nov 2026 — nav graph to :shared, iOS runs the shared shell
- `ProHostAppRoot` (ProHostNavGraph.kt) moved to `:shared`. Platform-owned pieces come in through `AppRootSlots`
  (Splash, AdminDrawer, AdminAnalytics, AdminConsole, DrawerDialogs): Android passes `AndroidAppRootSlots` (the old calls
  verbatim, admin code untouched), iOS `IosAppRootSlots` (splash only). Billing refresh on resume goes through
  `rememberApplicationHost()` / `rememberPurchaseHost()` (same Context / Activity as before). Lesson: function-type
  parameters cannot take named arguments, so slots are an interface with @Composable methods.
- iOS: `MainViewController` now renders `ProHostAppRoot`; `IosPlatform.install*` also install `RepositoryDefaults`,
  `AuthDefaults` (gateway + shared `GatewaySessionFinisher`, no integrity token yet) and `SessionAuth` (user snapshot,
  role claim, token refresh through the extended `AuthBridge` + `TokenReply`; Swift `FirebaseAuthBridge`).
- iOS Google sign-in (C2): GoogleSignIn SDK (SPM `GoogleSignIn-iOS` 9.x; 8.x has no nonce parameter) behind `GoogleSignInBridge` (iosMain) /
  `GoogleSignInBridgeImpl.swift`; `AuthCredentials` iOS actual maps it to `GoogleCredentialResult` (the shared nonce
  check is unchanged). Client id from GoogleService-Info.plist; reversed id as URL scheme; `onOpenURL` → `GIDSignIn.handle`.
  Saved credentials on iOS = system AutoFill (offerSaved returns null).
- iOS map (C3): `PlatformMap` iOS actual = `UIKitView` around a `GMSMapView` (Swift `GoogleMapViewBridge` over the
  `NativeMapFactory`/`NativeMapView`/`NativeMapEvents` interfaces in iosMain). Same settings as Android (normal map, compass
  on, no my-location button); markers kept by id; pin and count bubble redrawn from the Android bitmaps (`MarkerImages`).
  Key: Info.plist `GMSApiKey = $(MAPS_IOS_API_KEY)`, passed only by the TestFlight archive from the secret; without a key
  no factory is installed and the map stays blank (simulator CI). Android's map toolbar has no iOS counterpart.
- iOS pickers (C3): `MediaPickers` iOS actuals over `MediaPickerBridge` (Swift `MediaPickerBridgeImpl`): PHPicker for
  photos (no library permission; results saved as JPEG temp files, `file://` URLs read by `IosFileAccess`),
  UIDocumentPicker (PDF/image, as copy) and UIImagePickerController for the camera (`NSCameraUsageDescription`, English;
  Arabic InfoPlist.strings still to add).
- iOS location (C3): `LocationProvider` = `IosLocationProvider` over `LocationBridge` (Swift `LocationBridgeImpl`,
  CLLocationManager: one `requestLocation` fix, `location` as last known; "location unknown" = no fix like Android's null,
  other errors throw). `rememberLocationAccess` iOS: system prompt when not asked yet, onReady when allowed, the shared
  "open settings" dialog when denied or Location Services is off. Purpose string = the Android rationale text (English).
- iOS push (C3): server `fcmMessage` (functions/src/lib/push.ts, unit-tested) keeps Android's data-only payload and adds an
  `apns` alert (title, body, sound) so iOS shows pushes; same data keys for the tap. iOS: FirebaseMessaging with the APNs
  token, `PushTokens.fetch` = `Messaging.token`, token refresh saved on the signed-in profile (Android `onNewToken`),
  foreground banners, taps → `IosPush.pendingTarget` → `ProHostAppRoot(deepLinkTab/BookingId/SpaceId)`.
  Known difference (listed, not asked yet): iOS asks for notification permission at launch; Android asks after the
  analytics-consent choice. To align later: trigger the iOS request from the same shared point.
- Sign in with Apple (C2), code complete but hidden: `AuthCredentials.requestApple` (iOS `AppleSignInBridgeImpl`,
  AuthenticationServices; request nonce = SHA-256 of the shared raw nonce), `AuthGateway.signInWithApple` (iOS
  `OAuthProvider.appleCredential(withIDToken:rawNonce:fullName:)`; Android default = unavailable),
  `AuthViewModel.startAppleSignIn` (same finish path as Google; Apple's first-sign-in name prefills registration).
  The button shows only where `supportsApple` (iOS) AND `AuthProviders.APPLE_ENABLED` — flip that const to true once the
  owner has enabled Apple in Firebase Auth (OWNER_TODO). Android unchanged (no Apple button, gate renders identical).
- 22 Nov: owner enabled Apple in Firebase Auth → `AuthProviders.APPLE_ENABLED = true` (button on iOS only; Android has no
  `supportsApple`, so its sign-in screen is unchanged).
- iOS links (C3): `.onOpenURL` → (Google Sign-In redirect, else) `IosPush.openUrl` → shared `DeepLinkRouter` (same rules
  and vectors as Android's MainActivity): listing share links `pro-host.tech/listing/{id}?room=` (Universal Links,
  entitlement `applinks:pro-host.tech`, AASA already live), `prohost://<tab>`, `prohost://verify-email/success`,
  `prohost://redeem?code=` → `PendingPromoCode`. The shell gets tab, space, room and email-verified like on Android.
- iOS payment reminders + Arabic prompts: `PaymentReminders.add` on iOS = `IosPaymentReminders` (copy of Android's
  `PaymentCalendar`: same schedule and texts, en_US currency) → `PlatformActions.addCalendarEvent` iOS → Swift
  `CalendarBridgeImpl` (EKEventEditViewController, all-day, monthly recurrence; no calendar permission). To unify later:
  move `PaymentCalendar`'s schedule/description into commonMain once a shared USD formatter is equivalence-tested.
  `InfoPlist.strings` (en, ar) for the camera and location prompts.
- Apple payments, server side (D): `billing/appleCatalog.ts` (pure, tested: products `prohost.premium.monthly|yearly`,
  `appleStatusFor` → Play's BillingStatus, `appAccountTokenFor(uid)` = UUID from SHA-256("prohost-account:"+uid)),
  `billing/appleSubscription.ts` (Apple's `@apple/app-store-server-library` SignedDataVerifier; Apple Root CA G3 fetched
  from apple.com and pinned by SHA-256, fails closed; production then sandbox; `syncAppleSubscription` →
  subscriptions/apple_{originalTransactionId}, platform "ios", grant/remove through the EntitlementManager with source
  `app_store`), `billing/appleEndpoints.ts`: callable `verifyAppleTransaction` (ownership: appAccountToken must match the
  caller; untagged offer-code purchases go to the first verifying account) and HTTPS `appStoreNotifications`
  (ASSN V2; URL https://europe-west1-prohost-f766f.cloudfunctions.net/appStoreNotifications, to set in App Store Connect).
  Expiry sweep: App Store subscribers wait 2 days past expiry for Apple's notification (`store_wait`), no "ends soon" push
  while auto-renewing. Not yet: daily re-sync through the App Store Server API (needs an In-App Purchase key, owner).

- 22 Nov 2026 — Lesson (admin web): calling `kotlinx.datetime.LocalDate.toEpochDays()` directly from `:adminWeb` made Binaryen's
  `wasm-opt` reject the production build (`ref.cast ref must have ref type` on the returned Int). Keep date maths in `:shared`
  (e.g. `BookingTiming.progress`) and call that from the console.

- 28-29 Nov 2026 — State (all on `main`, deployed): debug round I2-I6 live (slots off only if unused, listing creation, booking life
  cycle, push routing, schema/security; strict `prodcheck` passes with 101 functions); admin "Grant Premium for free" (1 listing ·
  Unlimited) with the branded email; launch permission prompts on every start (Android 1.0.54 internal, TestFlight build 27); AI agent on
  the official Anthropic SDK (one request per reply, cached prefix, $2/day cap; aitest 42/42) and LinkedIn Company Page functions
  (not connected yet); deploy step retries quota and IAM-invoker failures. iOS 1.0.1 + 4 subscriptions in App Review. Tracker cleaned
  29 Nov (B1/C1/C2/I1 removed as superseded; B11, C6, C7, E6, E7, J5 added); open work by ID in `docs/ROADMAP.md`.
- 29 Nov 2026 — Lesson (tracker): the progress page knows only `done · running · partial · todo · blocked`; any other status
  (e.g. `doing`) silently shows as "To do".
- 29 Nov 2026 — H1: CLAUDE.md is an index (hard rules + topic table); detail in `docs/claude/*.md` (moved verbatim, proven with
  `scripts/docs/check_claude_rules.py --against`). Add new detail to the topic file; add a one-line rule to CLAUDE.md only for a hard "never/always".
- 30 Nov 2026 — Map markers design F (owner): one shared renderer (`shared/.../ui/map/MarkerArt.kt`, `CanvasDrawScope` on an
  `ImageBitmap`; Android → `BitmapDescriptor`, iOS → PNG `NSData` → `UIImage`), colours and rings in `MarkerColors.kt` (unit-tested);
  the Swift `MarkerImages` drawing and the Android `createCustomMarker`/`createClusterMarker` copies are gone. Shipped in Android 1.0.55
  and TestFlight build 28.
- 30 Nov 2026 — G1 (agent move) ProHost side: `instagram/runtimeSwitch.ts`, `adapter/agentAdapter.ts` (+ tests), lead hand-over in
  `website/officeLeads.ts`, `scripts/maintenance/agentmove.js`. Lesson: a source-scanning test must read `src/` (tests run from `lib/`,
  which has only `.js`); check such a test fails on a planted violation before trusting it.

- 2026-12-01: Red December (the only promo) live in both stores, website, agent; app 1.0.56 / iOS 1.0.2 carry the gift card + banner (no golden change: shown only 1-31 Dec). Instagram: 1 Dec media retired by the owner; manual video kit marketing/kit-december (24 videos, EN/AR) delivered.
- 2026-12-01: December video kit v2 (owner feedback): all 9:16, office/clinic wording (no room / غرفة), Lebanese-spelled Arabic narration, no URLs in videos, narration-driven timing (tempo 1.0, no silence > 0.8 s).

### 3 Dec 2026 — payment calendar in shared code (tracker H3)
- `PaymentCalendar` (schedule, texts, calendar hand-off) is one common file (`shared/.../ui/util/PaymentCalendar.kt`) for Android and
  iPhone; the Android file and the iOS copy `IosPaymentReminders` are gone. Per platform only: `formatUsdCurrency` (Android
  `NumberFormat(Locale.US)`, iOS `NSNumberFormatter` en_US) and which failure means "no calendar app" (Android
  `ActivityNotFoundException`, iOS any). Date reading proved equal to the old `SimpleDateFormat` (`PaymentCalendarDateTest`).
- 3 Dec 2026: gate baseline golden-v1058 (H3). Captured on `main` 729786b (run 47018092039); `parity-gate.yml` diffs against it,
  `approved-changes.json` emptied. First gate on it (run 47021359196): 285 compared, 0 not identical, 0 approved.
- 2026-12-03: Content studio (`marketing/studio/`, 9 skills in `.claude/skills/`, router `content-studio`): research → hook
  scorecard → AV script + `shots.json` → HTML kit or Remotion → mandatory contact-sheet self-review → cue-synced SFX mix
  at -14 LUFS; transparent overlays for editors. Lessons (in the skills): frame 0 must already read (first beat starts in
  place, key word lands at 0.3 s); captions never cross a sentence and split it evenly (no lonely last word, ≤ 22 chars at
  66 px); content centred slightly high in the safe zone; adaptive motion blur instead of fixed sub-frames (no ghosting);
  Arabic fractions/times need `dir="ltr"` islands; `--image-format=png` is required for alpha in Remotion.
- 2026-12-03: Studio review fixes from contact sheets: ComparisonCard's winner lifts instead of scaling (scaling pushed it
  past the vertical safe zone); `mix.js --keep-audio` normalises Remotion renders (and ducks music under their voice).
- 2026-12-03: Studio retargeted to Instagram (owner: "make it for instagram not youtube"): skills renamed
  `claude-instagram`, `instagram-agent`, `instagram-script-writer` and rewritten (Reel / carousel / Story hooks, cover +
  caption first line as one unit, caption + hashtags + alt text, outlier Reels from the Reels tab, sends/saves/watch time,
  trial Reels, calendars); new `kit/carousel.js` (one PNG per slide + sheet + grid crop + lint), `kit/covertest.js`
  (grid, Reels tab, full screen, feed; replaces the YouTube `thumbtest.js`), `templates/carousel-4x5.html` (counter and
  progress bar instead of arrows, EN/AR); Story safe zone 250 px top and bottom; Remotion overlays default to 1080×1920
  with per-aspect safe zones (`reel` / `feed` / `landscape`), ChapterTitle → `SectionTitle`; example project gets a Reel
  cover, caption and carousel; detailed guide `marketing/studio/HOW_TO_USE.md`. Lessons: a Reel cover is designed
  separately from frame 0 (the grid keeps only the middle 1080×1440); a centred card in a Reel must centre inside the
  safe zone, not the frame (the counter ran under the buttons); Lebanese Arabic copy keeps the English words the voice
  file lists (calendar, requests).
- 2026-12-03: Studio grid look by default + publishing + Insights + 6 skills (owner: "add many more skills and
  capabilities, record them all so any chat recognize what this could do, and make covers follow the grid look by
  default"): `kit/grid.css` and grid templates (`cover-9x16`, `post-4x5`, `story-9x16`, `carousel-4x5` rewritten,
  `?theme=dark|light`, `?lang=ar`); example cover and carousel rebuilt; `covertest.js` rhythm check (navy/paper vs the
  newest tile); `kit/new.js` (project starter) and `kit/reframe.js` (footage → 9:16 / 4:5 / 1:1, crop/pad/blur, overlays
  at set times, -14 LUFS, cover). Maintenance `igpublish` now does carousels and Reels with cover
  (`scripts/maintenance/igplan.js`, JPEG-only images), new read-only `iginsights` (permission confirmed, snapshot in
  `marketing/live/insights.*`). Skills now 15 (`instagram-grid`, `instagram-publisher`, `instagram-insights`,
  `arabic-rtl-copy`, `reel-from-footage`, `campaign-planner`). Records: `marketing/studio/CAPABILITIES.md`,
  `docs/claude/content-studio.md` (linked from CLAUDE.md), HOW_TO_USE J-L. Verified: all templates EN/AR dark/light lint
  0/0, example cover rhythm OK against `marketing/live`, reframe tested (overlay on 2-4 s, -14.0 LUFS), new.js end to
  end, dry run of every captions.json item; nothing published. Lessons: Reels buttons stay right in Arabic (150 px);
  Cairo's taller lines push bands past safe zones (shorten copy); ffmpeg `drawbox` writes no alpha; one Maintenance run
  at a time (a second dispatch cancels the queued one); likes far above reach on the live posts (judge by saves/shares).
- 2026-12-03: owner batch. PRs #53 and #27 merged. Legal notice F4 sent: 73 emails, 76 pushes; existing users from 17 Dec 2026;
  `LegalContent.kt` regenerated, so the app text follows in the next release. New Maintenance tasks `legalnotice` and `iamtrim`; the
  E8 apply was refused for the CI account (owner click). D8 map key live. J7 and the WhatsApp front desk (ProHost · Espy · practice)
  moved to the social-agent repo, branch `whatsapp-front-desk`. Lesson: this session can push only to its branch and `main`; it
  cannot delete branches (API 403, and the git delete is cut off).
- 2026-12-03: Instagram approval page (owner, via the launch session: "approve them from one link"). Private artifact
  https://claude.ai/artifact/K3Asx3isdMY76LLzzdcZD8: 26 items marked waiting (the December kit's 16 feed videos and 8 Stories, plus `story_office`/`_ar`). Each has a
  preview, key frames, caption, hashtags, link, id and date. The dates were moved forward to 4–31 Dec because nothing went out on 1 or 3 Dec.
  Approve / Ask for changes saves to the page's `approvals` collection.
  New grid-look covers for the feed videos (`marketing/kit-december/grid-covers/`, project
  `2026-12-03-kit-december-grid-covers`, lint 0/0); the owner picks grid or kit cover per video. Nothing was posted.
  Lesson: a review page with a `db` approvals collection gives the owner one link and gives later sessions their decisions.
- 2026-12-05: LinkedIn audit while J3 waits (owner question, no code change). The Page profile is manual. Posting now: native scheduling or
  an approved partner tool. Before approval: slow the comment poller to fit the Development tier (100 calls per member per day) and
  decide where `lipublish` reads its token (Connect LinkedIn moved to the social-agent project). Details: `docs/claude/agent.md`.
- 2026-12-05: LinkedIn page kit and 4-week plan (owner: "start now", no Orshot, post natively while the CM API is under review).
  Private artifact https://claude.ai/artifact/CwRooQ2drJBLTLhw44c29t with ticks saved in its `ticks` collection: 16 Page setup steps
  (logo, cover, tagline, About, Beirut, Lebanon as the Page location only, button to `/li`, Arabic version), a founder post gated until
  the Page is complete, 12 Page posts 7–30 Dec with media, captions, alt text and steps. Source `marketing/linkedin/plan.py` (writes
  README.md, plan.json and the site); two PDF documents, Page logo and cover, four LinkedIn cuts of the kit videos (`licut.py`: no
  "Link in bio" in voice or picture) and four `li_post*` images with a comment CTA. Instagram: plan re-dated
  from Sun 6 Dec. (Corrected the same day: the owner approved 4 items, not 26; the other 22 wait for his clicks.) Tracker J3, L4, K8, D7 updated; daily Gmail check for LinkedIn's answer (12:47 Beirut). Nothing was published.

### 3 Dec 2026 — owner short list and decisions
Owner list rewritten as numbered steps with direct links (`docs/OWNER_TODO.md` "Your list"); M1/M3/M4/M5 decided (`DECISIONS.md`);
tracker row M6 holds the "remind me later" items (reminder 10 Dec). No app code changed.

### 3 Dec 2026 — legal name in the website footer (owner request, Meta business verification)
Footer copyright on every page names the operator's legal name in Arabic and English (`build-seo-pages.js` footer(), `index.html`).

### 10 Dec 2026 — Parity Gate baseline photos pinned
Unsplash re-encoded two mock listing photos, so 25 renders differed from golden-v1058 with no app change. The gate now diffs against
`golden-v1058p` (same app, re-rendered 10 Dec) and reads the photos from `refs/design-shots/golden-v1058p-photos`
(`fetch_design_photos.sh`, `design-screenshots.yml` stores them for any frozen golden). No app code changed.

### 10 Dec 2026 — compact sign-up and compact listing flow (§125 steps 2-3)
Sign-up is one screen (full name + WhatsApp); photo, country and city are asked when first needed. Listing is two steps (Your place ·
Divisions), no cover photo, edits in the same modal (opens on Divisions), booked prices through Change price. New shared pure code:
`ListingBuilder`, `ListingDefaults`/`QuickPrice`, `FloorInfo`, `ListingPhotoStrip`; tests `ListingBuilderTest`, `ListingDefaultsTest`,
`QuickPriceTest`, `FloorInfoTest`, `ListingDivisionsTest`. Approved renders in `approved-changes.json`. Ships in 1.0.60 / iOS 1.0.4.

### 10 Dec 2026 — launch-track work (§125 step 4)
- D10 web console: create listing (#65, `ListingCreateDialog`: the app's wizard, the signed-in admin as owner, the app's draft and
  publish writes), the avatar on user cards and the price on listing cards (shared `ProMemberAvatar`, `lowestPriceSummary`); #56,
  #58, #66-#70 closed as N/A with reasons in `ADMIN_PARITY.md`. Left: #4 Security ID, #6 analytics events (owner, M6).
- E12: one instance per scheduled job; stale event retries dropped (favorites 1 h, Play RTDN 6 h); CI cost guard already in place.
- G4 follow-up: the 6 Dec errors were an outside scan, nothing to fix. H3: `PlayOfferText` needs no change.
- iOS lesson: `RegistrationRules.NAME_MAX` clashed with the `limits.h` macro in the iOS header; renamed (and `FloorInfo` MIN/MAX).

### 10 Dec 2026 — website: no "studio", coworking page, audience keywords
`/studio-rental` → `/coworking-space-rental` (301s kept for both old slugs); every page's keywords name the real audience (clinics,
therapists, doctors, offices, coworking, meeting and training rooms). Generated pages rebuilt from `scripts/website/seo-pages.js`.
Store texts (Play files, App Store metadata) match. CI: libfaketime install made robust (`install_faketime.sh`).

### 10 Dec 2026 — website: 3D home page; gate determinism
- `/` and `/ar` hero: interactive CSS 3D building (`public/home3d.css`, `public/home3d.js`, `/ar` via `build-seo-pages.js`
  `extraHead`/`HOME3D_VERSION`); 3D phone in "For professionals", tilt cards, scroll reveal; reduced-motion and no-JS fallbacks.
  Evidence: `node scripts/website/check-home3d.js` OK (/ and /ar, 320–1280 px, touch and mouse, motion, no-JS).
- Parity Gate: renders print the golden's version (`GOLDEN_VERSION_NAME` 1.0.58); the profile card's dash for an empty place is
  reverted pending the owner (DECISIONS.md, §125 sign-up). Expected next gate: only the approved prefixes differ.

### 10 Dec 2026 — listing saves: review findings fixed (owner: "make sure listings are saved and published properly")
- Owner saves are `mergeFields` (each sent field replaced whole) on Android, iOS (`FirestoreBridge.setDocumentFields`) and the web
  console (`replaceFields`): a deep merge kept removed hour prices, distribution keys and the booking window. Tests:
  `BridgedFirestoreGatewayTest.ownerListingSavesReplaceEachSentFieldWhole`, e2e removal case.
- Wizard: no auto-save after Publish/Save (it could turn a just-published listing back into a Draft); pin set when the map stops,
  address lookup survives Next; division D- codes kept (`ListingWriteVectorTest`); old Sunday flag shows as the Sun chip
  (`ListingBuilderTest`); drafts need the host's own name or address; Publish/Save wait for uploads ("Uploading…"); a failed edit
  stays open. Owner question added: admins editing booked divisions (DECISIONS.md).

### 10 Dec 2026 — sign-up: review findings fixed
- Read-only review of c09a3d1 (no blocker; nobody gets stuck). Fixed: Profile details saved "Lebanon" for a blank country (the
  menu's first entry); a slow device-country lookup could replace the country of a SIM number picked meanwhile (sign-up) or a
  country chosen in the requirements sheet; "Start over" kept the first account's name and number; on iPhone every sign-up opened
  with "no number to share" (the SIM picker is Android-only); the name is sent trimmed like the server checks it. iOS now has a
  device country (Settings region), like Android's locale fallback. Owner questions: phone-only legacy accounts, the location text.

### 10 Dec 2026 — owner's answers to the four app questions
- Owner: "hide the empty place line; do not lock booked divisions for admins; keep location text; delete old phone-only accounts".
- Profile card (`DrawerIdentityCard`): a member without a place has no place line; the member ID takes the row (the loading card
  keeps its dash). The 10 `profile*` / `profile_verify_email*` renders are on `approved-changes.json`.
- Admins keep the free edit of booked divisions; the location text before "Use my current location" stays. No code change.
- Phone-only accounts: none left (Maintenance `prodcheck`: 121 Auth accounts, all Google, password, Apple or the old email code;
  `authorphans`: the 37 without a profile all have an email). The phone provider was still on in Firebase Auth (no SMS fraud
  protection, billing on), so new phone-only accounts could still be made with the public key: new Maintenance step
  `authconfig retirephone` turns it off, refusing while any account still signs in by phone. Not run yet: it changes production
  Auth, so it waits for the owner's OK (M6). DECISIONS.md updated.


### 10 Dec 2026 — releases: Android 1.0.60 and iOS 1.0.4
- Android 1.0.60 (60) on Google Play production at 100 % (release-bundle 48533410017); probe 48549757659: production track 1.0.60,
  public store page still 1.0.58 while Google reviews it (`published.txt` stays 1.0.58 until it shows).
- iOS 1.0.4 (33) built from the release commit (ios-testflight 48537402974) and submitted for App Review with the new store text
  (no "studio", subtitle "Clinics, offices & coworking"), What's New without emoji (Apple refuses emoji). Fixed on the way:
  `asc_prepare.py` name/subtitle edits now use the editable app info's own languages.
- 11 Dec: both live — Google Play 1.0.60 on the public page (`published.txt` 1.0.60) and App Store 1.0.4 READY_FOR_SALE.

### 10 Dec 2026 — Red December boost ad and grid row
- 2026-12-10: Red December boost ad and grid row (owner request). Two 9:16 ads (English and Lebanese Arabic narration, hook "Your clinic
  costs you money every day.") and a 3-tile grid row that reads as one picture, EN and AR sets, in `marketing/red-december-boost/`
  (project `marketing/studio/projects/2026-12-10-red-december-boost/`). Lint 0 errors on all; EN -14.57 LUFS / TP -1.66, AR -14.34 / -2.19.
  The December kit plan on Instagram was cancelled (nothing from it was posted; its 18 Calendar day tasks removed and marked gone). Approval
  page v4 and three Calendar tasks for Fri 11 Dec. Kit: `mix.js --tp -2.5`, SVG blur fix in `motion.js`. TaskSync: `linkLabel`, `selfOnly`.
  Nothing was published. Details: `docs/OPS_LOG.md` 10 Dec.
- 2026-12-10: Red December ad v2 (owner's notes). Arabic in a Lebanese voice (ElevenLabs Fadi via Creative Claw, owner's OK, 11 credits)
  and Lebanese words (أسبوع not جمعة, ديسمبر not كانون الأوّل, no "studio"); listing is said to be the only paid part, free this December;
  "booking is always free" on the end card; new 3D motion. English got the same. EN 24.9 s, lint 0 / 9, -14.13 LUFS / TP -2.15; AR 28.0 s,
  lint 0 / 6, -14.43 / -1.75. Word fixes also in the grid tiles, cover, captions, voice file, Arabic skill and template. `mix.js` limits
  premix peaks before loudnorm. Approval page v5. Nothing published. Details: `docs/OPS_LOG.md` 10 Dec.
- 2026-12-10: Meta app campaign prepared (owner request): `marketing/meta-ads/` (setup steps with exact IDs, campaign spec, `create.js`
  that creates everything PAUSED once the owner links the app in Meta and saves a token). iPhone install ads need the Meta SDK, so
  iPhone gets traffic to the code page (SDK = owner decision, DECISIONS.md). LinkedIn plan kept (owner). Tracker L9.
- 2026-12-10: Meta app registered by the owner (ProHost, App ID `2128164094482376`); recorded in `marketing/meta-ads/campaign.json`
  (`app.metaAppId`, used by `create.js` by default) and the README, with the two App Dashboard save errors and their fixes. Meta's
  API can't create apps or set store IDs (checked in the v27.0 reference). No campaign exists yet: the token hasn't reached the session.
- 2026-12-10: Meta campaign kit set to the owner's brief (Arabic reel only, 5 USD over 3 days): lifetime budgets 3 USD Android installs
  + 2 USD iPhone traffic, Beirut-midnight start, currency and total checks in `create.js`. Still waiting for the owner's token.
- 2026-12-10: Meta campaigns created PAUSED in `act_39539665` (Android installs 3 USD, iPhone traffic 2 USD, 11-13 Dec, Arabic reel):
  campaigns, ad sets and creatives exist; the two ads wait for Meta's account security check (code 31), which only the owner can
  clear in Ads Manager. Token (pasted by the owner for this job) to be revoked after the ads are made.
- 2026-12-10: iPhone campaign changed to App promotion at the owner's request (new campaign 52551458870650; the Traffic one deleted).
  Meta limits it to iOS 14.4 and older without the Meta SDK (SKAdNetwork), so it will reach very few iPhones; owner's choice.
- 2026-12-10: Meta ads published by the owner and checked (both on the Arabic reel, in review, 11-13 Dec). Token revoked and deleted;
  Instagram publishing token verified unaffected (`igmedia`).
- 2026-12-11: Red December grid row live on @prohost.app (owner's OK in chat, "to your taste"): English set, bilingual
  EN + Lebanese AR captions (`captions.json` rdgrid3, rdgrid2, rdgrid1; files in `public/social/`), published with `igpublish` 03, 02,
  01; `igmedia` shows it as the top row (12 posts). Approval page, Calendar task and tracker L4 marked done. Details: `docs/OPS_LOG.md` 11 Dec.
- 2026-12-11: The owner turned that row down (tiles read alone, no Christmas, too plain) and asked for one creative Christmas
  picture across the three posts, 20+ samples first. Built `kit/banner.js` (panorama → 3 posts, seam lint, profile preview) and 22
  hand-drawn samples (`marketing/studio/projects/2026-12-11-red-december-xmas-banner/`), all lint-clean; gallery sent for the pick.
  Details: `docs/OPS_LOG.md` 11 Dec.
- 2026-12-12: The owner picked sample 12 (torn wrapping paper); published as rdxmas3/2/1, now the top row of @prohost.app
  (`igmedia` 48892909606). The owner archives the first row (rdgrid1-3) in the app. Details: `docs/OPS_LOG.md` 12 Dec.
- 2026-12-13: J3 LinkedIn Community Management API granted at the Development tier (100 calls per member a day). Social agent's
  comment poller given a daily budget first (social-agent 0db6d84, deployed: 4 calls every 90 minutes, at most 70 a day); next the
  owner presses Connect LinkedIn. Daily Gmail check turned off. Details: `docs/OPS_LOG.md` 13 Dec.
- 2026-12-13: J3 LinkedIn connected (owner pressed Connect). Checked read-only (social-agent `licheck`): token, scopes, organization,
  switch all good; fixed the retired API version (426 on every call → 202607), a stale Channels card, post-text escaping and the
  reply path (social agent deea9e0, f923cb0). Nothing posted. Kit status updated. Details: `docs/OPS_LOG.md` 13 Dec.
- 2026-12-13: LinkedIn kit P1 (7-slide PDF) ready to publish through the API (social agent 84939dd, `lipublish check P1`): Page
  "ProHost app", PDF uploaded, nothing posted; waits for the owner's yes on the exact text.
- 2026-12-13: LinkedIn kit P1 published with the owner's yes (his first line "Clinics sit empty…"): urn:li:ugcPost:7537954424518811648;
  text stored in full, link shortened by LinkedIn to lnkd.in and checked to lead to pro-host.tech/get with its UTM tags.
- 2026-12-13: LinkedIn video posts in the social agent (0e4d59d); kit P2 (video 1, empty office) checked ready, owner's yes for Mon
  14 Dec 10:00 Beirut. Comment reads answered 403: Connect now asks for the `_feed` comment permissions (acea855); owner reconnects.
- 2026-12-14: LinkedIn kit P2 (video 1, empty office) published at 10:00 Beirut with the owner's yes: urn:li:ugcPost:7538151057697304577;
  text stored in full, link shortened to lnkd.in and checked to lead to /reddecember with li_p2_v1. Comments read again since the reconnect.
- 2026-12-16: LinkedIn kit P4 "One clinic, five ways to rent it" (8-page PDF for clinic owners) published on the owner's request from the
  coordinator session: urn:li:ugcPost:7538923255634534402; link checked to lead to /list-your-office with li_p4_offices.
- 2026-12-10: YouTube Pro Host guide videos (owner request): 2 videos (sign-in → published listing; requests, Manage, edit and
  price, Renting Progress, revenue) × EN and Lebanese AR × Shorts 1080×1920 and landscape 1920×1080, from real app screens
  (Design Screenshots `data=tutorial`, refs tutorial-v2 and tutorial-v2b; `Tap.LastLiteral` for taps behind a sheet) with
  every amount, place and phone blurred (`prep.py`). Project `marketing/studio/projects/2026-12-10-youtube-pro-host-guide/`.
  App text issues seen in the renders listed in DECISIONS.md for the owner. Nothing published. Details: `docs/OPS_LOG.md` 10 Dec.
- 12 Dec 2026 — Google compliance follow-up: Cloud Logging read at every severity (new read-only `logerrors HOURS:logs` /
  `HOURS:any:text`); no new demand, only the reinstatement's Access Transparency entry. Hosting serves. Server fix: Forgot password
  for an address with no account no longer crashes (`isNoAccountError`, account lookup first). Details: `docs/GCP_IAM.md` 12 Dec.
- 13 Dec 2026 — E2 App Check: 60.7 % of 61 calls verified in 7 days (target ≥ 99 %); stays unenforced, re-measure 27 Dec.
- 13 Dec 2026 — Abuse reports on the stolen App Engine key drafted, not sent (the owner reviews first).
  - Drafts for RackNerd (23.95.170.108, 198.23.132.121) and Zappie Host (185.121.179.67).
  - Evidence, with the raw audit entries kept past Logging's retention: `docs/drafts/abuse-evidence-2026-11.md`.
  - Maintenance gained read-only `logerrors range:`/`rangejson:` and multi-IP `ipwhois` with abuse contacts.
- 14 Dec 2026 — How the App Engine key leaked: the repo is public, and commit `2d2b36d3` stored the key base64-encoded in `.env.example`.
  - Other paths were checked and ruled out.
  - The upload keystore, its passwords and the API keys are exposed too.
  - Owner steps U1–U6 in `OWNER_TODO`; the "private repo" wording is corrected.
- 14 Dec 2026 — LinkedIn step 2 (owner's OK): the Page's Custom button opens `list-your-office` tagged `utm_source=linkedin`;
  `officeLeads.ts` labels those leads LinkedIn (email badge, alert, address-book tag `linkedin`). Kit item s13 updated.
  Details: `docs/OPS_LOG.md` 14 Dec.
- 14 Dec 2026 — §132 step 1: sales API `salesAdapter` (B1 lookupUser, B2 getStatus), verified payments ledger for Play + App
  Store, `sales_*` rules deny-all + test, Maintenance `salesadapter`, `docs/SALES_API.md`. Steps 2 (invites, drafts, tagging, app
  approval card) and 3 (payment push) next. Details: `docs/OPS_LOG.md` 14 Dec.
- 14 Dec 2026 — §132 step 1 deployed and checked (`prodcheck` clean). Step 2a: B5 tagging and B3 email invites (`docs/SALES_API.md`).
- 14 Dec 2026 — §132 step 2b (server): B4 `createDraftListing` with agent-suggested prices for new drafts only (QuickPrice mirrored
  in TypeScript with shared vectors), `preparedByAgent` / `approvedByHostAt` server-only (rules + tests), approval = publish.
  Next: the app's "review and publish" card, B3 phone join links, then B6 push. Details: `docs/OPS_LOG.md` 14 Dec.
- 14 Dec 2026 — §132 step 2c: B3 phone join links (server, `claimJoinLink`, `/join` page) and the app side (join link handling,
  agent-draft banner, EN + AR strings). Next: CI, then the Android + iOS release, then B6. Details: `docs/OPS_LOG.md` 14 Dec.
- 14 Dec 2026 — §132 step 3: B6 payment events to the console (`sales/salesPush.ts`: queue, push with an ID token, retries,
  alert, backfill on link, voided-purchase sweep). Sends once the console gives its push URL. Details: `docs/OPS_LOG.md` 14 Dec.
- 14 Dec 2026 — §132 release: Android 1.0.61 on Play production at 100 % (in Google review), iOS 1.0.5 (34) submitted for App
  Review. Both carry the join link and the agent-draft card. Details: `docs/OPS_LOG.md` 14 Dec.

### 16 Dec 2026 — Part B live: the app link with the sales console is on (owner's go, voice, relayed 16:03Z)
- `claude/epic-sagan-641uup` fast-forwarded to main (679965e1..c1c342cb); `build-and-deploy.yml` run 49841028952 green (all test
  jobs; `salesInvitedToConsole`, `salesActivatedToConsole`, `salesListingToConsole` created). Console side: social agent main
  1c40f2f, deploy 49841125478 green.
- Switch-on (Maintenance, each success): here `salesadapter caller run-agent@social-agent-999… apply` (49843548052, audience = the
  run.app URL) and `salesadapter push …/salesEvents apply` (49843806186); console `saleslink apply` (49843272046) and
  `saleslink adapter <run.app URL> apply` (49844069798). Read-only checks 49844317584 (here: active, caller, audience and push set,
  queue empty, test pushes off) and console 49844316300 (incoming from run-triggers@prohost-f766f, adapter set, 0 events).
- Unit protocol: learn (existing B1–B6) → plan (missing status events) → execute (step 4) → compare (cross-repo 30/30, emulator
  23/23, functions 277/277) → confirm (owner's go, deploys green, both sides read back). No app UI change.
- 19 Dec 2026 — Firebase phone sign-in provider off (owner's OK; Maintenance `authconfig retirephone`, no account used phone).
- 19 Dec 2026 — Owner's five app texts + pushes in the app language, on branch `claude/sharp-clarke-w4rlh2` for the next release
  (not merged, not released until the owner's go). Rules test for `appLanguage`; e2e Arabic push test; renders to approve after the gate.
- 19 Dec 2026 — Tablet layout (owner: "the app should look different on tablets"; every page in it; reviewed before any release), on the
  same branch, switched OFF (`AdaptiveLayout.tabletEnabled = false`, so phones and the five-texts release are unchanged): width classes,
  side rail in the shell, reading width / list gutter / card grids / two panes (Explore list beside the map) on every page, dialogs
  capped. Tablet renders of every page: "Design Screenshots" with `tablet=true` (`TabletScreenshotTest`); its check fails on any page
  without a tablet layout. Open: the owner's answers (iPad now? texts first?), then his review of the tablet renders.
- 19 Dec 2026 — iPad on the same branch (owner: texts + Android tablets + iPad in one release): `TARGETED_DEVICE_FAMILY` 1,2, iPad in
  all four orientations, `presentAnchored` for share sheets (iosMain) and a centred anchor for the Swift pickers, iOS CI on an iPad
  simulator too, iPad 13" store screenshots in `ios-screenshots.yml` and `asc_prepare.py`. Switch still off; nothing released.
- 19 Dec 2026 — Tablet + iPad verified on the branch: phones unchanged (Parity Gate 285 compared, 0 not identical), 171 tablet renders
  with a tablet layout on every page, iOS CI on iPhone + iPad simulators green. Fixes: My Rentals switch width on tablets, centred
  iPad popovers, store-screenshot test closes a late location prompt. Next: the owner's review, then his go.
- 19 Dec 2026 — Owner's questions answered (report only): social-agent Actions blocked by the free-minutes limit (ProHost unaffected,
  public); WhatsApp owner alerts already live and switchable in the agent console; Play Console items checked, Location Permissions
  declaration due 27 Jan 2027 (browser-only); Explore filters cover every pricing type in the data, missing date/shift/time/people
  filters offered for his go. New read-only Maintenance task `listingoptions` (pricing types, division types, shifts, price spans).
- 19 Dec 2026 — Explore filters (owner's go, voice 20:26Z): `ui/util/ExploreFilter.kt` (pure room-level filters: division type, how
  it's rented, price in one unit, people, When via `DateSlots`), `DiscoveryFilterState` gains `priceUnit`/`date`/`shift`/`fromHour`/
  `toHour`/`people`, `DiscoveryViewModel` follows `booking_occupancy` only while a day is set, Clear resets everything, the map gets only
  matching rooms, new sectioned filter window (24 strings EN + AR, 3 unused removed, iOS catalog regenerated). Tests
  `ExploreFilterTest`, `DiscoveryFiltersViewModelTest`; renders `filters` (approved) and new `filters_2` (filled in).
  Verified on ab29de39: unit tests + build + R8 green (626 run, 0 failed); Parity Gate run 50538822882 "285 compared, 0 not
  identical, 5 extra, 75 approved"; tablet run 50540621221 "6 tablet renders checked; without a tablet layout: none"
  (refs/design-shots/tablet-1219-filters); iOS CI, Admin Web, Migration Checks green. Not released (owner's go).
- 21 Dec 2026 — Owner approved the release screens (Android 1.0.62 + iOS 1.0.6); the release waits for GitHub Actions (his re-subscribe
  planned 23 Dec) and his go. Maximum capacity (owner, same day) on its own branch `claude/max-capacity`, not merged: the division
  sheet and the whole place ask "Maximum capacity" (not per-attendee rooms); Save division / Publish / saving an edit wait for it
  (`ListingDivisions.missingCapacity`, `ListingDivisionsTest`); 4 strings EN + AR, `division_capacity` removed; renders
  `listing_wizard*`, `listing_division_sheet*`, `listing_edit*` change (approved prefixes, why updated).
- 21 Dec 2026 — Owner (voice): Maximum capacity goes into this update. `claude/max-capacity` fast-forwarded into the release branch
  `claude/sharp-clarke-w4rlh2`; the release (Android 1.0.62 + iOS 1.0.6) still waits for his go; nothing merged to main.
- 21 Dec 2026 — Capacity renders `listing_division_sheet_2` (a room with 3) and `listing_edit_2` (an older listing that still needs
  it). Lesson: a render's `Tap.Scroll` only reached lists (`performScrollToNode` needs a lazy list); forms are plain scrolling
  columns, so a scroll-only step now tries every scroller, then `performScrollTo` on the node. Capacity checks green on
  `claude/max-capacity` (unit tests, Parity Gate 285 compared / 0 not identical, iOS, Admin Web, Migration Checks).
- 21 Dec 2026 — Launch background (owner, voice 11:16Z): launch screen, loading screen and sign-in steps share one flat colour
  (`ProHostColors.launchBackground`, mirrored by Android `splash_background` and the iOS `LaunchBackground` asset); the blurred
  sign-in photo and the satin splash art are no longer drawn. Branch `claude/launch-background`, joined the release branch
  (1.0.62, owner 11:17Z); approvals `splash`, `auth_`.
- 21 Dec 2026 — Launch background, second take (owner 12:09Z): the blurred room photo (`BrandBackdrop()`) on the loading screen
  and the sign-in steps, and baked into the iOS launch screen; the flat colour token is removed. In-app trial on its own branch.
- 21 Dec 2026 — In-app background (owner 13:29Z, chosen): every in-app page on the same blurred photo, window-aligned
  (`brandBackdropBackground()`), on `claude/inapp-background` for 1.0.62 / iOS 1.0.6; nested whole-page Scaffolds transparent.
- 21 Dec 2026 — Release go (owner 16:16Z): tablet layout switched on (short-side rule keeps phones on their side unchanged), Android
  1.0.62 (62) and iOS 1.0.6 notes; merge and store steps after his Allow.
- 21 Dec 2026 — Released (owner's Allow): `main` 0fe0c3c3 deployed; Android 1.0.62 on Play production 100 % (in Google review);
  iOS 1.0.6 build 35 submitted, WAITING_FOR_REVIEW, with iPhone + iPad screenshots.
- 22 Dec 2026 — iOS 1.0.6 live (iPhone + iPad); Android 1.0.62 still in Google's review (public page 1.0.61).
- 24 Dec 2026 — Android 1.0.62 live on Google Play (public page 1.0.62); `published.txt` 1.0.62. Both 21 Dec releases are live.
- 24 Dec 2026 — Premium · 1 listing $8.99 / $89.99 for new subscribers: Play now, App Store from 25 Dec (owner's Allow); Maintenance `singleprice`, `asc_prepare` start dates.
- 25 Dec 2026 — Agent codes (owner's go to build, voice), branch `claude/agent-codes`, not merged and nothing deployed: server
  (`agentCodes.ts`, adapter ops, net amount per payment, `appleOfferEligibility`, Maintenance `agentoffers`), app ("Have a code?" on
  the Premium page, `/c/` links, install referrer, iPhone Paste), site page `code.html`, App Store step `agentoffers`.
  Strings EN + AR. Deploy order: console, functions + rules, site, app release, then the store offers (App Store last of all).
- 25 Dec 2026 — Agent codes: server and link page live (a7a0cee). On the branch, for the next release: `prohost://c/{CODE}` from the
  link page's button (social apps' browsers don't open App/Universal Links), Paste on Android, `AgentCodePathTest`.
- 25 Dec 2026 — Release texts ready on the branch (Android 1.0.63 (63), iOS 1.0.7): agent codes only. No upload before the owner's go.
- 25 Dec 2026 — Website: `/academy` (footer link "Agent Academy" on the home page) leads to the agents' e-learning course, which lives in the
  sales console behind their sign-in (owner, 16:28 and 17:21). `public/_redirects` and `firebase.json` say the same. Nothing else changes.
- 27 Dec 2026 — E2 App Check: 20.7 % verified (mostly the iOS screenshot simulator's demo account); stays unenforced, next 17 Jan.
- 28 Dec 2026 — Red December removed from the app on `claude/premium-without-red-december` (Android and iPhone); waits for the end of the offer and the owner's yes.
- 1 Jan 2027 — L7: Red December ended in both stores, on the website and for the agent; agent-code discounts untouched.
- 1 Jan 2027 — Explore filters checked (owner, voice: "make sure everything in the filters works and really brings what is asked").
  Branch `claude/filters-check` (on top of `claude/premium-without-red-december`), not merged, not released. The live app and the update had
  the same filter logic. Right already: space type, division type, how it's rented, verified, day / shift / hours, Clear, no results.
  Wrong, now fixed with tests: (1) price read only a room's lowest price, so a $55 shift was not found at $50–60 and the slider stopped at
  the lowest price; (2) price ignored the chosen day, shift or hours; (3) a slider stop at 15.7 showed $15 but hid a $15 room; (4) a
  per-person room showed for group sizes no tier covers, and its price ignored the group size; (5) a listing whose country was typed "لبنان"
  or "lebanon" was missing under Lebanon; (6) the search missed country names, English type names in the Arabic app and ة/ه spellings; (7) an
  unpriced hourly place borrowed its monthly figure. Live data read with `listingoptions` (run 53161051467): 1 live listing, 2 rooms,
  none states a capacity, so the People filter can't narrow them. Known limit, unchanged: with a day set, bookings are followed for 60
  listings at most (`MAX_OCCUPANCY_LISTINGS`).
- 1 Jan 2027 — Website: the incentive program in 3D at the top of `/` and `/ar`, a side menu on phones, and the phones' quick button (owner, voice), all
  OFF (`scripts/website/home-top.json`). Goes on with the owner's yes once `/refer` takes requests.
- 1 Jan 2027 — Website, second round (owner, voice 19:38Z, "a translation, not another design … Free to book we stopped … everything 3D modelled"): `/` and `/ar` are
  one page (`scripts/website/home.js`); booking is no longer advertised as free on any page or share picture; facts checked against this branch's code (7 corrected:
  verified phone, weekly repeat, one-tap accept, one dashboard, number never shared, live pins, requests on WhatsApp); the two films that still offered "4 months free"
  are new ones in both languages; the building, phone and small models are real Blender models (`scripts/website/site3d/`), and everything starts without a tap.
  Still saying "free to book" outside the website: both stores' texts, old marketing scripts. Not live.
- 2 Jan 2027 — App health (owner, voice: any crash and any malfunction recorded, one who checks it every 3 days). Branch `claude/failure-log` on top of
  the one update, not merged, nothing deployed: record on both phones and in the server functions, console tab, alert mail, summary every third day
  (`docs/claude/app-health.md`). Deploy order: functions + rules + indexes (TTL), console, then the apps. Before the release: the privacy policy's sentence
  and Apple's "Other Diagnostic Data" (`docs/APP_STORE_PREP.md`); after the deploy: Maintenance `apphealth` with `admins on`.
