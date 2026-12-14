# Play policy, Google Cloud access and signing

<!-- Moved verbatim from CLAUDE.md on 29 Nov 2026 (tracker H1). CLAUDE.md keeps the hard rules and points here. -->

## Google Play policy (announced 29 Oct 2026)

- `targetSdk` is 37, so the location policy applies: one-time "Locate Me" requests
  (`ListingLocationMapPicker.kt`, `LebanonMapCanvas.kt`) must use the Android 17 location button on
  API 37+ (mandatory 27 Jan 2027). `ACCESS_FINE_LOCATION` is kept for the listing-pin picker and needs
  the Play Console fine-location declaration; country detection (`PhoneCountryDetector`) stays coarse-only.
- Photos: no `READ_MEDIA_IMAGES`/`READ_EXTERNAL_STORAGE` (removed) — all image input goes through system pickers/`TakePicture`; re-adding needs a Play Console photo declaration.
- Not applicable today (don't add without a Console declaration): local network, contacts, AppFunctions,
  MANAGE_EXTERNAL_STORAGE, accessibility service, SMS/call log.
- Console to-dos: fine-location declaration, Data safety update, trader status (Nov 2026), Japan
  authorisation only if selling in Japan. Any future eligibility-based subscription discount (e.g. student)
  must disclose criteria, verification and post-eligibility price in-app.

## Google Cloud access

- Project `prohost-f766f`. **At the start of every session, read the IAM inventory**: Google Drive file "ProHost GCP IAM inventory (prohost-f766f).md"
  (id `1m6322QYW8-_ChqmRnSKux4GsVRIX1t3n`, owner geo.elnajjar@gmail.com; read it with the Google Drive `read_file_content` tool when the connector is
  available) or, offline, `docs/GCP_IAM.md` in the repo. It lists the service accounts, roles, key IDs, risks and where else to look. Keep both copies
  in sync after any IAM change. Never write key material into the repo, Drive, logs or chat.
- **State since 4 Nov 2026 (details: `docs/GCP_IAM.md` "CURRENT STATE", `docs/GCP_AUDIT_2026-11-04.md`, scripts in `scripts/gcp-remediation/`)**: the default compute
  service account (runs the functions) NO LONGER has Editor — it has a short list of narrow roles. A new function feature that needs another Google API/role will fail with
  PERMISSION_DENIED until that role is added deliberately (never re-grant Editor; `99-rollback-editor.sh` is only an emergency undo). Six group service accounts
  `run-admin|auth|billing|ig|public|triggers` are ready but unused: apply them by setting `serviceAccount` in the function options and deploying through CI (not by editing
  Cloud Run: Firebase deletes function images after 1 day). Vertex/Gemini is not used and the `aiplatform` API stays disabled. Firestore PITR/backups, bucket public-access
  prevention and owner-email log alerts are on. Open: the `prohost-f766f@appspot` key `e5b6952d…` (suspicious use; recommended to disable), `firebase-adminsdk` key rotation,
  App Check enforcement, Maps key restrictions (measure usage first), secret rotation. Remove the temporary `claude-remediation` account and its env secret when finished.
  When you change IAM, update `docs/GCP_IAM.md` in the same session. The repo copy is authoritative: the Drive inventory (4 Nov) is stale and the Drive connector cannot overwrite file contents.
- **Log queries: `docs/LOG_QUERIES.md`** (tested Logs Explorer queries for all errors, app errors, permission refusals, deploy problems, schedule/notification failures). Use them first when something breaks.
- **Operations history: `docs/OPS_LOG.md`** (everything done 3 to 5 Nov 2026, in and outside the repo; append to it whenever you change GCP, Drive, Play or GitHub settings).
- **iOS:** live on the App Store (1.0.2); state, runbook and secret names are in `docs/IOS_PLAN.md` (rewritten 3 Dec 2026; the 7 Nov plan is in
  `docs/archive/IOS_PLAN_2026-11-07.md`). Read it before any iOS work and update it as decisions are made.
- **Owner to-do list: `docs/OWNER_TODO.md`.** Read it at the start of every session and end every status report with the open items (plus any new ones) until the owner
  marks them done or decides otherwise; keep it updated. The owner asked for this explicitly (4 Nov 2026).
- Sessions have no gcloud login by default (and the cloud sandbox blocks pro-host.tech until the environment allows it). Live checks go through the
  Maintenance workflow, or through a read-only account whose JSON key is the environment secret `GOOGLE_APPLICATION_CREDENTIALS_JSON`
  (a dedicated `claude-readonly` account, never the CI/admin-sdk key). The CI account is `FIREBASE_SERVICE_ACCOUNT` (GitHub secret).

## Signing material

- By the owner's choice, `my-upload-key.jks` (upload key) and its store/key passwords
  (`.env.example`) are committed to this repo (main `ab12eba`, `f4990ee`). **The repo is PUBLIC** (found 14 Dec 2026; probably since
  29 Aug), so they are exposed; the owner's steps are `docs/OWNER_TODO.md` "New 14 Dec 2026" (upload key reset, secrets out of the repo).
  Don't copy those values into code, logs, artifacts or other repos.
- Lesson (14 Dec 2026): the stolen App Engine key reached the attackers from `.env.example`, where commit `2d2b36d3` stored it
  base64-encoded (`PLAY_SA_JSON_B64`). Base64 escapes GitHub secret scanning, so nobody was warned. Never put a credential, encoded or
  not, in a committed file; `.env.example` holds placeholders only. Check `gh api repos/Geodev122/ProHost --jq .visibility` before
  calling anything "private".

## Android 17 location button (Play rule for apps targeting API 37; built 2 Dec 2026, 1.0.57)
- Precise location on Android 17+ comes only through the system location button: `LocateMeButton` (shared expect; Android actual wraps the View
  widget `androidx.core.locationbutton:locationbutton` in an AndroidView; never the `locationbutton-compose` artifact: it forces alpha
  Compose / Material 3 versions on the whole app; the system button needs ≥ 48 dp and must stay unobscured), manifest `ACCESS_FINE_LOCATION` with `usesPermissionFlags="onlyForLocationButton"`
  and `USE_LOCATION_BUTTON`. Runtime prompts use `runtimeLocationPermissions()` (approximate only on API 37+). Never request
  ACCESS_FINE_LOCATION at runtime on API 37+, and add any new "where am I" control through `LocateMeButton`.
- Below Android 17, while locating, and if the system cannot render it, `LocateMeButton` draws the old button unchanged (Parity Gate renders
  at SDK 34 stay identical).
