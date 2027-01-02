# Design system and languages

<!-- Moved verbatim from CLAUDE.md on 29 Nov 2026 (tracker H1). CLAUDE.md keeps the hard rules and points here. -->

## Design system and languages (1.0.43)

- Follow `.claude/skills/prohost-design/` for any UI change; verify with the Design Screenshots workflow (light, dark,
  small = 360 dp phone at the text cap, RTL, Arabic) via `.claude/skills/prohost-design/scripts/fetch_shots.py`. Plan:
  `docs/design/UI_AUDIT.md`.
- Text size follows the phone only up to Android's "Large" step: `FontScaleCap` (1.15, `MainActivity.attachBaseContext`,
  owner's choice — text stays adequate and fits small phones). Never remove the cap or design for larger scales.
- Tokens only: `MaterialTheme.colorScheme` (surface ladder defined), `Radius.Xs/Sm/Md/Lg/Full`, `Elevation.level0–3`,
  `Spacing`, typography (Manrope headings, 12 sp floor). NIGHTHAWK "Design System Tokens" flags Toasts in UI, text under
  12 sp and literal radii/elevations.
- One of each: `ProCard(variant, onClick)` (ModernCard/ProSurfaceCard delegate to it), main action colours
  `proPrimaryButtonColors()` / `ProPrimaryButton` (orange), `ProHostAlertBanner`, `ProHostCountBadge`/`ProHostDotBadge`,
  `PhotoCarouselArrow` (48 dp), dialogs on 28 dp `surfaceContainerHigh`.
- Feedback goes through `UiMessages.show(text, actionLabel?, onAction?)` (no `Context` since P2.2a/b; the Toast fallback is registered by `UiMessages.init(application)` in `ProHostApplication`; text comes from `uiText(...)`) → Snackbar above the nav pill
  (`ProHostSnackbarHost`; Toast only when no shell is on screen). Reversible actions offer Undo.
- Page changes fade/rise in the shell (`rememberReducedMotion()` snaps when animations are off).
- Strings: user-facing text lives in `res/values/strings.xml` with Arabic in `res/values-ar/strings.xml` (keep keys and
  placeholders identical). In composables use `stringResource`; elsewhere `uiText(R.string.x, args)` (`ui/util/UiText.kt`,
  initialised in `ProHostApplication`). Fixed English labels from the data layer (enum `displayName`, Play badges, shift and
  day names) are translated only at display sites with `localizedLabel()` — stored values, comparisons and analytics stay
  English. New strings: add both languages; `scripts/i18n/` re-runs the extraction passes. Admin-only tools stay English.
  The bottom tabs and top-bar titles are translated the same way (`AR_LABELS`, owner 19 Dec 2026); "ProHost Premium" stays
  the brand name. The app's language is saved on the profile (`appLanguage`) so pushes come in it (`data-backend.md`).
- Per-app language: `res/xml/locales_config.xml` (en, ar) + Profile › More › Language.
- Counted sentences are `res/values*/plurals.xml` (Arabic needs zero/one/two/few/many/other): `pluralStringResource` in
  composables, `uiPlural(R.plurals.x, count, args)` elsewhere. Resource strings that end or start with a space use
  `\u0020` (aapt trims plain spaces, which glued joined sentences together: "AllowProHostto"). Never split a sentence into
  two resources mid-word. One avatar: `ProAvatar(size)`. Phone numbers render LTR (`PhoneNumberField`).
- Text fields are `InputField` (never a raw `OutlinedTextField` outside admin tools). The listing wizard
  (`CreateListingDialog`, title "Create listing") is a full-screen page with `WizardStepBar`; Back steps back. Since 1.0.60
  (owner, 10 Dec 2026) it has two steps. Your place: category `SelectField` (single-choice dropdown, sibling of
  `MultiSelectDropdownField`), space name, the pin (`ListingLocationMapPicker` sets it where the map stops after a drag or
  "Locate me" → `ResolvedAddress`: street/area/city in the app's language, the country by its English name and
  `SpaceListing.cityEn`, which Explore search also matches), the address on one line ("Edit address"), and "More details" folded
  (WhatsApp line, whole-hour opening menus, closed dates, facilities, house rules, floor, description, disciplines; no visitor
  policy, kept on old listings). No cover photo. Divisions: `ChoiceGrid` "The whole place" (photos via `ListingPhotoStrip`, how it
  is rented and the price on the page) or "In divisions" (`DivisionCards`, each edited in `DivisionSheet` → `SubdivisionForm`:
  live `DivisionCard` preview, photos, name, type chips, `ChoiceGrid` for strategy and fixed vs per-person, then Maximum capacity
  (not for per-person rooms; owner 21 Dec 2026, in 1.0.62), "More options" for amenities, booking window,
  hashtags and own hours). The price editor leads with one price box ("One price for every
  time", `QuickPrice`) and folds the table. The mapping is `ui/util/ListingDivisions.kt` and `ListingBuilder.kt` (unit-tested).
  One editor everywhere: new listing, Continue draft and Edit (My Listings card and the Manage page's pencil, both
  `EditListingDialog`) are the same wizard; Edit opens on Divisions, saves from the header on either step and every step is
  tappable; closing never loses work (new/draft → saved as a draft, edit → "Discard your changes?"); a division with live
  bookings can't be deleted, a booked listing keeps its shape (`activeBookingsFor`) and a booked price changes only through
  Change price. Terms: `docs/design/GLOSSARY.md` (sentence case, one helper line at most). Launch to sign-in is one
  background (owner, 21 Dec 2026): `BrandBackdrop()` (blurred room + scrim) on the loading screen (lockup + spinner) and every
  sign-in step; iOS `LaunchScreen.storyboard` shows its baked copy `LaunchPhoto` (`scripts/ios/make_launch_photo.py`, re-run when
  the photo or scrim changes). Android's system splash stays `splash_background` + icon (Android 12+ allows only a colour).
  Inside the app too (owner, 21 Dec 2026, 13:29Z): every page's background is the same photo through
  `proHostScreenBackground()` (window-aligned, no seams); text sits on cards/surfaces or on the scrim, which keeps the top light
  (light) / dark (dark) for headings.
- The Design Screenshots harness covers screens and every sheet/dialog/form (`OVERLAYS`, `TAPS` in
  `DesignScreenshotTest`); add a new overlay there when you add one.
- Server sentences are stored in English and translated where they are shown: `ServerTexts.kt` (the app) and
  `functions/src/notifications/reasonTexts.ts` (pushes). `ServerReasonTextsTest` / `ServerBillingTextsTest` compare both sides, so a new
  server sentence needs its Arabic there. Plurals use `%1$d`: a plain `%d` is not filled on iPhone.
- iPhone formatters are installed in `IosSeams.install()` (dates, weekdays, Gregorian). A seam with only an Android version silently shows
  its plain default on iPhone: add both, or a test.
- E-mails (owner, 2 Jan 2027): `functions/src/lib/emailTemplates.ts` writes each booking, subscription and verification mail in the language the
  person uses the app in (`user_profiles.appLanguage`), right to left in Arabic; both languages while that is unknown, and for codes and sign-in
  links. A new sentence needs both (`write(lang, en, ar)`); `emailTemplates.test.ts` fails on a mail with English left in the Arabic one.
