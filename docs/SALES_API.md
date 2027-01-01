# ProHost sales API (Part B of the sales agent platform)

The app side of the sales agent platform. Part A, the console, is built by Lead Engine (social-agent-999). Spec: "ProHost sales agent
platform: developer spec". Code: `functions/src/sales/`. Config: server-only `app_config/sales_adapter`, set with Maintenance
`salesadapter`.

Status, 14 Dec 2026:
- **Live:** B1 `lookupUser`, B2 `getStatus` and the verified payments ledger for both stores (step 1, deployed 14 Dec ~18:10Z).
- **Live (step 2a, deployed 14 Dec):** B5 `tagAgent` / `retagAgent` and B3 email invites (`inviteAccount`, `resendInvite`, `getInvites`).
- **Live (step 2b, deployed 14 Dec):** B4 `createDraftListing`.
- **Live (step 2c, server deployed 14 Dec ~19:20Z):** B3 phone invites (a WhatsApp join link), the app's `claimJoinLink` and the
  `/join` page. The app side (the join link and the "Your ProHost agent prepared a listing for you · Review" card) ships in Android
  1.0.61 (released to Play production 14 Dec) and iOS 1.0.5; until people have it, the agent links them by User ID with
  `lookupUser` + `tagAgent`, and an agent draft is found in My Listings like any draft.
- **Step 3 (B6):** verified payment events pushed to the console (below). It sends once the console's push URL is set
  (Maintenance `salesadapter push <url> apply`); until then events wait in the queue.
- **Step 4 (live 16 Dec 2026, deploy run 49841028952):** status events on the same queue: invited, activated, listing published
  ("Status events" below). Payment bodies gain `"kind": "payment"`; nothing had been sent before (no push URL), so no console saw
  the old body. Switched on the same day: caller run-agent@social-agent-999 and audience = this function's run.app URL (Maintenance
  run 49843548052), push to the console's `salesEvents` (49843806186). The console's adapter URL must equal that audience.

## Calling it
- **Endpoint:** `POST https://<salesAdapter's Cloud Run URL>` (europe-west1). Maintenance `salesadapter` prints the host. Every call
  sends a JSON body `{ "op": "<name>", "args": { … } }`.
- **Auth:** `Authorization: Bearer <Google ID token>`.
  - The token's audience must be that same URL.
  - It must belong to the console's runtime service account, with a verified email on the `callers` list.
  - Mint it from the runtime account, for example from the metadata server or `GoogleAuth.getIdTokenClient(url)`. There is no key file
    on either side.
- **Answers:**
  - `200 {"ok": true, "result": …}`.
  - `4xx/5xx {"error": "<code>", "message"?: "…"}`.
  - `503 adapter_not_configured` until the audience and a caller are set.
  - `401` when the caller is refused (`no_token`, `caller_not_allowed`, `token_has_no_verified_email`).
  - `405` for anything but POST.
  - `429 rate_limited` on too many lookups.
- **Every op except `version` needs `agent_id` and `lead_id`.** These are opaque console ids of 1–80 characters from
  `A-Z a-z 0-9 . _ : -`.
  - `as_admin: true` marks a console admin's call. It reads any linked account, never an unlinked one.
- **Logging:** every call except `version` goes to server-only `sales_api_log`, with op, agent_id, lead_id, as_admin, the account
  codes touched, the outcome and the time. A Cloud Logging line `sales_api_call` carries the same fields for every call, with no
  names or contacts.
- **`user_id` is the account code people see in the app (`U-XXXXXX`, Profile).** ProHost's internal ids never leave ProHost.
- **What it can never do:** publish, delete, change a price, touch an existing listing, or read an account that is not linked to an
  agent. B1 shows the few masked fields needed to link one.

## Ops (version 1)
| Op | Args | Result |
|---|---|---|
| `version` | none | `{version: 1, ops: [...]}` |
| `lookupUser` (B1) | `user_id` | `{user_id, exists: false}`, or `{user_id, exists: true, display_name, name_hidden, phone_hint: "•••456", email_hint: "r***@example.com", already_tagged}`. At most 120 lookups per agent per hour. `already_tagged` is a yes/no and never names the agent. `display_name` comes only when the account used this agent's own code (or with `as_admin`); otherwise it is null and `name_hidden` is true. |
| `getStatus` (B2) | `user_ids` (≤ 100) | `{users: [...]}` in the order asked; details below. |
| `tagAgent` (B5, admin) | `user_id`, `as_admin: true` | Since 1 Jan 2027 `403 admin_only` without `as_admin`: an agent's people count only by the agent's own code or link. Links the account to the calling agent and lead: `{user_id, tagged: true, agent_id, lead_id, already, reassigned: false}`. The same agent again changes nothing (`already: true`, the first lead stays). Another agent's account: `409 conflict`, never naming them. Unknown code: `404 not_found`. |
| `retagAgent` (B5, admin) | `user_id`, `to_agent_id`, `to_lead_id`, `reason` (≤ 200), `as_admin: true` | Moves the account to another agent; the old link is kept in the account's history. `{…, reassigned: true}`. |
| `inviteAccount` (B3) | `name` (2–100) and exactly one of `email` / `phone` | Email: `{status: "already_exists"}` for an address that has any ProHost account (it is never touched; the person uses the agent's code or link), or `{status: "invited", user_id, invite_id, expires_at, mail_queued}`. The account is created without a password, linked to the agent at once, and the person gets a bilingual mail with a 24 h "Choose my password" button. Then they sign in to the app and register; their User ID stays the one returned here. At most 30 invites per agent per hour. Phone: `{status: "already_exists"}` for a WhatsApp number already on a profile, or `{status: "invited", user_id: null, invite_id, join_url, expires_at}`: no account is made; the agent sends `join_url` (`https://pro-host.tech/join/…`, 24 h) on WhatsApp themselves (ProHost sends nothing). The person installs the app, taps the link, and signs up with email, Google or Apple; once registered, the app claims the link and the account is linked to the agent (`getInvites` then shows its `user_id` and `joined`). An account that already has an agent stays with it. |
| `resendInvite` (B3) | `invite_id` | A new 24 h link (the old one stops working). Email: `{invite_id, user_id, expires_at, mail_queued}`; phone: `{invite_id, user_id: null, join_url, expires_at}` to send again. Only the agent's own invites (`404` otherwise), at most 3 per invite per day (`429`), never after the person registered (`409 already_joined`). |
| `createDraftListing` (B4) | `user_id`, `fields` (below), `photos` (optional) | A **new** listing in Draft for an account linked to this agent: `{user_id, listing_id: "L-XXXXXX", status: "DRAFT", photos: n}`. It never updates, publishes or prices an existing listing. Not linked: `404 not_linked`. Disabled or suspended account: `409 account_inactive`. Bad fields or photos: `400 bad_request` with the reason. At most 5 drafts per agent per account per day (`429`). |
| `getInvites` (B3) | none | `{invites: [{invite_id, user_id, channel, hint, lead_id, created_at, expires_at, status: sent|expired|joined, sends}]}`, newest first, at most 200 (an admin call: every agent's, with `agent_id`). |

### `getStatus`, per user
- **Not linked to this agent** (unknown, unlinked, or another agent's without `as_admin`): `{user_id, status: "not_linked"}`. Nothing
  else is returned, and it never says whether the code exists.
- An invited person who has not registered yet is linked and answers `status: "ok"` with `account_active: false` and
  `profile_complete: false`.
- **Linked:**
  - `status: "ok"`, `agent_id`, `lead_id`;
  - `account_active`: the account is not disabled or suspended, and the profile is complete. `profile_complete` and `suspended` are also
    returned on their own;
  - `listings: {draft, published, paused}`;
  - `paying`: a live Google Play or App Store subscription. A free admin grant is not paying;
  - `store`: `google_play` | `app_store` | null;
  - `plan: {tier: single|unlimited, interval: monthly|yearly, billing_status}`, or null;
  - `plan_expires_at` (ISO);
  - `payments_this_month`: the current calendar month in Beirut time. Each entry is
    `{event_id, type: purchase|renewal|refund, store, amount, currency, date, refunded, plan: {tier, interval}}`.
    - Read only from the verified ledger below; never from the app or a client.
    - Store test purchases are left out.
    - `amount` is null only while the store has not yet confirmed it.

### `createDraftListing` fields and photos
- **`fields`** (snake_case; any other key is refused with `400`, so a typo never passes silently):
  - `title` (3–80, required), `description` (≤ 2000), `street_address` (≤ 120), `district`, `city` (≤ 100 each), `country` (≤ 60),
    `floor` (≤ 40);
  - `lat` and `lng` together (a real map position; the draft is then pinned, otherwise the host drops the pin in the app);
  - `capacity` (1–500 people);
  - `opening_hour` / `closing_hour` as whole hours (`"08:00"` … `"24:00"`, closing after opening; defaults 08:00–20:00);
  - `operating_days`: some of `Mon Tue Wed Thu Fri Sat Sun` (default Mon–Sat);
  - `price`: `{amount, currency: "USD", rented_by: "month" | "day" | "hour" | "shift"}`. The amount becomes the app's own "one price
    for everything" for that way of renting (every open day, hour or shift; a month from the current month on), exactly as if the host
    had typed it. Without a price the draft is monthly with no price yet.
- **`photos`:** at most 8, each a base64 string (a `data:` prefix is fine) or `{data: "<base64>"}`, at most 5 MB each, JPEG, PNG or
  WebP (checked from the file's bytes). They are stored in the listing's own photo folder, as the app stores them.
  - Cloud Run takes at most 32 MB per request, and base64 is a third larger than the file, so keep all photos together under about
    23 MB. The host can add more in the app.
- **What the draft is:** the whole place rented as one (no divisions), owned by the account, `status: "DRAFT"`, not verified, and
  marked with who prepared it (`preparedByAgent`: agent_id, lead_id, time; server-only, the rules refuse it from every client).
- **The host's approval:** the host opens the draft in the app, edits anything, gets Premium if needed, and publishes. Publishing is
  the approval: the server's publish check then stamps `approvedByHostAt` once (also server-only). `getStatus` counts the listing
  under `published` from then on.

## Agent codes (`functions/src/sales/agentCodes.ts`; 25 Dec 2026: server and link page **live**, the app part waits for the next release)
Every agent has one personal code and link. The server makes the code when the console creates the agent; nobody types or picks one.
- **Code:** first name + digits (`MAYA27`), link `https://pro-host.tech/c/MAYA27`, stored in `sales_codes/{CODE}`.
- **Link:** opens the app (App Links / Universal Links) with the code filled in and locked. Without the app, the page
  `public/code.html` shows the code and the store buttons: Android gets it back through the Play install referrer; the iPhone page
  copies it and the app has a Paste button (Apple passes nothing through an install, so this step can't be guaranteed there).
  Inside Instagram, Facebook or TikTok such a link stays in their own browser and doesn't open the app, so the page's button "I have
  ProHost" does it: `prohost://c/{CODE}` on iPhone, `intent://c/{CODE}#Intent;scheme=prohost;…` on Android (Google Play with the
  code when the app isn't there). Every store button copies the code too, and Premium has Paste on both platforms, because an
  install started inside a social app may lose the referrer.
- **`claimAgentCode` (callable):** links the account to the code's agent (`sales_attributions/{uid}`, `via: "code"`, `code`,
  `source`). Rules: only before the first store subscription; one code per account, the first stays; the code's owner gets the
  account also when another agent had it (the old link goes to `previous`); at most 20 tries per account per hour. It answers
  `outcome` (`linked`, `already_linked`, `locked`, `not_new`, `invalid`) and what the Premium page shows. An account its agent
  linked by hand gets that agent's code by itself.
- **Discount:** only in the stores, on the plan that carries an offer; the code never holds a price or a percentage.
  - Google Play: offers tagged `promo` + `agent-code`, one per base plan, shared by all agents (Maintenance `agentoffers`:
    `<single|unlimited> <monthly %> <yearly %> [apply]`, `… off [apply]`). App versions before agent codes never show them.
  - App Store: Apple's introductory offer, on the one-listing plan (`asc_prepare.py` section `agentoffers`, percentages in
    `AGENT_OFFERS`). The app sends the server's signed answer with each purchase (`appleOfferEligibility`), so only accounts with a
    code get it. **App versions before agent codes don't, so create it only after the release with agent codes is live.**
- **Admin ops** (`as_admin: true`, no `lead_id` needed): `ensureAgentCode {name}` → `{code, url, label, active, created,
  created_at}` (again answers the same code). With `active: false` the code is made switched off: the console reserves it under a key
  (`agent_id` `N-XXXXXXXX`) when a contract is prepared, because the contract and the certificate carry it (`MOU-MAYA27`, `CERT-MAYA27`);
  with `reserved_by` (that key) it becomes the code of the account that opened. A reserved code that never gets an account stays off and
  is given to nobody else; `setAgentCode {active}` switches it for new people; `retagAgent` may leave
  `to_lead_id` out.
- **Pushed events:** a linked account's events carry `code` and `previous_agent_id`; payments carry `net_micros`, the store's own
  figure of what it pays out (Google Play; waits up to 26 h for it), `null` for the App Store, which states the price only.

## Requests to join (`functions/src/sales/incentiveProgram.ts`; 1 Jan 2027, on a branch, live nowhere)
One page takes every request to join the incentive program: **`https://pro-host.tech/refer`** (`public/refer.html`, `refer.js`, `refer.css`),
whether the person comes from the app's card, the website or a link in a post or an ad. It names no amount and promises no income. The
steps: short conditions (the app sheet's words) > a form with the five fields of the request's own table > a code proves the email > the
request opens with its own number (`PH-1001`), filled in > initials, pictures of the passport or the national ID, signature, electronic stamp > the owner accepts with one press > the
course > the account, code and link. The request, its text, its signing and its record live in the sales console (repo
Geodev122/social-agent, `docs/JOIN_REQUESTS.md`); the page calls the console's `salesJoin` and keeps nothing but the tab's own token.
- **Identity pictures:** the passport's photo page, or the ID's front and back, from the camera or a file. `public/idcheck.js` looks at each one on the
  phone itself (dark, blurred, a reflection, no writing, too small) and asks for a new one; after two refusals the person can send it as it is. It says
  nothing about whether the paper is real. Tried in a browser with made-up cards by the console's `scripts/join_shots.js`. Only the owner's console
  reads the pictures; the rest is in its `docs/JOIN_REQUESTS.md`.
- **Links for posts and ads:** the same address; tags (`?utm_source=instagram&utm_medium=ad`, or `?s=name`) show in the console's list.
  `?lang=ar|en` picks the language. Without tags the page names the app it was opened in, when it can tell.
- **`incentiveProgram {start?}` (callable):** answers `{open, status}` (`none`, `pending`, `accepted`, `declined`) for the app's card; with
  `start: true` also `url`: the page with a one-hour pass after `#app=`, so the form opens with the account's name, email, phone and city.
  A verified sign-in email needs no code there. The card shows only while
  `app_config/incentive_program.open` is `true` (none = closed; Maintenance `incentive`, `open apply` / `close apply`), so a release can go
  out with joining closed. Someone who already asked keeps seeing where their request stands.
- **Admin ops, no `lead_id`:** `joinPass {pass}` → `{name, email, email_verified, phone, city, lang, user_code}`; `joinStatus {email,
  user_code?, status, number}` → `{in_app}`, which moves the card of the account that pressed the button, or of the one whose verified
  sign-in is that email. ProHost stores no detail of the request: `incentive_requests/{uid}` holds the status and the number only.
- **Emails (`sendPaperMail`):** `join_code {code}`; `join_received` and `join_declined {number, url}`; `join_accepted {number, url, request_url}`
  (congratulations with the course's link); then `account`, which with `code` and `code_url` also brings the personal code and link.
  Codes have their own hourly limit (`JOIN_CODES_PER_HOUR`).
- The status is deleted with the account and is part of "Download my data".

## Agent papers (25 Dec 2026)
The console signs its agents' papers online (its `docs/AGENT_PAPERS.md`) and asks ProHost to send its emails, whose words are in
`functions/src/sales/paperMail.ts` (Arabic first, then English). Admin op, no `lead_id`: `sendPaperMail {kind, to, name, expires_at, …}`
→ `{queued}`; `number` (`MOU-MAYA27`) is printed in the emails about the contract. In the order a marketer gets them:
- `sign {url}`: the link to read and sign (`/papers#<token>`).
- `code {code}`: six figures, only when they give another email than the one written to.
- `course {url}`: they signed: the personal course link (`/course#<token>`).
- `account {url, password, certificate, certificate_name}`: they passed: the certificate (a PDF in base64) and the whole course
  (`COURSE_PDF`, one file on the console's site, fetched when the email is sent) are attached, with a temporary password that the console
  makes them change at the first sign-in. `url` is the console's `/sign-in`. Nothing is sent while the course's file is missing. The
  email's own document is deleted as soon as it was delivered or refused, so the password stays in no database.
- `copy {url}`: Georges has signed too, before or after they passed: the link to the contract signed by both (`/papers#<token>`).

A `url` that isn't the console's own page is `bad_request`. No email holds an ID number, an address, a phone or a figure from the papers.
At most 12 emails an address a day and 40 an hour in all (`rate_limited`); `mail_not_queued` when the email couldn't go.

## Verified payments ledger (`sales_payments`, both stores; the B6 source)
- **Writers:** only the server handlers, after the store has verified the event.
- **Google Play** (`playBillingRtdn`):
  - The subscription is read through the Play Developer API (subscriptionsv2).
  - The amount and refund state come from the Play **Orders API** `orders.get`: the exact total charged, its currency and its refunds.
  - Voided-purchase notifications are handled the same way.
- **App Store** (`appStoreNotifications`, `verifyAppleTransaction`): only Apple-signed transactions (JWS checked against Apple's
  root), with Apple's own `price` and `currency`.
- **Event ids** (unique and idempotent; written create-if-absent):

| Event | Id |
|---|---|
| Play payment | `gp:<orderId>` |
| Play full refund | `gp:<orderId>:refund` |
| Play partial refund | `gp:<orderId>:refund:<n>` |
| Play cancellation | `gp:<token key>:cancel:<ms>` |
| Apple payment | `as:<transactionId>` |
| Apple refund | `as:<transactionId>:refund` |
| Apple cancellation | `as:<originalTransactionId>:cancel:<ms>` |

- **Types:**
  - purchase: the first payment;
  - renewal;
  - cancellation: auto-renew turned off, amount 0;
  - refund.
- Free periods (REDDECEMBER, trials) are recorded with amount 0.

## B6: payment events pushed to the console (`functions/src/sales/salesPush.ts`)
- **What goes:** every row of the verified ledger above for an account linked to an agent, once. Nothing for unlinked accounts.
  Store test purchases (Play license testers, App Store sandbox) go only while `pushTest` is on (Maintenance `salesadapter pushtest
  on apply`, for an end-to-end check).
- **How:** one `POST <pushUrl>` per event, `Content-Type: application/json`, `Authorization: Bearer <Google ID token>`.
  - The token is minted by ProHost's runtime account `run-triggers@prohost-f766f.iam.gserviceaccount.com` (no key file), with
    audience `pushAudience` (by default the push URL itself). The console checks the signature, the audience and that email.
  - Any 2xx means received. Anything else, a timeout (20 s) or no answer is retried every 15 minutes. After 3 days of failures the
    admins get one alert (push + email); after 14 days the event is given up (Maintenance `salesadapter` shows the counts).
  - An event can arrive more than once (a retry after a lost answer), always with the same content: **de-duplicate by `event_id`.**
  - Events of one account are not guaranteed to arrive in order: order by `date`.
- **When:** at once when the store's notification is verified. A Play payment whose amount the Orders API has not given yet waits up
  to 24 h for it, then goes with `amount: null`. Linking an account (tagAgent, an email invite, a join link, an admin move) sends
  its events of this month (Asia/Beirut calendar month). A daily sweep of Play's voided purchases catches a refund whose
  notification was missed.
- **Body** (version 1):

```json
{
  "version": 1,
  "kind": "payment",
  "event_id": "gp:GPA.3301-2233-4455-66778",
  "user_id": "U-AB12CD",
  "agent_id": "agent-7",
  "lead_id": "lead-42",
  "store": "google_play",
  "type": "purchase",
  "amount": 4.49,
  "amount_micros": 4490000,
  "currency": "USD",
  "plan": "single",
  "interval": "monthly",
  "product_id": "package_single_mrr",
  "plan_id": "single-monthly",
  "date": "2026-12-14T19:00:00.000Z",
  "month": "2026-12",
  "test": false
}
```

| Field | Meaning |
|---|---|
| `kind` | `payment` (a status event says `status`; below) |
| `event_id` | unique and stable (table above) |
| `user_id` | the account code (`U-…`); ProHost's internal ids never leave ProHost |
| `agent_id`, `lead_id` | the link at the time the event was queued |
| `store` | `google_play` or `app_store` |
| `type` | `purchase` (first payment), `renewal`, `cancellation` (auto-renew turned off; amount 0), `refund` |
| `amount`, `amount_micros`, `currency` | what the store charged or refunded, in the buyer's currency, as a positive number (a refund's `type` says it is one); 0 for a free period (REDDECEMBER, trials); null only when the store gave no amount |
| `plan`, `interval` | `single` (1 listing) or `unlimited`; `monthly` or `yearly` |
| `product_id`, `plan_id` | the store's ids (Play base plan; App Store product) |
| `date`, `month` | when it happened (UTC) and its Asia/Beirut month |
| `test` | true only for store test purchases (sent only while `pushTest` is on) |

## Status events (`functions/src/sales/salesStatus.ts`, rules in `salesStatusEvents.ts`)
The same queue, URL, token, retries, alert and de-duplication as payment events. Each comes from ProHost's own server-side state,
never from what the app reports, and only for accounts linked to an agent (an invite is the agent's own).

| `status` | Sent when | `event_id` |
|---|---|---|
| `invited` | the console's invite (B3, email or phone) is created; a resend sends nothing new | `st:invited:<invite_id>` |
| `activated` | the linked account is registered (a name on the profile) and in good standing (not suspended, not disabled): when it becomes so, or at linking if it already is | `st:activated:<hash>` |
| `listing_published` | a listing of the linked account is live (ACTIVE) with its `L-` code: when it goes live, or at linking for each live listing (at most 50). It is sent 5 to 20 minutes later and only if it is still live then (publish validation can send it back to Draft); one that is not is dropped and goes again when it is published again | `st:listing:<hash>` |

- The hash is of ProHost's own ids with the agent and lead, so the id is stable (a retry or a second trigger is the same event) and
  an account moved to another agent or lead is reported to that one too. Neither a UID nor a listing's document id leaves ProHost.
- A status is reported once per lead: unsuspending an account, or pausing and re-publishing a listing that was already sent, sends
  nothing new. The console moves a lead forward only (invited < activated < listing published < paying).
- `paying` is not a status event: the console reads it from the payment events (planned rule, awaiting the owner's OK: the first
  verified payment above 0, not a store test).

```json
{
  "version": 1,
  "kind": "status",
  "event_id": "st:activated:3f9c0a1b2c3d4e5f6a7b",
  "status": "activated",
  "user_id": "U-AB12CD",
  "agent_id": "agent-7",
  "lead_id": "lead-42",
  "invite_id": null,
  "channel": null,
  "listing_id": null,
  "date": "2026-12-16T12:00:00.000Z"
}
```

| Field | Meaning |
|---|---|
| `status` | `invited`, `activated` or `listing_published` |
| `user_id` | the account code; null only for a phone invite (no account until the person signs up and opens the link) |
| `agent_id`, `lead_id` | the link at the time the event was queued (an invite's own) |
| `invite_id`, `channel` | for `invited`: the invite and `email` or `phone`; otherwise null |
| `listing_id` | for `listing_published`: the listing's `L-` code; otherwise null |
| `date` | when ProHost saw it (UTC); for what an account already was when it got linked, the time of the link |

## Config (`app_config/sales_adapter`, server-only)
The fields are `audience` (the function's URL), `callers` (the console's runtime account), `pushUrl`, `pushAudience`, `pushTest`
(store test purchases too, default off) and `alertTo` (B6 alerts, default admin@pro-host.tech).

Maintenance `salesadapter`:
- empty code: show the state (masked) and the B6 queue as counts (pending, failing with the last error codes, sent, given up);
- `audience apply`;
- `caller <service-account email> apply`;
- `push <https URL> apply`;
- `pushtest on|off apply`.

Without `apply`, each form is a dry run. The values are run parameters and never committed.

## Server-only collections (rules deny every client, admins included; `tests/rules`)
| Collection | Holds |
|---|---|
| `sales_api_log` | the call log |
| `sales_attributions/{uid}` | `agentId`, `leadId`, `userCode`, `via`, `at`; with a code also `code`, `source`, `previous[]`. One agent per account. |
| `sales_codes/{CODE}` | `code`, `agentId`, `label` (first name), `active`, `createdAt`, `updatedAt` |
| `incentive_requests/{uid}` | where the account's request to join the incentive program stands: `status`, `number`, `updatedAtMillis` |
| `incentive_passes/{hash}` | the one-hour pass behind the app's button: `uid`, `expiresAt` |
| `sales_payments/{eventId}` | the ledger |
| `sales_invites/{invite_id}` | `channel`, `uid`, `userCode`, `agentId`, `leadId`, `hint` (masked), `createdAt`, `expiresAt`, `sends[]`; a phone invite also `tokenHash` and, once claimed, `uid`, `userCode`, `joinedAt`. No name is stored. An email link's token is kept only as a hash in `auth_password_invites/{uid}` (category `sales_invite`). |
| `sales_outbox/{eventId}` | the B6 queue: `uid`, `agentId`, `leadId`, `userCode`, `state` (pending, sent, expired), `attempts`, `createdAt`, `nextAt`, `firstFailAt`, `lastStatus`, `lastError` (an HTTP status or error kind, never a body), `sentAt`, `alertedAt`, `leaseUntil`; a status event also `kind: "status"`, `status`, `at`, `inviteId`, `channel`, `listingId` (server-side only, never sent), `listingCode` (a payment entry has no `kind` and points at its ledger row) |
| `sales_rate/{agent}_{hour}` | per-agent hourly counters (`lookups`, `invites`) |

## Decisions (owner, 14 Dec 2026)
- A phone invite is a WhatsApp join link that is valid 24 h. It creates no account: the lead signs up with email, Google or Apple. There
  is no SMS and no phone sign-in.
- Agent drafts may carry the agent's suggested prices, in new drafts only. The API never touches an existing listing or its prices.
- The host approves a draft by publishing it in the app, which needs Premium.
