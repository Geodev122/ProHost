# Google Cloud IAM inventory — project `prohost-f766f` (ProHost)

Snapshot of 2026-11-01, copied from the Cloud Console (IAM and Service Accounts pages). Principals, roles and key **IDs** only —
key IDs are public identifiers; never write key material, tokens or passwords here, in code, in logs or in chat.
Re-take the snapshot after any IAM change.

## CURRENT STATE after the 4 Nov 2026 hardening (read this first; it supersedes older lines below)

Done by Claude with a temporary admin account (`claude-remediation`, to be deleted); scripts in `scripts/gcp-remediation/` (each stage supports
`DRY_RUN=1`; rollback backup of IAM/Run/keys/secrets was taken before changes and is NOT committed). Full before/after: `docs/GCP_AUDIT_2026-11-04.md`.

- **Default compute SA (`646730915838-compute@…`, runs 86/87 services) no longer has Editor** (removed 4 Nov 15:18 UTC, health window clean). It now holds only:
  datastore.user, firebaseauth.admin, firebasecloudmessaging.admin, pubsub.publisher, storage.objectUser, logging.logWriter, eventarc.eventReceiver, run.invoker,
  artifactregistry.writer (+ repoAdmin on repo `gcf-artifacts`), cloudquotas.admin, secretmanager.secretAccessor, serviceusage.serviceUsageConsumer, monitoring.metricWriter,
  cloudtrace.agent, serviceAccountTokenCreator on itself (signed URLs), plus pre-existing extensions viewer / Subscribe-with-Google / recommender viewer.
  Chosen from IAM Recommender usage (23 permissions exercised in 46 days). **`aiplatform.user` was removed too** (Vertex not needed). If something
  starts failing with PERMISSION_DENIED, check this list first; instant rollback = `scripts/gcp-remediation/99-rollback-editor.sh`.
- **Six group runtime service accounts exist, unused yet**: `run-admin`, `run-auth`, `run-billing`, `run-ig`, `run-public`, `run-triggers` (@prohost-f766f.iam.gserviceaccount.com), each with
  narrow roles and token-creator on itself; grouping in `scripts/gcp-remediation/services.map`. **They are applied only by a source deploy** (set `serviceAccount` in the
  function options; `setGlobalOptions` is in `functions/src/index.ts`). Editing a service with `gcloud run services update` FAILS: Firebase's Artifact Registry policy
  `firebase-functions-cleanup` deletes function images older than 1 day (two canary attempts on `sitesitemap`/`legaldocumentpage` failed safely and left a not-ready
  latest revision until their next deploy). Do the switch group by group via CI, public/trigger groups first, then watch Cloud Run 5xx and PERMISSION_DENIED logs.
- **Per-service identity rules found by the 4 Nov code audit (read before moving any function):**
  1. **Google Play access is tied to the runtime service account.** Subscription checks, the live-offers lookup of the DM agent and the Play Integrity decode at sign-in use
     the function's own credentials (ADC), and only the default compute account is invited in Play Console › Users and permissions. A function that reaches Play must stay on the default
     account until its group account is invited there with the same permissions and Maintenance `playcatalog` / `integrityprobe` pass under it. 19 functions reach Play (list and guard:
     `functions/src/lib/identityGuard.test.ts`, which fails the build if one gets a group account before `PLAY_INVITED_GROUPS` says it may): billing 12 incl. `verifyAndRestorePurchase`, `playBillingRtdn`,
     `expirePackages`; `assignInitialRole`, `forceProHostUpgrade`, `revokeProHostRole`; `igWebhook`, `igDmPoll`, `igCommentPoll`, `igFollowUps`, `waWebhook`; `onMaintenanceRequest`. *(10 Dec 2026, G4: the five agent functions left ProHost; `agentAdapter` (run-ig) still reads Play offers; the current list is `PLAY_REACHING` in `identityGuard.test.ts`.)*
  2. `igSheetSync` writes the control-room Google Sheet/Drive as its runtime account: share the sheet with `run-ig@…` (Editor) before moving it. *(Retired 10 Dec 2026: `igSheetSync` was deleted; the Sheet belongs to the social agent now.)*
  3. In firebase-functions v2 the `serviceAccount` option is also the identity Eventarc and Cloud Scheduler use to call the function, so each group account has run.invoker + eventarc.eventReceiver.
  4. CI can attach the new accounts: the deploy account has project-level serviceAccountUser/tokenCreator and an explicit serviceAccountUser binding on every `run-*` account; the Pub/Sub and Eventarc
     service agents hold tokenCreator/serviceAgent. Deny policies could not be read (permission).
  5. Group account extras added after the audit: `run-auth` + FCM (office leads push), `run-billing` + Pub/Sub publisher (billing self-test).
  Status (4 Nov 2026): batch 1 `legalDocumentPage`, `listingShareLanding`, `siteSitemap` → `run-public`; batch 2 18 triggers → `run-triggers`; batch 3 20 auth/website/mailing → `run-auth`; Play Console now has `run-billing` and `run-ig` invited (all permissions; consider trimming to financial data + orders/subscriptions); Play access proven for both by the `playcatalog` task (canary `onMaintenanceRequest`); `run-ig` Editor on the "ProHost IG Automations" Sheet; batch 4 `igSheetSync`, `igTokenRefresh`, `igWebhook`, `igDmPoll`, `igCommentPoll`, `igFollowUps`, `waWebhook` → `run-ig` (+ `firebaseauth.viewer` for the account lookup); `onMaintenanceRequest` → `run-billing`. batch 5 (billing: 14 functions) → `run-billing`. Remaining on the default account: `assignInitialRole`, `forceProHostUpgrade`, `revokeProHostRole` (Play) and the other admin callables (`requestListingVerification`, …). Owner to-dos: `docs/OWNER_TODO.md`. Hosting is taken down by Google's policy case (see docs/GCP_AUDIT_2026-11-04.md), not by these changes.
- **Firestore (default, europe-west1)**: point-in-time recovery ON, delete protection ON, daily backup (7 d) and weekly Sunday backup (8 w) schedules.
- **Firebase Storage bucket `prohost-f766f.firebasestorage.app` (US-EAST1)**: public access prevention enforced, versioning on, soft delete 7 d. It holds `id_documents/`.
- **Monitoring**: email channel "ProHost owner email" (owner) and log alerts: SA-key-created, Project-IAM-changed, VertexAI-or-Gemini-use, Compute-resource-created,
  ApiKey-created-or-changed. Data Access audit logs on for iam, secretmanager, cloudresourcemanager, aiplatform. `_Default` log retention 90 d.
  No uptime checks yet. `gcloud alpha` can't be installed here (proxy blocks dl.google.com): use the Monitoring REST API.
- **Vertex**: owner confirmed the 25 Oct GPU `CreateCustomJob`s (marketing-gpu lip-sync) were theirs; they moved to another provider and Vertex is not needed. `aiplatform` stays disabled.
- **Not changed / open**: `prohost-f766f@appspot` Editor + key `e5b6952d…` (used from `23.95.170.108` python-requests and `185.121.179.67` Windows browser, 29 Oct to 2 Nov;
  it also changed Auth config and App Check debug tokens) — owner could not confirm it is theirs, **recommended: disable the key**; both `firebase-adminsdk-fbsvc` keys and its ~30 roles;
  public (`allUsers`) invoker on callables (needed by onCall; auth is in code); App Check unenforced; Maps keys untouched (owner unsure which APIs are used — measure usage first);
  secret rotation (BOOTSTRAP_SECRET, EMAIL_VERIFICATION_SECRET, SMTP password); unused-API cleanup left off on purpose (owner enabled the 16 Cloud Hub APIs to use them); single owner.
- **Temporary access to remove when done**: service account `claude-remediation@prohost-f766f` (and the environment secret `GOOGLE_REMEDIATION_CREDENTIALS_JSON`);
  read-only audit key `60ca2966…` of `claude-readonly` (delete after final verification, with the owner's OK).
- Sandbox notes: `CLOUDSDK_AUTH_ACCESS_TOKEN` in the environment overrides activated service accounts: run `env -u CLOUDSDK_AUTH_ACCESS_TOKEN gcloud …` (never touch the proxy/TLS
  variables). `*.run.app` is blocked by the proxy (403), so endpoints can't be smoke-tested from the sandbox. The remediation SA can't list Eventarc triggers or Scheduler jobs and
  has no `iam.roles.create` (use predefined roles).

- **Update 5 Nov 2026:** Google confirmed an active policy restriction on the project (quota increases refused; Hosting serving off: "Site Not Found" even on prohost-f766f.web.app). Owner decisions: keep the appspot key, leave the firebase-adminsdk keys, keep the meta-ads-play key.
  Claude enabled `billingbudgets.googleapis.com` (budget still to be created by the owner or with a billing role). Second-owner invitation for psy.geo.elnajjar@gmail.com must be sent from the console. Full history: `docs/OPS_LOG.md`.

- **22 Nov 2026 (owner):** CI account `firebase-adminsdk-fbsvc` gained **Monitoring AlertPolicy Editor** and **Monitoring NotificationChannel
  Viewer** (for Maintenance `alerts`). Log-based alert policies also need **Logs Configuration Writer** (`logging.notificationRules.create`;
  granted by the owner the same day; `alerts apply` run 203 created the 3 policies).

- **23 Nov 2026:** batch 4 → `run-admin`: `purgeDemoContent`, `backfillEmailVerified`, `configureGa4ApiSecret`, `getAdminAnalytics`,
  `backfillProHostUpgradeDates`, `migrateLegacyListingFields` (Firestore + Auth + Storage only). Still on the default account on purpose:
  `assignInitialRole` (Play Integrity decode needs Play Console access), `deleteOwnAccount`, `forceProHostUpgrade`, `revokeProHostRole` (Play).
- **29 Nov 2026:** owner invited `run-admin` in Play Console (View app information, View financial data, Manage orders and subscriptions).
  Canary `onMaintenanceRequest` under `run-admin`: Play catalog, Play Integrity decode and purchase lookups all pass (purchases needed ~8 h for
  the new permissions to apply). `assignInitialRole`, `deleteOwnAccount`, `forceProHostUpgrade`, `revokeProHostRole` → `run-admin`;
  `PLAY_INVITED_GROUPS` = billing, ig, admin. Every Play-reaching function now runs on a group account (none on the default compute account).

## Project IAM (Include Google-provided role grants was off) — snapshot of 1 Nov, partly superseded above

| Principal | Purpose | Roles |
|---|---|---|
| `geo.elnajjar@gmail.com` (Georges El Najjar) | Owner | Owner (Legacy) |
| `firebase-adminsdk-fbsvc@prohost-f766f.iam.gserviceaccount.com` | Firebase Admin SDK; believed to be the CI `FIREBASE_SERVICE_ACCOUNT` (unconfirmed) | Agent Platform user, Firebase Crashlytics Viewer (owner, 28 Nov 2026), Android Management User, App Engine Deployer, Cloud Datastore backup schedules admin, Cloud Datastore Owner, Cloud Deploy Admin, Cloud Deploy custom target type admin, Cloud Functions Admin, Cloud Scheduler Admin, Cloud Storage for Firebase Admin, Commerce Price Management Private Offers Admin, Financial Services Viewer, Firebase Admin SDK Administrator Service Agent, Firebase App Check Admin, Firebase App Distribution Admin, Firebase Authentication Admin, Firebase Extensions Viewer, Firebase Rules Admin, Firebase rules Firestore service agent, Logs Viewer, Payments Reseller Admin, Payments Reseller Products Viewer, Payments Reseller Promotions Viewer, Payments Reseller Subscriptions Editor, Pub/Sub Publisher, Secret Manager Admin, Service Account Token Creator, Service Account User, Service Usage Admin, Vertex AI agent sandbox service agent |
| `646730915838-compute@developer.gserviceaccount.com` | Default compute service account (Cloud Run functions run as it unless overridden) | Billing Account Usage Commitment Recommender Viewer, Cloud Run Invoker, Editor (Legacy), Eventarc Event Receiver, Firebase Extensions Viewer, Subscribe with Google Developer, Vertex AI Custom Code Service Agent, Vertex AI Service Agent |
| `prohost-f766f@appspot.gserviceaccount.com` | App Engine default service account | Editor (Legacy), Firebase Extensions Viewer |
| `ext-firestore-send-email@prohost-f766f.iam.gserviceaccount.com` | Trigger Email extension (`mail/{id}` → email) | Cloud Datastore User |
| `prohost-map@prohost-f766f.iam.gserviceaccount.com` | Google Maps Platform administration | Google Maps Platform insights/recommendations admin, Maps API Admin, Maps Platform datasets admin |

## Service accounts page (all Enabled, none disabled)

| Account | Key IDs (created) | Notes |
|---|---|---|
| `prohost-f766f@appspot.gserviceaccount.com` | `e5b6952d1fe7c81e72085d3bf174b27035ca51b1` (5 Oct 2026) | Legacy Editor **with a user-managed key**: highest risk. Find where the key is used and replace it with a least-privilege account. |
| `646730915838-compute@developer.gserviceaccount.com` | none | Legacy Editor. |
| `ext-firestore-send-email@prohost-f766f.iam.gserviceaccount.com` | none | Needs only Datastore User. |
| `firebase-adminsdk-fbsvc@prohost-f766f.iam.gserviceaccount.com` | `16b78225b5f3b2a8c38ff7030cea7f9c2decd792`, `02f9b0a53752cfc8981f756b8b9a2527110f5fcf` (both 5 Sep 2026) | Two keys: delete the unused one, rotate the other. |
| `meta-ads-play@prohost-f766f.iam.gserviceaccount.com` | `e2d7d31ab7299061fb3b59e377e60abe291c623f` (11 Oct 2026) | **No role on the project IAM page**: its permissions are granted elsewhere (Play Console user, another project or resource-level IAM). Purpose to be confirmed. |
| `prohost-map@prohost-f766f.iam.gserviceaccount.com` | none | Maps only. |

## Risks and to-dos
- Legacy Editor/Owner on three principals (compute, App Engine default, the owner); prefer narrow roles.
- `firebase-adminsdk` can mint tokens for any service account in the project (Token Creator) and holds Secret Manager Admin and Datastore Owner.
- Four user-managed keys on three accounts; rotate on a schedule and delete unused ones.
- `Agent Platform user` and Vertex AI roles remain on adminsdk and compute. Text AI moved to the Anthropic API on 31 Oct 2026 (`docs/GEMINI_USE.md`),
  so Vertex / Generative Language grants and APIs can be removed once nothing else needs them (relevant to the Generative-AI policy warning).
- Not in this snapshot: the earlier "many service accounts" the owner remembers. Check Audit Logs (`DeleteServiceAccount`, `DisableServiceAccount`,
  `DeleteServiceAccountKey`, `SetIamPolicy`), the Recently deleted list (undelete within 30 days), other Google Cloud projects, and org policies.

## Not shown on the project IAM page — check separately
- Pub/Sub topic `play-billing-rtdn`: `google-play-developer-notifications@system.gserviceaccount.com` must be Publisher.
- Secret Manager per-secret accessors, Cloud Run/Functions invokers, Storage buckets, Artifact Registry, Billing account IAM.
- Play Console › Users and permissions: the CI service account must be invited there for release and billing APIs.
- Firebase console › Project settings › Users and permissions; App Distribution testers.
- IAM Deny policies, Recommendations history, Organization policies (key creation), org/folder IAM.
- GitHub secrets: `FIREBASE_SERVICE_ACCOUNT`, `PLAY_APP_SIGNING_SHA1/256`, `ANTHROPIC_API_KEY`, `IG_*`, `APP_CHECK_DEBUG_TOKEN`.

## Live read of 1 Nov 2026 (Maintenance `iamaudit`, read-only, run as the CI service account)
- 27 principals, 60 bindings. Google-provided agents aside, the people/accounts that matter: owner `geo.elnajjar@gmail.com` (Owner), `firebase-adminsdk-fbsvc`
  (CI; confirmed able to read the project IAM policy; holds `aiplatform.user`, `serviceUsageAdmin`, `secretmanager.admin`, `datastore.owner`, token creator),
  default compute, App Engine default and Cloud Services accounts (all **Editor**, which includes `aiplatform.*` and therefore Vertex / Gemini calls), `prohost-map` (Maps only),
  `ext-firestore-send-email` (Datastore User). `meta-ads-play` has no project role.
- Enabled AI-related APIs: `aiplatform.googleapis.com` (Vertex / Agent Platform), `cloudaicompanion.googleapis.com` (Gemini for Google Cloud), `visionai.googleapis.com`,
  `texttospeech.googleapis.com`. `generativelanguage.googleapis.com` (Gemini API) is **not** enabled in this project.
- The API-key list is not readable by the CI account (`apikeys.keys.list` denied): check Console › APIs & Services › Credentials for unrestricted keys.
- Changes proposed for the Generative-AI access-control concern (none applied yet): remove `aiplatform.user` from `firebase-adminsdk` and grant it only to a dedicated
  media account when a TTS / music / image run is needed; replace Editor on the compute and App Engine accounts with narrow roles (test in steps: the functions run as the compute account);
  disable `cloudaicompanion` and `visionai`; delete the unused service-account keys; keep `aiplatform.googleapis.com` enabled only while Lyria / Imagen / TTS runs are needed.

## Activity review of 2 Nov 2026 (Maintenance `activityaudit`, read-only, last 30 days)
- 128 Admin Activity entries after dropping routine deploy traffic. Principals seen: the owner, `firebase-adminsdk-fbsvc` (CI), `prohost-f766f@appspot` (App Engine default SA), Google service agents.
- **Needs an answer from the owner:** on 2 Nov 05:21 UTC the App Engine default service account (Editor, user-managed key from 5 Oct) enabled `aiplatform.googleapis.com`
  twice, from a Windows browser user-agent and an IP that is not the owner's 10:19 session; CI had disabled that API on 1 Nov 08:17 (`apis apply`). A service account acting with a
  browser user-agent means its key (or a token minted from it) is in use outside CI. Treat the key as exposed: delete key `e5b6952d…` and re-disable the API.
- Vertex `CreateCustomJob` by `firebase-adminsdk` in October = the GPU lip-sync attempts from the reel workflows (quota-denied); no other AI jobs in the log.
- Cloud Run warnings (30 days, 16 services, 288 entries) are `app_check_unverified` (App Check deliberately unenforced) and 2 `igTokenRefresh` failures; no abuse pattern.
- Compute Engine: not readable by the CI account (API off or no permission); there should be no VMs.

## 2 Nov 2026 follow-up
- `aiplatform.googleapis.com` was re-enabled on 2 Nov (05:21 by the App Engine default service account from a browser user-agent; owner session at 10:19 enabled more services) and re-disabled by Maintenance `apis apply` the same day.
- `cloudaicompanion.googleapis.com` stays enabled because `geminicloudassist.googleapis.com` (Gemini Cloud Assist) depends on it: disable `geminicloudassist` first, then re-run `apis apply`.
- CI can't list service-account keys (`keysecurity` is read-only and showed none): key review and disabling (App Engine account key `e5b6952d…`, the unused `firebase-adminsdk` key) is done in the console.
- Play Data safety deletion URL while Hosting is down: `https://europe-west1-prohost-f766f.cloudfunctions.net/legalDocumentPage/delete-account` (served by the function, verified 200).

## 30 Nov 2026 — AI agent move (plan G1)
- `agentAdapter` (new function) runs as `run-ig` (group `ig`, `services.map`); no new role.
- Planned, owner-granted: ProHost's CI account `firebase-adminsdk-fbsvc@prohost-f766f` gets **Owner on the new project only**
  (social-agent) for the bootstrap, data copy and switch; Maintenance `agentcleanup` removes it afterwards and checks that access is gone.
- New project accounts (created by `agentbootstrap`): `run-agent@` (runtime: logWriter, metricWriter, cloudtrace.agent, datastore.user,
  serviceUsageConsumer, run.invoker, eventarc.eventReceiver), `deploy@` (GitHub Actions via Workload Identity for geodev122/social-agent,
  no key), default compute account without Editor (build roles only).
- 30 Nov 2026: `agentbootstrap` also enables `texttospeech.googleapis.com` in social-agent (the console's voice operator speaks with
  Google Text-to-Speech). No new role: `run-agent@` and `deploy@` already hold serviceUsageConsumer.
- 4 Dec 2026: `agentbootstrap` also enables `calendar-json.googleapis.com` (Google Calendar API) in social-agent for the practice
  calendar. No new IAM role: `run-agent@` reaches only the calendars the owner shares with it in Google Calendar ("Practice" with
  "Make changes to events", the main calendar with "See only free/busy").
- 4 Dec 2026: `agentbootstrap` also enables `speech.googleapis.com` (Speech-to-Text v2, Chirp 3) in social-agent and grants
  `roles/speech.client` (use only: recognize, no recognizer admin) to `run-agent@` (WhatsApp voice notes are transcribed by the
  `voiceInbound` trigger) and to `deploy@` (the Maintenance check `voicetest wa` transcribes test clips). Spoken replies use the
  Text-to-Speech API already enabled; the optional Azure Speech key is stored server-only in `app_config/instagram_voice_private`.

## 3 Dec 2026 — 20 callables moved off the default compute account (no role change)
- Found by a new guard test (`functions/src/lib/runtimeGroups.test.ts`): 20 callables were declared without `runAs`, so they ran as
  `646730915838-compute@…` although `services.map` named a group. Now: `run-admin` for the admin directory (adminCounts, adminSearch,
  adminUserDossier, adminExportUsers, backfillSearchNames), backfillDisplayCodes, adminVerificationDocUrl, setListingVerification,
  lookupUserForGrant, recordClientAuditLog, grantAdminRole, setAccountSuspended, reports (reportContent, blockUser, unblockUser,
  adminResolveReport) and schema suggestions (suggestSchemaItem, adminSchemaSuggestions, resolveSchemaSuggestion); `run-triggers` for
  requestListingVerification (as `services.map` says). Both accounts already hold every role these use (datastore.user,
  storage.objectUser, firebaseauth.admin, firebasecloudmessaging.admin, token creator on itself for signed URLs); no grant added.
- `runAs()` now also labels each function `group=<group>` (billing export / Monitoring per group). `services.map` brought in line with
  the code (onMaintenanceRequest billing, waWebhook ig, plus expireStaleBookingRequests, verifyAppleTransaction, appStoreNotifications,
  appleSyncJob and the 7 report/suggestion callables). The guard fails if any v2 function lacks a group or drifts from the map.
- Deployed 3 Dec (run 47084905669); prodcheck: accounts run-admin 30, run-auth 20, run-triggers 19, run-billing 18, run-ig 12,
  run-public 3, none on the compute account. The last one on a default account was the 1st-gen `onAuthUserDeleted`, which ran as
  the App Engine default account (still Editor): now `runWith(runAs("admin"))`, like deleteOwnAccount (same cleanup). After that,
  no ProHost function uses a default account; trimming their roles (compute; App Engine Editor) is an owner-approved step (E8).

## 3 Dec 2026 — E8: Editor on the App Engine default account (owner-approved, pending one owner click)
- `prohost-f766f@appspot.gserviceaccount.com` roles (Maintenance `iamtrim` dry run): `roles/editor`, `roles/firebaseextensions.viewer`.
  It runs no function (prodcheck 3 Dec: `onCompute=[]`, every function on its own `run-*` account).
- `iamtrim appspot-editor apply` was refused: HTTP 403 "Policy update access denied" (the CI account cannot set the project
  IAM policy, by design). The owner removes Editor in the console (IAM › App Engine default service account › Edit › remove
  Editor › Save; keep Firebase Extensions Viewer). Undo: add Editor back on the same page (or `iamtrim appspot-editor rollback` if
  the CI account is ever allowed). After the click: `iamtrim` dry run, `logerrors 1`, `prodcheck`, and this section is updated.

## 10 Dec 2026 — G4: the agent project's temporary access ended; run-ig trimmed
- Maintenance `agentcleanup social-agent-999` (run 48476819264): removed `roles/owner` from the CI account
  `firebase-adminsdk-fbsvc@prohost-f766f` on **social-agent-999**; re-check (run after IAM propagation): "policy not readable
  (HTTP 403) = access already removed". ProHost has no access to the agent project any more. From now on, API or role changes in
  social-agent-999 need the owner (Cloud console, or a new temporary grant); its deploys run as its own `deploy@` (Workload Identity).
- The agent code and its functions left ProHost (igWebhook, waWebhook, liWebhook, liCommentPoll, liOauth, liTokenCheck, igSheetSync,
  igFollowUps, igCommentPoll, igDmPoll, igTokenRefresh, onOfficeLeadSaved). `run-ig` now runs only `agentAdapter`, which uses Firestore,
  the Auth account lookup (`firebaseauth.viewer`), FCM (admin push on a lead) and Google Play (offers; Play Console invite kept) and no
  Cloud Storage or Secret Manager (no `secrets:` binding, no Storage call on its code path), has no event trigger or schedule and
  calls no other Cloud Run service. Maintenance `iamtrim run-ig apply` removes `roles/storage.objectUser`,
  `roles/secretmanager.secretAccessor`, `roles/eventarc.eventReceiver` and `roles/run.invoker` from it; `iamtrim run-ig rollback` adds
  them back.
- **Result (10 Dec):** dry run (run on branch `claude/sharp-clarke-w4rlh2`) listed `run-ig`'s 11 roles: cloudtrace.agent,
  datastore.user, eventarc.eventReceiver, firebaseauth.viewer, firebasecloudmessaging.admin, logging.logWriter,
  monitoring.metricWriter, run.invoker, secretmanager.secretAccessor, serviceusage.serviceUsageConsumer, storage.objectUser.
  `apply` was refused like E8: HTTP 403 "Policy update access denied" (the CI account cannot set the project IAM policy, by design).
  Nothing changed. **Owner step (optional, same page as E8):** IAM › `run-ig@prohost-f766f.iam.gserviceaccount.com` › Edit › remove
  Storage Object User, Secret Manager Secret Accessor, Eventarc Event Receiver and Cloud Run Invoker › Save. Undo: add them back on
  the same page. After the click: `iamtrim run-ig` dry run, social-agent `health` (adapter round trip), `logerrors 1`.
- `igSheetSync` (a scheduled function the `--force` deploy left behind, still ACTIVE with its Scheduler job ENABLED) was deleted
  with Maintenance `fndelete igSheetSync apply` (Scheduler job HTTP 200, function delete started; dry run after: both HTTP 404).
- Optional owner step: `run-ig` no longer needs the "ProHost IG Automations" Sheet (no ProHost code calls Sheets any more); remove
  it from the Sheet's sharing if you like.

## 10 Dec 2026 — Google reinstated the project; what is still open
- Google Cloud Compliance (9 Dec 17:45 UTC): project prohost-f766f **reinstated**, with "please fix any outstanding issues to ensure
  your project complies with the Terms of Service and Acceptable Use Policy" (no deadline, no item named).
- Read-only checks on `main` the same day (Maintenance `hostingcheck`, `keysecurity`, `iamaudit`, `activityaudit`):
  - Firebase Hosting serves again (`prohost-f766f.web.app` and `.firebaseapp.com` 200, live release 10 Dec 05:59 UTC, 76 files).
    `pro-host.tech` stays on Netlify (A 75.2.60.5; Firebase reports HOST_MISMATCH, expected). No DNS change.
  - Legal pages (`legalDocumentPage/*`) 200.
  - IAM: 37 principals, 93 bindings; one human Owner. The temporary `claude-remediation` and `claude-readonly` accounts still exist.
    The API-key list is refused to the CI account (403, by design), so the disabled `e5b6952d…` key and the Maps key are checked by the owner.
  - Sensitive activity, last 7 days: project `SetIamPolicy` by the CI account on 3 Dec 11:45 and 10 Dec 05:42 (both at deploy time:
    the Firebase deploy keeps the service agents' roles; these are the "Project-IAM-changed" mails), one by the owner on 5 Dec
    (console), and the owner's Maps key creation on 3 Dec (D8). Nothing from an unknown principal.
  - AI APIs still enabled: `cloudaicompanion`, `geminicloudassist`, `texttospeech` (the incident advice was to turn off the ones not needed).
- **Outstanding items for Google's request (owner, console; parked in tracker M6 "Remind me later"):**
  1. Delete the App Engine key `e5b6952d…` (disabled 7 Nov, quiet since).
  2. E8: remove Editor from the App Engine default account (section above).
  3. Remove the temporary `claude-remediation` account and the `claude-readonly` key `60ca2966…`.
  4. Rotate EMAIL_VERIFICATION_SECRET, the SMTP password and BOOTSTRAP_SECRET (names only; values never in docs).
  5. Set a budget with alerts.
  6. Optional: turn off `cloudaicompanion` and `geminicloudassist` if unused; the run-ig trim (section above).
  After the clicks: `iamaudit`, `keysecurity`, `logerrors 1`, `prodcheck`.

## 12 Dec 2026 — the compliance notice in Cloud Logging, read
- Asked from the owner's other chat (12 Dec): read the compliance notice in Cloud Logging, fix what Google wants, check Hosting.
  New read-only Maintenance forms: `logerrors HOURS:logs` (every log outside the functions and Scheduler, any severity, counts) and
  `logerrors HOURS:any:text` (text search below WARNING). The old searches were WARNING and up, so they could not see it.
- **What Logging holds (last 100 h): no new demand from Google.** The only compliance-time entry is an Access Transparency record
  (`cloudaudit.googleapis.com/access_transparency`, 9 Dec 17:45:02 UTC, the minute of the reinstatement mail): a Google LLC
  engineer did one read-only `List` on the project's Resource Manager entry, reason `CUSTOMER_INITIATED_SUPPORT` (our appeal
  ticket). It names no issue. The reinstatement mail itself (9 Dec) asks only to "fix any outstanding issues"; the list below
  (10 Dec section) is still what is outstanding.
- The 10 Dec alert mails: 05:42 UTC project `SetIamPolicy` **refused** ("Policy update access denied", ERROR) by the CI account:
  the `iamtrim run-ig apply` attempt (Maintenance run 48481421381, 05:41), nothing changed; the 10 Dec section above put it at the
  deploy, which was wrong. The "Project-IAM-changed" alert fires on refused attempts too. 13:51 UTC
  Function-errors on `sendPasswordResetLink`: a reset for an address with no account crashed on "Unable to create the email action
  link" (enumeration protection gives no link); fixed in code 12 Dec (auth.md). Other logs: Google Service Health events (13,
  Google-wide incidents), audit reads, Identity Toolkit requests; nothing from an unknown principal.
- Hosting (`hostingcheck`, 12 Dec): serves. `prohost-f766f.web.app` and `.firebaseapp.com` 200 (live release 12 Dec 11:05 UTC,
  84 files), `pro-host.tech` 200 on Netlify (HOST_MISMATCH on Firebase is expected, no DNS change), legal pages 200.
- Still the owner's, unchanged, in this order: (1) delete the disabled App Engine key `e5b6952d…`; (2) E8, remove Editor from the
  App Engine default account; (3) remove `claude-remediation` and the `claude-readonly` key `60ca2966…`; (4) rotate
  EMAIL_VERIFICATION_SECRET, the SMTP password and BOOTSTRAP_SECRET; (5) a budget with alerts; (6) optional: turn off
  `cloudaicompanion` / `geminicloudassist`, the run-ig trim. Then `iamaudit`, `keysecurity`, `logerrors 1`, `prodcheck`.

## 13 Dec 2026 — prospect research agent moved to the social agent; no role change
- The four research functions left ProHost (deleted by the 13 Dec deploy); they now run in social-agent-999 as `run-agent@`. No
  ProHost role was added or removed. The ProHost Premium Leads sheet is shared as Editor with
  `run-agent@social-agent-999.iam.gserviceaccount.com` (a Drive share, not a role); the share with `run-triggers@prohost-f766f` is no
  longer needed (owner: remove it in Drive › Share). `app_config/research_secrets` is deleted by `researchpurge apply`; the GitHub
  secrets `META_SYSTEM_USER_TOKEN` / `ANTHROPIC_API_KEY` are no longer read by any ProHost workflow.

## 12 Dec 2026 — prospect research agent runs as run-triggers; no new role
- New functions `researchPlan`, `researchWork`, `researchDigest` (schedules) and `onResearchRequest` (Firestore trigger) run as
  `run-triggers` (`runAs("triggers")`, `services.map`): the group that already runs schedules and Firestore triggers. They use Firestore
  (`datastore.user`), the `mail` queue, outbound HTTPS (graph.facebook.com, api.anthropic.com, public business websites) and the
  Sheets/Drive API as themselves. **No IAM role was added.** Sheet access is a Drive share, not a role: the "ProHost Premium Leads"
  sheet is shared as Editor with `run-triggers@prohost-f766f.iam.gserviceaccount.com`. Secrets are not Secret Manager bindings: the
  Meta System User token and the Anthropic key live in the server-only doc `app_config/research_secrets` (written by Maintenance
  `researchsetup` from the GitHub secrets `META_SYSTEM_USER_TOKEN` / `ANTHROPIC_API_KEY`). `docs/RESEARCH_AGENT.md`.

## 14 Dec 2026 — how the App Engine key leaked: the repository is public
**Finding (read only):**
- `Geodev122/ProHost` is a **public** GitHub repository. The docs called it private.
- Commit `2d2b36d3` (5 Oct 2026, 20:30 UTC) put key e5b6952d…, base64-encoded, into `.env.example` (`PLAY_SA_JSON_B64`) on `main`.
  The attackers' first call came 23.5 days later.
- The key was created at 05:58 UTC that day by the owner's account in a browser; its only legitimate use was one Claude Code cloud
  session at 09:57.
- Evidence and the checks that rule out other paths: `docs/drafts/abuse-evidence-2026-11.md` "How the key leaked".

**Exposed today in the repo:**
- the upload keystore and its passwords;
- `FCM_SERVER_KEY`;
- five Google API keys (names in the evidence file).
- The Claude Code environment "Setup" stores credentials as plain variables (private).

**Owner steps** (`docs/OWNER_TODO.md` "New 14 Dec 2026"):
- delete the key;
- decide on repo visibility (Actions minutes);
- Play upload key reset;
- restrict or regenerate the API keys and delete the FCM server key;
- clear the "Setup" variables.

No IAM change was made here.

## 14 Dec 2026 — sales agent API (`salesAdapter`): no role change
- New HTTPS function `salesAdapter` runs as `run-admin` (`scripts/gcp-remediation/services.map`), which already has Firestore,
  Firebase Auth admin and Play access ("View financial data" in Play Console since 29 Nov, needed for the Orders API). No role was
  added or removed. Its callers are allowed by email in `app_config/sales_adapter` (Google ID tokens; no key files on either side).
- The Play and Apple handlers (run-billing) now also read Play's Orders API for the payments ledger; run-billing already holds every
  Play permission.
- B6 (step 3): `salesPaymentToConsole`, `salesLinkBackfill` (Firestore triggers) and `salesPushRetry` (every 15 minutes) run as
  `run-triggers`; the console accepts pushes signed by that account's ID token (minted from the metadata server, no key, no new
  role). `salesVoidedSweep` (daily, Play `voidedpurchases.list`) runs as `run-billing`, which holds Play's financial-data
  permission. No role was added or removed.
- B6 status events (16 Dec 2026, built, not deployed): `salesInvitedToConsole`, `salesActivatedToConsole` and
  `salesListingToConsole` (Firestore triggers on `sales_invites`, `user_profiles`, `workspace_listings`) run as `run-triggers`, like
  the rest of B6. No role was added or removed.
