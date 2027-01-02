# ProHost data model (Firestore)

Where each piece of data lives, who writes it and who reads it. The app model is `data/model/DataModels.kt`
(`toFirestoreMap` / `fromFirestoreMap`); rules are `firestore.rules` (unit-tested in `tests/rules`).

## Listings: `workspace_listings/{spaceId}`

Written by the host's app (Create listing wizard, Manage page) through
`SpaceListing.keepingServerOwnedFields`; server-owned fields are denied to clients by the rules.

| Field | Meaning |
|---|---|
| `title`, `description`, `spaceCategoryId/Name`, `spaceType` | What the place is (category from the admin schema; `spaceType` is the legacy enum) |
| `imageUrls` | The listing's photos (1.0.60: no cover photo): a whole place's own photos, or each division's first photo in order (`ListingDivisions.photosOf`). An older divided listing's own photos (its old cover) move after its first division's photos when it is next edited |
| `lat`, `lng` | The pin. Required to publish |
| `streetAddress`, `district`, `city` | Filled from the pin in the app's language (an Arabic app writes Arabic) and editable |
| `cityEn` | English copy of the city (1.0.45), so search, filters and the Instagram finder match either language |
| `country` | Standard English name. Blank on legacy listings = Lebanon (`effectiveCountry`) |
| `governorate` | Lebanese enum kept for legacy readers; nearest centre to the pin. Never shown for a listing abroad: cards print `locationLine()` = city, country (1.0.46) |
| `pricing` | `RentalPricingConfig` of an **undivided** listing (the whole place) |
| `capacity` | People an undivided listing fits (1.0.45); divisions carry their own. Shown to hosts as "Maximum capacity" and needed to publish unless rented per attendee (owner 21 Dec 2026, 1.0.62) |
| `subdivisions[]` | The divisions of a **divided** listing (see below). Empty for a whole place |
| `essentialFacilities`, `complementarySpecialties` | Shared facilities, discipline hashtags |
| `rules` | House rules. `visitorPolicy` is no longer asked; old values are kept |
| `schedule` | Opening hours and days of the space; `closedDates` (ISO dates). An owner save always sends `closedDates` (`[]` when none), because the merge would keep the stored dates otherwise (1.0.60) |
| `floorInfo` | The floor: the wizard stores English `Floor n` / `Ground floor` (`FloorInfo`, 1.0.60); older free text is kept until the host changes the floor |
| `baseMonthlyRateUsd` | Legacy rough monthly figure (display only; the server ignores it): a whole place's monthly equivalent, or for a divided listing the lowest of its priced divisions, 0 when none (1.0.60; it was a default 500) |
| `status` | `DRAFT` / `ACTIVE` / `PAUSED`; the server demotes an ACTIVE listing that fails `validateListingForPublish` |
| `favoriteCount`, `favoritesByMonth`, `unsavesByMonth`, `lastFavoriteEvents` | Saves (1.0.46, `users/favoritesSync.ts`): people who have it saved now (owner excluded), saves / un-saves per UTC month `yyyymm` (13 kept), and the last 50 trigger event ids so a retried event never counts twice. Maintenance `favrecount` rebuilds `favoriteCount` from `user_profiles.savedSpaceIds`. Since 23 Nov 2026 a saved entry is a room (`"<listingId>#<roomId>"`) or a whole place (`"<listingId>"`); both count for the listing |
| `preparedByAgent` | `{agentId, leadId, at}` on a draft a sales agent prepared through `salesAdapter` `createDraftListing` (B4, 14 Dec 2026). Server-only: the rules refuse it from every client, admins included; saves never send it, and the merge keeps it |
| `approvedByHostAt` | When the host published an agent's draft (their approval), stamped once by the publish check (`publishValidation.ts`, in a transaction). Server-only like `preparedByAgent` |
| Server-owned | `isVerified`, `displayCode`, `isOwnerSuspended`, `isOwnerPackageLapsed`, counters, save fields, `searchName`, `ownerEmail`, `preparedByAgent`, `approvedByHostAt` |

### Whole place or divisions

The wizard (1.0.60: two steps, Your place · Divisions) asks "The whole place" or "In divisions"
(`RentMode`); `ui/util/ListingDivisions.kt` (unit-tested) maps the cards:

- **The whole place** → its pricing becomes `pricing`, its capacity `capacity`, its photos `imageUrls`, its amenities join
  `essentialFacilities`, `subdivisions = []`.
- **In divisions** (even a single named one: `keepDivided`) → `subdivisions[]`, `pricing` = default, `imageUrls` = each
  division's first photo.
- Opening an undivided listing shows it as one card again.

Server checks (`listings/publishValidation.ts`) accept both shapes: at least one photo in `imageUrls`, a pin, and a real
price on the whole place or on at least one division.

### Division (`subdivisions[]` item)

`id` (`SUB-…`, stable: bookings reference it), `displayCode` (`D-…`, server), `name`, `type` (`Level2Type`),
`imageUrls`, `amenities`, `hashtags`, `pricing` (`RentalPricingConfig`), `pricingMode` (`STRATEGY_BASED` = fixed
price per slot, `PER_ATTENDEE` = price per person from `attendeeTiers`, slots carry availability markers),
`capacity` (fits up to N people), `minAttendees`, `attendeeTiers[]`, `scheduleOverride` (own hours).

## Bookings

- `booking_requests/{bookingId}`: created PENDING by a specialist; per-side transitions only (rules). Totals in
  `totalAmountUsd`. Price changes only through the `changeSlotPrice` callable.
- `booking_occupancy/{bookingId}`: person-free projection of ACCEPTED bookings (server-written, readable by any
  signed-in user) so specialists see held slots.

## People and accounts

- `user_profiles/{uid}`: profile; the one-screen sign-up (1.0.60) stores the name and WhatsApp with `country: ""`,
  blank `specialty`, `governorate`, `city` and no photo (a missing `country` key reads back as "Lebanon", so the key is
  always written); photo, country and city are asked later by the requirements sheet; billing/entitlement mirror fields are server-only. Push: `fcmToken` = the latest device,
  `fcmTokens` = every signed-in device (owner-written arrayUnion; removed on sign-out and by `sendPushToUser` when FCM
  reports a token dead); `lib/push.ts` sends to all of them (`deviceTokens`, max 10). `appLanguage` ("ar" | "en", owner-written
  by the app, `ProfilesRepository.saveAppLanguage`; next release after 19 Dec 2026): the language pushes are written in (missing =
  English). `ownerListingLimit` (server-only):
  1 on the single-listing plan and on the free 1-listing admin grant, absent for Unlimited; the publish trigger enforces it.
  Admin grants (`entitlementSource: admin_forced`, platform `admin`, lifetime expiry): `ownerPackageId` `admin_forced` (Unlimited)
  or `admin_forced_single` (1 listing), set by `forceProHostUpgrade` / Maintenance `grantpremium` (`admin/adminGrantPremium.ts`).
  `user_profiles/{uid}/notifications/{id}`: in-app notification centre (48 h: `expireAt` millis for the app, `ttlAt` Timestamp for the
  Firestore TTL policy; the owner may change only `read`/`readAt`; the web console's bell reads an admin's own).
- `display_codes/{code}`: registry of `U-`/`L-`/`D-`/`B-` codes (server-only).
- `subscriptions/{sha256(token)}` (Play) and `subscriptions/apple_{originalTransactionId}` (App Store, `platform: ios`),
  `play_purchase_links`, `play_billing_pending`: billing (server-only).

## Instagram agent (`ig_*`, server-only)

The agent **reads** app data and **writes only its own collections**. This is enforced by
`functions/src/instagram/readOnlyAccess.test.ts`, which fails if any agent source writes outside `ig_*` and its
own config documents (`app_config/instagram`, `instagram_knowledge`, `instagram_offers`).
**10 Dec 2026 (G4):** the agent and that test moved to Geodev122/social-agent (project social-agent-999). In prohost-f766f the
`ig_*` collections and `app_config/instagram_*` docs are retired: deleted on 10 Dec 2026 after the owner's OK (Maintenance `igpurge`:
148 docs in 8 collections, 3 config docs, 9 copied key fields; kept the studio's `ig_stats/published` marker);
`app_config/instagram` keeps only the content studio's Instagram token (`accessToken`, `igUserId`, `tokenExpiresAt`,
`tokenRefreshedAt`, `tokenFrom`), written by the agent through `agentAdapter` op `studioToken`.

| Reads (read-only) | What for |
|---|---|
| `workspace_listings` (ACTIVE, publicly browsable) + `booking_occupancy` | Listing finder: rooms, types, capacity, prices (`listings/listingPrices.ts`), city / `cityEn` / area, facilities, views and bookings |
| `user_profiles`, own listings, own `booking_requests` | One consented lookup by registration email (`aiAccountInsight.ts`); facts are never recited back |
| Play catalog (`readPlayCatalog`) | Live offers only |

| Writes | |
|---|---|
| `ig_threads`, `ig_events`, `ig_contacts`, `ig_leads`, `ig_learn`, `ig_stats`, `ig_rules` | Conversations, dedupe, contacts, health |
| `app_config/instagram*` | Mode, knowledge and the 15-min offers cache |

## Prospect research agent (`research_*`, retired 13 Dec 2026)

Moved to the social agent (its own `ig_research_*` data; `docs/RESEARCH_AGENT.md`). Maintenance `researchpurge apply` deletes
ProHost's leftovers below; the paths stay closed to clients (no rule matches them). As it was:


`docs/RESEARCH_AGENT.md`. Reads `mailing_list` (unsubscribed addresses are dropped) and the ProHost Premium Leads sheet; writes only its own
collections and the sheet's `Leads` tab. `research_prospects` (deduped by `keys`, `sheet` status; unwritten ones go after 180 days),
`research_runs/{day}` (plan, meters, USD, demand, errors, lock), `research_queue` (Business Discovery and website follow-ups), `research_seen`,
`research_stats/main` (query yields, weights, learned terms), `research_requests` (Maintenance ↔ function). Config `app_config/research`, secrets
`app_config/research_secrets`. It never writes `ig_*` (those belong to the social agent; website leads go through `websiteOfficeLead`).

## Other collections

- Server-only (rules deny clients): `mail`, `mailing_*`, `mail_campaigns`, `email_otps`, `email_send_limits`,
  `auth_password_invites`, `audit_security_logs`, `inquiry_rate_limits`, `data_export_limits`, `maintenance_requests`, all of `app_config/*`
  (`ga4`, `auth`, `billing_health`, `apple_iap` = App Store In-App Purchase key for `appleSyncJob`, `app_review` = App Review demo-account passwords (Maintenance `reviewaccounts`; the two profiles carry `isAppReviewAccount: true`), `mailing_admin`, `whatsapp`, `instagram*`).
- Public read, admin write: `schema_architecture` (categories, division types, amenities), `legal_documents` (+ immutable
  `versions`). Public read, server write: `system_metadata`. Signed-in read, server write: `hashtag_usage`.
- Retired (read-only for old apps or denied): `package_plans`, `promo_campaigns`, `subscription_formulas`,
  `whish_transactions`.


## Instagram multi-brand registry (server-only)

`ig_brands/{brandId}`: profile (name, assistantName, purpose, persona, knowledgeBase, buttons, playbooks, integrations, tabPrefix, contactEmail, languages),
operating settings (mode, killSwitch, settings, ai, sheetId, enabled) and `platforms.instagram` / `platforms.whatsapp` (account ids, app ids). Sub-collections:
events, contacts, threads, leads, learn, rules, stats, `private/secrets` (tokens, app secrets, AI keys), `private/knowledge`. The first brand, `prohost`, keeps
the original `ig_*` collections and `app_config/instagram*`, plus an optional `ig_brands/prohost` profile overlay.

## Report / block (server-written, added 14 Nov 2026; app UI live since 15 Nov)
- `reports/{id}`: review queue. Fields: `status` (NEW · DISMISSED · ACTIONED), `targetType` (listing · user), `listingId`, `listingTitle`, `listingCode`, `targetUid`, `targetCode`, `bookingId`, `reason` (MISLEADING · SCAM · OFFENSIVE · UNSAFE · HARASSMENT · OTHER), `details` (≤ 500), `reporterUid`, `reporterCode`, `createdAtMillis`, `dueAtMillis` (+24 h), then `lastAction`, `resolutionNote`, `reviewedAtMillis`, `reviewedByEmail`. Written by `reportContent` / `adminResolveReport`; read by admins only (web console).
- `user_profiles/{uid}.blockedUserIds` (string[], ≤ 500, server-only) and `user_profiles/{uid}/blocks/{otherUid}` (`displayName`, `displayCode`, `blockedAtMillis`; owner reads). Written by `blockUser` / `unblockUser`.
- Effect: `onBookingRequestCreated` auto-rejects (`rejectedBySystem`) a request when either side blocked the other; the app hides a blocked host's listings from the blocker. Nobody is notified of a block; existing bookings are untouched.
- Logic and tests: `functions/src/reports/` (`reportRules.ts` pure, `reports.ts` callables); rules tests "report / block (server-written)".

## Booking on real dates (added 14 Nov 2026; server side live after merge, app UI in progress)
- `booking_requests/{id}`: `dateModel: 2` marks a request from an app that books on real dates (older apps' requests keep the legacy checks). Hourly / shift / day: `bookedSlots[]` = `{date "yyyy-MM-dd", key, startHour, endHour, shiftName?, priceUsd}` (key: start hour "9", shift name, or "DAY"); `selectedCalendarDates` = the distinct dates, `startDate` = the first. Monthly: `startDate` (any date) + `durationMonths` (1-12), `totalAmountUsd = rate × months`.
- `workspace_listings/{id}.schedule.closedDates[]` and `subdivisions[].scheduleOverride.closedDates[]` (ISO dates, union applies to the room); `pricing.bookingHorizonMonths` (default 3) for hourly / shift / day.
- `booking_occupancy/{id}` also carries `bookedSlots` (date, key, hours only), `selectedStartHour`, `selectedEndHour`.
- Rules engine: `functions/src/bookings/dateSlots.ts` (pure; app mirror `com.example.ui.util.DateSlots`; shared cases `tests/vectors/date-slots.json`). `onBookingRequestCreated` → `datedBookingCheck.ts` auto-rejects (`rejectedBySystem`) a dated request whose slot is not offered, closed, outside the window, taken, or mispriced; `bookingConflictGuard.findConflict` compares exact dates and hours when either booking has dated slots.

## Added in the 28 Nov 2026 debug round
- `workspace_listings/{id}`: `locationPinned` (false only on a draft whose pin was never dropped; missing = true for old
  listings; publishing requires it), `adminHidden` + `adminHiddenPrevStatus` (server-only: admin Hide / Deactivate pauses the
  listing; Activate restores the previous status; the owner can't republish or clear it). Slots a pending or accepted booking
  uses are put back on any save (`listings/slotUsage.ts` ↔ `SlotUsage.kt`, `tests/vectors/slot-usage.json`).
- `notice_log/{key}` (server-only): an automatic notice that was sent, `{ kind, uid, at }`; deleted with the account. `notice_places/{listingId}`
  (server-only): when a place was first seen in Explore. `app_config/notices`: `{ on: { <name>: since millis } }`. On the profile, written by
  the app: `listingStartedAt` (the host opened the empty wizard), `noticeLevel` (which pages a notice may open) and `announcementsOff` (no news about ProHost). See `docs/claude/data-backend.md`.
- `booking_requests`: PENDING requests whose first day has passed are closed by `expireStaleBookingRequests` (every 6 h,
  `rejectedBySystem`); a block closes the pair's PENDING requests.
- `schema_suggestions/{CATEGORY_slug}` (server-only): host taxonomy suggestions — `category`, `name`, `scopedToIds`, `amenityGroup`,
  `status` (OPEN · APPROVED · DISMISSED), `suggestedBy[]`, `createdAtMillis`, `resolvedBy`, `resolvedAtMillis`; written by
  `suggestSchemaItem` / `resolveSchemaSuggestion`, listed by `adminSchemaSuggestions` (web console Schema › Suggestions).
  `schema_suggestion_limits/{uid}` (`day`, `count`; 20 per day). Approval appends the item to `schema_architecture/main`.
- `incentive_requests/{uid}`, `incentive_passes/{hash}` (server-only, 1 Jan 2027): see `docs/SALES_API.md` "Requests to join".
- Subdivision `displayCode`: a room whose stored code belongs to another room (duplicated room) gets its own code
  (`ids/displayCodes.ts` `nextSubdivisionCode`).
- Shared vectors now also cover per-attendee pricing (`tests/vectors/attendee-pricing.json`) and saved keys
  (`tests/vectors/saved-keys.json`).

## App health (server-only, added 2 Jan 2027; `docs/claude/app-health.md`)
- `app_health_failures/{batch-n}`: one failure from a phone or the server: `op`, `code`, `detail`, `screen`, `at`, `n`, `platform`, `app`, `build`, `os`,
  `device`, `lang`, `install` (random), `issue`. 30 days.
- `app_health_issues/{hash of platform, op, detail, code}`: the kind of failure: `total`, `sinceAlert`, `due`, `alertedAt`, `firstAt`, `lastAt`, `versions`. 90 days after the last one.
- `app_health_daily/{day_platform_app_build}`: `ops.{op}.{started|ok|failed|user|queued}`, `reports`, `phones` (the random numbers). 90 days.
- `app_health_batches/{batch}`: batches already counted. 20 days. Settings: `app_config/app_health`.

## Data export (added 2 Dec 2026, tracker E13)

- Callable `exportMyData` (no parameters, always the caller): profile (without push tokens or secret-like keys), up to 500
  in-app notifications, owned listings, and booking records as specialist and as host. A specialist's copy leaves out
  `ownerName`/`ownerPhone`; a host's copy leaves out `practitionerName/Email/Phone/Specialty` and `clinicalNotes`;
  `agreementUrl` is left out of both. Timestamps are ISO strings (`functions/src/roles/dataExport.ts`, schema version 1).
  The callable answers `{ ok, fileName, json }`: `json` is the finished file text (pretty JSON) that the apps save as it is.
- `data_export_limits/{uid}` (`lastAt` epoch ms): server-only, one export per hour. Audit log action `DATA_EXPORTED`.

## Sales agent API (`sales_*`, server-only, added 14 Dec 2026)
Written only by `functions/src/sales/` (Admin SDK); rules deny every client, admins included. Contract: `docs/SALES_API.md`.
| Collection | Fields | Writer |
|---|---|---|
| `sales_api_log/{auto}` | `op`, `agentId`, `leadId`, `asAdmin`, `userCodes[]`, `outcome` (`ok` / `error:<code>`), `at`, `createdAt` | `salesAdapter`, every call |
| `sales_attributions/{uid}` | `agentId`, `leadId`, `userCode`, `via` (`tag` / `invite_email` / `join` / `admin_reassign`), `at`; after an admin move also `reason`, `previous[]` | `tagAgent`, `retagAgent`, `inviteAccount`; read by B1/B2 |
| `sales_payments/{eventId}` | `eventId`, `uid`, `userCode`, `store` (google_play / app_store), `type` (purchase / renewal / cancellation / refund), `amountMicros` (null until the store confirms), `currency`, `productId`, `planId`, `tier`, `interval`, `at`, `month` (Beirut `YYYY-MM`), `ref` (order or transaction id), `verifiedBy`, `test` | the Play RTDN and Apple handlers after verification |
| `sales_invites/{inviteId}` | `channel` (email / phone), `uid`, `userCode`, `agentId`, `leadId`, `hint` (masked email or phone), `createdAt`, `expiresAt`, `sends[]`; phone: `tokenHash` (sha256 of the join link's token), then `uid`, `userCode`, `joinedAt` once claimed (no name; an email token's hash is in `auth_password_invites/{uid}`, category `sales_invite`) | `inviteAccount`, `resendInvite`, `claimJoinLink` |
| `sales_outbox/{eventId}` | B6 queue: `uid`, `agentId`, `leadId`, `userCode`, `state` (pending / sent / expired), `attempts`, `createdAt`, `nextAt`, `firstFailAt`, `lastStatus`, `lastError`, `sentAt`, `alertedAt`, `leaseUntil` | `salesPaymentToConsole`, `salesLinkBackfill`, `salesPushRetry` (`sales/salesPush.ts`) |
| `sales_rate/{agentId}_{hour}` | `lookups`, `invites` (this hour), `expiresAt` | `salesAdapter` (B1, B3) |
