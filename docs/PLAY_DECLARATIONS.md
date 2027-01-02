# Play Console declarations: copy-paste answers (8 Nov 2026)

Owner-only console work. Facts come from the manifest (`app/src/main/AndroidManifest.xml`), `public/privacy.html`, `docs/ANALYTICS.md` and `docs/release/RELEASE_AUDIT_1.0.38.md`.
Google's form wording changes; if a question below does not match, answer by the meaning. Never put keys or secrets in any form.

## 1. Deep links and credential sharing
`https://pro-host.tech/.well-known/assetlinks.json` is live (checked on every site deploy). It carries `delegate_permission/common.handle_all_urls` and `common.get_login_creds` for `app.geonajjar.prohost` with six SHA-256 fingerprints, including Play's three app-signing ones, so the file needs no change.
1. Play Console > app ProHost > left menu **Grow users > Deep links** (or type "Deep links" in the search box at the top).
2. Open the domain `pro-host.tech`, press **Verify again / Re-check** for the domain and for the `/listing` link. Wait for green ticks.
3. Press **Turn on credential sharing**.
4. Publish the next app update so installed apps re-verify the links.

## 2. Precise-location (ACCESS_FINE_LOCATION) declaration
Open the policy notice of 29 Oct (Policy status, Inbox, or Policy and programs > App content) and follow its link. Suggested answers:
- **Why precise location:** the user taps "Locate me" to place a workspace pin exactly (a clinic, office or studio entrance) or to find spaces around their position. A city-level fix is not enough for placing a pin.
- **How it is requested (from 1.0.57):** on Android 17+ precise location comes only through the Android location button when the user taps "Locate me" on the map (one-time, for that visit); on Android 16 and lower, the one-time runtime prompt after tapping "Locate me". Approximate location is asked when the app opens to centre the map. No background or continuous collection.

### Android 17 location button (tracker C10, researched 2 Dec 2026)
- Rule (Android developers guide "Request session-based location access with the location button" and Play Console Help
  "Minimum Scope: Foreground Location Access and the Location Button"): an app that **targets API 37 or later** and whose location
  features are only **session-based** (one-time "where am I" moments) must get precise location through the **system location button**,
  not the runtime permission dialog. Compliance date **27 Jan 2027** (a 30-day extension can be requested in Play Console). The
  ACCESS_FINE_LOCATION declaration itself applies to every app that requests fine location, whatever its target.
- ProHost targets API 37 (`app/build.gradle.kts`) and its precise-location uses are session-based: "Locate me" on the Explore map
  (`LebanonMapCanvas.kt`) and on the host's pin picker (`ListingLocationMapPicker.kt`). Country detection at sign-up and the launch
  prompt (owner, 28 Nov) need only approximate location.
- Library: Jetpack `androidx.core:core-locationbutton` with the Compose artifact `locationbutton-compose` (first release 1.0.0-alpha01,
  17 Jun 2026; a `LocationButton` composable; the library draws the secure system button on Android 17+ and falls back to the normal
  permission flow on Android 16 and lower). Manifest: ACCESS_FINE_LOCATION marked for the location button only (`onlyForLocationButton`;
  confirm the exact attribute and any extra permission against the official guide when building; CI resolves the artifact).
- **Built in 1.0.57 (owner OK 2 Dec 2026):** `LocateMeButton` (shared; Android actual = Jetpack's View `LocationButton` from `androidx.core.locationbutton:locationbutton` in an
  AndroidView, icon only, our colours, at least 48 dp (the pin picker's 40 dp button is 48 dp on Android 17); not the Compose artifact,
  which forces alpha Compose 1.12.0-alpha03 / Material 3 1.5.0-alpha on the whole app and changed two renders;
  falls back to today's button below Android 17, while locating, or if the system cannot render it), `runtimeLocationPermissions()` (approximate
  only on API 37+), manifest `usesPermissionFlags="onlyForLocationButton"` + `USE_LOCATION_BUTTON`. Original plan: (1) on Android 17+ the two "Locate me"
  controls become the system location button (system look, our placement); Android 16 and lower and iPhone unchanged; (2) the launch
  prompt and sign-up country detection ask for approximate location only on Android 17+; (3) the declaration's "How it is requested"
  line then reads: "precise location only through the Android location button when the user taps it (Android 17+), or the one-time
  runtime prompt after tapping Locate me (older Android); approximate location is requested when the app opens to centre the map";
  (4) ship in the first release after the OK, before 27 Jan 2027. Until it ships, the line above about "never at launch" is not
  accurate (the launch prompt asks for location since 28 Nov): correct it when submitting the declaration (C11).
- **Storage:** the position is used once for that action. A host's saved pin is the host's own listing content.
- **Alternatives:** the user can decline, grant approximate location only, or place the pin by hand; the app still works.
- **Approximate location:** used while the app is open to centre the map and to detect the country at sign-up (coarse only).
- No background location permission is declared.

## 3. Data safety (Policy > App content > Data safety > Manage)
Collected data (all encrypted in transit):
| Category | Data | Optional? | Purpose |
|---|---|---|---|
| Personal info | Name, email address, phone number (WhatsApp, self-declared), user IDs (U- code, account id), profession | Required for the account | App functionality, account management, fraud prevention and security |
| Location | Approximate location; precise location | Optional | App functionality |
| Photos and videos | Profile photo, listing photos | Optional | App functionality |
| Files and docs | Verification document of a listing (Pro Hosts) | Optional | Fraud prevention and security |
| Financial info | Purchase history (Play subscription token, order, plan, status) | Only for subscribers | App functionality, fraud prevention |
| App activity | App interactions, searches and filters | Optional (analytics only if the user chooses Allow) | Analytics |
| App info and performance | Crash logs, diagnostics (Crashlytics, and our own record of which functions worked or failed: nothing to add) | Required (anonymised, not linked to the account) | Analytics |
| Device or other IDs | Firebase installation id, push token | Required for push; analytics id optional | App functionality, analytics |
- **Shared with third parties:** No. Google (Firebase, Play) acts as processor; the booking contact exchange between a Specialist and a Pro Host is started by the user.
- **Re-check 22 Nov 2026 (owner ticked it in Play Console the same day):** add **App activity → Other user-generated content** (optional; App functionality, fraud prevention and security)
  for reports and blocks (`reportContent` / `blockUser`, added with 1.0.49), and in Financial info mention App Store purchases for accounts
  that also use iOS. Everything else in the table still matches the app.
- **Not collected:** payment card or bank details, contacts, calendar, SMS, messages (chat happens on WhatsApp), advertising ID (`AD_ID` removed), camera or photo-library access.
- **Deletion:** users can request deletion: yes. In-app Profile > Delete account and `https://pro-host.tech/delete-account`.
- **Independent security review:** no. **Families policy:** no. **Ads:** no.
- **Privacy policy URL:** `https://pro-host.tech/privacy`.
- Note: `public/privacy.html` section 2.1 still describes the retired email link/code sign-in and says passwords are not stored; the app signs in with email and password or Google. Update the policy before or with this form (owner's decision on legal pages).

## 4. Trader status (EU Digital Services Act)
Play Console > Settings (gear) > Developer account > account details, or the "Declare trader status" banner. Declare **trader** if ProHost is run for business or professional purposes (it sells a paid subscription); Google then publishes name, address, phone and email on the EU store page and verifies them (code or document). Use business contact details, for example admin@pro-host.tech. This is the owner's own legal declaration.
