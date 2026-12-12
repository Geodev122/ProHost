# Script: Pro Host guide videos (10 Dec 2026)

The voice lines are the script of record in `scripts/marketing/ytg_en.json` (English, Achird) and
`scripts/marketing/ytg_ar.json` (Lebanese Arabic, Fadi). Line times: each voice folder's `report.json`. The page
`beats.js` holds the beat table: one beat per voice line, its screens, taps, zooms and outlines (positions read off
gridded copies of the renders; the Arabic layout mirrors the English one unless a beat gives both). `prep.py` blurs
every price, place name and phone number into copies of the screens (OCR in three passes, plus checked manual boxes)
and writes `data.js` (line times and captions). Captions are the voice lines, burned in (split at sentence ends).

## V1 · From sign-up to a live listing (EN 62 s, AR 64 s; the voice mostly decides)

| Line | Step | Screens (render names) | Tap / focus |
|---|---|---|---|
| 1 | title card | owner_hub on the hero phone | – |
| 2 | 1 Sign up | auth_welcome | Create an account |
| 3 | 1 | auth_providers_create | Continue with Google |
| 4 | 1 | registration_2 | the WhatsApp field, then Finish |
| 5 | 2 Become a Pro Host | profile | Become a Pro Host |
| 6 | 2 | premium_tiles | Yearly; "Price shown by the store" under the tiles (the price rows are blurred) |
| 7 | 2 | requirements_host | Add a photo, then the country and city fields |
| 8 | 2 | pro_host_welcome | Let's Go |
| 9 | 3 Create your listing | owner_hub_empty | the orange + |
| 10 | 3 | listing_wizard_1 → listing_wizard_2 | category, the name, the map pin |
| 11 | 3 | listing_wizard_2 | More details, Save draft, Next |
| 12 | 3 | listing_wizard_3_empty → listing_division_sheet | The whole place, In divisions, the division types |
| 13 | 3 | listing_wizard_3 | how it is rented, the price field, photos |
| 14 | 4 Publish | listing_wizard_3 → publish_success | Publish listing; the "published" message |
| 15 | end card | "Next: part 2" + store badges | – |

## V2 · Run your listing day to day (EN 69 s, AR 72 s)

| Line | Step | Screens | Tap / focus |
|---|---|---|---|
| 1 | title card | owner_hub on the hero phone | – |
| 2 | 1 Requests | notifications | the new request |
| 3 | 1 | drawer_host → renting_requests | Renting Requests |
| 4 | 1 | renting_requests → request_detail | the request card |
| 5 | 1 | request_detail → accept_booking | Accept; the optional space rules; Accept |
| 6 | 1 | reject_request → request_detail | the reason field; WhatsApp |
| 7 | 2 Availability | owner_hub | Manage |
| 8 | 2 | manage_listing | occupancy and yield |
| 9 | 2 | manage_listing (lower) | the week table and the month calendar |
| 10 | 3 Edit & price | manage_listing → listing_edit | the pencil |
| 11 | 3 | change_price (sheet over Manage) | Change price: tap the listing |
| 12 | 3 | change_price_slots → change_price_new → change_price_impact | tap the slot's Change, the new price field, the renter's Keep / Now / Next term (tap Next term) |
| 13 | 4 Tenancies | renting_progress | the tenancy, Mark as Paid, Remind Dues |
| 14 | 5 Revenue | owner_analytics → owner_analytics_yield | this month, pending, per listing |
| 15 | 5 | owner_analytics_yield (whole screen) | – |
| 16 | end card | "Download ProHost" + store badges | – |

## Rules kept
- No presenter, no synthetic people, no prices (every amount is blurred; the plan tiles say "Price shown by the
  store"), no URLs, no place names (the listing's city line, the drawer's market, the phone prefix and the sample
  country are blurred), no offer. The space is never called a room or a studio in our words.
- The voice and captions name the labels as the screens show them. Arabic: the tabs and top-bar titles stay English
  because the app shows them that way (logged in `docs/migration/DECISIONS.md`).
- The app's own text still says "room" and "studio" in places (the welcome screen, the division types, the default
  division name "Room"): the videos show the real app, and this is listed for the owner in `docs/migration/DECISIONS.md`.
