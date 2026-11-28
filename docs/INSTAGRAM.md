# Instagram automation (@prohost.app)

Our own ManyChat-style engine: replies to comments, story replies / mentions and DMs on @prohost.app.
Code: `functions/src/instagram/`. Control room: the "IG Control Room" artifact (edits a Google Sheet; see below).

## Flow
Meta webhook → `pro-host.tech/ig-webhook` (`igWebhook`, hosting rewrite) → signature check (`X-Hub-Signature-256`, app secret)
→ `parseWebhook` → `decide` (pure engine) → Instagram API with Instagram login (`graph.instagram.com/v23.0`) → `ig_events` log.

* Comment → public reply under the comment and/or a **private reply** (DM tied to the comment id; one per comment, within 7 days).
* Story reply / story mention / DM → DM to the sender (24 h messaging window; only people who wrote first).
* Rules: trigger (`comment`, `story_reply`, `story_mention`, `dm_keyword`, `dm_welcome`, `dm_default`), keywords (word / contains,
  case + accent insensitive), optional post id, reply variants (random pick), DM text, link button, quick replies, cooldown, tags, priority.
* Guards (`engine.ts`): STOP words opt the person out for good, "agent/human/help me" pauses automation for them 24 h, per-rule cooldown,
  hourly cap, active hours, circuit breaker (5 API errors in an hour pauses sending and emails admin).

## Data (all server-only, rules + rules test)
`app_config/instagram` (secrets, mode, kill switch, `sheetId`, engine `settings`), `ig_rules`, `ig_events`, `ig_contacts`, `ig_stats`.
Secrets come only from GitHub secrets `IG_APP_SECRET`, `IG_ACCESS_TOKEN`, `IG_VERIFY_TOKEN` via Maintenance task `igsetup`. Never paste them in chat or code.

## Control-room sheet ("ProHost IG Automations")
Tabs `Rules` (artifact → backend), `Status` (`mode`, `kill_switch`, engine settings in rows 2-39 written by the artifact; `health_*` rows from row 40 by the backend),
`Log`, `Contacts` (backend → artifact). `igSheetSync` mirrors it every minute; bad rule rows are skipped and listed in `health_rule_errors`.
Share the sheet (Editor) with the functions' runtime service account. Mode stays `dry-run` (logs what it *would* send) until Status `mode` = `live`.

### Office-sourcing story (1.0.46)
Story art `public/social/story_list_your_office(_ar).jpg`, posted from the Instagram app with a link sticker to
`https://pro-host.tech/list-your-office?utm_source=instagram&utm_medium=story&utm_campaign=office_sourcing` (add `&lang=ar`
for the Arabic story). Rules `office-dm` (dm_keyword), `office-story` (story_reply) and `office-comment` (comment, under the
office-sourcing post "Comment office") answer OFFICE / مكتب by asking "shall I register you here for the free month?", with the form
as a button. They carry the tag `consent-asked`: `webhook.ts` seeds that question into `ig_threads` (consentAsked), so the
person's answer goes to the AI agent, a "yes" counts as consent and the agent's intake (mode F in `aiAgent.ts`) collects name,
email, WhatsApp, profession and city, one per message. The lead (`ig_leads/<ig id>`, kind `office_owner`) is recorded by
`onOfficeLeadSaved` exactly like a form lead: contact book, Leads tab (whatsapp, source, tags, profession, city), admin push +
email, a DM to @geo_elnajjat (Meta's 24 h window only) and WhatsApp once set up at pro-host.tech/admin › WhatsApp alerts
(Status row `health_whatsapp_alerts` shows on/off; the token is never put in this sheet).

## Go-live checklist
1. Meta app "ProHost-IG" → Instagram → webhooks: callback `https://pro-host.tech/ig-webhook`, verify token = `IG_VERIFY_TOKEN`, fields `comments`, `messages`, `messaging_postbacks`.
2. Maintenance `igsetup` (code = Sheet id), then `igsmoke`.
3. Test from a tester account in dry-run; check the Live log. Then set mode `live` for one rule. Turn off ManyChat's automations on @prohost.app first (double replies).
4. Public (non-tester) accounts need Meta App Review (Advanced Access for `instagram_business_manage_messages` / `_manage_comments`).
5. Tokens last 60 days; `igTokenRefresh` renews weekly and emails admin when it fails or < 14 days remain.

## AI DM agent (Claude)
`functions/src/instagram/aiAgent.ts` (prompt, reply schema, conversation state), `aiRuntime.ts` (thread memory, caps, leads), `aiLlm.ts`
(official Anthropic SDK; request layout and cost estimate), `aiSpend.ts` (daily caps, usage per route), `aiKnowledge.ts` (site facts + feature
value, owner answers) and the generated `aiRelease.generated.ts` (current version + latest public "What's new", produced from `docs/release` by
`scripts/website/gen-agent-release.js` on every functions build; internal-test notes are skipped).
* Two modes per turn: a direct question gets one full answer with the right button; a vague opener starts a 2-3 exchange discovery (what brings them, their
  profession/space, the gap) before connecting ProHost to that need.
* Name/email are saved to `ig_leads` (sheet tab `Leads`, admin email) ONLY after the person said yes to a consent question asked in an earlier turn
  (`advance()` in aiAgent.ts, unit-tested). A "no" is final. Threads (`ig_threads`) keep the person's whole history (see "Memory" below).
* Settings (sheet Status): `ai_enabled`, `ai_provider`, `ai_model` (DMs, default `claude-haiku-5-5`), `ai_model_comment` (blank = same),
  `ai_model_knowledge` (knowledge drafting, default `claude-sonnet-5-5`), `ai_effort` (`low` default · medium · high), `ai_cache_ttl` (`5m` default · 1h),
  `ai_daily_usd_cap` (default 2), `ai_daily_cap`, `ai_per_person_per_hour`. Unanswered questions go to the sheet `Learn` tab; answers written in
  `Knowledge` override the built-in facts. `learn_suggest = request` drafts answers for the open Learn questions from the knowledge only (Learn
  column G, `learnSuggest.ts`); the owner approves them in the console.
* Maintenance: `aitest` (scripted conversations, nothing sent): replies, quality checks (AI disclosure, links, language, 1-3 messages), tokens, cache use
  and an estimated $ per reply, next to the live average of the last 14 days. Code `[model] [effort]`.

### Cost and token use (audit 28 Nov 2026)
* No sampling parameters (current models reject `temperature`: every call used to be sent twice). Effort per route (`ai_effort`, low by default:
  thinking is billed as output). The reply is a JSON schema (structured outputs): no more "unusable answer → full re-call"; a second call happens only
  when an answer was cut off (`max_tokens`) or the model has no structured outputs, and its tokens are counted.
* Request layout: `system` = locked prompt + KNOWLEDGE (cache point 1) + LIVE block (offers, listings overview; cache point 2), then the person's history
  with a cache point on their new message, then the per-person context as a mid-conversation `system` message. The next message of the same person
  re-reads the whole prefix from the cache; history texts are cut exactly like the stored turns (`TURN_MAX`) so the prefix matches byte for byte.
  The listing-search turn's first answer is one short line; the second call re-reads the same cached prefix plus the results.
* Owner answers travel inside the cached knowledge while they fit in 12,000 characters; beyond that only the 8 most related to each message are sent
  (`rankOwnerAnswers`, model-free).
* `memory` is returned only when the turn taught something new ("" keeps the previous summary).
* Spend: one call reserved per reply in a transaction against `ai_daily_cap` and `ai_daily_usd_cap`; `ig_stats/ai_YYYYMMDD` keeps totals, estimated USD,
  and the split per route (dm, search, comment, knowledge) and model; sheet rows `health_ai_tokens_today`, `health_ai_cost_today` (≈ $ of the cap, % of
  input from the cache).
* The comment poller calls Instagram every minute while people comment and every 5 minutes after 30 quiet minutes (`pollDue`).


## Conversation flow

1. **Replies always reach the agent.** An unpublished Meta app gets webhooks only for accounts with an app role, so `igDmPoll`
   (`dmPoller.ts`, every minute) reads our latest conversations through the Conversations API and runs each person's new
   messages through the same `handleEvent` as webhook DMs (`ig_events/m_<id>` dedupes both; several quick messages are
   answered once; nothing is sent when the team already answered by hand). Health: `ig_stats/dm_poll`, sheet row
   `health_dm_poll`, Maintenance `igsmoke` (also probes the Conversations API: a 403 means the token lacks
   `instagram_business_manage_messages`).
2. **Live conversations win over keyword rules.** Within 24 h of an agent message (`aiMemory.inConversation`) the person's DM
   goes to the agent; only a message that IS an opt-out word ("stop") or clearly asks for a person ("human", "agent", "real
   person") interrupts. If the agent can't answer (off, capped, provider down) the keyword rules answer as before. A comment
   answered by a keyword rule's private reply also opens the thread, so the agent knows what was said.
3. **Memory.** `ig_threads/{igsid}` keeps the last 40 turns for good (the model sees the last 16, with "[2 days later]"
   markers), a rolling `memory` summary written by the model every turn (who they are, city, need, budget, what we sent,
   promises), the space `search` so far and the listing ids already `sent`. Only the flow state (what the last message waited
   for) goes stale after 48 h. A person we have no turns for gets their earlier Instagram messages imported (team, ManyChat).
   Comment replies are appended, never overwrite; a commenter Instagram did not identify (`u:<username>`) is relinked on
   their first DM. Returning after a day the agent welcomes them back and continues from the memory.
4. **Listing finder.** `aiListings.ts` reads every public listing (`isPublicListing`): rooms, place, lowest price per unit
   (`listings/listingPrices.ts`, mirror of the app's `lowestPriceFor`), views / inquiries / saves / accepted bookings — never
   owner contacts. A short catalogue overview is in every turn. In FIND A SPACE mode the agent asks one question at a time
   (kind, city, hour/shift/day/month, people, budget/equipment) and returns `search` + `searchReady`; the server runs the pure
   `searchListings` and calls the model again with `LISTING RESULTS`; it presents 1-3 and the server adds up to 3 "View …"
   buttons to `https://pro-host.tech/listing/{id}?room={sub}&utm_source=instagram…` (only ids from the results). No match:
   said honestly, logged to `ig_learn`. The listing page hands Android visitors (Instagram's in-app browser included) to the
   app with an intent link (`appHandoffScript` in `shareLanding.ts`); app 1.0.45 opens the listing on that room, fetching it
   when it is outside the loaded Explore page and keeping the link through sign-in.
5. **How-to questions.** Answered directly; the account lookup ("the email you registered with, or no if you're new") is asked
   only when the answer depends on their own account. An email reply is the permission for one read-only lookup.
6. **Silence.** One nudge 3 h after our last question, about what they were looking for ("still looking for a clinic room in
   Jounieh?"), never twice, only inside Meta's 24 h window; no goodbye message. "thanks / bye" ends the chat politely;
   a bare "ok / sure / cool" is an answer, not a goodbye. A broken model answer sends the polite fallback and alerts the owner
   once a day; it never pauses the person.
7. Check any change with Maintenance `aitest` (comment-continues, office finder against the live catalogue, returning person
   with memory; nothing is sent).


## Comments (intent agent + poller)

- Keyword rules still win. A comment no rule matches goes to the comment agent: positive -> public thanks (+ one opening DM per day), question -> "see your DMs" + the answer as the private reply, negative -> not answered, not liked, flagged (event status `flagged`, email to admin), neutral/spam -> logged only.
- Instagram has no API to like a comment; the public thank-you is the visible acknowledgement.
- `igCommentPoll` fetches new comments of the latest 5 posts every minute and runs them through the same pipeline; it catches comments the webhook did not deliver (an unpublished Meta app only delivers events for accounts with an app role). Check it with Maintenance `igsmoke` ("comment poller") or the sheet row `health_comment_poll`.
- Status keys: `ai_comments` (default on), `ai_comment_dm` (default on). `igtest` sends synthetic positive / question / negative / neutral comments in dry-run.


## Multi-brand and platforms

One backend serves any number of brands; each brand has Instagram and/or WhatsApp Business accounts. ProHost is brand `prohost` and keeps its
original collections (`ig_*`, `app_config/instagram*`) and sheet tab names; every other brand lives in `ig_brands/{brandId}` (profile, platforms,
sub-collections events/contacts/threads/leads/learn/rules/stats, `private/secrets`, `private/knowledge`). All server-only (rules + rules tests).

Add a brand (IG Control Room › + New brand): the console appends a row to the sheet's `Brands` tab; within a minute `igSheetSync` creates
`ig_brands/{id}` (dry-run, AI off) and the brand's prefixed tabs. Then, per platform (Platforms tab/page):
- **Instagram**: Professional account added as tester on the Meta app (or its own app); paste the access token (the server asks Meta whose account
  it is, fills the account id, subscribes the account), the app secret and a verify token you choose. Callback URL `https://pro-host.tech/ig-webhook`
  (shared; the verify token tells brands apart, `entry.id` routes events, the brand's own app secret must have signed them).
- **WhatsApp Business**: phone number id + WABA id on the Platforms tab, permanent token, app secret, verify token. Callback
  `https://pro-host.tech/wa-webhook` (`waWebhook`; routed by `metadata.phone_number_id`). People are keyed `wa:<number>`; free-form replies only
  inside 24 h of their last message (`sendWhatsAppTemplate` exists for approved templates; nothing sends one automatically yet).
- **Secrets** typed in the Secrets tab are validated, stored in `ig_brands/{id}/private/secrets` (ProHost Instagram keeps its flat
  `app_config/instagram`) and blanked in the sheet (`registrySync.ts`).
- **Profile / Buttons / Playbooks / Sources** tabs define who the brand is. The prompt is `buildSystemPrompt(brand)`: a locked core (AI disclosure,
  grounding, consent, output format — `aiAgent.ts corePrompt`, guarded by tests) + the brand's playbooks + persona. ProHost-only data providers (Play
  offers, listings finder, account lookup, release notes) are `integrations`, on for ProHost only.
- **Build knowledge** (Status `build_knowledge = request`): `knowledgeBuilder.ts` reads the Sources (public https pages, public GitHub files, Drive
  docs/PDFs shared with the service account, pasted text), the brand's AI drafts sections into `KnowledgeDraft`; rows set to `approved` become the
  live knowledge base. Nothing unreviewed reaches the agent.
- Rules have a `platform` column (all / instagram / whatsapp).


## LinkedIn (Company Page, added 28 Nov 2026)
Code: `linkedin.ts` (client, signing, OAuth), `linkedinFunctions.ts` (`liCommentPoll`, `liWebhook` at `/li-webhook`, `liOauth` at
`/li-oauth/start|callback`), `tokenRefresh.ts` (`liTokenCheck`, Mon + Thu), platform list `platforms.ts`. Tests: `linkedin.test.ts`.
* What it does: reads comments under the ProHost Page's latest 5 posts (every minute while active, every 5 minutes when quiet; a signed
  webhook push wakes it at once) and runs them through the same rules + comment agent as Instagram. LinkedIn has no private reply, so a
  question gets a short PUBLIC answer (professional tone, links written in the text); positive comments get a thank-you; negative ones
  are not answered and are flagged to the owner; interest in listing a space / partnering sends the owner an alert with the post link
  ("LinkedIn: interested commenter"). No lead is stored from a comment: people register through pro-host.tech/list-your-office (consent).
* Rules: the `platform` column accepts `linkedin`. Steps LinkedIn cannot deliver (Instagram private replies, DMs) are dropped from rules
  marked `all`; the public comment reply still goes (`supportsStep`).
* Publishing: Maintenance `lipublish` (dry run lists items; code = item id publishes once, `ig_stats/li_published`), same images and captions
  as Instagram (`linkedin` caption field when present, else the Instagram caption with at most 3 hashtags); Stories are skipped.
* DMs: prepared, OFF. LinkedIn's member Messages API is for approved partners only. Inbound messaging would route to the DM agent;
  outbound uses the `LinkedInMessaging` transport, which refuses until `platforms.linkedin.dmEnabled` is set AND a real transport is
  written for the access LinkedIn grants. Silence nudges skip LinkedIn people.
* Data (server-only, existing rules): `ig_brands/{id}.platforms.linkedin` (organizationId, clientId, enabled, dmEnabled, connectedAt),
  `ig_brands/{id}/private/secrets.linkedin` (clientSecret, accessToken, tokenExpiresAt, refreshToken, refreshExpiresAt),
  `ig_brands/{id}.linkedinConnect` (one-time connect code, 30 min), `stats/li_comment_poll`, `stats/errors_linkedin` (own circuit breaker),
  people `li:<member id>` in the usual threads/contacts. ProHost uses `ig_brands/prohost` for these like its WhatsApp settings.
* Sheet: Platforms row `prohost | linkedin | <organization id> | <client id> | … | enabled`; Secrets `linkedin client_secret` (and optionally
  a pasted `access_token`); Status `li_connect` = the console's one-time code; health rows `health_linkedin_token`, `health_linkedin_poll`,
  `health_linkedin_dm`.

### Setting LinkedIn up (owner, once)
1. Be an admin of the ProHost Company Page on LinkedIn.
2. developer.linkedin.com → Create app: name "ProHost Agent", LinkedIn Page = ProHost (the Page admin approves the link), logo.
3. App › Products → request **Community Management API** (LinkedIn reviews it; business verification can be asked).
4. App › Auth → add the redirect URL `https://pro-host.tech/li-oauth/callback`; copy the Client ID and Client Secret.
5. App › Webhooks (once the product is approved) → endpoint `https://pro-host.tech/li-webhook` (LinkedIn checks it with a challenge
   the function answers), subscribe to the Page's social-action notifications.
6. Control Room › Platforms › LinkedIn: organization id (the number in the Page admin URL `linkedin.com/company/<id>/admin`), Client ID,
   Client Secret, switch on → **Connect LinkedIn** → sign in as the Page admin. The status line shows "connected" within a minute.
7. Stays in Practice mode like everything else until Status `mode` is live.
Exact API fields (webhook payload, signature header) follow LinkedIn's docs as of Nov 2026; the poller is the source of truth, so a
payload change in LinkedIn's webhook only slows replies to the next minute.
