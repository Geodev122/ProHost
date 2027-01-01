# Billing (Google Play and App Store)

<!-- Moved verbatim from CLAUDE.md on 29 Nov 2026 (tracker H1). CLAUDE.md keeps the hard rules and points here. -->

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
`single-monthly` $8.99, `single-yearly` $89.99 since 24 Dec 2026 on Play, 25 Dec on the App Store (owner; $4.49 / $44.99
before, current subscribers keep theirs; Apple takes a price change on an APPROVED subscription only with a start date,
tomorrow at the earliest, which `asc_prepare` now sends); created by Maintenance `singleplan`, dry run · `apply`, prices = Play's
conversion of USD for Unlimited's countries; re-priced by Maintenance `singleprice` with the USD prices in its code,
'8.99 89.99' dry run · '8.99 89.99 apply', current subscribers keep their price), App Store `prohost.single.monthly|yearly` in the same group (levels 4/3, below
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
  **The app without Red December** (owner, 28 Dec 2026; branch `claude/premium-without-red-december`, released after 31 Dec on his yes):
  banner, gift card, countdown, Redeem code button and sheet, `RedDecember`, `PendingPromoCode`, `launchPromoCheckout` and the iPhone code
  sheet are gone. `prohost://redeem` links still open Premium. Offers tagged `promo` stay hidden from the plan cards and checkout, so a
  Play offer left ACTIVE is never sold by the app; agent offers (`AgentOffer`) are untouched.
  **Red December ENDED 31 Dec 2026 (L7, 1 Jan 2027): no public promotion is live.** Play `red-december` INACTIVE (Maintenance
  `reddecember end apply`, which switches off only that offer), App Store code REDDECEMBER off (asc_prepare `offercode` after
  31 Dec only switches it off), /reddecember and /rd 302 to /get, no page states it (offerClaims.test `ENDED_CLAIMS`). People who
  took the free year keep it. Only the agent codes' discounts stay on (seen only with an agent code). History:
  **Red December (owner, 1 Dec 2026) was the only promotion**: offerClaims.ts `RED_DECEMBER` (mirrored by Kotlin `RedDecember`) is the
  single statement of it. Play: offer `red-december` on `package_single_mrr`/`single-yearly`, 1 year free, new customers, tags
  `promo code-reddecember ends-20261231` (Maintenance `reddecember`, which also deactivates every other offer). Play promo codes can't
  do it (3-90 days, backwards-compatible plan only), so REDDECEMBER is the app's own code: typed in Redeem code it opens the promo
  how-to → checkout on the offer. App Store: offer code REDDECEMBER on `prohost.single.yearly` (FREE_TRIAL ONE_YEAR, NEW+EXPIRED;
  `asc_prepare.py` section `offercode`, section `offers` now REMOVES intro offers). iPhone card/banner come from `RedDecember` dates
  (StoreKit can't see offer codes); the redeem button opens `apps.apple.com/redeem?ctx=offercodes&id=6831983164&code=…`. Web:
  pro-host.tech/reddecember (+ /rd). lintOffers flags any other ACTIVE offer; lintCampaign checks the campaign offer in December.
  Promo card (e.g. PROHOST2026, retired) is **Play config only**: an offer tagged `promo` + `code-…` (+ `ends-YYYYMMDD`,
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

- **Verified payments ledger (14 Dec 2026, sales API §132):** `playBillingRtdn` (subscription notifications and
  `voidedPurchaseNotification`), `appStoreNotifications` and `verifyAppleTransaction` each call a `sales/paymentsLedger.ts` hook
  after their own verification and sync. The hooks never throw and never change billing. Play amounts come from the Orders API
  (`billing/playOrders.ts`, REST, not in googleapis 144; needs "View financial data", which run-billing and run-admin have); Apple
  amounts from the signed transaction's `price`/`currency`. Rows in server-only `sales_payments/{eventId}` are create-if-absent
  (`gp:<orderId>`, `gp:<orderId>:refund[:n]`, `as:<txId>`, `as:<txId>:refund`, cancellations keyed by token/original id + time);
  test purchases are flagged `test` (`PlaySubscription.isTest`). Never feed it a client-reported payment. "Play order not readable
  (403)" in `logerrors` means the runtime account lost the Play permission.
- **Agent codes (25 Dec 2026, server live, app part in the next release; `docs/SALES_API.md` "Agent codes"):** a store offer that needs an agent code
  (`AgentOffer`, tag `agent-code`). Play: tagged `promo` too, so it stays hidden until `claimAgentCode` says the account has a code
  (`AgentOffer.reveal`); Maintenance `agentoffers`. App Store: the plan's introductory offer; every purchase of a plan that has one
  must carry the server's signed eligibility (`appleOfferEligibility`), else Apple gives it to every new customer. Create the App
  Store offer only after the release with agent codes is live. Red December stays the only public promotion; `offers` in
  `asc_prepare` (removes introductory offers) runs only when named. No discount is written in the code or the texts.
- **Never a second subscription (1 Jan 2027):** `StoreBrand.billedElsewhere` (the plan is the other store's) and `StoreBrand.waitsInStore`
  (on hold or paused: no plan on the profile, yet the store can still charge it) make Premium sell nothing and open the store; both
  launch functions refuse too, and deleting an account names that store. `PlanSwitch` is the one rule for what a switch charges and
  when: the checkout's replacement mode and the sentence under the button both read it. Cancelled, pending and "already active" are
  `billingInfo`, not success. A plan that ends by itself keeps the person signed in; only an admin's revoke or suspension cuts the session.
