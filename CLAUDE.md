# ProHost — Agent Notes

## Google Play Billing

**Google Play is the only billing authority.** One subscription, `package_pro_mrr`, with a monthly and a yearly
base plan (known ids `pro-montly`/`pro-monthly`/`pro-month1`, live `pro-monthly1`, and `pro-yearly`) — `data/billing/PlayCatalog.kt` (app) and
`functions/src/billing/playCatalog.ts` (server). Plans are told apart by **kind** (`PlayCatalog.PlanKind`): the app
classifies Play's ProductDetails by recurring billing period (`PlayOfferText.kindOf` / `plansByKind`, P1M/P1Y), stored ids
by `kindOf`/`planInterval` (known ids, then "month"/"year" in the id). Never compare against an exact id list again —
a Play id that differed from the constant produced a third "Premium" tile and lost the old purchase token on switching
(double charge). Admin › Packages › Billing health lists the real base plans (id · state · period) from
`monetization.subscriptions.get`. Retired plans (`package_growth_mrr`, `package_enterprise_mrr`) are gone: the client
never reads, restores or sends them (`PlayCatalog.isSupportedProduct` in PlayBillingManager/BillingController), and every
server path ignores them before any ownership check, claim, parking or admin push (`activatePlayPurchase` first lines,
RTDN, retry, sync, rescue). Their one holder was converted to a permanent admin grant (maintenance task `retiregrowth`). There is no plan
catalog, no stored price and no admin package management: `package_plans` is retired (read-only for old
app versions), `grantPackageToUser` is gone. Never reintroduce local plans, prices or durations.

**Second tier (owner, 22 Nov 2026): ProHost Premium · 1 listing** — Play product `package_single_mrr` (base plans
`single-monthly` $4.49, `single-yearly` $44.99; created by Maintenance `singleplan`, dry run · `apply`, prices = Play's
conversion of USD for Unlimited's countries), App Store `prohost.single.monthly|yearly` in the same group (levels 4/3, below
Unlimited; `asc_prepare` section `subscriptions`). `PlayCatalog.tierOf` / `productOf` (app) and `tierOf` / `listingLimitFor`
(server) tell the tiers apart; `isSupportedProduct` accepts both products. `grantProHost` mirrors `ownerListingLimit` (1, or
removed for Unlimited / grants; server-only, rules + test) and moves extra published listings to Draft (newest kept,
`listingsOverLimit`); `onWorkspaceListingPublishValidation` refuses a second publish (`PLAN_LIMIT_REASON`). Premium shows a
tier switch (`PlanTierSwitch`, only when the store returns both products: a segmented card, 1 listing first with a "Recommended" tag and
each tier's regular monthly price from the store; non-members start on 1 listing, members on their own tier) above the same two Monthly · Yearly tiles; switching
tiers replaces the subscription (Unlimited → 1 listing `DEFERRED`, 1 listing → Unlimited `WITH_TIME_PRORATION`, to yearly
`CHARGE_FULL_PRICE`). App Store grants are mirrored as `entitlementSource: app_store`, platform `ios` (were mislabelled
google_play before).

App uses **Billing Client v9.1.0** (`gradle/libs.versions.toml` → `billing`; Play requires v8+).

- Prices, periods, trials and "Save XX%" come only from the Billing SDK (`PlayOfferText`, per base plan:
  `preferredOffer(details, basePlanId)` → pure `pickOffer`: free trial, else deepest discount, else base plan).
  Checkout always passes the chosen base plan's offer token — picking one offer per product made the yearly plan
  unbuyable. Plan cards render `PlayOfferText.summary()` (`OfferSummary`, pure `summarize`, unit-tested in
  `PlayOfferTextTest`): with an offer the headline is the price paid now, the regular price struck through,
  "% OFF" ribbon, "for your first month/year", "then $X / month"; `PlanExplainer` (box under the CTA for the
  selected tile, either plan) states today's price, the date the regular price starts (`regularPriceStartsAt`) and how
  to cancel — "HOW YOUR OFFER WORKS" with an offer, "HOW IT WORKS" (plain renewal terms) without one. Members
  switching plans never see offers. An offer edited in Play Console that "doesn't show" is almost always
  eligibility: Play returns "new customers" offers only to accounts that never had the subscription — check the live
  catalog with Maintenance task `playcatalog` or Admin › Packages › Billing health (offers listed per base plan).
  Only the selected plan card is orange (ribbon, price); the other card and the explainer use steel.
  Promo card (e.g. PROHOST2026) is **Play config only**: an offer tagged `promo` + `code-…` (+ `ends-YYYYMMDD`,
  `early-launch`) — `data/billing/PlayPromo.kt` (unit-tested) reads it from ProductDetails; no Firestore doc, no server counter
  (`promo_campaigns` is retired, rules deny all; `playcatalog` deletes the old doc). "Redeem code" (red dot while live) opens a
  sheet with `PromoCountdownCard` + the one-time-code field. A promo offer must sit on an ACTIVE base plan: Play Console
  can't resume an offer whose base plan is inactive ("An unexpected error has occurred … (5A39FA1E)"); Maintenance
  `playofferfix` (dry run; code `apply`) copies it onto the live monthly plan and widens claimed offers from "any
  subscription in this app" to "this subscription" (`billing/playOfferFix.ts`; lint flags both). Checkout offer = `OfferChoice` (`PlayBillingManager`): plan cards
  `Preferred` (`preferredOffer` skips `promo` offers), switches `BasePlanOnly` (regular prices shown ⇒ charged), promo
  `Specific(offerId)`; a missing offer aborts with a billing message. `lintOffers` (`playCatalogLive.ts`, Maintenance
  `playcatalog` step `playOfferLint`) flags Play Console slips (≥ 90 % off, promo tags, the website's offer claims in `offerClaims.ts`: monthly 1 month free (offer `free-4-months` keeps its id; its phase became P1M in Oct 2026), yearly 50 % off year one; Unlimited $17.99 / $159.99 since 23 Nov 2026 (doubled by the owner; Maintenance `unlimitedprice` on Play, `asc_prepare` subscriptions + offers on Apple; current subscribers keep their price) — the static pages, `public/admin.html` email template, marketing README/voiceover scripts and videos must state them; `offerClaims.test.ts` enforces it). Monthly ↔ yearly passes the old token
  (`SubscriptionUpdateParams`). The screen is "ProHost Premium" (`OwnerSubscriptionsScreen.kt`).
- Product queries use the Billing 8+ callback `queryProductDetailsAsync(params) { billingResult,
  queryProductDetailsResult -> }` (`productDetailsList` / `unfetchedProductList`). Never cast the callback
  argument. Re-query on every Premium visit.
- The client never grants or acknowledges and never sets a role. `handlePurchase` sends PURCHASED
  (non-suspended) purchases through `purchaseEvents` to `verifyAndRestorePurchase` (with `fromCheckout`);
  the local RSA check is advisory. Purchases are re-queried on every foreground.
- Server: `SubscriptionService` (`billing/subscriptionService.ts`) records every verified purchase in
  `subscriptions/{sha256(token)}` (server-only) and applies its status through the `EntitlementManager`
  (`billing/entitlementManager.ts`: `grantProHost` / `removeProHost` / `isPremium` /
  `getSubscriptionStatus`). ACTIVE, GRACE_PERIOD and CANCELED-until-expiry ⇒ PRO_HOST; ON_HOLD, PAUSED,
  EXPIRED, REVOKED, REFUNDED ⇒ SPECIALIST; PENDING never grants. Profile mirror (server-only, rules-protected):
  `ownerPackageId` (base plan id or `admin_forced`), `ownerPackageExpiryMillis`, `entitlementSource`,
  `billingStatus`, `subscriptionExpiry`, `subscriptionPlatform`, `subscriptionId`, `lastPurchaseToken`.
  `removeProHost` ignores forced upgrades and notifications for a replaced subscription (`subscriptionId`).
- RTDN (`playBillingRtdn.ts`, `retry: true`) and the daily `billingSyncJob` (also admin `runBillingSync`)
  both go through `syncSubscription`; `expirePackages` re-reads Play before demoting a Play subscriber. The
  sync job also migrates pre-refactor entitlements once (Play purchase ⇒ synced, otherwise ⇒ admin_forced).
- Admin → Packages has one billing action: **Grant Premium for free** (`forceProHostUpgrade({targetUid, tier, sendEmail})` →
  `admin/adminGrantPremium.ts`, permanent, `entitlementSource: admin_forced`; tier UNLIMITED = `ownerPackageId admin_forced`,
  SINGLE = `admin_forced_single` with `ownerListingLimit 1`; `tierOf`/`isForcedUpgrade` know both, app and server). Every grant
  pushes and, unless `sendEmail: false`, mails the branded EN+AR congratulation (`lib/premiumGrantEmail.ts`, from
  `ProHost <admin@pro-host.tech>`, never quotes prices). Also allowed on a Pro Host (switch tier / replace a store plan); refused
  for the same grant. Maintenance `grantpremium` (`<uid>` dry run · `<uid> unlimited|single apply` without email · `<uid> email`)
  for owner-approved one-offs. Undo = Users tab → Revoke Pro Host (`revokeProHostRole`).
- Premium screen follows Play's subscription UX guidance: a `SubscriptionStatusBanner` per lifecycle state
  (grace period / on hold → "Fix payment", paused → "Resume", canceled → "Resubscribe", pending), all deep-
  linking to the Play subscription center (`sku=package_pro_mrr`); compact gradient hero (Play's product
  `description` as the non-member subtitle) + one chip row (Manage · Redeem code · Orders · Restore); both base plans
  as side-by-side `PlanTile`s (yearly selected by default) — a base plan Play didn't return shows
  `UnavailablePlanTile` ("Not available"), never an invented price; one CTA for the selected tile with its terms
  under it; always exactly two `PlanTile`s (Monthly · Yearly by kind, yearly with "≈ x / month" and SAVE %), current
plan + recurring price + date;
  "Switch to …" with Play's replacement modes (to yearly `CHARGE_FULL_PRICE`: full yearly price now + unused monthly
  days credited as extra time, never `CHARGE_PRORATED_PRICE`, which keeps the monthly renewal date; to monthly `DEFERRED`);
  trial disclosure; `SubscriptionTermsFooter` (renewal, cancel, "only publishing needs Premium", Terms &
  Privacy). Profile has a "Manage subscription" settings link. The Owner Analytics listing-health card reads the server mirror `isOwnerPackageLapsed`, never the admin listing toggle `isActiveSubscription`. Play's transactional in-app messages show on
  every app resume for Play subscribers (`showBillingInAppMessages`, re-syncs on SUBSCRIPTION_STATUS_UPDATED).
- Admins get a push for every subscription change (`billing/adminBillingAlerts.ts`
  `notifyAdminsOfSubscriptionChange`, category `ADMIN_SUBSCRIPTION`, opens `admin_console`): new subscriber,
  renewal, plan switch, every status change (from `syncSubscription` via `adminEventFor`, skipped for
  unchanged re-syncs and the migration), forced upgrade, admin revoke, expiry sweep, unlinked Play-Store
  purchase, activation parked/stuck/given up. Billing pushes use the `prohost_billing` channel. The 3-day
  "ends soon" push goes only to subscriptions that won't renew (canceled) — never to auto-renewing ones.
- Every billing outcome goes through `PlayBillingManager.billingMessages` (typed, buffered) and
  `BillingController` (`ui/viewmodel/BillingController.kt`, owned by `ProHostViewModel` as `viewModel.billing`
  — all app billing state and actions live there) routes it into `billingError`/`billingSuccess`. Never emit a billing result only to
  Logcat. `launchSubscriptionPurchase` returns whether Play's sheet opened.
- Analytics: `premium_page_viewed`, `premium_plan_viewed`, `premium_checkout_started`,
  `premium_purchase_failed`, `premium_purchase_pending`, `premium_restore_result` (app);
  `premium_purchase_success` (server, once per subscription via `logPurchaseOnce`), `subscription_renewed`,
  `subscription_restored`, `subscription_expired`, … (server). There is no GA4 `purchase` event any more.
- Verify `queryProductDetailsAsync` / `queryPurchasesAsync` signatures before any Billing bump — check
  NIGHTHAWK's "Billing Acknowledgement" check after upgrading.
- App Store (iOS, StoreKit 2): `billing/appleCatalog.ts` (pure, tested) + `appleSubscription.ts` + `appleEndpoints.ts`
  (`verifyAppleTransaction` callable, `appStoreNotifications` HTTPS for App Store Server Notifications V2). Signed data is
  verified with Apple's library against Apple Root CA G3 (downloaded, SHA-256 pinned, fails closed). Records go to
  `subscriptions/apple_{originalTransactionId}` (platform `ios`) and through the same EntitlementManager (source
  `app_store`); every purchase carries `appAccountToken = appAccountTokenFor(uid)` (app and server compute the same UUID).
  Daily re-sync: `appleSyncJob` (`billing/appleServerApi.ts`, App Store Server API `getAllSubscriptionStatuses`, sandbox for
  TestFlight purchases) with the In-App Purchase key in server-only `app_config/apple_iap`, written by Maintenance `applekey`
  from GitHub secrets `APPLE_IAP_KEY_ID` / `APPLE_IAP_KEY_P8` / `ASC_ISSUER_ID` (then one `applesync`); never log the key.
- Debug/App Distribution APKs are not Play-installed: billing returns DEVELOPER_ERROR there.
  Test purchases with an internal-testing track install.

## Kotlin type safety

- Never `as List<T>` (or any raw unchecked cast) on Firestore/Flow collection emissions from
  `combine()`. Use `(value as? List<*>)?.filterIsInstance<T>() ?: emptyList()` instead
  (see `DiscoveryViewModel.kt`).
- `typealias` must be declared at file top-level, never nested inside a class/ViewModel.
- Don't declare unused generic type parameters on extension functions — it can break Kotlin's
  inference for the receiver type (`ProHostRepository.tog()` was `fun <T : Any> List<SchemaItem>.tog()`
  with `T` unused; fixed to `fun List<SchemaItem>.tog()`).

## Auth, IDs and money display

- One completeness rule: `AppUser.isProfileComplete()` (blank `fullName` ⇒ registration form,
  ADMIN exempt). Use it for cold start and every sign-in path; never re-introduce a
  `phone.isBlank()` gate — email/Google users have no phone until KYC.
- Sign-in is a staged, intent-first path (1.0.45): Welcome ("Create an account" / "I already have an account") → providers
  (Google, Apple slot behind `AuthProviders.APPLE_ENABLED`, email) → email → password, one `AuthStepScaffold` per step
  (`ui/screens/auth/AuthSteps.kt`, coordinator `LoginAuthScreen`); registration is three steps (profile, place, WhatsApp +
  terms). Adding a provider = an `AuthProvider` entry + its gateway call.
- Sign-in is **email + password or Google** (1.0.44). Email enumeration protection stays on: wrong email and wrong
  password read the same (`AuthError.INVALID_CREDENTIALS`), and Forgot password always answers "if an account exists…".
  `AuthViewModel` (`signIn`, `createAccount`, `requestPasswordReset`, `startGoogleSignIn`) runs over `AuthGateway`
  (`FirebaseAuthService`) and `SessionFinisher` (integrity token → `assignInitialRole`), both faked in
  `AuthViewModelTest`. Firebase error codes map through `AuthError` (`data/auth/AuthErrors.kt`) — never show Firebase's
  English text or a raw `e.message`; callable errors go through `Throwable.toUserMessage()`. The password policy is
  enforced by Firebase (Identity Platform `passwordPolicyConfig`: min 8, a lowercase letter, a number — Maintenance
  `authconfig apply`) and mirrored by `util/PasswordRules.kt` for the sign-up checklist; keep both identical.
  Credential Manager offers a saved password / authorized Google account once on the sign-in step and saves the password
  after success. Decide registration from the stored profile (`isProfileComplete`), not `isNewUser`.
- Forgot password: `sendPasswordResetLink` callable (`auth/passwordReset.ts`, `takeEmailSendSlot("pwreset")`, Admin
  `generatePasswordResetLink` → branded EN+AR mail) with Firebase's own `sendPasswordResetEmail` as the client fallback
  when the callable is unreachable. Links open Firebase's hosted action handler and continue to `pro-host.tech/get`
  (`lib/authLinks.ts`). People who used the retired email code / magic link set a first password through the same reset
  (it works for provider-less accounts); Maintenance `passwordinvites` (dry run · `send` · `resend`) mails them a 30-day
  `passwordSetupLink` (token hash in server-only `auth_password_invites/{uid}`, GET confirm page, POST → fresh reset link,
  because mail scanners open links; selection = `needsPasswordSetup`, unit-tested).
- Legacy email sign-in (6-digit code `sendEmailOtp`/`verifyEmailOtp`/`clickEmailOtpLink`, magic link `sendSignInEmailLink`)
  stays only for 1.0.43 apps and is switched off by `app_config/auth.legacyEmailSignIn = false` (Maintenance
  `authconfig retire`, which also sets Identity Toolkit `passwordRequired`): the callables then throw
  `failed-precondition` "Email codes were replaced by passwords. Update ProHost…" (`lib/authConfig.ts`). The app has no
  email-link or `emailotp` deep link any more; never bring the code or link sign-in back.
- Email verification never blocks (email is not a requirement): `assignInitialRole` mails the verification link to
  password accounts; the app re-checks on resume (`ProHostViewModel.refreshEmailVerification`) and Profile shows
  "Verify your email · Resend" (`needsEmailVerification`).
- Google sign-in hardening (1.0.47): every Credential Manager request carries a per-attempt nonce (`GoogleNonce`, 3 call sites in `LoginAuthScreen`)
  and the ID token's `nonce` claim is checked locally before Firebase sees it; sign-out also calls `GoogleCredentialState.clearInBackground()`.
  Backups are off (`allowBackup=false`, every domain excluded in both XML files; with any `<include>` only that is backed up, which once leaked the
  Firestore cache) and `network_security_config.xml` allows system CAs only; `BackupRulesTest` guards both. Never add an `<include>` back.
- Session lock (biometric/PIN) was removed on purpose; `MainActivity` is a `ComponentActivity`.
  Screenshots/screen recording are allowed on purpose (owner, Oct 2026): never re-add `FLAG_SECURE`.
- People see server-assigned display codes, never Firebase UIDs/doc ids: `U-`/`L-`/`D-`/`B-` +
  6 Crockford chars (`functions/src/ids/displayCodes.ts`, registry `display_codes/{code}`).
  In Kotlin use the `publicCode` extensions. `displayCode` is server-only (rules protect it);
  the client never writes it at top level, only echoes `Subdivision.displayCode` because the
  subdivisions array is saved whole. Doc ids stay the internal keys.
- Price units: `SpaceCalculationUtils.strategyUnitLabel` / `rateUnitLabel` /
  `lowestPriceFor`. Never hard-code "/mo" (WhatsApp texts used to).
- User-initiated `ProHostViewModel` actions must surface thrown exceptions via
  `reportFailure(appContext, e, R.string.fallback)` (a string resource: shown translated, `app_error` area from its
  English text), not only `Log.e`. Explore's load error comes from
  `ProHostRepository.spacesLoadError` (listener failures), never from `sessionRestoreError`.
- Pro Hosts are landlord-only: firestore.rules blocks them from creating bookings. They keep
  the My Rentals tab (read-only, for bookings made before upgrading; Re-book/Edit hidden)
  and My Favorites.
  Demo seeding is debug-build only; the purge is server-side (`admin/purgeDemoContent.ts`: every isDemo /
  `demo-` user, listing and booking, their display codes and demo Auth users). `sendInquiryEmail` ("Email the Host") was retired on purpose.
- Per-attendee pricing: a room configures WHEN it's offered (Hourly/Shift/Day, never Monthly),
  then `Subdivision.attendeeTiers` price it: total = attendees × the matching tier's per-person
  price, once for the whole booking. Offered slots carry `AttendeePricing.AVAILABILITY_MARKER_PRICE`
  (1.0) so slot/availability/conflict code is untouched — never display or charge slot prices
  for these rooms; go through `ui/util/AttendeePricing.kt` (mirrored in
  `functions/src/lib/attendeePricing.ts`, unit-tested). `onBookingRequestCreated` re-prices
  attendee bookings and auto-rejects mismatches (`rejectedBySystem`). Booking docs store the
  total as `totalAmountUsd` (functions once read `totalAmount`/`totalUsd` → $0 emails).
- Space details lists rooms as folder tabs (name + type) over the selected room's card. Every
  room choice — tab (page or availability sheet), Explore deep link, card buttons — goes through
  `selectRoom()` in `SpaceDetailsScreenContent`, so page, bottom strip and sheet share one active
  room and the sheet is never a mixed view of all rooms. A space with rooms always has one selected.
- Paged live lists: Explore's public listings load `FirestoreService.PUBLIC_LISTINGS_PAGE` (100) at a time;
  "load more" grows the same snapshot listener's limit (`setPublicListingsLimit`, document-id order). Never
  re-add a fixed `.limit(200)` cap. While a search/filter is active and fewer than 20 listings match,
  `DiscoveryViewModel` auto-loads further pages (`shouldSearchMore`, cap 1,000) and shows "Searching more
  listings…"; "No workspaces found" appears only once the catalog is exhausted.
- Admin Console is search-first and loads no collections: admins get the same listeners as everyone (public +
  own listings, own profile, own bookings) plus the audit log and a 50-row verification review queue. Totals,
  search, the per-user dossier (U- code + UID, package, listings with D- room codes, Play subscription history
  with order ids — no amounts, rentals) and the all-users CSV come from `functions/src/admin/adminDirectory.ts`
  (`adminCounts` / `adminSearch` / `adminUserDossier` / `adminExportUsers`; query classifier `adminQuery.ts`,
  unit-tested). Name/title prefix search uses the server-only `searchName` field kept by triggers
  (`backfillSearchNames` fills old docs). Never re-add admin collection listeners or client-side admin lists.
- Verification rules (the only two): `AppUser.canTransact()` = photo + WhatsApp number, checked in place when a
  specialist sends a booking request; `AppUser.canHost()` = that + country and city, checked at Premium checkout and after
  a plan activates. `hasWhatsAppNumber()` (profile `phone` in international form, `isPlausibleE164`) alone gates the Pro
  Host workspaces. My Rentals, browsing and Saved are never gated; there is no `isKycComplete` and email is never a
  requirement. **There is no SMS code anywhere** (owner, Oct 2026: Firebase phone verification never delivered, in any
  country): the number is self-declared, entered on the registration form or in `WhatsAppNumberSection` (`KycScreen.kt`,
  saved by `ProHostViewModel.saveWhatsAppNumber`; it always prefills from the profile's `phone`). The registration form
  requires it and offers Android's Phone Number Hint (`ui/components/PhoneNumberHint.kt`: system SIM-number picker, no
  permission; opened once when the form appears, and "Use this phone's number" in both places) — a Google account never
  exposes a phone number. Never reintroduce `verifyPhoneNumber`/phone sign-in, and never use
  `isVerified` (phone-auth claim, legacy accounts only) as the phone check. Missing steps are collected by the one shared
  `RequirementsSheet` (photo, `WhatsAppNumberSection`, and the address step with `requireAddress`), opened over the booking
  page, Premium or Profile's `KycCompletionBanner`.
- Email verification is server-mirrored: `assignInitialRole` sets `emailVerified` on every sign-in when
  `emailVerifiedByToken` (email_verified claim or Google provider, `auth/emailVerifiedRule.ts`); the email
  code path marks the Auth user verified; `backfillEmailVerified` (admin) fixes existing profiles.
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
- Page backgrounds are white: `Modifier.proHostScreenBackground()` (`ui/theme/Theme.kt`) = the theme gradient plus a
  faint dot texture in light theme only (one shader tile, not per-dot drawing). The shell Scaffold is transparent over it;
  drawer and app bars use `surface` with tonal elevation 0 (no blue tint); cards keep their 1 dp outline. Never
  `.background(premiumBackgroundBrush())` a screen directly.
- `FirebaseAuthService` has no phone methods. Legacy
  phone-auth accounts keep their Firebase `phone_number` claim (rules still tie `isVerified` to it); maintenance `smsauth`
  remains only as a diagnostic.
- Diagnose auth mail delivery with the Maintenance task `emailauth` (Auth config, mail queue states, send limits) and the
  password setup with `authconfig` (dry run prints the policy, authorized domains, email sign-in settings).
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
- No secrets in code or scripts (GA4 secret comes from the caller or `GA4_API_SECRET`), and push tokens are
  never logged — NIGHTHAWK "Secrets & Token Hygiene".
- Explore filters: country matching uses `effectiveCountry` (blank = Lebanon, legacy listings) and the
  Country dropdown is always shown. "Pricing formula" options are `PricingFormulaFilter` (four strategies
  + PER_ATTENDEE, priced per person from the cheapest tier); never list `RentalStrategyType.entries` there.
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
- Retired fields: `SpaceListing.rentalFormulas` and `subscriptionExpiryMillis` (listing and profile) are gone
  from the models. Pricing lives only in `pricing` / `Subdivision.pricing`; a not-yet-migrated document is still
  read through `RentalPricingConfig.fromLegacyFormula` (app) / `pricingFromLegacyFormula` (functions,
  `listings/legacyPricing.ts`, unit-tested — keep both identical). Admin › Demo tab › "Migrate Legacy Listing
  Fields" (`migrateLegacyListingFields`) writes `pricing` and deletes the old keys. `RentalFormula` itself stays:
  bookings record one (`representativeFormula`).
- Backend flows are end-to-end tested in the emulators (`tests/e2e/flows.test.js`, CI job "End-to-end Backend Flows",
  gates the deploy): request → code + host push, accept → occupancy, conflict guard, accepted edit, Change price,
  per-attendee auto-reject, withdraw/cancel pushes. firebase-tools proxies even localhost through `HTTPS_PROXY`, so in a
  proxied sandbox run it in CI, not locally. Production readiness: Maintenance task `prodcheck` (deployed functions vs
  exports, indexes, Cloud Billing, functions answering, public pages, audit); `authorphans` explains Auth users with no
  profile (abandoned Google registrations: the profile is created only when the registration form is submitted).
  Auth users with **no provider** in the console are legacy email 6-digit-code sign-ins (created with the Admin SDK and
  signed in by custom token, before 1.0.44); they get a `password` provider once they set a password. Inspect one account with Maintenance `authuser`
  (uid in `code`): Auth record, profile, audit log, sign-in calls around creation and a verdict; `audit` lists sign-in
  methods and any provider-less account that is not a verified-email code sign-in; `logerrors` (hours in `code`, default 48)
  groups function errors and warnings. GitHub keeps only 10 notices per step, so keep each task under 10.
  A deploy failing with Secret Manager "requires billing to be enabled" means the GCP billing account lapsed — every
  function bound to a secret (`assignInitialRole`) then 500s; re-enable billing and redeploy.
- Security rules are unit-tested in the emulator (`tests/rules`, CI job "Security Rules Tests"); add a test with
  every rules change. Bookings: create must be PENDING with no review/cancel state, on a bookable listing, and an
  edit (`replacesBookingId`) may only replace the caller's own booking; per-side transitions only (host
  PENDING→ACCEPTED/REJECTED, ACCEPTED→CANCELLED as PRO_HOST or superseded; practitioner →CANCELLED as SPECIALIST,
  even for a Pro Host's old rentals). Listings never write back counters, `publishBlockedReasons`,
  `verificationRequestedAt` or `ownerEmail`; the verification document is a private `gs://` reference opened via
  `adminVerificationDocUrl` — never store a download URL on a listing. Token claims are read with
  `token.get('x', default)` (a missing claim makes a direct read throw). Profile `phone` is the user's
  self-declared WhatsApp number (editable); `email` must equal the Auth email.
- Listing saves go through `SpaceListing.keepingServerOwnedFields(current)` in `ProHostRepository`
  (isVerified, subscription fields, isOwnerSuspended, isOwnerPackageLapsed, ownerId). Never echo
  those from a wizard-built listing: rules deny any save whose changed keys include them, which
  blocked hosts with a lapsed plan from even saving drafts.
- Never `set(..., merge: true)` / batch-set a counter or flag onto a document that might not exist
  (a deleted listing): it recreates a ghost doc. Use `update()` and skip not-found
  (see `favoritesSync.ts`). Analytics and the admin feed ignore ownerless listing docs.
- Email: no mail server of ours (Hostinger retired). Auth mail (reset, verification, invites) is generated with the Admin SDK's
  action links and, like everything else, goes through `sendEmail()` → `mail/{id}` → the Trigger Email
  extension (installed from the console, not in firebase.json). Never add an SMTP client back. `docs/EMAIL.md`.
- Unauthenticated email callables (`sendPasswordResetLink`, legacy `sendEmailOtp`/`sendSignInEmailLink`) must call
  `takeEmailSendSlot` (5/hour per address) and throw `HttpsError` (never plain `Error`, which
  reaches users as a generic internal error). Throwing inside a Firestore transaction rolls its
  writes back — return an outcome and throw after commit. Server-only collections
  (`email_otps`, `email_send_limits`, `auth_password_invites`) need explicit deny rules.
- Booking timing on screen (owner, 22 Nov 2026): `ui/util/BookingTiming.kt` (`lines`/`duration`/`start`/`progress`). Hour, shift
  and day bookings ARE their booked times (one bullet each, `BookingTimeBullets` in `MyBookingsScreen.kt`), their duration is the
  hours/shifts/days and they start at the first time; only monthly bookings show months. `durationMonths` defaults to 1 on every
  booking: never print it for non-monthly ones. Profile: no Welcome box and no role tag (the update line and Find space / View
  rentals sit on `DrawerIdentityCard`), only pending/approved/active requests (`ProfileRequestRow`: WhatsApp host · View request →
  My Rentals highlighted), the form is `ProfileDetailsPage` opened from Profile › More.
- Push on every device: `fcmTokens` list + `fcmToken` (see `docs/DATA_MODEL.md`); Android notifications are grouped per category,
  keep one id per `notificationId` (no duplicates), localized action labels; a tray tap marks the inbox copy read
  (`ProHostRepository.markAlertOpenedFromTray`, Android `notification_id` extra, iOS `notificationId`). APNs: `thread-id` =
  category, `apns-collapse-id`, 48 h expiry like FCM `ttl`.
- In-app notification centre: `sendPushToUser` (`functions/src/lib/push.ts`) stores every push in
  `user_profiles/{uid}/notifications/{id}` (48 h `expireAt`, `read`) before sending FCM (with `notificationId`), even
  without a device token; the Firestore TTL policy on `ttlAt` deletes expired ones (`pruneExpiredNotifications` retired 22 Nov 2026 once TTL
  was ACTIVE; the `expireAt` collection-group index stays for Maintenance `ttl`'s backlog count). The app lists them from a live listener (`FirestoreService` → `ProHostRepository.onNotificationsSynced`),
  marks read in Firestore (owner may change only `read`/`readAt`), and "Open" routes like a push tap.
- Bookings have a real term: `startDate` is always an ISO date (never a preset label like "Next Monday"), so
  `SpaceCalculationUtils.bookingTerm/hasEnded/termsOverlap` (mirrored in `functions/src/bookings/bookingTerms.ts`,
  unit-tested) stop ended bookings locking slots and bookings on different dates clashing. Legacy label start dates are
  "unknown term" (ongoing). Specialists see slots other people hold through `booking_occupancy/{bookingId}` — a
  person-free projection of ACCEPTED bookings kept by `onBookingOccupancySync` (readable by any signed-in user, server-
  written; maintenance task `occupancy` rebuilds it); screens merge it with the viewer's own bookings
  (`ProHostViewModel.watchOccupancy`). An accepted edit's original booking is released by the server in the conflict
  guard's transaction (`supersededBy`), never by a second client write. Auto-rejected requests (`rejectedBySystem`) never
  reach host lists/stats; withdrawn requests and admin cancels notify the host; edits read "Change request".
- Pro Host **Change price** (`ui/components/ChangePriceSheet.kt`; Manage page card above Availability, request detail
  sheet, Renting Progress card): listing → division → slots with prices → new price → per affected pending/accepted
  booking Keep · Now (every remaining date/month from today) · Next term (1st of next month for monthly, next Monday for
  dated bookings; undated hourly/tier units apply on renewal). Only the `changeSlotPrice` callable
  (`listings/changeSlotPrice.ts`) writes it — listing price + booking `totalAmountUsd`, `lastPriceChange`, `priceChanges`
  (rules deny clients) — and pushes each specialist `PRICE_CHANGE` → My Rentals. Slots are `SlotRef(scopeId, kind, key)`;
  matching/re-pricing is `ui/util/PriceChange.kt` mirrored in `bookings/priceChange.ts` (shared test cases — keep identical).
  Per-attendee rooms change their tiers, not slot markers.
- Manage page occupancy (`ManageListingScreen.kt`) is date-aware: weekly strategies show the next 7 dates via
  `isCalendarDateLocked` limited to bookings whose term covers the date; monthly uses the booking's months. Cells are
  filled soft green (free) / soft red (booked) with no status words.
- Per-attendee Shift rooms: shifts carry `AVAILABILITY_MARKER_PRICE` (`RentalPricingConfigEditor` in availability mode
  and `AttendeePricing.markShifts` when the room is built) — otherwise `hasRealPrice()` fails and Save never enables.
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
- Website (pro-host.tech, `public/`): `index.html` is the Premium-conversion landing page (every CTA goes to the smart link
  `/get?utm_*`; `/ig /fb /wa /li /qr /app` are tagged redirects in firebase.json). Contact + newsletter forms call the
  `websiteContact` / `websiteSubscribe` callables (`functions/src/website/`, plain fetch, honeypot + per-IP/address limits)
  → address book `mailing_list/{sha256(email)[0:32]}` + `mailing_messages`; contact requests are emailed to
  admin@pro-host.tech (reply-to the visitor). `/admin` (footer link) is the code-locked console: the code is checked only
  server-side (`mailingAdminLogin`; salted scrypt hash in `app_config/mailing_admin`, set/rotated by Maintenance task
  `mailingcode` — never put the code in client code or docs), 12 h sessions in `mailing_admin_sessions`. Console: Excel
  export (SheetJS), campaigns to `subscribed == true` only, one `mail` doc per recipient from noreply@pro-host.tech with a
  personal unsubscribe link + RFC 8058 List-Unsubscribe headers, admin BCC'd once per campaign, progress from the
  extension's `delivery.state` (`mailingAdminCampaign`, Retry failed). Template: `website/mailTemplates.ts`
  (unit-tested). `/unsubscribe` (→ `mailingUnsubscribe`) confirms on GET and unsubscribes on POST. Live check: Maintenance
  task `mailingsmoke` with the code. All four collections are server-only (rules + rules tests).
- SEO (pro-host.tech): ProHost is open to every market, so the website names **no country or city**: no "Lebanon"/"Beirut" in
  slugs, titles, copy, JSON-LD (`areaServed`, `addressCountry`) or the OG image. Search landing pages (`/clinic-room-rental`,
  `/therapy-room-rental`, `/meeting-room-rental`, `/training-room-rental`, `/studio-rental`, `/office-space-by-the-hour`,
  `/list-your-space`, Arabic `/ar`) are generated — edit `scripts/website/seo-pages.js` and run
  `node scripts/website/build-seo-pages.js` (never hand-edit the HTML); shared CSS `public/landing.css`. The retired
  `-lebanon` / `-beirut` slugs (`LEGACY_SLUGS`) are 301-redirected in `firebase.json`; `sitemapXml.test.ts` fails if one
  comes back or a sitemap page has no file/canonical. Hosting uses `cleanUrls`. `/sitemap.xml` is the `siteSitemap`
  function (static pages + publicly browsable listings, `website/sitemapXml.ts`, unit-tested — add new pages to
  `STATIC_PAGES`); `/listing/{id}` (`listingShareLanding`) is indexable only for listings passing `isPublicListing`, with
  Place/BreadcrumbList JSON-LD whose place comes from the listing itself (`listings/listingLocation.ts`: stored
  country/city win; only legacy blank-country listings inside Lebanon count as Lebanon, like the app's `effectiveCountry`).
  The legal pages (terms governing law and arbitration seat, privacy) are a separate, deliberate decision: Terms Section 17 (Lebanese law, Beirut arbitration) stays as the owner wrote it.
  Legal text (8 Nov 2026): `public/privacy.html`, `public/terms.html` and `public/delete-account.html` are the single source; the app's in-app Privacy/Terms
  (`shared/.../legal/LegalContent.kt`, between the GENERATED markers) are produced by `python3 scripts/legal/sync_legal_content.py` (CI runs `--check`), the function copy of the
  delete page is `functions/src/legal/deleteAccountPage.ts` (a test keeps it equal), and `EFFECTIVE_DATE` (Kotlin) must equal `CURRENT_CONSENT_VERSION`
  (`functions/src/roles/assignInitialRole.ts`). The operator's legal name/address go at the `<!--OPERATOR-->` markers. Apple/Play answers: `docs/APPLE_DECLARATIONS.md`, `docs/PLAY_DECLARATIONS.md`.
  Share cards: `scripts/website/build-og-images.js` renders 1200x630 previews in the home-hero look (`public/img/og-hero.jpg` for `/`, `/ar` and policy pages, `public/img/og/<slug>.jpg` per landing page; commit the JPGs after changing a headline). Titles stay <= 60 chars, descriptions <= 160. The sitemap carries the en/ar hreflang pair.
  `/partner` (generated by `partner()` in `build-seo-pages.js`, noindex, not in the sitemap) is the strategic-partner offer linked from the outreach email's closing line; its form posts `websiteContact` with `topic: "partner"` (tagged subject, X-ProHost headers, address-book tags; `docs/EMAIL.md`).
  Google site verification: `public/google74844ccf6165ffc0.html` (served at `prohost-f766f.web.app` and pro-host.tech) must never be removed or edited, even after verification succeeds (owner, 16 Nov 2026).
  Utility pages (`/get`, `/admin`, `/redeem`, `/emaillink`) are noindex. Maintenance `prodcheck` step `seo` verifies the
  sitemap pages and the legacy 301s live.
  Play screenshots: `play/screenshots/` (rendered from `source/shots.html`); listing text: `play/store-listing/`.
- Data model: `docs/DATA_MODEL.md` (collections, who writes/reads, whole place vs divisions). The Instagram agent reads app
  data and writes only `ig_*` + its `app_config/instagram*` docs — `instagram/readOnlyAccess.test.ts` fails otherwise.
- Instagram automation (@prohost.app, `functions/src/instagram/`, `docs/INSTAGRAM.md`): `igWebhook` (`/ig-webhook`) → pure `engine.ts` →
  `graph.ts` (Instagram login API, fixed version). Starts and stays `dry-run` until the sheet's Status `mode` is `live`; `kill_switch` stops sends.
  Rules live in the Google Sheet "ProHost IG Automations" (`igSheetSync` mirrors Rules/Status in, Log/Contacts out); the IG Control Room artifact
  edits that sheet (an artifact can't call functions). Secrets only via GitHub secrets + Maintenance `igsetup`/`igsmoke` — never in chat/code/logs;
  collections `ig_*` are server-only. The engine's matching is mirrored in the artifact Simulator (keep both identical; `engine.test.ts` has the cases).
- AI DM agent conversation flow (`aiAgent.ts`, `aiFlow.ts`, `aiRuntime.ts`, `aiOffers.ts`, `aiAccountInsight.ts`, `aiSweeper.ts`): how-to questions are answered
  like a person, as separate DMs (`messages`, up to 3, pause between them, buttons on the last): greet by first name (Instagram profile fetch,
  fallback "Hey there"), ask permission to look up the account by registration email ("no" = new), then guide. An email sent in reply to that
  question is the consent for ONE read-only lookup (`lookupInsight`: role, Premium, listings, rentals, profile gaps); the email is unverified,
  so facts are never recited back and "not found" reads like "no" (no probing); only a coarse tag (`insight`) is kept on `ig_threads`.
  Offers/prices come ONLY from `liveOffersText` (Play via `readPlayCatalog`, cached 15 min in `app_config/instagram_offers`, promo/upgrade
  offers excluded); if unavailable the agent quotes nothing. AI disclosure: the agent says in its first message that it is ProHost's automated AI assistant,
  answers truthfully if asked whether it is a bot, and its canned lines (`FALLBACK_REPLY`, handoff, goodbyes, comment DM hook with a STOP
  opt-out) never pose as a person (Google Cloud policy warning, Oct 2026; `aiAgent.test.ts` guards it). Silence: `igFollowUps` sends one
  nudge 3 h after the person went quiet, no goodbye, only inside Meta's 24 h window; thanks/ok/bye (`isExitIntent`) ends the chat with a warm goodbye
  without a model call. Never reintroduce hard-coded offer text in the knowledge or prompt.
- DM continuity + memory + listing finder (`dmPoller.ts`, `aiMemory.ts`, `aiListings.ts`, `docs/INSTAGRAM.md` "Conversation flow"):
  `igDmPoll` reads replies via the Conversations API every minute (the unpublished Meta app gets no webhook for the public —
  that is why replies to our private-reply DMs went unanswered); a person the agent wrote to within 24 h is in a live
  conversation (engine `DecideOptions.conversation`): keyword rules step aside, only a bare opt-out word or a clear request for
  a person interrupts. Threads keep 40 turns for good + a model-written `memory`; never reintroduce a TTL that wipes history.
  The finder searches public listings server-side (pure `searchListings`) and sends only validated
  `pro-host.tech/listing/{id}?room=` buttons; listing prices come from `listings/listingPrices.ts` (mirror of
  `SpaceCalculationUtils.lowestPriceFor` — keep identical). The listing landing page hands Android to the app
  (`appHandoffScript`, client-side because the page is CDN-cached); the app opens `?room=` and fetches listings outside the
  loaded page (`ListingDeepLink`, `ProHostNavGraph`). One silence nudge after 3 h, no goodbye.
- Comment agent (`commentClass.ts`, `aiComment.ts`, `commentDecide` in `aiRuntime.ts`, poller `commentPoller.ts`/`commentFeed.ts`): a public comment no
  keyword rule matched is classified by intent without a model (positive / question / negative / spam / neutral, en·ar·fr·es). Positive: public
  thanks + at most ONE opening DM per person per day (private reply, Status `ai_comment_dm`). Question: public "see your DMs" + the answer as the one
  private reply Instagram allows per comment (model, live offers), saved as the first turns of `ig_threads` so the DM chat continues. Negative: nothing
  sent, never liked, event status `flagged` + admin email (`Decision.flag`). Status `ai_comments` turns the agent off. Instagram's API has NO endpoint
  to like a comment: never promise likes. `igCommentPoll` (every minute) reads the 5 latest media's comments from the API and feeds them through
  `handleEvent` (dedupe by `c_<id>`), so comments are caught even when the unpublished Meta app delivers no webhook; first run only sets a baseline;
  health in `ig_stats/comment_poll`, `igsmoke` and the sheet row `health_comment_poll`.
- Instagram feed/Story publishing: the grid style (flat navy/off-white, checkmark logo, Inter ExtraBold headline, one orange rule + block) is documented in `marketing/README.md`
  ("Instagram grid"). Assets live in `public/social/`, captions in `marketing/social/captions.json`, publishing goes only through Maintenance `igpublish`
  (idempotent via `ig_stats/published`); keep the light/dark alternation, no prices/offers in graphics unless they match `offerClaims.ts`.
- Listing location (1.0.46): cards and texts print `SpaceListing.locationLine()` (`ui/util/ListingLocation.kt`, unit-tested) =
  the listing's own city, country in the app language. The `governorate` enum defaults to BEIRUT, so it is only a fallback
  for legacy Lebanese listings; never print `district, governorate` again.
- Saves are per room since 23 Nov 2026 (owner): `savedSpaceIds` entries are `"<listingId>#<roomId>"` (`SavedKeys` ↔ `users/savedKeys.ts`),
  a whole place keeps `"<listingId>"`; the listing page heart saves the selected room, Saved lists rooms; old listing saves were
  cleared (Maintenance `clearsaves`), not converted. Listing page (same day): rooms first (`RoomPickerGrid`), host account photo as the
  header, one-line requests summary → My Rentals, facility chips (`FacilityChipRow`, also in the wizard).
- Saves (1.0.46): the heart is `FirestoreService.setSavedSpace` (arrayUnion/arrayRemove; rules cap `savedSpaceIds` at 300);
  `users/favoritesSync.ts` (`retry: true`, unit-tested) applies each difference in a transaction: owner's own save ignored,
  missing listing skipped, `lastFavoriteEvents` de-duplicates retries, `favoritesByMonth` / `unsavesByMonth` per UTC month
  (server-only, rules + tests). Maintenance `favrecount` (dry run · `apply`) rebuilds `favoriteCount`. Pro Hosts see it in
  existing slots only (`SaveStats`): My Listings "N saved", Owner Analytics "+N this month" and save / inquiry rates.
  GA4 wishlist events and Undo fire only after the write succeeded.
- Auth steps draw `AuthBackdrop` (blurred `auth_background.webp` from `scripts/marketing/blur_background.py` + surface scrim)
  inside `AuthStepScaffold`; don't put `proHostScreenBackground()` back there.
- Office-sourcing leads (1.0.46): two ways in, one recording path. (1) `pro-host.tech/list-your-office` (generated by
  `listYourOffice()` in `build-seo-pages.js`, noindex, EN + Arabic toggle) → `websiteOfficeLead` validates and queues
  `ig_leads/web_<hash>` (kind `office_owner`). (2) The DM agent's intake (`aiAgent.ts` mode F: consent once, then name, email,
  WhatsApp, profession, city; `Lead.kind/whatsapp/profession/city`, `office` button) writes `ig_leads/<ig id>` after consent.
  Comment "office" (rule `office-comment`) and the `office-dm` / `office-story` rules ask "shall I register you?" and carry the
  tag `consent-asked`, which `webhook.ts` seeds into `ig_threads` so the person's yes counts as consent and the agent continues.
  `onOfficeLeadSaved` (`website/officeLeadSync.ts`, unit-tested) records each email|WhatsApp once (`recordedFor` claimed in a
  transaction): `recordOfficeLead` → contact book (tags `insta-leads-story`/`prospect`/`office-owner`/profession), admin push
  `ADMIN_LEAD`, admin email, Instagram DM to `OWNER_INSTAGRAM` (Meta's 24 h window only) and WhatsApp
  (`lib/whatsappAlerts.ts`, off until set up at `/admin` › WhatsApp alerts: Cloud API phone number ID, admin number,
  approved template with one `{{1}}`, write-only token in server-only `app_config/whatsapp`; never put the token in the sheet).
  The sheet's Leads tab ends with whatsapp, source, tags, profession, city; Status row `health_whatsapp_alerts` shows on/off.
  Shared field rules: `lib/officeLeadFields.ts`. Live check: Maintenance `officeleadsmoke` (form + simulated DM lead).
  Story art `marketing/social/story_office(_ar).html` (`story.css`, bundled Inter + Cairo fonts, rendered by `render_posts.py`);
  the link sticker can't be added by the API: the owner posts the Story from the Instagram app.
- Multi-brand agent (`docs/INSTAGRAM.md` "Multi-brand and platforms", console source `tools/control-room/`): `brands.ts` (profile; ProHost = built-in default,
  `prohostPlaybooks.ts`), `store.ts` (ProHost keeps its original `ig_*` collections, other brands live under `ig_brands/{id}`; never name those
  collections dynamically elsewhere — `readOnlyAccess.test.ts`), `config.ts` `loadConfig(brandId)` / `loadAllConfigs()`, routing by account id with each
  brand's own app secret (`routing.ts`), WhatsApp channel (`whatsapp.ts`, `waWebhook`, people keyed `wa:`), registry/secrets sync (`registrySync.ts`,
  `registryTabs.ts`, `sheetTabs.ts`), `knowledgeBuilder.ts`. A new brand never inherits ProHost links or wording (`baseSettings`). The prompt's core
  (AI disclosure etc.) is code, not brand data: brands add persona and playbooks only. After changing the console, rebuild and republish the artifact.
- Agent platforms (28 Nov 2026): Instagram, WhatsApp and **LinkedIn** (Company Page comments, `linkedin.ts` / `linkedinFunctions.ts`,
  `docs/INSTAGRAM.md` "LinkedIn") are one list, `platforms.ts` (caps per platform, `supportsStep`, `channelOfPerson`): never branch
  "instagram else whatsapp" again. LinkedIn DMs are prepared but off (partner-only API). Model calls go through the official
  `@anthropic-ai/sdk` in `aiLlm.ts`: no sampling params, effort per route, JSON-schema replies, cached prefix (prompt + knowledge + live
  block) and history; spend caps in `aiSpend.ts` (`ai_daily_usd_cap`). Maintenance `aitest` measures tokens/$ and checks quality.
- No AI-presenter video: the Veo / Gemini-image avatar reel pipeline was removed (Oct 2026, Google Cloud Generative AI
  policy warning on prohost-f766f). Never bring back synthetic people, first-person testimonials by an AI character,
  or prompts that make generated media pass as real. Vertex AI is off (the DM agent runs on the Anthropic API; `aiplatform`, `cloudaicompanion`, `visionai` disabled via Maintenance `apis`). Never reintroduce a Vertex or Gemini text provider; the remaining Google use (Cloud Text-to-Speech) is listed in `docs/GEMINI_USE.md`; keep that file current.
- Payment reminders go to the user's own calendar via `PaymentCalendar` (insert intent, monthly
  RRULE) — no calendar permission, no Google Calendar API.

## KMP + Compose Multiplatform migration (decided 8 Nov 2026) — READ FIRST for any UI, iOS, admin or agent work

Owner decision: **one cross-platform app** (Android + iOS) built with **Kotlin Multiplatform + Compose Multiplatform**, the **Admin Console
rebuilt as a web app**, the **AI lead/marketing agent moved to its own project**. Plan: `docs/migration/MASTER_PLAN.md` (phases P0-P10),
decisions and open owner questions: `docs/migration/DECISIONS.md`, per-unit tracker: `docs/migration/PARITY.md`. This **supersedes the native SwiftUI
plan** (`docs/IOS_PLAN.md` / `IOS_READINESS.md`: their Apple account, backend M1 and App Review parts stay valid; the SwiftUI screen port is cancelled).

- **Owner rules (non-negotiable):** (1) NO change to UI, UX, layouts, behaviour or experience — anything that would change them is listed in
  `DECISIONS.md` and asked, never slipped in; (2) every unit (screen, sheet, component group, logic file) goes learn → plan → execute → compare →
  confirm identical → only then the next one; (3) every phase ends with an audit of database ↔ backend ↔ frontend ↔ admin web integration
  (callables vs exports, Firestore/Storage paths vs rules vs rules tests, `docs/DATA_MODEL.md`, mirrored Kotlin/TS logic via shared JSON vectors, e2e flows);
  (4) the AI agent is being moved out but stays linked and operating on this app, built to serve many apps; (5) the Admin Console is a web app "as it is"
  (never miss a screen or function), kept out of both mobile builds.
- **Compare = evidence:** the Android baseline is the untouched app at tag `kmp-golden-v1047` (280 renders from `DesignScreenshotTest`: 14 screens + 42
  overlays × light/dark/small/rtl/ar, stored on `refs/design-shots/golden-v1047`). After each unit diff against it (`scripts/migration/diff_shots.py`);
  iOS is judged by Android | iOS contact sheets. A unit is done only when its `PARITY.md` row is ticked. Android keeps shipping from the shared code at every phase.
- **Layout (target):** `shared/` (KMP library: theme, components, screens, ViewModels, models, rules, `composeResources`), `androidApp/` (application only),
  `iosApp/` (Xcode host + Swift actuals), `adminWeb/` (Compose for Web, never a dependency of the mobile apps). Platform differences sit behind interfaces in
  `commonMain` (StringProvider, Messenger/`UiMessages`, PlatformActions, MediaPicker with `PickedFile`, Permissions, Location, MapView, Google/Apple sign-in,
  Auth/Functions/Firestore/Storage gateways, SubscriptionStore Play|StoreKit 2, Push, DeepLinkRouter, Haptics, SoundPlayer, KeyValueStore, Logger…).
  Firebase on iOS = gateways with native (Swift) implementations; keep `fromFirestoreMap` payloads byte-identical. Never put `Context`, `Uri`, `java.*`
  (`Calendar`, `SimpleDateFormat`, `String.format`, `UUID`), `R.*` or `android.*` into code meant for `shared/` — use kotlinx-datetime, `kotlin.uuid`, `Res.*`, the seams.
- **iOS host (C0, 15 Nov 2026):** `ios/` is a thin Swift host: `RootView` shows `MainViewControllerKt.MainViewController()` from `:shared` (static framework `ProHostShared`, built by the Xcode pre-build script `:shared:embedAndSignAppleFrameworkForXcode`; Gradle comes from CI setup, there is no wrapper script). iOS-only Compose resources (Manrope + Roboto, splash) live in `shared/src/iosMain/composeResources` so the Android APK is unchanged. Android keeps its own `R` fonts/drawables through thin wrappers (`ProHostTheme` → shared `ProHostThemeBase`, `Typography` = `proHostTypography(ManropeDisplay)`, `SplashScreen` → shared `SplashContent`). The SwiftUI DesignSystem, MainShell and the icon/label generators were deleted; Swift keeps only plumbing (`Core/Auth`, `Core/Functions`, `Core/Session`, `ProHostAppDelegate`).
- **Module lessons (15 Nov 2026):** a file in `:shared` must never have the same package + file name as one in `:app` (both compile to the same JVM class `XxxKt`; the app's copy hides the shared one — this broke `proHostScreenBackground` in tests); declarations used by the app must not be `internal` in `:shared`; common code uses `nowMillis()` / `Instant.fromEpochMilliseconds`, not `kotlinx.datetime.Clock.System` (does not resolve on iOS with kotlinx-datetime 0.6.2 + Kotlin 2.3).
- **Kotlin↔Swift interop (C1, 16 Nov 2026):** iOS platform services are shared Kotlin gateways over small Swift bridges (`CallableFunctionsGateway`/`CallableTransport`, `BridgedAuthGateway`/`AuthBridge`, `BridgedFirestoreGateway`/`FirestoreBridge`; Swift in `ios/ProHost/Core/Platform/`, installed into `IosPlatform` by `ProHostAppDelegate`). Swift implements only plain callback interfaces (never Kotlin `Result` or `suspend`); Swift never constructs Kotlin box classes (`KotlinLong`/`KotlinDouble`/`KotlinBoolean` fail to link in the static framework: use `KotlinValues` in iosMain); single-Boolean callbacks are a named `fun interface` (`BoolCallback`); a Swift-implemented interface must not reuse a method name + labels that another exported Kotlin interface uses with different types (Kotlin/Native then renames the label, e.g. `completion_`, and Swift no longer conforms); numbers reach Kotlin as Long/Double, Firestore Timestamps as epoch millis, nulls are dropped. A shared Kotlin type whose name matches an iOS SDK type (e.g. `GeoPoint` vs Firestore's) makes Swift lookups ambiguous: qualify the SDK one (`FirebaseFirestore.GeoPoint`). Each bridged gateway has an app unit test pinning it to the Android implementation (`*GatewayTest` in `app/src/test/.../data/gateway/`).
- **Apple e-mails:** every TestFlight upload creates a temporary distribution certificate and revokes it at the end (`asc_signing.py setup/cleanup`), so Apple mails "…has revoked your certificate" after each upload. Expected, harmless; uploaded builds stay valid.
- **Do not:** add SwiftUI screens or design-system files to `ios/`; touch admin code in the Android app before the web console passes all 70
  items of `docs/migration/ADMIN_PARITY.md` (the Android admin stays as is until the cutover gate, then is removed in one reviewed change); read ProHost collections
  directly from new agent code (use the adapter contract `docs/migration/AGENT_ADAPTER.md`); change pricing/date/rounding logic without updating the shared vectors;
  re-introduce Room/Moshi/Retrofit/Navigation-Compose (declared but unused, to be removed in P2).
- **Admin web:** `adminWeb` (Compose for Web, fallback React only if the P1.0 spike fails) on its own origin (`admin.pro-host.tech`, add to authorized domains via
  `authconfig`); sign-in = Firebase Auth + `assignInitialRole` + forced ID-token refresh + `claims.role == "ADMIN"` (rules' `isAdmin()` stays a pure claim check).
  The mailing console `public/admin.html` stays as is; the IG Control Room moves with the agent.
- **Agent project:** new repo + new Google project, linked through a versioned adapter (`searchListings`, `accountInsight`, `offers`, `leadSink`, `adminNotify`,
  `knowledge`, `health`, OIDC-authenticated). First decouple inside this repo (P9 steps 1-5), then move; Meta webhook cutover is one coordinated, reversible step.
- **Dates in app code (P2.3, 8 Nov 2026):** use `ui/util/IsoDate.kt` (kotlinx-datetime: ISO `yyyy-MM-dd` strings, month-end clamp, UTC helpers) and `ui/util/BookingDates.kt`, not `java.util.Calendar`/`SimpleDateFormat`, in logic that will move to `shared/`. kotlinx-datetime wraps `java.time`, so **core-library desugaring must stay on while `minSdk < 26`** (`app/build.gradle.kts`). A function whose result is a **time of day in a DST zone** (billing: `PlayOfferText.regularPriceStartsAt`, `PlayPromo.endOfDayBeirut`) is NOT portable without care: `Calendar` resolves a repeated clock-change hour to the later occurrence, `java.time` to the earlier (one-hour difference; owner decision: keep `Calendar` behaviour, `BillingDatesCharacterizationTest` is the spec). Every port needs an equivalence test against the old code, reproduced on the JDK first (`docs/migration/PROGRESS.md` P2.3).
- **Platform actions (P2.2e):** open link / share sheet / copy go through `PlatformActions` (`ui/util/PlatformActions.kt`; Android impl starts intents from the Activity `MainActivity` attaches); view models never hold a `Context` for them. `UiMessages.show(text, …)` and `uiText(...)` are context-free.
- **Material 3 wrappers (P3.4, 9 Nov 2026):** the app runs on Compose Multiplatform 1.12.2 (Material 3 1.4) through `:shared`; to keep every pixel as it was, non-admin UI uses `com.example.ui.components.{Button, OutlinedButton, FilterChip, AssistChip, InputChip}` and `ProHostButtonDefaults` (old Material 3.1.3 defaults) and `InputField` compensates the outlined-label padding. Never import the Material versions of those five directly in non-admin code (ambiguity and look change); details and gate tolerances: `docs/migration/PROGRESS.md` "P3.4 result".
- **Autonomy and records (owner, 9 Nov 2026):** the owner asked sessions to keep working on their own until the plan is done, to collect everything that needs his hands or a decision in `docs/migration/OWNER_QUEUE.md` (hand over at the end; ask one-by-one only when work truly cannot proceed), and to record every change, improvement and lesson in project knowledge (this file, `docs/migration/PROGRESS.md`, `docs/OPS_LOG.md`) so other sessions inherit it. Owner answers to the walkthrough are in `OWNER_QUEUE.md` section F.
- **Hand-over (15 Nov 2026):** a new session or model starts with `docs/migration/HANDOVER.md` (state, owner working rules, CI token recipe, release and App Store tooling).
- **No Before | After work (owner, 15 Nov 2026):** do not build review pages, fetch or view render images, or make contact sheets: it costs too many tokens. Verify by the Parity Gate's text result only (compile, unit tests, the names of changed renders against `docs/migration/approved-changes.json`). Intended screen changes go on that list with a one-line reason; there is no visual approval step unless the owner asks for one.
- **Admin web (P1, 9 Nov 2026):** module `:adminWeb` (Kotlin/Wasm Compose for Web; `adminWeb/src/wasmJsMain/kotlin/admin/`): `AdminGateway` interface + `FirebaseWebGateway` (Firebase JS 12 via `external` bindings in `admin/firebase/`, email + password only, `assignInitialRole` then forced token refresh, `claims.role == "ADMIN"` guard; real enforcement stays in rules/callables), `Json.kt` (reader over `JSON.parse`, no serialization plugin), `AdminApp.kt` (shell, 7 tabs), one file per tab. Public page `pro-host.tech/console` (NO subdomain; owner decision): `site-deploy.yml` builds `:adminWeb:wasmJsBrowserDistribution` into `public/console/` (git-ignored) on merge to `main`; `public/_headers` noindex/no-cache/DENY. Never initialise Analytics there. `:shared` has a `wasmJs` target used only by adminWeb. Workflow `admin-web.yml` builds + Chromium smoke (`scripts/migration/web_smoke.js`). Parity items are ticked in `docs/migration/ADMIN_PARITY.md` only after an admin used them on the deployed page. Android admin stays until the 70 items pass.
- **Images (21 Nov 2026):** Coil 3.4.0 (`:shared`, Ktor 3.1 engines per platform). Android sets `imageDecoderEnabled(false)` on the singleton loader (ProHostApplication) and in the design harness: Coil 3 otherwise decodes with ImageDecoder on API 29+, which resampled photos differently from Coil 2's BitmapFactory (Parity Gate: listing_edit cover). Never drop it without a gate run.
- **Gradle lessons (9 Nov 2026):** `settings.gradle.kts` uses `RepositoriesMode.PREFER_PROJECT` because the Kotlin Wasm plugin adds Node.js/Yarn download repositories to the root project (`FAIL_ON_PROJECT_REPOS` broke `:kotlinWasmNodeJsSetup`); no module declares its own repositories. Roborazzi PNGs are side-effect files: the Parity Gate render/reproduce steps must run with `--no-build-cache` (a `FROM-CACHE` test task writes no screenshots and every render shows MISSING). The render JVM runs under libfaketime at the golden date, so anything it downloads over TLS can fail with `CertificateNotYetValidException` once a server renews its certificate: the workflows first render `splash` with `-PdesignRealTime=1` (real clock), copy the `android-all` jars into `app/build/robolectric-deps`, and the frozen render then runs Robolectric offline (`robolectric.offline` + `robolectric.dependency.dir`), so it never opens a TLS connection (a warm-up alone left one shard downloading).
- **Retention (owner-approved 9 Nov 2026):** Firestore TTL on `notifications.ttlAt` (Timestamp mirror of the millis `expireAt`, which TTL cannot use) and `mail.expireAt` via Maintenance `ttl` (dry run, code `apply`); Storage lifecycle Delete after 365 days on `listing_verification_docs/` and `booking_agreements/` via Maintenance `lifecycle` (code `apply`). Both applied 9 Nov (runs 182/183), but every `firebase deploy --force` reset the field configuration to `firestore.indexes.json`, which had no TTL entry, so the TTL policies kept disappearing (found 22 Nov: ttlState none). The TTL policies now live in `firestore.indexes.json` `fieldOverrides` (`notifications.ttlAt`, `mail.expireAt`, `"ttl": true`): never set a field setting only through the API/console. The privacy policy must state the retention (owner review of `public/privacy.html`, then `scripts/legal/sync_legal_content.py`). Both policies ACTIVE since 22 Nov 2026 (declared in `firestore.indexes.json`); `pruneExpiredNotifications` was retired then.
- **Corrections found 8 Nov:** Gradle is 9.7.1; Room, Moshi, Retrofit, OkHttp, CameraX, DataStore, kotlinx-serialization and Navigation-Compose are declared but unused;
  `docs/INSTAGRAM.md` still mentions Gemini/Vertex (code is Anthropic-only); Maintenance no longer lists `aiprobe`/`aiquota` (removed 9 Nov: no handler, Vertex is off); NIGHTHAWK's callable-name check misses
  names routed through `callAdmin`/`runAdminMaintenance`.
- **Every session on this topic:** read this section and `docs/migration/MASTER_PLAN.md` + `DECISIONS.md` first, state which phase/unit your task belongs to, and end the
  status report with the open items of `docs/OWNER_TODO.md`.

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
- Per-app language: `res/xml/locales_config.xml` (en, ar) + Profile › More › Language.
- Counted sentences are `res/values*/plurals.xml` (Arabic needs zero/one/two/few/many/other): `pluralStringResource` in
  composables, `uiPlural(R.plurals.x, count, args)` elsewhere. Resource strings that end or start with a space use
  `\u0020` (aapt trims plain spaces, which glued joined sentences together: "AllowProHostto"). Never split a sentence into
  two resources mid-word. One avatar: `ProAvatar(size)`. Phone numbers render LTR (`PhoneNumberField`).
- Text fields are `InputField` (never a raw `OutlinedTextField` outside admin tools). The listing wizard
  (`CreateListingDialog`, title "Create listing") is a full-screen page with `WizardStepBar`; Back steps back. Step 1:
  category `SelectField` (single-choice dropdown, sibling of `MultiSelectDropdownField`), space name, ONE brand cover photo
  (`imageUrls[0]`), the pin (`ListingLocationMapPicker` → `ResolvedAddress`: street/area/city in the app's language, the
  country by its English name and `SpaceListing.cityEn`, which Explore search and the Instagram finder also match), address,
  description. Step 2 has no visitor policy (kept on old listings). Step 3 = division cards (`DivisionCards`), each edited in
  `DivisionSheet` (`SubdivisionForm`: live `DivisionCard` preview, type chips, `ChoiceGrid` for strategy and fixed vs
  per-person, amenity chips, capacity, "More options" for hashtags and own hours); one division (not per-attendee, no own hours) is saved as the whole place
  (`ui/util/ListingDivisions.kt`, unit-tested: its pricing becomes `pricing`, `subdivisions` stays empty) and an undivided
  listing reopens as one card. One editor everywhere: new listing, Continue draft and Edit (My Listings card and the
  Manage page's pencil, both `EditListingDialog`) are the same wizard; Edit saves from the header on any step and every step
  is tappable; closing never loses work (new/draft → saved as a draft, edit → "Discard your changes?"); a division with
  live bookings can't be deleted and a booked listing keeps its shape (`activeBookingsFor`, `keepDivided`). Terms: `docs/design/GLOSSARY.md` (sentence case, one helper line at most). Dark mode has its own splash art
  (`drawable-night-*`, `values-night/colors.xml`).
- The Design Screenshots harness covers screens and every sheet/dialog/form (`OVERLAYS`, `TAPS` in
  `DesignScreenshotTest`); add a new overlay there when you add one.

## Google Play releases

- `docs/release/published.txt` = the version live on Play production. The Instagram agent's release knowledge
  (`gen-agent-release.js`) only describes notes up to it, so bump it when a release reaches production, never before.
- `release-bundle.yml` (manual): `play_track` none = build only; probe = read Play tracks (no build, no change);
  internal / production = build, upload the `.aab` + R8 mapping + native symbols, release with
  `docs/release/<version>-notes.txt` (a listing language without its exact note takes the same base language, e.g.
  en-GB ← en-US; the store listing currently has only en-GB) — production as a staged rollout
  (`rollout`, default 0.2). Script: `scripts/release/play-publish.js`. It uses the CI service account, which must be invited
  in Play Console › Users and permissions with release permissions; a 403 names the account. A version code Play has
  seen before is refused: bump `versionCode` for every upload.

## Jetpack Compose hygiene

- Any private helper that calls `Text`, `Column`, `remember`, `mutableStateOf`, etc. must be
  annotated `@Composable`. Top-level constants (e.g. color preset lists) must NOT be annotated
  `@Composable`.
- Don't declare the same local `var`/`val` name twice in one Composable scope (copy/paste of
  state blocks is the usual cause — check before adding a new `remember { mutableStateOf(...) }`
  block to an existing screen).

## Build & release engineering

- Release build type requires `isMinifyEnabled = true` and `isShrinkResources = true`
  (`app/build.gradle.kts`) — already set, do not disable.
- Never remove the **Crashlytics Gradle plugin** (`alias(libs.plugins.firebase.crashlytics)` in both
  build files, plus the release `CrashlyticsExtension` block) while `firebase-crashlytics` is a
  dependency: without it there is no Crashlytics build ID and the SDK throws during Firebase startup —
  v1.0.33 crashed on launch for every user. NIGHTHAWK's Gradle audit flags it as CRITICAL.
- Unit tests must stay hermetic: build repositories with `hermeticRepository()`
  (`app/src/test/.../TestFixtures.kt` → `FirestoreService.localOnly()` + `FakeFunctionsClient`), never
  `ProHostRepository()`, which talks to production Firestore and hung CI for 6 h per run. Gradle caps
  each test task at 15 min and the CI Android job at 45 min.
- Play app-signing fingerprints live only in the repo secrets `PLAY_APP_SIGNING_SHA1` / `PLAY_APP_SIGNING_SHA256`.
  The release workflow fails unless that SHA-1 is a `certificate_hash` in `app/google-services.json` (registered in
  Firebase; Google sign-in and phone-auth app verification need it). Never write the values into code or docs.
- Keep `ndk { debugSymbolLevel = "FULL" }` in the release build type, and upload the generated
  `native-debug-symbols.zip` to Play Console with every `.aab`.
- **Always run `node scripts/prohost-debugger.js` (NIGHTHAWK) before tagging a release.** The
  script currently runs 32 checks — Cloud Function consistency, Firestore rules coverage, forced
  unwraps, coroutine error handling, screen loading/error/empty states, deep links, TypeScript
  safety, payment/billing plumbing, Android Vitals (StrictMode/LeakCanary/instrumentation),
  performance profiling, app size, localization, accessibility, Kotlin type safety, Android
  Lint, Detekt, manifest security, Gradle config audit, code style, and analytics hygiene. Reports are written to
  `scripts/nighthawk-report.{json,html}`.
- Keep `android.newDsl=false` (with `DEPRECATED_DSL` suppressed) in `gradle.properties` while the build
  applies `org.jetbrains.kotlin.android` (`android.builtInKotlin=false`): `newDsl=true` makes that plugin
  fail with `ApplicationExtensionImpl cannot be cast to BaseExtension` (broke main run 11, 2026-10-03).
- CI (`.github/workflows/*.yml`) installs Gradle itself: keep `gradle-version` equal to
  `gradle/wrapper/gradle-wrapper.properties` (wrapper and CI are on 9.7.1 since Nov 2026; AGP 9.4 needs at least 9.6.0). A mismatch broke every
  CI build from 2026-10-01; earlier pushes also failed. Functions run on Node 22.
- Deploy quota (22 Nov 2026): with ~90 functions, Cloud Functions' "mutation requests per minute per region" quota made 14 updates fail
  ("Quota exceeded") while `firebase deploy` still exited 0, so those functions kept running OLD code (incl. `onMaintenanceRequest`:
  Maintenance said "unknown task"). `build-and-deploy.yml` step "Redeploy functions that did not update (quota)" compares
  updating/created lines with "Successful" lines in the deploy log and redeploys the rest in batches of 6 with pauses; it fails the
  job if any stay on old code. A new server task answering "unknown task" = check that step first.
- A function whose Cloud Run service still binds a secret the code no longer declares (the retired
  `HOSTINGER_SMTP_API_KEY`) fails every deploy with "Permission denied on secret" and keeps running old code — this
  froze the email callables on Hostinger SMTP until Oct 2026. Maintenance task `clearstalesecrets` removes such bindings.
- CI deploys functions + rules + hosting on every push to `main`. The deploy fails with
  `firebaseextensions.instances.list` 403 unless the CI service account
  (`FIREBASE_SERVICE_ACCOUNT` secret) has the **Firebase Extensions Viewer** role — firebase-tools
  checks it whenever the functions SDK manifest has an `extensions` key, which it always does.
  Until that IAM role is granted, nothing in `functions/`, `firestore.rules` or `storage.rules`
  reaches production (this is why `sendSignInEmailLink`/`deleteOwnAccount` returned NOT_FOUND).
- Purchases started outside the app (promo codes redeemed in the Play Store) have no
  `obfuscatedExternalAccountId`: RTDN acknowledges + parks them, `verifyAndRestorePurchase` claims the
  token for the first account that restores it (`billing/purchaseLinks.ts`, `play_purchase_links`), and
  renewals resolve through that link. The app root auto-restores on resume for members without a plan.
  Promo links: `pro-host.tech/redeem?code=` (public/redeem.html), in-app `prohost://redeem?code=`.
  Monetization checks + campaign playbook: `docs/MONETIZATION.md`.
- Server Play lookups use `purchases.subscriptionsv2.get` (`billing/playSubscription.ts`, v1 only as a
  fallback for unknown legacy tokens) and classify failures: 401/403 = `config` (functions service
  account not invited in Play Console › Users and permissions, or the Android Publisher API disabled),
  400/404/410 = `invalid`, else `transient`. Never map every Play failure to `unavailable` again — that
  showed paid users "Can't reach the server" (Oct 2026). Activation lives in `billing/activatePurchase.ts`;
  failed or unacknowledged paid purchases are parked in `play_billing_pending` and retried every 15 min by
  `retryPendingPlayActivations` (before Play's 3-day refund). RTDN runs with `retry: true` and throws on
  config/transient Play errors.
- `expirePackages` decides per profile with `packages/expiryLogic.ts` (unit-tested): a Play subscriber is demoted
  only when Play says the subscription ended (or doesn't know the token); config/transient Play errors are skipped and
  retried next hour — never demote blindly. Cursor-paged, 540 s, deleted Auth users just get their expiry cleared.
- `retryPendingPlayActivations` queries only `needsAdmin == false` rows (composite index) and closes `needsAdmin` rows
  older than 4 days as `expired_unclaimed`. `parkPendingActivation` returns new/existing; admin pushes go out once.
- Admin Revoke Pro Host (`revokeProHostRole`) lapses the host's listings (`isOwnerPackageLapsed`) and marks the Play
  subscription `adminRevoked` in `subscriptions/{id}`, so `syncSubscription` never re-grants it; an admin Activate in the
  billing rescue panel clears the flag. An unchanged re-grant still finishes a half-done grant (lapsed listings, parked draft).
- Email bodies escape every user-supplied value with `esc()` (`lib/emailTemplates.ts`). Links that act (`passwordSetupLink`,
  legacy `clickEmailOtpLink`) show a confirm page on GET and act only on POST, because mail scanners open links.
- `grantProHost`/`removeProHost` return early for deleted accounts (no ghost profile, no RTDN retry storm) and write
  with `update()`; a PRO_HOST claim whose profile `role` mirror lagged is repaired on the next sync.
- Only `package_pro_mrr` exists (`isSupportedProduct`). Retired plans are ignored everywhere with no admin alert; the client
  also skips purchases tagged (`obfuscatedAccountId`) for another ProHost account, so a shared device never raises
  OWNERSHIP_MISMATCH for someone else's purchase.
- Billing rescue (`billing/billingRescue.ts`, Admin › Packages + the user dossier): `billingHealthCheck`
  (probes subscriptionsv2 with a dummy token — 400/404 = credentials OK, 401/403 = Play Console access missing;
  RTDN heartbeat in `app_config/billing_health`: `lastRtdnAt` only from Play-published messages, `lastSelfTestAt` from the
  admin "Send server self-test" button → `billingRtdnSelfTest`, which proves topic → function. Play needs
  `google-play-developer-notifications@system.gserviceaccount.com` as Pub/Sub Publisher on `play-billing-rtdn`), `adminBillingPending` (parked + unlinked purchases, hours left
  before Play's 3-day refund) and `adminActivatePurchase` (Retry / Activate for an account, with explicit
  confirmation when the purchase is tagged for another account). A purchase tagged for another ProHost account is
  parked with `needsAdmin` (never silently dropped) and admins get an `OWNERSHIP_MISMATCH` push. An admin
  assignment is an `adminOverride` link in `play_purchase_links`, which `resolvePurchaseUid` and
  `activatePlayPurchase` honour before Play's account id. Runbook: `docs/MONETIZATION.md`.
- The "Activating your subscription" banner shows only after Play returns PURCHASED and clears on any
  billing message (cancel, pending, error) or server answer. `toUserMessage` passes a function's own
  UNAVAILABLE message through; only transport failures get the generic connection text.
- NIGHTHAWK's "Orphaned Module" MEDIUMs (billingHelpers, purchaseLinks, playCatalog, playCatalogLive, offerClaims, sitemapXml, priceChange, …) and "compileSdk below 34" are
  false positives (both are imported by other modules; compileSdk is 37), as is "Screen Loading State" on
  `SpaceDetailsScreen` (the nav graph opens it only with an already-loaded listing).
- `main` history shows NIGHTHAWK checks are sometimes extended directly on `main` (not always
  routed through a feature-branch PR) — before adding new checks or fixing findings on a
  feature branch, `git fetch origin main` and check `git merge-base --is-ancestor <branch-tip>
  origin/main` to see if your branch is already behind. If so, merge/fast-forward first so you
  aren't duplicating check numbers or fixes already on `main`.

## Analytics (GA4)

- Opt-in only: the manifest keeps `firebase_analytics_collection_enabled=false` and Consent Mode
  denied; `AnalyticsConsent` (first-launch `AnalyticsConsentDialog`, Profile › Privacy toggle) turns it
  on. Ads consent is always denied; `AD_ID` is removed from the merged manifest. Don't flip these.
- Log only through typed functions on `com.example.analytics.AnalyticsTracker` — never
  `FirebaseAnalytics`/`logEvent` elsewhere (NIGHTHAWK "Analytics Hygiene"). No PII params; listing/room
  ids are `publicCode`s. GA4 `user_id` is the display code (`U-…`), never the UID. Crashlytics stays
  without a user id.
- Screens: the shell's page name comes only from `analytics/ScreenNames.kt` (never a raw tab id); every sheet, dialog or
  step calls `TrackScreen(name)` (`ui/components/TrackScreen.kt`), which stacks on the page and re-reports the page when it
  closes. Funnel: `begin_checkout` on the listing page's Request tap, `requirements_shown`/`kyc_start` from
  RequirementsSheet. Autosaves and camera moves are never events.
- Log at ViewModel success/failure points, not in UI, except UI-only moments (screen views in
  `ProHostAppRoot`, availability sheet, booking dialog). `reportFailure` also logs `app_error`.
- Server events: `functions/src/lib/ga4.ts` `sendGa4Event(uid, …)` — consent-gated on
  `user_profiles.analyticsConsent`/`gaAppInstanceId`, never throws. Its API secret lives in the
  server-only doc `app_config/ga4` (not `defineSecret`, so a missing secret can't break deploys).
  Purchases use `transaction_id = sha256(orderId)[0:24]` on both sides so GA4 dedupes.
- Event catalogue, console setup (custom definitions, key events, BigQuery): `docs/ANALYTICS.md`.

## Crashlytics & App Check

- Crashlytics is on in debug and release (testers get debug APKs via App Distribution). Don't
  call `setUserId` or log PII — `public/privacy.html` promises crash logs are anonymised.
- App Check is UNENFORCED on every Firebase service (2026-10-05, below 98% verified). Tester builds share one
  registered debug token (GitHub secret `APP_CHECK_DEBUG_TOKEN`). Re-enforce only at ≥ 99% verified —
  `docs/APP_CHECK.md`.
- Every callable must use `onCall` from `functions/src/lib/callable.ts`, not
  `firebase-functions/v2/https`. That wrapper applies `ENFORCE_APP_CHECK` and logs
  `app_check_unverified` for calls without a valid token. Only flip `ENFORCE_APP_CHECK` to `true`
  after those logs show real app traffic is verified. It was flipped to `true` on main (v1.0.26)
  and reverted to `false`: testers' debug APKs carry no Play Integrity token, so enforcement
  rejects every callable for them (delete account, role assignment, email sign-in).
- Play Integrity (`lib/playIntegrity.ts`, called by `assignInitialRole`): the decode uses a token scoped to
  `https://www.googleapis.com/auth/playintegrity` (googleapis `GoogleAuth`) — firebase-admin's unscoped token got 403 on
  every decode, so integrity was never enforced before 1.0.44. Decode failures still allow sign-in but log
  `play_integrity_decode_failed {status, body}`; success logs `play_integrity_ok`. Maintenance `integrity` checks the API
  and decodes a dummy token (400 = credentials and Play Console link OK, 403 = not linked / no access; `code=enable`).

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
- **iOS:** no iOS code exists yet; the plan, owner steps and Apple review rules are in `docs/IOS_PLAN.md`. Read it before any iOS work and update it as decisions are made.
- **Owner to-do list: `docs/OWNER_TODO.md`.** Read it at the start of every session and end every status report with the open items (plus any new ones) until the owner
  marks them done or decides otherwise; keep it updated. The owner asked for this explicitly (4 Nov 2026).
- Sessions have no gcloud login by default (and the cloud sandbox blocks pro-host.tech until the environment allows it). Live checks go through the
  Maintenance workflow, or through a read-only account whose JSON key is the environment secret `GOOGLE_APPLICATION_CREDENTIALS_JSON`
  (a dedicated `claude-readonly` account, never the CI/admin-sdk key). The CI account is `FIREBASE_SERVICE_ACCOUNT` (GitHub secret).

## Signing material

- By the owner's choice, `my-upload-key.jks` (upload key) and its store/key passwords
  (`.env.example`) are committed to this private repo (main `ab12eba`, `f4990ee`). Treat the repo
  as sensitive; don't copy those values into code, logs, artifacts or other repos.

## Branch policy

Direct pushes and merges to `main` are allowed. Feature branches (e.g.
`claude/mobile-app-analysis-sqxny6`) may still be used for larger or
in-progress work, but merging or pushing straight to `main` no longer
requires opening a PR first.
