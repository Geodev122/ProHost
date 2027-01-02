# App health: what works, what fails

Owner, 2 Jan 2027: the app records any crash and any function that fails, so that it can be watched after the release; one who checks the
records reads them every three days. Nothing here costs money: our own Firestore and functions.

## What is recorded
- **Phones** (`shared/.../util/AppHealth.kt`): for each function in `HealthOp` how often it `started`, was `ok`, `failed`, was stopped by the
  person (`user`: wrong password, purchase closed, no internet, a limit) or `queued` (kept on the phone without internet). For a failure also a
  code, a fixed name of the app's own (`detail`, `screen`), the time. With each batch: system, app version, build type, system version, device
  model, language, a random number of the installation.
- **Server**: every function that throws something other than an `HttpsError` of its own (`serverFailures.ts` `watched`, `noteCaught`). Write new
  triggers and schedules with the wrappers in `lib/triggers.ts`, new callables with `lib/callable.ts`: both are watched. A function that runs out of
  time or memory is only in Cloud Logging.
- Not recorded: the activity log call (its last line after signing out is always refused) and `recordAppHealth` itself.
- **Never**: what people type, names, emails, phones, places, ids, tokens, prices, messages, the account. Every value passes `cleanCode` (a short
  machine code, else UNKNOWN) or `cleanName` on the phone and again on the server (`healthRules.ts`). Don't add a free-text field.
- It doesn't ask for Analytics consent, like crash reports: no account, no behaviour, only whether a function worked. `public/privacy.html` has
  to say so before a version with it goes out.

## Rules for code
- A save goes through `AppHealth.watch(HealthOp.X) { … }` in the repository; a server call through `RecordedFunctions`, an upload through
  `RecordedStorage` (`RecordedGateways.kt`; `AppHealthTest` fails when a call of `FunctionsGateway` is left out). Sign-in, purchases and plans are
  recorded inside `AnalyticsTracker`'s functions, whatever the person chose for Analytics.
- A new function needs its id in `tests/vectors/app-health.json`, `HealthOp`, `OPS` + `OP_NAMES` (server) and `OP_LABELS` (console).
- An Android Firestore write uses `awaitWrite()` and notes its failure with `SaveFailures.note`: an answer that comes after the caller stopped
  waiting is then `offline_send`.
- Nothing in `AppHealth` may throw, wait or touch the disk on the caller's thread. Saved 1.5 s later, sent a minute later in one batch, retried
  slower each time (an hour at most), started again when the phone is back online. A batch keeps its number until answered, so it counts once.
- Crashes: Android's uncaught handler before Crashlytics' own, and the system's list of ends (frozen, native crash, memory) at the next start; on
  iPhone Kotlin's unhandled-exception hook, and Crashlytics' "crashed last time" for any other. What the hook notes goes through `putNow`: a plain
  `put` can be lost as the app ends, and the next start then counted the same crash again. The stack traces stay in Crashlytics only.
- Robolectric never records (it starts `ProHostApplication` too). Debug builds are recorded apart (`build: debug`) and never alert.

## Server
- `recordAppHealth` (signed out allowed, 30 a minute for each address), `appHealthRound` (hourly at :20), `adminAppHealth` (the console).
- `app_health_failures` 30 days, `app_health_issues` and `app_health_daily` 90, `app_health_batches` 20: deleted by TTL on `expireAt`. Server only
  (`firestore.rules`).
- Alert mail: one for everything that is due, never one for each failure. New: at once; the same again: after 10 more and a day later at the earliest;
  connection codes only after 10. Once a day the server itself looks for live places that Explore's query can't return (`explore_check`).
- Summary mail every three days, 8 to 20 o'clock in Beirut, one line for each function; the subject says ALL FINE, n FAILURES or NO REPORTS.
  NO REPORTS is not "fine": nobody used a version that records, or recording is broken.
- To: admin@. Others in `app_config/app_health`: `mailTo` (addresses), `mailAdmins: true` (also the admin accounts' own mailboxes). Maintenance
  `apphealth`: empty `code` = status in numbers, `admins on` / `admins off`. No address in code, in workflow inputs or in logs.

## Seeing it
- Console > App health (`adminWeb/.../HealthTab.kt`): how often each function worked, with every version, the kinds of failure, the newest first; filters for
  system, function and period; "Test builds" shows the debug ones. Its picture: `refs/design-shots/console` (Admin Web workflow, made-up answers).
- Tests: `AppHealthTest.kt`, `functions/src/health/appHealth.test.ts`, "app health" in `tests/e2e/flows.test.js`, and `test7Records` of the iPhone pages
  (`ios-pages.yml`): a refused accept, a wrong password and two real crashes, read back from the server.
  The same on an Android phone emulator: `tests/android/records.py` (`android-records.yml`, results at `refs/design-shots/android-records`), with a debug
  build made with `-PwithTestServer` (`app/src/testServer`) that is set up for the local server only and can't reach the live project.
