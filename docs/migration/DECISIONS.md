# Migration decisions (KMP + Compose Multiplatform)

## Locked by the owner (8 Nov 2026)
| # | Decision | Notes |
|---|---|---|
| 1 | Kotlin Multiplatform + Compose Multiplatform for Android and iOS | Replaces native SwiftUI. Apple account, backend and review work unchanged. |
| 2 | Admin Console = web app, Compose for Web reusing the Kotlin admin code | React only as fallback if the P1.0 spike fails its gate. Out of both mobile builds. Complete: 70 items in ADMIN_PARITY.md. |
| 3 | AI agent = new repo + new Google project, linked through an adapter contract | Decouple in this repo first (P9 steps 1-5), then move. |
| 4 | Android ships from the shared code at every phase; iOS to TestFlight when core screens work | No freeze of Android fixes. |
| 5 | No UI/UX change. Deviations are listed here and asked | Unit protocol: learn, plan, execute, compare, confirm, proceed. |

## Withdrawn recommendations (would change UX)
Moving Pro Host drawer items into tabs, removing Explore's menu button, iOS-style back chevrons/ripples. Drawer, tabs and layouts stay as today on both platforms.

## Open owner decisions (default if no answer)
1. Mobile ADMIN account after cutover: info screen with link to the web console (default).
2. Admin quirks: keep as is or fix? Audit CSV exports only the 500 loaded rows; client sends 3 audit types the server rejects (`SCHEMA_DEFAULTS_MERGED`, `DEMO_CONTENT_SEEDED`, `DEMO_CONTENT_PURGED`); "Delete user" removes the profile only, not the Auth account; no documented bootstrap-admin path. (Default: keep behaviour, document.)
3. Web push for admins (default: no; in-console notification list only).
4. System Debugger and GA4-secret UI on the web (default: Diagnostics page yes, GA4 secret stays CLI-only).
5. Legal PDF: keep per-platform generation or host PDFs (default: keep behaviour per platform).
6. Report/block UI for Apple 1.2: the one planned UX addition; needs owner approval of the design before build.
7. Roboto bundled on iOS for text parity (default: yes).
8. Agent: new Google project/billing account; Meta webhook cutover window.
9. Housekeeping: untrack `hs_err_pid32984.log` (1.9 MB); keystore stays by owner choice.
10. Android 17 location button (Play rule for apps targeting API 37, due 27 Jan 2027; `docs/PLAY_DECLARATIONS.md` §2): on Android 17+ the
    two "Locate me" controls become the system location button and the launch prompt asks for approximate location only; older Android
    and iPhone unchanged. **Owner OK 2 Dec 2026: built in 1.0.57** (tracker C10).
11. "Download my data" (tracker E13, GDPR right of access): the server callable `exportMyData` is built and deployed (2 Dec 2026);
    it returns the caller's profile, in-app notifications, listings and booking records as JSON, leaves out the other party's contact
    details and notes, allows one export per hour and writes `DATA_EXPORTED` to the audit log. **Owner OK 3 Dec 2026:** a
    "Download my data" row in Profile › More, just above Delete account, saves the JSON file (Android: Save-as picker; iPhone: share
    sheet with Save to Files). Built for 1.0.58 / the next iOS build.

## Baseline and findings (P0, 8 Nov 2026)
- **Golden baseline:** the git proxy refuses tag pushes, so there is no `kmp-golden-v1047` tag on GitHub (a local tag at `d30c331` was not pushed; creating the tag in the GitHub UI is optional).
  The baseline is the Design Screenshots run 42474484795 on commit `7ed5728686cd7e7c9abe16c655493f296953e443` (app code identical to `d30c331`), stored as git commit
  `d841cccf2e7e1acbd8acf32a2226ba221444d3ad` under `refs/design-shots/golden-v1047`: **280 PNGs, 0 render errors**, flat names `<screen>_<variant>.png` (variants light, dark, small, rtl, ar).
- **Golden determinism (checked 8 Nov 2026):** rendering the same app code twice gave 274 of 280 identical PNGs. The 6 that differ are test-harness noise, not app changes: the five `request_detail_*`
  renders print a wall-clock "Submitted" time from mock data (11:16 vs 11:23), and `explore_list_light`'s first hero photo is a network image that loaded in one render and not in the other. They are masked in
  `docs/migration/golden-masks.json` (`diff_shots.py --masks`; with the masks the two sets compare 280/280 identical; a third render confirms it). The hero-image mask is large (it also covers the Verified chip and
  heart on that one card), so P2 should freeze the clock in the preview data and preload/replace the network image in the harness, then recapture the golden once and delete the masks.
- **Known Kotlin/TypeScript divergences** (pinned by `kotlinExpected` in `tests/vectors/booking-terms.json`; behaviour NOT changed):
  1. ~~`bookingTerm` month arithmetic~~ **FIXED 8 Nov 2026 (owner request):** the server (`functions/src/bookings/bookingTerms.ts` `addMonths`) overflowed into the next month
     (2026-01-31 + 1 month = 2026-03-03); it now clamps to the last day of the target month like the app's `Calendar.add(MONTH)` (2026-02-28). Effect on production once deployed (merge to `main`):
     for bookings that start on the 29th-31st the server's end date moves 1-3 days earlier, so conflict checks (`bookingConflictGuard`), `hasEnded` and the price-change term logic now agree with what
     the app shows; no stored data changes (terms are computed on read). The Android code was already correct and is untouched. 12 month-end cases (leap year, year rollover, 12/13-month terms) are in
     `tests/vectors/booking-terms.json` and run on both sides; `kotlinExpected` entries are now empty. Still different and NOT changed: `hasEnded`'s "today" is the device date in the app and UTC on the server.
  2. `findLowestPriceForSubdivision` returns `0.0` for an unpriced room where TypeScript `roomPrice` returns `null` (representation only; not vectored).
  3. TypeScript `pricingFromLegacyFormula` defaults a missing `rateUsd` to 300 and missing days to Mon-Fri; the Kotlin `RentalFormula` always has both (no practical difference for stored documents).
- **Version facts** (JetBrains pages read 8 Nov 2026; to be confirmed by the spike): latest stable Compose Multiplatform **1.12.2** (15 Oct 2026, Jetpack Compose 1.12.1), 1.13.0-beta02 pre-release (4 Nov); latest stable Kotlin
  **2.4.21** (8 Oct 2026); CMP docs say "at least Kotlin 2.1.0" and recommend Kotlin 2.2.20 for iOS and web. AGP 9 KMP plugin id `com.android.kotlin.multiplatform.library`, Gradle >= 9.1.0, remove `org.jetbrains.kotlin.android`,
  enable resources with `androidResources { enable = true }`. This repo: Kotlin 2.2.10, AGP 9.4.1, Gradle 9.7.1, Compose BOM 2025.02.00 (Jetpack Compose 1.7.x).
- **Spike round 1 (8 Nov 2026, CI run 42476244758): Kotlin 2.2.10 + CMP 1.12.2 does NOT work.** The iOS build refuses CMP 1.12.2's klibs: "incompatible ABI version '2.3.0'. The library was produced by '2.3.20' compiler";
  on JVM the generated resource accessors fail with "Missing stdlib class". The CMP docs' "at least Kotlin 2.1.0" is wrong for 1.12.2 in practice. **Kotlin must move to >= 2.3.20 with CMP 1.12.2** (or CMP must go back to a release built with <= 2.2.10).
  The Kotlin bump is therefore part of the migration (P3), and it also moves Compose from Jetpack 1.7 to 1.12 (Material 3 drift to be caught by the golden diff). Round 2 tests Kotlin 2.3.20.
- **Spike rounds 2-4 (8 Nov 2026): Kotlin 2.3.20 + CMP 1.12.2 + AGP 9.4.1 + Gradle 9.7.1 works** for Android, iOS (framework + simulator tests), wasmJs and a JVM test host, including Arabic plurals/format/`\u0020` through composeResources.
  **Target versions for P3: Kotlin 2.3.20 (minimum), Compose Multiplatform 1.12.2, AGP 9.4.1, Gradle 9.7.1.** Full results, fallbacks and the items still open (Splash parity, font cap, web interop, map, Swift auth): `docs/migration/SPIKE_REPORT.md`.
- **Spike rounds 5-6 and close (8 Nov 2026; `SPIKE_REPORT.md` is final):** Compose for Web + Firebase JS passes (Kotlin `AdminGateway`, canvas drawn, no errors). Splash on Compose 1.12 vs the golden: artwork/layout identical; only the endless spinner differs
  by animation phase (no exact frame match in a 2.7 s scan; ring/stroke/colours match visually), so from P4 on indeterminate spinners are **known dynamic regions** (125x125 px box around the 28 dp indicator) pinned by a structural test (28 dp, 3 dp stroke, white-35 % track, `primary`).
  A Compose-level font cap (1.15) reaches content but **not** Dialog/ModalBottomSheet windows at system scale 1.5 (they read 1.5): Android keeps the cap in `attachBaseContext`; shared dialogs/sheets get their own `FontScaleCap` at the `ProHostDialog`/`ProHostBottomSheet`/popup choke points, with a gate test (P4).
- **Gate hardening (8 Nov 2026):** the five `request_detail_*` masks were widened leftwards (the clock text is wider at some times of day: measured differing boxes sat directly beside the old masks, same text line; Before|After sheet confirmed "11:16" vs "16:06").
  A differing render is re-rendered once; only a reproducing difference fails (network listing photos sometimes miss the fixed 400 ms wait: `explore_list_light` once rendered grey placeholders). Every changed render gets a Before | After | Difference sheet (`refs/design-shots/parity-<branch>`).
- **Billing dates keep the current behaviour (owner confirmed, 8 Nov 2026):** `PlayOfferText.regularPriceStartsAt` and `PlayPromo.endOfDayBeirut` stay on `java.util.Calendar` (Android-only billing code) because a `java.time`/kotlinx-datetime port differs by one hour when the result lands in the repeated hour of a clock change (`Calendar` takes the LATER occurrence, `java.time` the earlier; `endOfDayBeirut`: 8 of 2,976 dates 2025-2032, e.g. `ends-20261024`). When the shared offer model is built (P5) the port must reproduce the current rule explicitly (resolve an overlap to the later offset); `BillingDatesCharacterizationTest` is the spec. Offered, not adopted: a "light" tier for harmless one-hour edge cases approved in bulk; until the owner says so, every behaviour difference is listed and asked individually.
- **`request_detail_*` mask = the whole 'Submitted' value line (8 Nov 2026, gate run 42517685281):** the earlier clock-only masks failed again because the digits are tabular (a '1' inks narrower than a '2' in the same cell, so the new first digit starts ~18 px left of the golden's ink) and the date ('Nov 8') changes at midnight UTC. The masks now cover the single mock-timestamp line (date + time) in the five renders (measured on the golden, a few px slack); the 'Submitted' label above stays unmasked. This is generated mock data, not app UI. **To do at the P4 re-baseline:** freeze the clock in the harness's preview data, recapture the golden once, and delete these masks.

## Transitional: admin repository methods compile in :shared (16 Nov 2026)
The three repositories mix the Android admin tools (schema, legal documents, demo data, listing verification/subscription toggles,
`updatePricing`, CSV) with everything else. They move to `:shared` whole, so these admin methods (and the three admin callables
`updatePricing` / `setListingVerification` / `setListingSubscriptionActive` on `FunctionsGateway`) are compiled into the iOS framework until
the P1.F cutover deletes the Android admin. No iOS screen reaches them, and rules + callables still enforce the ADMIN claim. Chosen
over splitting the admin parts out now because the owner's rule forbids touching Android admin code before the web console passes its 70 items.

## Gate baseline golden-v1058 (3 Dec 2026)
The Parity Gate now diffs against `refs/design-shots/golden-v1058` (run 47018092039: the app as of 1.0.58, rendered with the frozen
harness clock and local photos). Every change the owner approved since golden-v1047 (dated booking, report/block, map markers F,
dark-mode contrast, Red December card, Download my data, …) is in it, so `docs/migration/approved-changes.json` is empty again
(prefixes, files and the `_dark` suffix). Proof: gate run 47021359196 on 23ccba7, 285 compared, 0 not identical, 0 approved.
golden-v1047 is kept as the record of the untouched app. A new owner-approved change goes on the approved list until the next golden.
Since 10 Dec 2026 the renders print the golden's app version (`DesignScreenshotTest.GOLDEN_VERSION_NAME` = 1.0.58): the 1.0.59 bump
had changed one digit on the profile and Delete account (15 renders, gate run 48507772046). Move it with the next golden.


## Owner decisions, 3 Dec 2026 (M1, M3-M5)
- **M1 keep:** the website's hero picture and link-preview pictures keep their place names. This is a recorded exception to the website
  rule "names no country or city"; new pages and texts still follow the rule.
- **M3:** the October "Reel Studio producer" scheduled task is deleted (it made AI-presenter Reels, against the agent rules). The Lead
  Engine tasks stay saved and switched off; their code is in `marketing/lead-engine/`.
- **M4 keep:** the "iOS sheet" column stays in `PARITY.md` (it stays empty while image comparisons are stopped).
- **M5 defaults approved:** D12 numbers and times follow the device/app language as today; D14 install attribution only with the free
  Google Play Install Referrer and Apple campaign links, no paid vendor; D15 public listing photos stay on Firebase/Google CDN; D17 listing
  search unchanged (geohash) until the data shows a need; demo data only in Android debug builds, never in store builds.

## Owner decisions, 10 Dec 2026 (§125)
- **Sign-up is one screen** (owner chose "Name + WhatsApp"): "About you" asks the full name (prefilled from Google/Apple, also on a
  resumed sign-up) and the WhatsApp number; Finish, with "By tapping Finish you agree to the Terms of Use and Privacy Policy" under
  it (`tosAccepted` still sent and recorded by the server). Removed from sign-up: photo, profession, country, area/city, "use my
  location" and the terms checkbox. Collected when first needed by the existing `RequirementsSheet` (photo before a first
  booking; country and city, now with "Use my current location", before hosting). The profile screen still edits everything.
  New profiles store `country: ""` (not "Lebanon"). A member without a place has no place line on the profile card: the member
  ID takes the row (owner, 10 Dec: "hide the empty place line"; the 10 `profile*` / `profile_verify_email*` renders are
  approved for it). Approved renders: `registration*`, `requirements_host*`, `profile*`, `profile_verify_email*`
  (`approved-changes.json`).
- **Listing flow in two steps** (owner: "the space and details steps wrap together, the space doesn't need a cover photo, divisions
  are the core element; edits use the same modal"): **Your place** (category, name, the pin set where the map stops after a drag or
  "Locate me", the address on one line with "Edit address", and "More details" folded: WhatsApp line with Change, whole-hour
  opening menus, closed dates, facilities with none ticked for a new listing, house rules, floor, description, disciplines) then
  **Divisions** (where Publish is): "The whole place" with its photos, how it is rented and its price on the page, or "In divisions"
  with the division cards and sheet. No cover photo: the listing's photos are the whole place's, or each division's first photo; an
  older listing's own photos (the cover) go after its first division's photos when it is opened, so nothing
  disappears and that division still leads with its own photo (audit R1.0.60 F2; at the front a logo cover replaced it). Publish needs a pin, a real price and at least one photo. One price box ("One price for every time") fills every open
  hour, shift or day; the table stays one tap away. New price sets start from the current month and four 4-hour shifts. Edit is the
  same modal and opens on Divisions; a booked division or whole place shows its price read-only with Change price
  (`changeSlotPrice`). The division sheet leads with photos and name; capacity and amenities fold under More options; the Sunday
  switch (same as the Sun chip) is gone. Approved renders: `listing_wizard*`, `listing_division_sheet*`, `listing_edit*`.
- **Decided (owner, 10 Dec: "do not lock booked divisions for admins"): admins reshaping a booked listing stays as it is.** The web console's listing edit (and the Android admin's, which it
  matches) passes no active bookings to the wizard, so an admin can delete or reprice a division that has pending or accepted
  bookings; the host's own edit locks them (price read-only, Change price). The proposal to lock them for admins too was
  declined: admins keep the free edit. The Android admin's edit also closes when its
  save fails (the hosts' edit now stays open); left as it is, since the Android admin is frozen until the console passes parity.
- **Decided (owner, 10 Dec): two sign-up leftovers** (review of the one-screen sign-up, 10 Dec). (1) An old phone-only account (from
  before phone sign-in was removed) has no email, and the server's registration check requires one, so such a person cannot
  finish sign-up and sees "A valid email address is required." Owner: delete the old phone-only accounts (no code change).
  Live check 10 Dec: none left: all 121 Auth accounts sign in with Google, a password, Apple or the old email code, and no
  profile lacks its Auth account (Maintenance `prodcheck`, `authorphans`). The unused Firebase phone provider was turned
  off on 19 Dec with the owner's OK (`authconfig retirephone`). (2) The location explanation now shown before "Use my current location" (hosting address) is the
  map's old text ("used only to centre the map"). Owner: keep that text. Also noted, unchanged: the drawer shows "Lebanon market" for a blank country (by design, like Explore).
- **Floor stored in English** (part of the listing change): the wizard stores "Floor n" / "Ground floor" whatever the host's
  language (before, an Arabic host stored Arabic text, and "2nd Floor, Suite 204" reopened as floor 2204). The listing page shows the
  standard forms in the reader's language; an older listing's own floor text is kept until the host changes the floor.
- **No "studio" on the website** (owner, 10 Dec): the word read as a photo, music or yoga studio. The site says clinics, therapy
  rooms, offices, coworking spaces, meeting and training rooms; the studio landing page is now the coworking page and the old
  slugs 301 to it. The Studios case card became Therapy practices, and the contact form's "Studio" role became "Therapy
  practice". The app's own STUDIO space type is unchanged.
- **3D home page** (owner, 10 Dec: "redesign the home page more interactively into a 3D interactive website"): the hero of `/` and `/ar`
  is a turnable three-floor building (pure CSS 3D, `public/home3d.css` + `public/home3d.js`, no library) with the six room types
  (meeting, training, office, coworking, clinic, therapy). Drag or arrow keys turn it; a tap shows a room's card (floor, how it is
  rented, who rents it) and a second tap opens its landing page; when nobody touches it, it sways slowly and tours the rooms. The
  "For professionals" picture became a 3D phone with the app's map, cards tilt toward the pointer and sections rise into view. With
  reduced motion there is no auto-turn, tour, bobbing or reveal; without JS the old hero (phone on `/`, photo on `/ar`) stays. The
  booking chips are the old hero's (same texts and example figures); under 1181 px two show, the earnings chip only on wide screens.
- **Meta SDK in the app: not added; owner to decide** (10 Dec, Meta app campaign): Meta measures app installs and runs iPhone (iOS 14+)
  install campaigns only with its SDK 8.0+ or a measurement partner's SDK (Marketing API errors 2446693 / 2446694). Adding it is new
  tracking (Play data safety, App Store privacy labels, consent; the app removes AD_ID and keeps analytics opt-in), so it is not done
  without the owner's ask. Until then: Android install ads without install measurement, and iPhone ads as traffic to the Red December
  code page (`marketing/meta-ads/README.md`). Update 10 Dec: the owner chose an iPhone install campaign anyway; without the SDK Meta
  limits it to iOS 14.4 and older (2446981 "SKAdNetwork not ready" for iOS 14+), so the SDK is what would give it real reach.
- **App texts found while making the YouTube Pro Host guide (10 Dec): not changed, owner to decide.** The guide videos show
  the app as it is; these were seen in the tutorial renders. (1) Manage's availability legend uses the `free` string, whose
  Arabic is «مجانًا» ("free of charge"); «متاح» would say "available". (2) In Arabic the bottom tabs and top-bar titles stay
  English (`AppNavTab.kt`: "Listings", "Renting Requests"…), so the Arabic voice names them in English. (3) Push notifications
  are English only (an Arabic host gets "New Booking Request"). (4) The Profile "Monthly income" tile adds the active
  listings' base monthly rates (`SpecialistProfileScreen.kt` `estimatedYieldUsd`) while its subtitle says "From accepted
  bookings". (5) The app's own words still say "room" and "studio" (welcome screen "Rooms, desks or halls" / "Find or list
  a room by the hour", the division types Room and Studio, a new division's default name "Room"), which the website stopped
  using on the owner's word; the videos' own voice and captions avoid both.
- **Decided (owner, 19 Dec, from his other chat with his Allow): the five app texts.** Built on branch `claude/sharp-clarke-w4rlh2`
  for the next Android + iPhone release; **not released, not on `main`, until his go.** (1) Manage's calendar legend says
  "Available" / «متاح» (the existing `available` string). (2) In Arabic the bottom tabs and top-bar titles are translated
  (`AR_LABELS`: استكشف · المحفوظة · إيجاراتي · حسابي, إعلاناتي · طلبات الإيجار · متابعة الإيجار · الماليّات); "ProHost Premium" stays
  the brand name and the admin tabs stay English. (3) Pushes come in each person's app language: the app saves `appLanguage`
  ("ar"/"en") on the profile and `sendPushToUser` picks the text by it; English for a profile without it (older apps), so nothing
  changes for English users. Names, date ranges, reasons and codes inside a push stay as stored. (4) Profile's "Monthly income"
  tile keeps its number (the listings' monthly prices) and is renamed "Monthly listing value" / «قيمة إعلاناتك بالشهر», subtitle
  "Monthly prices of your listings" / «الأسعار الشهرية لإعلاناتك» (all the host's listings are counted, so not "active"). (5) The
  welcome screen title is "Clinics, offices and coworking by the hour" / «عيادات ومكاتب ومساحات عمل بالساعة». Left as they are
  for now (owner): the listing hint "Rooms, desks or halls" and the Room / Studio division types.
- **Decided (owner, 19 Dec, his other chat): a tablet layout, on every page.** His words: «بدي الانترفيس… يكون ريسبونسيف اكثر على
  التابلتس، يكون عنده شكل مختلف» and «اكيد نتاكد انه كل الصفحات عم تفتح بالانترفيس الخاص تبع التابلتس». Phones (under 600 dp) stay
  exactly as they are. Tablets get a side rail in place of the bottom pill, Explore and Saved as card grids, Explore as list + map side
  by side on wide screens (840 dp and up), and reading-width pages, forms and dialogs; built switched off
  (`AdaptiveLayout.tabletEnabled`) until his go.
- **Decided (owner, 19 Dec): one release with everything.** «النصوص والتابلت والاندرويد والايباد والاندرويد كله مع بعضه» — the five
  texts, the Android tablet layout and iPad ship together as the next Android + iOS release, after his review and his go. iPad
  support is part of it: the iOS app runs on iPad (`TARGETED_DEVICE_FAMILY` 1,2), turns every way on iPad (iPhone stays upright), and
  gets 13-inch iPad store screenshots.
- **Decided (owner, 19 Dec): fix what is found on the way.** «اذا طلع في اي باج او اي شيء غلط او اي شيء بده تصحيح، تحسين بالثيم واليو
  اي، زبطه قول لي» — bugs and theme/UI corrections found while doing this are fixed on the same branch and each is listed in his
  review; none ships before his go.
- **Decided (owner, 19 Dec 20:26Z, voice, his other chat): all three new Explore filters, and a proper filter window.** «زيد كل
  الفلترز اللي عم تحكي عنهم انت، وتأكد بالاخر انه يكون الفلتر ويندو عنده proper UI، well organized، واضح، سلس. وكل الفلترز الموجودين
  واللي عم بتزيدهم functional عن جد بغيره بالليستينجز. on both list و map view. وكلهم able انه يكون يا كلهم عم بيشتغلوا مع بعضهم، او اذا
  حتى استعمل وحدة بس عم تمشي وحدة بس. وكلير، كون عم بتشيل كل شيء.» Built on the branch, not released until his go:
  (1) **When**: Any day / Today / Tomorrow / Pick a date, then Any time / Morning 8–12 / Mid 12–16 / Evening 16–20 / Night 20–24 /
  Choose hours (From, To); only rooms free then show, by the same rules the availability sheet books with (`DateSlots`; accepted
  bookings from `booking_occupancy`, read only while a day is set, at most 60 listings; today's started times don't count).
  A shift room asked for a shift needs that shift free; other rooms need every hour of the time covered; a monthly room needs a month
  from that day free. (2) **People**: a stepper (Any, 1–200); per-person rooms take their tier range; other rooms up to their stated
  capacity, and **a room with no stated capacity stays in** (on 19 Dec no live room stated one, so a strict rule would empty Explore;
  asking hosts for capacity is his call). (3) **Price always visible**: "How it's rented" chips, then "Price per" (hour, shift, day,
  month, person; only units live rooms use) and the range; a room's price is its lowest, as on its card. (4) The window: one
  fixed-height sheet with sections When · People · Price · Place (space type and division type as chips, country, Verified switch),
  a pinned footer **Clear all** (clears every filter and the search) + **Show N results** (N = the cards the list shows).
  (5) **Map fix**: the map now shows only the matching rooms (it showed every room of a matching listing). (6) Fixes on the way:
  the pricing-type names were English in Arabic; three unused strings removed.
- **Decided (owner, 21 Dec, his other chat with his Allow): the release screens are approved; Maximum capacity for hosts.**
  "Release screens (Android 1.0.62 + iOS 1.0.6) are approved. The release waits until GitHub Actions works again (re-subscribe
  planned Wed 23 Dec). Do not release or merge anything yet." And: "Room capacity: add a 'Maximum capacity' field that hosts fill
  in, for spaces that are NOT rented per attendee. Example: a desk has maximum capacity 1; a room with three chairs has 3. Spaces
  rented per attendee keep the existing pricing formula, which already sets how many attendees and the price per attendee, so they
  don't get this field. Build it on a branch with screenshots; do not release or merge it." Then (voice, 10:27Z, «لا لا، بالابديت
  اللي هلا هيدا»): it goes into this same update, Android 1.0.62 + iOS 1.0.6.
  Built on branch `claude/max-capacity`, then brought into the release branch `claude/sharp-clarke-w4rlh2` (not merged to main, not released): the division sheet shows **Maximum capacity** right
  after "How it's rented" (it was optional, "Fits up to (people)", under More options), with the line "How many people it fits at
  once. A desk is 1; a room with three chairs is 3." It is not shown for per-attendee divisions (their tiers and Max attendees
  stay). The whole place has the same field. Save division and Publish (and saving an edit) wait for it, naming the space
  ("Add the maximum capacity of Room A."); drafts still save without it. Same stored field (`capacity`), no data migration:
  listings published before keep showing on Explore, and the People filter still keeps a space with no capacity, until the host
  edits it. The server's publish check is unchanged (agent drafts and older app versions still publish).
- **Decided (owner, 21 Dec, voice 11:16Z): one background from launch to sign-in, no blur.** «انتبهت اللوجن بيج فيها هيك شيء مثل
  بالباك جراوند بلوري وكذا. بدي الاب من اول ما تعمل اللانش لللود لا تفتح صفحة اللوجن كلها تكون نفس الباك جراوند.» (The sign-in page
  has a blurred background; from launch, through loading, to the sign-in page, everything should have the same background.)
  Built on branch `claude/launch-background`, then (voice 11:17Z, «يس، نفس الابديت بليز», "yes, the same update please") brought
  into the release branch for Android 1.0.62 + iOS 1.0.6 (not merged to main, not released). Chosen: the one flat brand colour the system launch screen already uses (`splash_background`, #ECEDF0, dark #121824),
  now `ProHostColors.launchBackground`, on all three: (1) the system launch screen (Android already; iOS `UILaunchScreen` now
  shows the `LaunchBackground` colour asset instead of plain white/black), (2) the app's loading screen (the ProHost lockup and
  spinner on that colour; it was full-bleed satin art with the logo baked in, which did not match the flat launch screen), (3)
  every sign-in / sign-up step (it was a pre-blurred room photo under a scrim since 1.0.46). The alternative, keeping the satin
  art everywhere, was not taken because the system launch screen can only be a flat colour. Left in place, unused: `splash.png`
  (Android `drawable*`, iOS `composeResources`) and `auth_background.webp`; removing them is clean-up for later. Open question
  to him: in dark mode the lockup's dark-blue «Pro» is faint on #121824 (the welcome page already was); the old dark splash art
  used a light-blue «Pro». A dark-mode lockup only if he wants it.
- **Changed (owner, 21 Dec, voice 12:09–12:10Z): the blurred photo, not a flat colour.** «لا ما حلوة، كانت قبل أجمل… نحن كنا حاطين
  اللوجن في صورة وبلور عليها. هيدي الصورة والبلور هي اللي بدي إياها على كل شيء من الأول… بقلب الاب كمان» then «الشغله بس الان اب
  اعطيني شوف تيست، يا بنعمل ان اب يا بس بنخليها من الاول لودينج لانشينج لودينج لوجن.» (The flat colour isn't nice; the sign-in's
  blurred photo is what he wants on everything from the start; inside the app only as a test first, then he chooses.)
  Definite for 1.0.62: `BrandBackdrop()` (the sign-in pages' blurred room + scrim, as since 1.0.46) on the loading screen (lockup +
  spinner) and every sign-in / sign-up step; the iOS launch screen is `LaunchScreen.storyboard` with a baked copy (`LaunchPhoto`,
  light and dark) and the lockup where the loading screen draws it. Android's system launch screen stays its colour + icon: since
  Android 12 it can only be a colour. The flat `launchBackground` token is gone. Inside the app (`proHostScreenBackground()` on
  BrandBackdrop) is a trial on its own branch `claude/inapp-background-trial`, kept out of the release until he chooses.
- **Chosen (owner, 21 Dec, voice 13:28–13:29Z): inside the app too.** «بدي اياها كمان الان اب كمان الباك جراوند تكون نفس الشيء،
  هيدي البلورينج.» then «لك مشيها مشيها يلا، ان اب كمان تكون بلوري مثل هذيك اللي عملناها… كل الان اب باك جراوند يكون مثلها.» (Inside
  the app the background should be the same blurred photo too; go ahead, every in-app page like it.) Built on
  `claude/inapp-background` for Android 1.0.62 + iOS 1.0.6 (not merged, not released): `proHostScreenBackground()` is now the
  photo + scrim laid out over the whole window (each page draws its part, so nested pages meet the shell without a seam); the
  page gradient with the dot texture is gone. Pages that had their own plain fill (a listing's page, Saved, Manage listing, the
  WhatsApp-number page) now sit on it too. Cards, sheets, dialogs, app bars and the bottom pill keep their own surfaces, so text
  stays on the same backgrounds as before; page-level headings sit on the scrim (light at the top in light, dark in dark).

- **Released at his go (owner, 21 Dec, voice 16:16–16:17Z): «يلا merge to main and publish to stores» … «نحن فينا ننشر هلا».**
  Android 1.0.62 (production 100 %) and iOS 1.0.6 (iPhone + iPad) with the five texts, Explore filters, Maximum capacity, the
  blurred photo from launch through every page, and the tablet layout switched on (`AdaptiveLayout.tabletEnabled = true`). Added
  with the switch, so phones never change: the tablet layout needs 600 dp on both sides (Android's smallest-width rule), so a phone
  on its side keeps the phone layout instead of getting the side rail and two panes; tablets, foldables and iPad Split View at half
  width are unaffected. Release notes: `docs/release/1.0.62-notes.txt`, iOS `metadata.json` What's New (iPad named there).

## Owner decisions, 14 Dec 2026 (§132, sales agent platform Part B)
- **Phone invites are a WhatsApp join link** (owner chose "WhatsApp join link (Recommended)"): `inviteAccount` with a phone number
  creates no account; it returns a 24 h join link the agent sends on WhatsApp, and the lead signs up with email, Google or Apple. No
  SMS, no phone sign-in (the auth hard rule stands). An email invite creates the account without a password and mails a 24 h link to
  set one.
- **Agent drafts may carry the agent's suggested prices, in new drafts only** (owner chose "Yes, new drafts only (Recommended)"): the
  API creates DRAFT listings and never touches an existing listing or its prices; the host approves by publishing in the app (which
  needs Premium).
- No behaviour change for app users in step 1: the API and the ledger are server-only; the app is unchanged.
- **The app's side (step 2c, as in the approved plan §132):** (1) a sales agent's WhatsApp join link
  `https://pro-host.tech/join/{token}` opens the app (App Link / Universal Link); the token is kept on the device and handed to the
  `claimJoinLink` callable once the person is signed in with a complete profile. Nothing is shown. Without the app the link opens a
  bilingual `/join` page (noindex): install, then tap the link again. (2) An agent draft waiting for its owner shows one line under
  the top bar, "Your ProHost agent prepared a listing for you · Review" (the shared `ProHostAlertBanner`, ✕ hides it for that draft
  on the device). Review opens the draft's Manage page for a Pro Host with a live plan, otherwise Premium first. It takes the place
  of the Red December line while it shows. No other screen changes; publishing stays the existing Edit → Publish.

## 24 Dec 2026 — Premium · 1 listing price raised (owner, Allow 14:18Z)
$4.49 / $44.99 → $8.99 a month / $89.99 a year in Google Play (24 Dec) and the App Store (from 25 Dec, Apple's earliest date),
for new subscribers only; anyone subscribed keeps the old price. Unlimited stays $17.99 / $159.99. Red December stays "first
year free" and renews at the new yearly price. No app release: every price is read from the stores. The App Store screenshots
show the old price until the next release.
## The ten choices from the function check, answered (owner, voice, 2 Jan 2027; built on `claude/feature-check`, not live)
1. A booking without internet: as is (kept on the phone and sent later).
2. Two waiting requests for two rooms of one place: allowed; still one request at a time for the same room.
3. Shifts that pass midnight: offered and bookable, stored as hours after the start day's midnight (20 to 26).
4. A "Past" list for the host: added, short, by month, with filters (all, finished, not paid, cancelled; one place).
5. "Received" and "Paid": Undo beside each; the other side is told that the mark was removed.
6. E-mails and the Terms of Use: both languages, following the app's. The Arabic legal text still needs a lawyer's read; the English governs.
   The Revocation Policy's text and the contract template stay in English (their names are translated).
7. Update: no ribbon in the page. A window over the whole app that only updating leaves: Google Play's own screen on Android, Apple's own alert
   on iPhone, which opens the App Store page. Only when that store really has a newer version the phone can run (iPhone: 24 hours after Apple's release date); works from this version on.
8. Deleting a place with accepted renters: as is (warned with the number of bookings it cancels).
9. House rules: one short line on the place's page before a request (picture approved 10:13).
10. Month names in Arabic stay as they are (فبراير).
