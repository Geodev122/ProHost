# App shell, navigation and permissions

<!-- Moved verbatim from CLAUDE.md on 29 Nov 2026 (tracker H1). CLAUDE.md keeps the hard rules and points here. -->

- Specialist routing: specialists have no drawer and no menu button: one shell with bottom tabs Explore · Saved ·
  My Rentals · Profile (`SPECIALIST_BOTTOM_TABS`), Explore as the centre. Legal, Contact Support
  (`ui/util/SupportContact.kt`) and Sign out live in Profile › More; full-screen destinations (Premium) get a
  back arrow (`ProHostFullScreenTopAppBar(isBackNavigation)`), other tabs a bar without ☰ (`showMenu = false`).
  Pro Host / Admin keep header + drawer. There is no "Saved only" filter and no drawer Billing dialog.
- Pro Host bottom tabs: Listings · Explore · Rentals · Profile (`PRO_HOST_BOTTOM_TABS`); Renting Progress is a drawer
  destination (`PRO_HOST_FULLSCREEN_TABS`, still reachable by id from pushes and notifications).
- Bottom nav is a floating pill (`ProHostBottomNavBar`): active tab = filled pill in the role accent (Steel Blue
  specialist, orange Pro Host) with its one-word `AppNavTab.shortLabel` (never truncated; the other tabs are icons).
  It overlays the content (not `Scaffold.bottomBar`); screens leave `LocalBottomNavInset` free at their bottom (the
  shell pads non-Explore tabs; Explore/map read it). It collapses to a handle on every page, both roles: on Explore's
  map via `DiscoveryViewModel.navExpandedOnMap` (re-collapses on map gesture / tab pick), elsewhere via the shell's
  `navExpandedOffMap` (tucks away on scroll down, returns on scroll up — nested-scroll connection on the shell).
- Page backgrounds are the blurred sign-in photo (owner, 21 Dec 2026: «كل الان اب باك جراوند يكون مثلها»):
  `Modifier.proHostScreenBackground()` (`ui/theme/ProHostThemeBase.kt`) = `brandBackdropBackground()` (`BrandBackdrop.kt`), the
  `auth_background` room + `brandScrim(surface)` laid out over the whole window, so a page nested in the shell meets the shell
  without a seam (the old gradient + dot texture is gone). Nested Scaffolds that are whole pages (listing page, Saved, Manage,
  WhatsApp number) use it with `containerColor = Transparent`. The shell Scaffold is transparent over it;
  drawer and app bars use `surface` with tonal elevation 0 (no blue tint); cards keep their 1 dp outline. Never
  `.background(premiumBackgroundBrush())` a screen directly.
- Brand blue is Steel Blue `#2B5A8C` (dark `#93B8E0`, `SteelBlue` in `Color.kt`); never reintroduce `#246BEE`. Tapping a room in Explore opens
  the listing on that room's card (the sheet opens only from Availability / Check availability); after a request the "Request sent" sheet offers "View request" (opens My Rentals
  highlighting it) and "Message host on WhatsApp".
  `DiscoveryViewModel` keeps Explore's list position and map camera across a visit to a listing.
- Admin Console tabs live in `ui/screens/admin/` (one file per tab, package `com.example.ui.screens`);
  room cards / folder tabs of the details page in `ui/screens/RoomCards.kt`, its availability sheet in
  `ui/screens/AvailabilitySheet.kt` (selection state stays in `SpaceDetailsScreenContent`, passed as
  `MutableState` holders). Repository: built-in schema catalogue `data/repository/DefaultSchema.kt`, CSV
  formatting `RepositoryCsv.kt`, booking engine `BookingsRepository.kt`, auth/profile `ProfilesRepository.kt`
  (each runs `with(repo)` over the shared internal state; `ProHostRepository` keeps same-signature delegates —
  add new functions to the area class and a delegate, never a second copy of the state). NIGHTHAWK's screen checks count
  only files declaring a public `fun XxxScreen(`. First-load lists show `ShimmerLoadingList`, not a spinner. Profile and Premium are `LazyColumn`s: screen-level
  `val`/`var`/effects sit above the list, dialogs below it, and a section that may be absent is gated outside
  its `item {}` (an empty item would still get the 16 dp gap).
- Explore draws its own header (`ExploreOverlayHeader`; no shell app bar for any role), one row: search top-left (Pro Host /
  Admin get a ☰ control before it, `onOpenMenu`), the Map|List toggle top-centre wrapped in one pill with the brand logo and
  filters top-right. Explore cards: 16:9 photo, two-line title, "Availability" opens the listing with its sheet up
  (`onOpenAvailability`). No notification bell on Explore (notifications are the bell of the other tabs'
  app bar). Search is a draft applied only on ✓ / IME Search and opens a full-width field under the row. Transparent with
  floating controls on the map; on the list it has the list background and sits above it in the layout (never
  overlapping). Map results follow `searchedBounds`, updated only by the "Search this area" pill after a gesture pan/zoom.
- Profile identity card (`DrawerIdentityCard`): one-word 3D role tag (Specialist steel blue · Host orange · Admin gold,
  `RoleTag3D`), no separate "phone verified" tag (verification shows as the avatar and name checks). The specialist's
  "Become a Pro Host" button carries a "FOR SPACE OWNERS" tag.
- The listing page's bottom bar is `DetailsBookingBar` (`RoomCards.kt`): room chip + live availability, price and the
  Availability action (Preview mode for hosts/admins) — no Message button. WhatsApp is the host card's "Ask the host on
  WhatsApp" button under the photos (general inquiry via `launchWhatsAppInquiry(context, space)`; the number is never
  printed; hidden for hosts/admins).
- The availability sheet is `ResizableBottomSheet` (`ui/components`): a standard Material `ModalBottomSheet` (via
  `ProHostBottomSheet`, half + full stops, pinned header, scrolling body) like every other sheet. Never resize a sheet's
  content height while it is open — that fought Material's positioning and slid the sheet's bottom away.
- Permission prompts look native: runtime permissions are the system dialogs; every in-app pre/post prompt or consent uses
  `SystemStylePermissionDialog` (`ui/components/PermissionPrompts.kt`, Android 12+ permission-dialog look: centred icon,
  "Allow **ProHost** to …?", stacked equal-weight choices). Location goes through `rememberLocationAccess` (rationale →
  system prompt → "Open settings" when blocked for good → Play services' "turn on location" dialog), never a toast.
  Launch prompts (owner, 28 Nov 2026): `LaunchPermissionPrompts` (shared, in `ProHostAppRoot`) asks on EVERY app start, once
  the signed-in shell is up and the analytics choice is made, for notifications and then location when they are off, and never
  when on (`nextLaunchPrompt`, unit-tested; platform status via `rememberPlatformPermissions`: Android system prompts +
  "asked before" flag → blocked → Settings, Play services "turn on location"; iOS UserNotifications + Core Location bridge).
  "Not now" = asked again next start. Analytics consent is NOT re-asked (free one-time choice). No other code requests these
  at launch (MainActivity / AppDelegate only register for the token); the map keeps its in-context location prompt.
- No camera / photo-library permissions (Play Photo & Video Permissions policy): the manifest strips CAMERA,
  READ_MEDIA_IMAGES/VIDEO and READ_EXTERNAL_STORAGE (`tools:node="remove"`); photos come from `PickVisualMedia` /
  `GetContent`, "Take Photo" hands off via `TakePicture` (needs no permission when CAMERA isn't declared — declaring it
  makes the intent throw for users who denied it). Launch asks only for notifications; location is asked on the map.
- Map markers are design F "Rooms ring" (owner, 30 Nov 2026; mockup `docs/migration/mockups/map-markers.html`): the space-type icon
  in the type colour on a white centre, a ring split by the room types inside, clusters ringed by space-type share, and the room badge
  on the cards under the map in the same room colour. Colours live in `shared/.../ui/map/MarkerColors.kt` (an admin's Schema
  `markerColor` still wins); the drawing is done once in `shared/.../ui/map/MarkerArt.kt` and used by both Android and iOS. Never add a
  second, platform-specific marker drawing.
- Shell banners (14 Dec 2026): at most one line under the top bar on the main pages. A sales agent's draft waiting for its owner
  (`SpaceListing.awaitsHostApproval`, read from the server-only `preparedByAgent` / `approvedByHostAt`) shows `AgentDraftBanner` (the
  shared `ProHostAlertBanner`; Review → the draft's Manage page with a live plan, else Premium) and takes the place of Red December.
  `pro-host.tech/join/*` is an App Link / Universal Link next to `/listing/*` (manifest, `public/.well-known/apple-app-site-association`).
- Tablet layout (owner, 19 Dec 2026: "the app should look different on tablets"; every screen, reviewed; **on since Android
  1.0.62 / iOS 1.0.6**, owner's go 21 Dec 2026). The window gives `LocalLayoutClass` (`ui/util/AdaptiveLayout.kt`: PHONE when
  either side is < 600 dp, else TABLET below 840 dp wide and TABLET_WIDE from 840), provided once by `ProHostAppRoot`
  (`ProvideLayoutClass`). The short-side rule keeps a phone on its side (e.g. 800 x 360 dp) in the phone layout. Tablets show the
  tabs as `ProHostNavRail` on the start edge instead of the floating pill. `AdaptiveLayout.tabletEnabled` (true) is the switch;
  while false, `ProvideLayoutClass` adds nothing. Phones never change: every tablet rule needs 600 dp both ways
  (`AdaptiveLayoutTest`).
  - Patterns (`ui/components/AdaptiveLayoutLocals.kt`; each is a no-op on phones): `Modifier.readingWidth()` after `verticalScroll`
    centres a page at 720 dp (forms 560 dp) while it still scrolls from anywhere; `WithReadingGutter { gutter -> }` adds the gutter to
    a list's `contentPadding`; `WithCardColumns { columns -> }` turns card lists into 2–3 column grids (Explore upright, Saved);
    `Modifier.tabletMaxWidth()` caps floating dialogs. Explore on a tablet on its side shows the list (`ListPaneWidth`) beside the map.
    Material sheets already stop at 640 dp and platform dialogs size themselves: leave them.
  - Every page carries `TabletLayoutKey` (set by those helpers). Tablet renders of every screen: workflow "Design Screenshots" with
    input `tablet=true` (`TabletScreenshotTest`, 834 × 1194 dp EN + AR and 1194 × 834 dp; stored as `refs/design-shots/<branch>-tablet`);
    its step "Tablet layout on every page" fails on any page without a tablet layout. A new page uses a helper or joins
    `SELF_SIZED_OVERLAYS` (sheets and platform dialogs only). The phone Parity Gate never renders tablets.
  - iPad (owner, 19 Dec 2026: ships with the Android tablets): `ios/project.yml` `TARGETED_DEVICE_FAMILY` "1,2"; iPad turns every way
    (`UISupportedInterfaceOrientations~ipad`), iPhone stays upright. On iPad a share sheet or picker is a popover and needs an anchor:
    present through `presentAnchored` (iosMain) or, in Swift, set `sourceView` + a centred `sourceRect` with no arrow. iOS CI tests on
    an iPhone and an iPad simulator. iPad store screenshots: "iOS store screenshots" with `device=ipad` (iPad Pro 13",
    `ios/store/screenshots-real-ipad/`), uploaded by `asc_prepare.py` as `APP_IPAD_PRO_3GEN_129`; Apple needs them once the app runs on
    iPad. `tablet_preview` shows the tablet layout while the switch is still off (launch environment `PROHOST_TABLET_PREVIEW`, set only
    by that test).
