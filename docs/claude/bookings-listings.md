# Listings, bookings, pricing and saves

<!-- Moved verbatim from CLAUDE.md on 29 Nov 2026 (tracker H1). CLAUDE.md keeps the hard rules and points here. -->

- Price units: `SpaceCalculationUtils.strategyUnitLabel` / `rateUnitLabel` /
  `lowestPriceFor`. Never hard-code "/mo" (WhatsApp texts used to).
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
- Explore filters: country matching uses `ExploreText.country` (blank = Lebanon, legacy listings) and the
  Country dropdown is always shown. "Pricing formula" options are `PricingFormulaFilter` (four strategies
  + PER_ATTENDEE, priced per person from the cheapest tier); never list `RentalStrategyType.entries` there.
  Room-level filters live in `ui/util/ExploreFilter.kt` (pure; tests `ExploreFilterTest`, `DiscoveryFiltersViewModelTest`): division
  type, how it's rented, price, people and When. Price is always shown (owner, 19 Dec 2026): the range is read in one unit
  (`priceUnit`, else the single way picked) and goes when that unit changes. When reuses `DateSlots` (the availability sheet's rules)
  with accepted bookings from `booking_occupancy`, followed only while a day is set (cap `MAX_OCCUPANCY_LISTINGS`); never write a
  second free/taken rule. People: a room with no stated capacity stays in; a per-person room takes only group sizes its tiers cover.
  Price (1 Jan 2027): a room matches when any price it really offers is in the range; with a day or time, only the prices of the free
  slots asked for (chosen hours: the dearest hour needed); per person with a group size, that size's tier. The slider filters by the
  whole dollars it shows (`pickedRange`), and an end left at its edge is no limit. All filters and the search run in
  `ExploreFilter.search` (the view model only feeds it); country names and search words are read by `ExploreText` ("لبنان", "lebanon "
  and blank are Lebanon; ة/ه and أ/ا alike). `ExploreFilterCatalogTest` checks every mix against hand-written answers and
  `ExploreScreenFiltersTest` taps the real window in English and Arabic: extend both with any new filter. The list and the map show the same matching rooms
  (`matchingSubdivisionIds`; the map gets copies with only those rooms and taps open the full listing). Clear all clears every
  filter and the search. To see which pricing formulas, division types, shift names and price spans live listings really use, run
  the read-only Maintenance task `listingoptions` (counts only, 19 Dec 2026).
- Booking timing on screen (owner, 22 Nov 2026): `ui/util/BookingTiming.kt` (`lines`/`duration`/`start`/`progress`). Hour, shift
  and day bookings ARE their booked times (one bullet each, `BookingTimeBullets` in `MyBookingsScreen.kt`), their duration is the
  hours/shifts/days and they start at the first time; only monthly bookings show months. `durationMonths` defaults to 1 on every
  booking: never print it for non-monthly ones. Profile: no Welcome box and no role tag (the update line and Find space / View
  rentals sit on `DrawerIdentityCard`), only pending/approved/active requests (`ProfileRequestRow`: WhatsApp host · View request →
  My Rentals highlighted), the form is `ProfileDetailsPage` opened from Profile › More.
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
- Payment reminders go to the user's own calendar via `PaymentCalendar` (insert intent, monthly
  RRULE) — no calendar permission, no Google Calendar API.
- Listing wizard (1.0.60, owner 10 Dec 2026): two steps, Your place · Divisions; create, continue a draft and edit are the same
  `CreateListingDialog` (edit opens on Divisions). Every save is built by `ListingBuilder.build` (pure, `ListingBuilderTest`); an
  admin editing someone else's listing keeps the owner's name, email and photo. How the place is rented is `RentMode`: WHOLE = one
  card saved as the listing's own `pricing` / `capacity` / photos with no `subdivisions`; DIVIDED = `subdivisions` (one division
  stays a division). There is no cover: `imageUrls` = the whole place's photos, or each division's first photo
  (`ListingDivisions.photosOf`); `openForEditing` puts an old listing's own photos after its first division's photos (never in front: a logo cover would replace the room's photo on Explore). Publish
  needs a pin, a real price, a Maximum capacity for every space not rented per attendee (`ListingDivisions.missingCapacity`; owner
  21 Dec 2026, in 1.0.62; also needed to save a division or an edit, never a draft) and ≥ 1 photo (the server's `publishValidation` check reads `imageUrls`). A booked division or whole
  place shows its price read-only with Change price; `EditListingDialog` applies `ListingDivisions.withLivePrices` so a save never
  puts back a price `changeSlotPrice` changed while the wizard was open. New price sets come from `ListingDefaults` (current month,
  shifts 08-12-16-20-24); "One price for every time" is `QuickPrice`. Floors are stored in English (`FloorInfo`), shown localized.
- `ListingDefaults.forStrategy` + `QuickPrice.apply` are mirrored in `functions/src/listings/quickPrice.ts` (14 Dec 2026) for the
  sales agents' drafts (`salesAdapter` B4): change both only with `tests/vectors/quick-price.json` (`export_vectors.js`, checked by
  `vectors.test.ts` and the Kotlin `VectorsTest`). An agent draft is a whole place in DRAFT with server-only `preparedByAgent`;
  publishing it is the host's approval and stamps `approvedByHostAt` (`publishValidation.ts`).
- Listing saves replace each sent top-level field whole (10 Dec 2026, R1.0.60 review): `updateWorkspaceListingFields` is
  `set(data, mergeFields = data.keys)` on Android (`SetOptions.mergeFields`), iOS (`FirestoreBridge.setDocumentFields`) and the web
  console (`AdminGateway.replaceFields`). Never a deep merge (`merge: true`): it kept a removed hourly cell, distribution key or
  `bookingHorizonMonths` inside `pricing` for ever. Fields not sent (server-owned) stay. e2e "a Pro Host creates a draft…" removes
  one and checks it is gone.
- Wizard save safety (same review): an auto-save never starts after Publish/Save is tapped (`isSubmitting`, cleared by the next
  change); the pin is set when the map stops (`onPinMoved`) and the address lookup runs in the wizard's scope; drafts need the
  host's own name or address (the built title falls back to "<city> <category>"); Publish/Save wait for photo uploads; a failed
  edit keeps the wizard open. A room's D- code is kept by the sheet and filled from the stored room by id in
  `keepingServerOwnedFields` (a room saved without it got a new code minted every time). Old schedules with only
  `isSundayOperating` open with the Sun chip ticked (`SpaceOperatingSchedule.chipDays()`).
- **Explore's query needs `isOwnerSuspended == false` and `isOwnerPackageLapsed == false`, and a missing field never matches** (1 Jan
  2027). The app stopped sending them on 10 Dec, so every new place was invisible to others. The server fills them
  (`listings/listingCountTracker.ts` on create, `listings/publishValidation.ts` on publish); Maintenance `exploreflags` (dry run · `apply`) fills old documents.
- Publishing (1 Jan 2027): `listings/publishValidation.ts` is the server's word; `listings/bookability.ts` ↔ `ui/util/Bookability.kt`
  refuse a place nobody can book, only when it **becomes** ACTIVE and has no bookings. A demotion tells the host by push. A save the
  rules refuse is `ListingCreateResult.Refused` with its own words, recorded as `LISTING_SAVE_FAILED` (`SaveFailures.kt`,
  `recordClientAuditLog`; one push to the admins per person each 6 h). `PublishFlowTest` walks the real wizard for all four ways to rent.
- Times offered (`DateSlots.kt` ↔ `bookings/dateSlots.ts`, vectors `date-slots.json`): a division's blocked times are never offered.
  A shift that ends earlier than it starts runs past midnight (owner, 2 Jan 2027): it belongs to its start day and is stored as 20 to 26, so
  every overlap check also looks at the day before and the day after (`heldAround`), and `clock(hour)` prints 26 as 02:00. A weekday or hour a booking uses can't be closed (`SlotUsage.kt` ↔ `slotUsage.ts`, `keepOpenTimes`).
- Accepting: `SpaceCalculationUtils.findAcceptConflict` decides by the exact booked slots like `bookingConflictGuard.ts`, never by first
  to last hour (vectors `accept-conflicts.json`).
- Price change: a booking moves from what it really pays (`paidPrices`, `priceChanges[].slotKey`), so a "Keep" before an "Update now" is counted.
- Writes without internet: Firestore answers only once the server has the write. Anything a person waits for goes through
  `confirmedOrNull` (12 s) and says "saved, will be sent", never "try again" (it is already queued).
- One rule per question: what a listing card says is free (`ListingAvailability.kt`), the price it shows (`ListingPrice.kt`), which tab a
  booking is on (`RentalsTab.kt`), the host's counts (`HostStats.kt`), why a request ended (`DeclineReason.kt`, `reasonTexts.ts`).
- Owner, 2 Jan 2027: one waiting request per **room**, not per place (`BookingsRepository.createBookingRequest`). "Received" / "Paid" have an Undo
  (`acknowledgePayment(…, paid = false)`), which tells the other side. The host's requests page has a "Past (n)" chip: `PastBookings.kt` decides
  what is past (ended, cancelled, refused; replaced bookings left out), `PastBookingsList.kt` shows it by month with filters. The host's house
  rules show on the place's page (`HouseRulesLine`) only when the host set them (`PremisesRules.setByHost`).
