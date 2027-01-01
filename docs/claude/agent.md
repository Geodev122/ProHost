# AI agent (Instagram, WhatsApp, LinkedIn)

**Moved (10 Dec 2026, G4).** The social agent runs in its own repo and Google project: **Geodev122/social-agent**, **social-agent-999**
(switch 1 Dec 2026; its own CLAUDE.md, docs/AGENT_RULES.md and skills). Its code, functions, Maintenance tasks and the Control Room copy
were removed from ProHost on 10 Dec, and ProHost's CI account lost its temporary access to the new project. What stays in ProHost:
- `functions/src/adapter/agentAdapter.ts` (runs as `run-ig`): the agent's only way into ProHost over HTTPS (Google ID token, caller
  allow-list in `app_config/agent_adapter`). Ops: `readOffers`, `loadListings`, `lookupInsight`, `sendAdminMail`, `recordLead`, `health`,
  `knowledge` (release notes from `adapter/releaseKnowledge.generated.ts` + `agentContent`), `studioToken` (10 Dec: the agent hands its
  renewed Instagram token to ProHost's `app_config/instagram` for the content studio; the agent is the only one that renews it),
  `suppressed` (13 Dec, adapter version 2: of up to 200 addresses the prospect research agent found, the ones `mailing_list` marks
  unsubscribed; nothing else about the address book). `sendAdminMail` writes only to `agent_adapter.mailTo` (admin@ when empty), set
  with Maintenance `adaptermail add|remove <email>` (the research digest goes to these). Shapes in `adapter/types.ts` must match the
  agent's `httpAdapter.ts`.
- `websiteOfficeLead`: hands each website lead to the agent's `leadIntakeUrl`; if that fails, records it here directly.
- The content studio's `igmedia`, `iginsights`, `igpublish` (ProHost Maintenance, ProHost's copy of the Instagram token).

The agent's hard rules, kept verbatim from CLAUDE.md (they now apply in the social-agent repo):

- The agent writes only `ig_*` and its `app_config/instagram*` docs (`readOnlyAccess.test.ts`); new code never reads ProHost collections
  directly (adapter contract).
- It says it is ProHost's automated AI assistant and never poses as a person. Offers/prices come only from `liveOffersText`.
- Model calls only through `@anthropic-ai/sdk` in `aiLlm.ts`; never a Vertex or Gemini text provider. Never branch "instagram else
  whatsapp": use `platforms.ts`.

History below: how the agent worked while it lived in ProHost (paths no longer exist here). The CLAUDE.md index row then read:

| AI agent (Instagram, WhatsApp, LinkedIn) | `docs/claude/agent.md` | `functions/src/instagram/`, `tools/control-room/`, `marketing/` |

- What ProHost has published (5 Dec 2026): the adapter's `knowledge` op returns the release notes plus `contentKnowledge(...)` from the
  server-only doc `app_config/agent_content` (`functions/src/adapter/agentContent.ts`, cached 5 min), which only Maintenance `contentfeed`
  writes (fed by the content desk when the owner marks a post live). The agent never reads that doc directly (adapter contract); offers and
  prices still come only from the live offers. Content management (the owner's LinkedIn/Instagram pages) is separate from the agent.

<!-- Moved verbatim from CLAUDE.md on 29 Nov 2026 (tracker H1). CLAUDE.md keeps the hard rules and points here. -->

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
  Form leads are labelled by their UTM source (`formChannel`): `utm_source=linkedin` → badge "LINKEDIN LEAD", alert "LinkedIn form",
  extra tag `linkedin` (`officeLeadTags`); none or `instagram` keeps "Instagram story"; any other source reads "Website". Source codes
  (`insta_story`, `insta_story_form`) stay as they are. The LinkedIn Page button links here with `utm_campaign=li_page` (14 Dec 2026).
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
- LinkedIn, 13 Dec 2026: the Community Management API was granted at the Development tier (the Developer Portal shows "Request
  upgrade (Development tier)"; LinkedIn sent no email, so check the portal, not Gmail). Development tier: 100 calls per member and
  500 per app a day (reset at midnight UTC), no BATCH_GET, no push notifications for social actions (`liWebhook` stays quiet);
  request the Standard tier within 12 months (form + screen recording) or LinkedIn removes access. The social agent's poller now
  keeps a budget (social-agent 0db6d84: 3 posts, 4 calls every 90 minutes, at most 70 a day; `platforms.linkedin.tier`). The
  `lipublish` token question below was settled by the 10 Dec move: it runs in the social agent and reads the token "Connect
  LinkedIn" saves. Lesson: a per-minute poller written for Instagram's limits would have spent LinkedIn's daily 100 in 20 minutes;
  read an API tier's limits before connecting anything that polls it.
- LinkedIn connected, 13 Dec 2026 (owner pressed Connect LinkedIn; checked read-only with the social agent's Maintenance `licheck`):
  token active 59 days with a refresh token, 3 of 3 scopes, the ProHost organization saved (the account administers 3 Pages), switched
  on. Two faults found and fixed in the social agent (f923cb0): LinkedIn answered **426 "Requested version 20251101 is not active"**
  to every call, because the pinned `LinkedIn-Version` 202511 had been retired (now 202607; LinkedIn retires a version ~12 months after
  release; the agent emails the owner on Mondays from 10 months), and the console's Channels card kept the state it loaded before
  Connect (Connect finishes in another tab; the card now re-reads for 5 minutes). Also fixed after checking LinkedIn's docs: post text
  is "little text" (escape `\ | { } @ [ ] ( ) < > # * _ ~`, hashtags `{hashtag|\#|word}`), replies POST under the parent comment URN,
  finder calls send `X-RestLi-Method: FINDER`. Lesson: a pinned API version expires like a token; check and warn ahead of it.
- LinkedIn comments, 13 Dec 2026: once P1 was live, every comment read answered "403 Not enough permissions to access:
  partnerApiSocialActions.GET_ALL". Comments and reactions need `r_organization_social_feed` / `w_organization_social_feed` (LinkedIn's
  June 2023 migration); the older `r_/w_organization_social` cover posts only. Lesson: an end-to-end check of comments needs a post to
  exist; run `licheck` again after the first post. Video posts: Videos API parts in LinkedIn's byte ranges, ETags in order, the cover
  as `thumbnailUploadUrl` (same aspect ratio).
- LinkedIn audit (5 Dec 2026, J3 pending): posting AS the Company Page from our own app needs the Community Management API
  (`w_organization_social`); the Page profile (tagline, About, logo, cover, button) is edited by hand in the Page admin and needs
  no API. After approval an app starts in the Development tier: 500 calls per app and 100 per member per 24 h (LinkedIn,
  "Increasing Access"), so the LinkedIn comment poller must slow to about hourly over 3 posts until the Standard tier.
  `lipublish` (Maintenance) reads the token from ProHost's `ig_brands/prohost`, but since 1 Dec "Connect LinkedIn" lives in
  the social-agent console (its own project): decide where LinkedIn publishing runs before the approval lands. Until then,
  posts go out by hand (native scheduling up to 3 months ahead); publishing still needs the owner's OK per item.
  Owner, 5 Dec: never use Orshot. The native posting kit is `marketing/linkedin/` (artifact CwRooQ2drJBLTLhw44c29t);
  the Page location is Beirut, Lebanon (Page field only, never in captions); the founder post goes out only after the Page is complete;
  post13 (the AI assistant) waits for the approval. A scheduled task checks Gmail daily for LinkedIn's answer.
- No AI-presenter video: the Veo / Gemini-image avatar reel pipeline was removed (Oct 2026, Google Cloud Generative AI
  policy warning on prohost-f766f). Never bring back synthetic people, first-person testimonials by an AI character,
  or prompts that make generated media pass as real. Vertex AI is off (the DM agent runs on the Anthropic API; `aiplatform`, `cloudaicompanion`, `visionai` disabled via Maintenance `apis`). Never reintroduce a Vertex or Gemini text provider; the remaining Google use (Cloud Text-to-Speech) is listed in `docs/GEMINI_USE.md`; keep that file current.
- Content studio (3 Dec 2026, Instagram first: `marketing/studio/README.md`, step-by-step guide
  `marketing/studio/HOW_TO_USE.md`, skills `.claude/skills/content-studio` and the 8 it routes to: `claude-instagram`,
  `instagram-agent`, `instagram-script-writer`, `content-os`, `claude-motion`, `claude-motion-design`, `claude-remotion`,
  `remotion-motion-graphics`): every job gets `marketing/studio/projects/<date>-<slug>/` (brief, research, hooks,
  caption, script + `shots.json` or slides + carousel, scene or props); renders stay out of git (`out/`). Read the voice file first (`marketing/studio/voice/prohost.md` for ProHost:
  office/clinic wording, Lebanese Arabic, 9:16, no URLs, people, place names or prices in videos). Never deliver a
  render without its contact sheet read and its lint clean (`kit/render.js --lint`, `kit/contact.js`). Same media rules
  as above: no AI presenter or synthetic people, offers only from `offerClaims.ts`. Every Reel cover and carousel slide 1
  passes `kit/covertest.js` (profile grid 3:4, Reels tab, full screen with app chrome, home feed) before delivery.
  Instagram needs a signed-in app, so research uses web search, the user's screenshots and Maintenance `igmedia`; the
  studio makes files; publishing is Maintenance `igpublish` (posts, carousels, Reels with cover, Stories; dry run first,
  then only on the owner's explicit OK per item). Results: Maintenance `iginsights` (read-only, commits
  `marketing/live/insights.*`). Every still defaults to the grid look (`marketing/studio/kit/grid.css`). Full list of
  what the studio can do: `marketing/studio/CAPABILITIES.md`.


## Sales agent API (`salesAdapter`, 14 Dec 2026, §132)
- `functions/src/sales/salesAdapter.ts` (runs as `run-admin`): Part B of the sales agent platform, the console's (Lead Engine,
  social-agent-999) only way into ProHost. Contract: `docs/SALES_API.md`. Same caller check as `agentAdapter`, now shared in
  `lib/serviceCaller.ts` (Google ID token, audience + caller allow-list in server-only `app_config/sales_adapter`, set with Maintenance
  `salesadapter`; 503 until configured). Step 1 ops: `version`, `lookupUser` (B1), `getStatus` (B2). Step 2 adds tagAgent, invites and
  drafts; step 3 the payment push.
- Every op but `version` needs `agent_id` + `lead_id`; every call is logged (`sales_api_log` + a `sales_api_call` log line with ids,
  op, outcome and display codes only). `user_id` = the `U-` display code, never a UID.
- Never add an op that publishes, deletes, changes a price or edits an existing listing. `getStatus` answers `not_linked` for
  unknown, unlinked and other agents' accounts alike (no existence oracle); only `lookupUser` sees an unlinked account, masked
  (`•••123`, `a***@domain`) and rate-limited (120 per agent per hour). The view rules are pure (`sales/salesView.ts`) and tested.
- B6 (`sales/salesPush.ts`): only verified ledger rows (`sales_payments`) of linked accounts are pushed, never anything the app
  reports. Queue `sales_outbox` (create-if-absent per event id), POST with a run-triggers ID token, 15-minute retries, one admin
  alert after 3 days, give up after 14; linking an account sends this month's rows. Store test purchases only with `pushTest`. The
  console de-duplicates by `event_id`; keep each event's content stable (`pushBody` is the contract, tested).
- B6 status events (16 Dec 2026; `sales/salesStatusEvents.ts` rules, `sales/salesStatus.ts` triggers): invited (a `sales_invites`
  create), activated (`becameActive` on `user_profiles`), listing published (`becamePublished` on `workspace_listings`, sent after 5
  minutes and only if still live), plus what an account already is when `salesLinkBackfill` links it. Same queue; the entry holds
  the event (`kind: "status"`, `statusPushBody` is the contract). Event ids hash ProHost ids with the agent and lead: never put a UID
  or listing document id in an event. Payment bodies carry `kind: "payment"`.
- Agent codes (25 Dec 2026, built, not live; `sales/agentCodes.ts`): the server makes each agent's code (`ensureAgentCode`, admin
  only); `incentiveProgram` answers the app's card and opens pro-host.tech/refer with the account's details (the request itself lives in the sales console); `claimAgentCode` links the account to the code's owner, before the first subscription only, first code stays. The decisions
  are pure (`codeDecision`, `codeState`) and tested. Never let the app send an agent id, and never answer whose account it is.
