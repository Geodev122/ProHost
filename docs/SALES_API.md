# ProHost sales API (Part B of the sales agent platform)

The app side of the sales agent platform. Part A, the console, is built by Lead Engine (social-agent-999). Spec: "ProHost sales agent
platform: developer spec". Code: `functions/src/sales/`. Config: server-only `app_config/sales_adapter`, set with Maintenance
`salesadapter`.

Status, 14 Dec 2026: **step 1 is built.** It covers B1 `lookupUser`, B2 `getStatus` and the verified payments ledger for both stores.
- The push to the console (B6) is off until step 3.
- B3 (invites), B4 (drafts) and B5 (tagging) come in step 2.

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
- **Logging:** every call goes to server-only `sales_api_log`, with op, agent_id, lead_id, as_admin, the account codes touched, the
  outcome and the time. A Cloud Logging line `sales_api_call` carries the same fields, with no names or contacts.
- **`user_id` is the account code people see in the app (`U-XXXXXX`, Profile).** ProHost's internal ids never leave ProHost.
- **What it can never do:** publish, delete, change a price, touch an existing listing, or read an account that is not linked to an
  agent. B1 shows the few masked fields needed to link one.

## Ops (version 1)
| Op | Args | Result |
|---|---|---|
| `version` | none | `{version: 1, ops: [...]}` |
| `lookupUser` (B1) | `user_id` | `{user_id, exists: false}`, or `{user_id, exists: true, display_name, phone_hint: "•••456", email_hint: "r***@example.com", already_tagged}`. At most 120 lookups per agent per hour. `already_tagged` is a yes/no and never names the agent. |
| `getStatus` (B2) | `user_ids` (≤ 100) | `{users: [...]}` in the order asked; details below. |

### `getStatus`, per user
- **Not linked to this agent** (unknown, unlinked, or another agent's without `as_admin`): `{user_id, status: "not_linked"}`. Nothing
  else is returned, and it never says whether the code exists.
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
- **Step 3 (B6 push):** each linked user's events go through `sales_outbox` to the console's `pushUrl`. The fields are event_id,
  user_id, store, type, amount, currency, plan and date (UTC).
  - Each push is a POST with a Google ID token minted by ProHost's runtime account, with audience `pushAudience`.
  - It is retried every 15 minutes until a 2xx; after 3 days of failures the admin is alerted.
  - Linking a user sends this month's events.
  - The console should de-duplicate by `event_id`.

## Config (`app_config/sales_adapter`, server-only)
The fields are `audience` (the function's URL), `callers` (the console's runtime account), `pushUrl` and `pushAudience`.

Maintenance `salesadapter`:
- empty code: show the state (masked);
- `audience apply`;
- `caller <service-account email> apply`;
- `push <https URL> apply`.

Without `apply`, each form is a dry run. The values are run parameters and never committed.

## Server-only collections (rules deny every client, admins included; `tests/rules`)
| Collection | Holds |
|---|---|
| `sales_api_log` | the call log |
| `sales_attributions/{uid}` | `agentId`, `leadId`, `userCode`, `via`, `at`. One agent per account. |
| `sales_payments/{eventId}` | the ledger |
| `sales_invites`, `sales_outbox` | step 2 and step 3 |
| `sales_rate` | per-agent lookup counters |

## Decisions (owner, 14 Dec 2026)
- A phone invite is a WhatsApp join link that is valid 24 h. It creates no account: the lead signs up with email, Google or Apple. There
  is no SMS and no phone sign-in.
- Agent drafts may carry the agent's suggested prices, in new drafts only. The API never touches an existing listing or its prices.
- The host approves a draft by publishing it in the app, which needs Premium.
