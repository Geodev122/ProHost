# ProHost Monetization — Billing review, health checks & promo-code playbook

Last reviewed: 2026-10-04 (Play Billing Library 9.1.0).

## 0. Architecture (refactor of 2026-10-04): Google Play is the only authority

```
Play subscription package_pro_mrr ── a monthly and a yearly base plan (matched by billing period)
  → Billing SDK (prices, offers, Save %) → purchase token
  → verifyAndRestorePurchase / RTDN / billingSyncJob (daily) → Play Developer API (subscriptionsv2)
  → SubscriptionService (subscriptions/{sha256(token)}) → EntitlementManager → role specialist ↔ prohost
```

- **No admin catalog, no stored prices.** Change prices, trials and offers only in Play Console. The
  `package_plans` document is retired.
- **Admin → Packages → Force Upgrade → ProHost** is the only admin billing action. It is permanent, and
  Users → Revoke Pro Host undoes it.
- **Only `package_pro_mrr` exists.** `package_growth_mrr` and `package_enterprise_mrr` (sold until 2026-10-04) are
  retired: the app never reads or sends them and every server path ignores them, with no parking and no admin
  push. Their one holder was converted to a permanent admin grant (maintenance task `retiregrowth`). In Play
  Console › Monetize › Subscriptions, deactivate their base plans and cancel any remaining subscriptions.
- **Base plans are matched by billing period** (monthly / yearly), not by exact id. Admin › Packages › Billing
  health lists the real ids, states and periods read from Google Play.
- **Status to role:**
  - ACTIVE, GRACE_PERIOD, and CANCELED until its expiry: prohost.
  - ON_HOLD, PAUSED, EXPIRED, REVOKED, REFUNDED: specialist.
- **After deploying the refactor:** run Admin → Packages → "Sync with Google Play now" once. It migrates
  existing Pro Hosts: users with a verifiable Play purchase are synced from Google, everyone else becomes a
  forced upgrade, so nobody loses access. Check the `BILLING_SYNC` audit-log entry for the counts.
- **Firestore check:** `subscriptions` holds one document per purchase. `user_profiles.billingStatus`
  mirrors Google's lifecycle.

## 1. Billing implementation review

### Fixed in this pass

| # | Problem | Impact | Fix |
|---|---|---|---|
| 1 | Plan list from Play was **always empty**: `queryProductDetailsAsync`'s callback result was cast with `as? List<*>` (an earlier "fix" used `as? ProductDetailsResult`). Billing 8+ passes a `QueryProductDetailsResult`, so every cast gave `null`. | Prices never loaded, "Subscribe" failed with "plan not available", and the "No subscription plans were returned" banner showed. | Uses the documented typed callback: `queryProductDetailsResult.productDetailsList`, and `unfetchedProductList` for per-product failure reasons. |
| 1b | The device acknowledged purchases itself, before the server had verified and granted them. A failing local signature check blocked real purchases. RTDN acknowledged before checking for a PENDING payment. | Diverged from Play's verify → grant → acknowledge order. A wrong embedded key meant no activation. | Every purchase goes through the backend (`verifyAndRestorePurchase` / RTDN), which verifies, grants, then acknowledges, never while the purchase is pending. The local signature check is advisory. Also: `isFeatureSupported(SUBSCRIPTIONS)` before checkout, `includeSuspendedSubscriptions`, purchases re-queried on every app resume, product details re-queried each time Subscriptions opens. |
| 2 | Purchases started **outside the app** (promo code redeemed in the Play Store, resubscribe from Play) carry no `obfuscatedExternalAccountId`. The RTDN handler threw and retried forever without acknowledging, and `verifyAndRestorePurchase` rejected them as "not your purchase". | Promo-code subscribers could **never** activate. Play auto-refunds/cancels purchases left unacknowledged for 3 days. | New `functions/src/billing/purchaseLinks.ts`. The RTDN handler acknowledges immediately and parks the purchase in `play_billing_unresolved`. The first ProHost account whose phone holds the token claims it (`play_purchase_links`). All later renewals resolve through that link. A token is never re-assigned to another account. |
| 3 | "Restore Purchases" waited for the *next* purchase-list emission, which never comes when the list is unchanged. | Restore could hang silently. | `fetchActivePurchases()` (billing-ktx `queryPurchasesAsync`) returns a fresh list. |
| 4 | Offer selection used whichever offer Play listed first, for both price text and checkout. | Possibly the wrong offer: a trial shown but the base plan charged, or the reverse. | `PlayOfferText.preferredOffer()`: eligible free-trial offer, then intro-price offer, then base plan. Display and checkout share it. |
| 5 | A plan only activated after a Play-Store redemption if the person opened Subscriptions. | Confusing. | The app root checks on every resume for signed-in members without a plan, and links silently. |

### Already correct (keep it this way)
- Billing Library 9.1.0, `enablePendingPurchases(oneTime + prepaid)`, `enableAutoServiceReconnection()`.
- `obfuscatedAccountId` = Firebase UID on every in-app purchase. RTDN maps it to the account.
- Purchases are acknowledged both client-side and server-side (`acknowledgeIfNeeded`). The server grant uses Play's `expiryTimeMillis` as the source of truth, and pending payments (`paymentState 0`) never grant.
- Upgrades pass the old purchase token (`SubscriptionUpdateParams`). Play in-app messages (payment declined or grace period) are shown on Subscriptions.
- Every outcome reaches the UI through `billingMessages` and is tracked in GA4: `begin_checkout`, `purchase`, `purchase_cancelled`, `purchase_error`, `restore_purchases`, `plans_load_failed`, plus server events.

### Fixed 2026-10-04: paid, but "Can't reach the server"
The server used the v1 `purchases.subscriptions.get` and turned **any** Play API failure into
`unavailable`. That included a missing permission, which the app showed as "Can't reach the server". RTDN
dropped the same failure without retrying, so the purchase was never acknowledged, and Play refunds those
after 3 days. The "Activating" banner was also set as soon as the Play sheet opened, so it kept spinning
after a cancel.

What changed:
- The server now uses `subscriptionsv2` and classifies Play errors.
- Failed activations are parked in `play_billing_pending` and retried every 15 minutes.
- RTDN retries.
- The app shows the server's real message, and the banner appears only after Play confirms payment.

**Required one-time setup (otherwise every activation fails with a `config` error in the logs):**
1. **Play Console › Users and permissions › Invite new user:** add the service account that Cloud Functions
   runs as. For 2nd-gen functions this is usually `<project-number>-compute@developer.gserviceaccount.com`.
   It is printed in the `verifyAndRestorePurchase` error log. Grant **View financial data** and **Manage
   orders and subscriptions** for this app.
2. **Google Cloud console › APIs & Services:** enable the **Google Play Android Developer API** for the
   Firebase project.
3. **Check:** Cloud Logging, filter `retryPendingPlayActivations`. A parked purchase should log
   `activated … after N attempt(s)`. In Firestore, `play_billing_pending` with `resolved == false` should
   be empty.

### Still worth doing
1. **Check the licence key.** `PlayBillingSecurity.MERCHANT_BASE64_PUBLIC_KEY` must equal Play Console › Monetization setup › Licensing. If it's wrong, every client-side check fails ("Purchase security check failed") and only the server path activates plans.
2. **Plan switches.** Monthly → yearly uses `CHARGE_FULL_PRICE`: the yearly price is charged now and Google Play turns the
   unused part of the paid month into extra days on the year (renews ≈ 1 year + those days). Yearly → monthly uses
   `DEFERRED` (takes effect at the yearly renewal date).
3. ~~**Remove the hard-coded GA4 secret**~~ Done: the code reads it from `app_config/ga4` / the environment (checked 2 Dec 2026).

## 2. How to check billing & monetization health

### Before every release (15 min)
1. Install from the **internal testing** track with a **licence-tester** account (Play Console › Settings › License testing). Debug and App Distribution APKs always get `DEVELOPER_ERROR`.
2. Subscriptions screen: real Play prices and trial text appear. **No "No subscription plans were returned" banner.**
3. Buy with the test card "always approves". The plan activates within about 10 s and the role switches to Pro Host.
4. Buy with "always declines" and check that a clear error shows. Cancel the sheet and check "Purchase canceled — you weren't charged".
5. Reinstall, sign in, and tap Restore. It should say "already active" or "restored".
6. Play Console › Monetize › Subscriptions › Real-time developer notifications › **Send test notification**. The Cloud Functions log should show `playBillingRtdn: testNotification`.
7. `node scripts/prohost-debugger.js` should show no CRITICAL or HIGH findings.

### Weekly (Play Console)
- **Monetize › Subscriptions dashboard:** active subscribers, new subscriptions, cancellations, trial→paid conversion, retention by cohort.
- **Order management:** refunds and chargebacks. A spike means a bad offer description or a broken activation.
- **Financial reports › Estimated sales / Earnings:** revenue after Google's fee (15% for subscriptions).
- **Android vitals:** crash rate under 1.09%, ANR rate under 0.47%. Above those thresholds Play limits your visibility.

### Weekly (GA4 / Firebase, see `docs/ANALYTICS.md`)
- **Host funnel exploration:** `listing_create_start` → `listing_publish_blocked` → `view_plans` → `begin_checkout` (content_type = subscription) → `purchase`.
- **Billing errors:** count of `purchase_error` by `response_code`, plus `plans_load_failed`. Both should be about zero.
- **Monetization › Overview:** purchase revenue, ARPPU. Renewals are `purchase` events with `purchase_type = renewal` from the server.
- **Retention** by `plan_status` and `signup_method`.

### Firestore (Firebase console)
- `play_billing_unresolved` where `resolved == false`: purchases waiting for their owner to open the app. They should clear within days. Old ones are people who redeemed but never signed in, so follow up.
- `play_purchase_links`: one document per purchase linked outside the app. During the promo campaign, this is your **redemption count**.

### KPIs to watch

| KPI | Where | Healthy |
|---|---|---|
| View plans → checkout | GA4 funnel | > 25% |
| Checkout → purchase | GA4 funnel | > 60% (lower means price or trust issues) |
| `purchase_cancelled` / `begin_checkout` | GA4 | < 40% |
| Trial → paid | Play subscriptions dashboard | > 40% |
| Month-1 churn | Play dashboard | < 10% |
| Unresolved purchases older than 7 days | Firestore | 0 |

### Runbook: "I paid but I'm not Pro Host" (Play says "activate within 3 days")
Google Play refunds a subscription the server hasn't **acknowledged** within 3 days and warns the buyer.
The server acknowledges only after it has verified the purchase with Google and granted it, so this warning
means verification is failing.

1. **Admin › Packages › Billing health.**
   - **Red "Google Play access is not set up"** (`config`): in Play Console › Users and permissions, invite the
     service account shown, with *View financial data* and *Manage orders and subscriptions*. Then enable the
     Google Play Android Developer API in Google Cloud and tap **Check again**. Nothing activates until this is green.
   - **Amber "no Play notifications received yet"**: set the RTDN topic `play-billing-rtdn`
     (Play Console › Monetize › Monetization setup).
2. **Payments needing attention.** Every paid purchase that isn't active yet is listed with the hours left before the refund.
   - **Retry now**: verify → grant → acknowledge for the account it is parked under.
   - **Activate for…**: the purchase is tagged for another ProHost account. This happens when someone pays while signed in
     to a different ProHost account on the same device; a different *Google Play* email is fine and is never the cause.
     Confirm with the buyer, search their account, and confirm the move. Renewals then follow that account
     (`play_purchase_links` admin override).
3. The user's profile in Admin › Users shows the same rows under "Payments not active yet".

## 2b. Offers (discounts, trials) — why a Play Console change may not show in the app

**Status 1 Jan 2027: no public promotion is live.** Red December (1-listing yearly, first year free, 1–31 Dec 2026) ended:
Play offer `red-december` INACTIVE, App Store offer code REDDECEMBER off; people who redeemed it keep their free year. The only
discounts on sale are the agent codes' first-period offers (Play `agent-first-month` / `agent-first-year`, App Store introductory
offers on `prohost.single.*`), shown only to an account with an agent code (`docs/SALES_API.md`).

The Premium screen shows whatever offer Google Play returns **for the signed-in Google account**, through the
Billing SDK, re-queried on every visit. The plan cards show the price paid now, the regular price struck through,
the % off, how long it lasts and what it renews at; "How your offer works" shows the date the regular price starts.

If an offer you created or edited doesn't appear:

| Cause | How to tell | Fix |
|---|---|---|
| Offer not **Active** (draft / inactive) | `playcatalog` → `OFFER … INACTIVE/DRAFT` | Activate it in Play Console › Subscriptions › ProHost Premium › base plan › Offers |
| Eligibility **"New customer acquisition"** — the test Google account already had this subscription (or any, depending on the rule) | `playcatalog` → `new customers: never had …` | Test with a Google account that never subscribed, or set eligibility to *Developer determined* |
| Offer not available in **Lebanon** (or the tester's Play country) | `playcatalog` → `LB OFF` | Add the country under the offer's *Countries / regions* |
| Edited a **base-plan price** (not an offer) | `BASE … LB=` shows the new price | Price changes apply to new purchases after Play propagates them; existing subscribers follow Play's price-change flow |
| Play Store cache | Catalog is right but the phone still shows the old price | Wait up to a few hours, or clear the Play Store app's cache, then reopen Premium |
| Member switching plans | Offers are never shown when switching | Expected: offers are for new subscriptions |

**Live check:** GitHub › Actions › Maintenance › task `playcatalog` prints every base plan (LB/US prices,
availability) and every offer (state, eligibility, tags, phases with LB/US pricing), every recorded Play
subscription as Play sees it now (offer used, bought in the app vs Play Store, promo-code type) and the
promo-code claim plumbing. It reads Play with the functions' own service account (via `onMaintenanceRequest`),
so it works even though the CI account isn't invited in Play Console. Admin › Packages › Billing health shows the
same offers per base plan.

## 2c. Launch offers and the PROHOST2026 promo, configured only in Play Console

**Live catalog (2026-10-18) and what the website, email templates and videos promise** (`functions/src/billing/offerClaims.ts`):
monthly base plan `pro-monthly1` has offer `free-4-months` (first **4 months free**, new customers); yearly `pro-yearly` has
`launch-50-first-year` (**50 % off the first year**). The old `pro-monthly` plan and its "50 % off the first month" offer are inactive.
Change an offer in Play, then `offerClaims.ts`, then the pages: `playcatalog` (`playOfferLint`) warns when Play stops matching the
claims and `offerClaims.test.ts` fails CI when a page, the admin email template, the marketing README or the voiceover
scripts state them differently or still state a retired claim.

The promo card is a **Play subscription offer with tags**: no Firestore document, no server counter, no Maintenance task.
Google Play decides who sees it (eligibility, regions, active/inactive) and what it costs; the app only reads the offer.

1. **Play Console › Monetize with Play › Products › Subscriptions › ProHost Premium (`package_pro_mrr`) › base plan
   `pro-monthly1` › Add offer.** Offer ID **`prohost2026`** (recreate it there; offers do not carry over from the retired plan).
2. Eligibility: **New customer acquisition** (never had this subscription). Regions: all, including Lebanon.
3. Phase: a free trial of your choice (the card reads the length from Play). Activate the offer.
4. **Offer tags** (lowercase, ≤ 20 characters each) — these drive the app's card (`PlayPromo`):

   | Tag | Effect |
   | --- | --- |
   | `promo` | marks the promo card's offer; it is never used by the plan cards or the normal checkout |
   | `code-prohost2026` | the code shown on the card (displayed `PROHOST2026`) |
   | `ends-20261231` | countdown to the end of that day (Beirut); the card hides after it |
   | `early-launch` | title "Early launch promo" (otherwise "Limited-time promo") |

5. In the app: *Redeem code* shows a red dot while the offer is live; it opens a sheet with the countdown card and the
   one-time-code field. *Use promo code* opens Google Play's checkout **on the `prohost2026` offer** (Play shows the free
   month and the date the regular price starts). Members and admin-granted accounts see it disabled.
6. **Cap / stop:** Play can't cap an offer at 100 people. Watch Play Console's subscription stats (or
   `playcatalog` › `playSubscriptionsLive`, which lists the offer per subscription) and **deactivate the offer** when
   enough people joined — the card disappears for everyone on their next Premium visit.
7. Optional: a Play **custom promo code** `PROHOST2026` (Monetize › Promotions, min. 2,000) lets people outside the app
   redeem it in Play's checkout (payment method ▾ › Redeem). The in-app card doesn't need it.
8. Check with Maintenance task `playcatalog`: step `playOfferLint` warns about a promo offer without `code-`/`ends-`, an
   ended promo still active, more than one promo, a phase ≥ 90 % off or free > 4 months, a base plan without an LB price,
   two ACTIVE base plans with the same period, and the website's claims (4 months free monthly, 50 % off year one) not matching Play.

### Runbook: a promo or launch offer won't resume / doesn't show (Oct 2026)
- **"An unexpected error has occurred. Please try again. (5A39FA1E)" when resuming PROHOST2026 in Play Console.**
  The offer was created on `pro-monthly`, which is INACTIVE. Play can't activate an offer on an inactive base plan.
- **`free-4-months` hidden from anyone who ever subscribed.** Its eligibility was "never had any subscription in this app".
- **Fix:** Actions › Maintenance › `playofferfix`.
  1. Run it with an empty code first (dry run) and read the planned steps.
  2. Run it again with code `apply`. It copies the promo (phases, tags, regions, eligibility) onto the live monthly plan
     and activates it. It turns a claimed monthly phase set to ≥ 90% off (e.g. 99%, which charges cents) into a free
     phase, sets claimed offers to "never had this subscription", then re-runs `playcatalog`.
  3. Writes use Play's latest regions version (`2022/02`; the API rejects others). Old offers still list regions Play
     has stopped billing (ET, MN in Oct 2026), and Play refuses any write containing them, so the task drops those
     regions and reports which.
  4. If it reports HTTP 403, the functions service account can't edit subscriptions; do the printed Play Console steps instead.
- **Promo-code campaigns** (Monetize › Promo codes) point at a specific offer: recreate the campaign on the new offer.

### Strict Play configuration — where every billing decision comes from

| Decision | Source | Notes |
| --- | --- | --- |
| Product, base plans, prices, currency, periods | Play Billing SDK (`ProductDetails`) | re-queried on every Premium visit |
| Offers, discounts, trials, "Save x %" | Play offers (`PlayOfferText`) | Play returns only offers the account is eligible for |
| Promo card (code, benefit, countdown, on/off) | Play offer tagged `promo` (`PlayPromo`) | §2c |
| Which offer a checkout uses | `OfferChoice`: plan cards `Preferred` (non-promo), switches `BasePlanOnly`, promo `Specific` | a missing offer aborts with a message, never falls back |
| Purchase state, renewals, expiry, refunds | Play Developer API (`subscriptionsv2`) + RTDN | server `syncSubscription` only |
| Entitlement | server mirror of Play status; admin Force Upgrade (`admin_forced`) | admin grants never sell or price anything |
| Monthly vs yearly | Play's recurring period (P1M/P1Y) | known ids only as a fallback for stored ids |
| Local only | labels, rounding of "≈ x / month", Play replacement modes for switches | |

## 3. Promo-code campaign (50 early-subscriber codes)

### How a redemption flows

```
Code shared as https://pro-host.tech/redeem?code=XXXX   (or in-app: prohost://redeem?code=XXXX)
  → "Redeem on Google Play" (play.google.com/redeem?code=XXXX, same Google account as the phone)
  → Play starts the subscription with your promo benefit; RTDN: server acknowledges it and parks it
  → person installs/opens ProHost and signs in
  → app finds the active purchase and calls verifyAndRestorePurchase
  → token claimed for that account; plan granted; role becomes Pro Host
  → later renewals arrive by RTDN and resolve through the link automatically
```

### Setting up
1. Play Console › your app › **Monetize with Play › Promotions** (Promo codes). Create a promotion for the Pro Host subscription you want to give, and set the benefit and the end date. Download the codes.
2. Keep a tracking sheet with columns: code | recipient | channel | sent date | redeemed? | activated (U-code) | converted to paid?
3. Give each person their own link: `https://pro-host.tech/redeem?code=<CODE>`. The page shows the code with a copy button and a one-tap "Redeem on Google Play" button. It also works for people who don't have the app yet.
4. For people who already have the app (WhatsApp, push or email), use `prohost://redeem?code=<CODE>`. It opens Subscriptions with the Redeem dialog prefilled.

### Suggested WhatsApp message
> Hi {name} 👋 You're one of the first 50 Pro Hosts on ProHost! Here's your personal code to list your space free: https://pro-host.tech/redeem?code={CODE}
> 1) Tap the link → Redeem on Google Play (same Google account as your phone)
> 2) Open ProHost and sign in — your Pro Host plan switches on automatically.

### Measuring the campaign
- **Redemptions:** Play Console promotion report (codes redeemed) and the count of `play_purchase_links` documents.
- **Activations:** GA4 `restore_purchases` with `result = restored`, `deep_link_open` with `source = promo_link`, and server event `subscription_restored`.
- **Activation to first listing:** GA4 `listing_publish` by users whose `plan_id` is set. This is the real goal of the campaign.
- **Conversion to paid** when the promo period ends: server `purchase` events with `purchase_type = renewal`, and `subscription_cancelled`, for those accounts.

### Rules of thumb
- One code per person. Codes are single-use and bound to the Google account that redeems them.
- Ask people to redeem with the **same Google account as their phone**. Otherwise the app can't see the purchase, and nothing activates until they sign in to Play with that account.
- In the last week of the promo period, remind them what they'll pay afterwards, and how to cancel (Play › Payments & subscriptions). Clear terms keep refunds and chargebacks down.

## 4. Performance & UX recommendations

**Done now:** the splash screen held for at least 1.3 s on every cold start (a 400 ms fade plus a fixed 900 ms). The fixed part is now 300 ms. Session restore still keeps the splash up when it is genuinely slower.

**Status of the recommendations (2026-10-04):**

| # | Recommendation | Status |
|---|---|---|
| 1 | Baseline Profile | **Done (3 Dec 2026, C12).** `app/src/main/baseline-prof.txt` = the hand-written launch → Explore rules plus 31,700 startup rules generated on an emulator by the opt-in `:baselineprofile` module (Macrobenchmark 1.5.0, `BaselineProfileRule`). Regenerate with Actions → **Baseline Profile** (it commits the merged file back to the branch). Ships with the next Android release. |
| 2 | Stable list keys | **Done.** Every live, data-backed list is keyed by its id: Explore, My Bookings, Favorites, Owner Hub, Renting Progress, Analytics, admin users and listings, plus the admin and drawer audit logs and push alerts. The remaining unkeyed `items()` iterate fixed option lists (weekdays, months, enum values, colour presets), where keys make no difference. |
| 3 | Image sizes | **Already correct.** Listing and map cards request sized images (800 / 200 px), and avatars request 256 px. The other thumbnails use Coil 2.7 `AsyncImage`, which decodes at the composable's own size when none is given. |
| 4 | Firestore pagination | **Deferred on purpose.** Explore filters and searches client-side over the full live list, so paging it means moving search and filters server-side. Revisit at about 1,000 listings or users. Firestore's offline cache already makes repeat loads cheap. |
| 5 | Subscriptions UX | **Done.** Plan cards show the full terms ("Free for 1 month, then $X / month") under the price. The cards are the primary Subscribe buttons. The banner's purchase shortcut now appears only for renewals, with its terms under it. "Redeem Code" stays visible to everyone. |
| 6 | Play policy hygiene | **Verified.** The renewal disclaimer sits under the plan list and on the renewal button. "Manage in Play Store" shows for any active Play subscription. "Restore Purchases" is always available. |
