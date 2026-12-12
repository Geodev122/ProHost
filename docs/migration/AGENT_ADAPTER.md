# AI agent adapter contract (draft)

The agent project owns channels (Meta/WhatsApp), brands, conversation state, the LLM, the sheet console and the knowledge builder. Each served app implements a small versioned adapter over HTTPS with OIDC ID tokens (audience per app, service-account allow-list). The agent never reads an app's database directly.

| Capability | Request → response | Replaces today (ProHost) |
|---|---|---|
| searchListings | criteria, exclude, limit → matches (id, title, place, room, price, reasons, ready URL) + overview | `aiListings.ts`, `listingPrices.ts`, `legacyPricing.ts`, `attendeePricing.ts`, `listingLocation.ts` |
| accountInsight | email → coarse facts (consent stays in the agent) | `aiAccountInsight.ts` |
| offers | → formatted text + asOf | `aiOffers.ts`, `readPlayCatalog` |
| leadSink | lead (kind, contact, consent, tags, source) → id, idempotent on email or WhatsApp | `officeLeadSync.ts`, `recordOfficeLead`, contact book |
| adminNotify | severity, title, body → channels | `sendPushToAdmins`, `sendEmail`, `sendAdminWhatsApp` |
| knowledge | → text, version | `aiKnowledge.ts`, `aiRelease.generated.ts`, `gen-agent-release.js` |
| health | → versions/status | `igsmoke` additions |

Migration order: (1) replace `officeLeads.ts → instagram/config+graph` import; (2) in-process `AppAdapter` interface with a ProHost implementation; (3) move hard-coded ProHost strings into `BrandProfile`; (4) leads for every brand; (5) shared contract tests and a contract-level read-only guard; (6) new repo + Google project, HTTPS adapter, one reversible webhook cutover.

## HTTPS adapter (plan G1, 30 Nov 2026)
ProHost function `agentAdapter` (`functions/src/adapter/agentAdapter.ts`, runs as `run-ig`, which has Play, Firestore and FCM access).
POST `{ op, args }` with `Authorization: Bearer <Google ID token>`; the token's audience must be the function URL and its email one of
`app_config/agent_adapter.callers` (server-only; written by Maintenance `agentbootstrap`). Ops: `version`, `readOffers`, `loadListings`,
`lookupInsight {email}`, `sendAdminMail {to, subject, html, headers}` (only to `mailTo`, default admin@pro-host.tech), `recordLead {lead}`
(today's `recordOfficeLead` without the Instagram DM; returns `alert` so the agent DMs the owner), `health` (WhatsApp-alerts line),
`knowledge` (release-notes text). Website leads: `websiteOfficeLead` hands the lead to the agent's `leadIntake` once
`app_config/agent_adapter.leadIntakeUrl` is set (at the switch), else queues `ig_leads` here as before.
Which copy runs: `app_config/instagram_runtime.active` (ProHost: missing = active; social-agent: bootstrap writes false). A paused copy
answers webhook POSTs with 503 (Meta/LinkedIn retry) and its schedules do nothing. Tasks: `agentquiet`, `agentbootstrap`, `agentcopy`,
`agentcutover status|pause|resume|rollback`, `agentcleanup` (`scripts/maintenance/agentmove.js`).

## G4 (10 Dec 2026): agent code removed from ProHost
- Removed: `functions/src/instagram/**` (incl. `boundary.test.ts`, `readOnlyAccess.test.ts`), `adapter/prohostAdapter.ts`,
  `adapter/contract.test.ts`, the `onOfficeLeadSaved` trigger, `tools/control-room/`, the `firebase.json` rewrites to the agent
  functions, Maintenance `igsetup` / `igsmoke` / `igtest` / `aitest` / `lipublish` and `agentmove.js` (after `agentcleanup`).
- Kept: `agentAdapter` with its shapes in `adapter/types.ts` (must match the agent's `httpAdapter.ts`) and the release text in
  `adapter/releaseKnowledge.generated.ts` (written by `scripts/website/gen-agent-release.js`). New op `studioToken`: the agent, the
  only one that renews @prohost.app's Instagram token, hands each renewed token to ProHost for the content studio.
- Website leads: forwarded to the agent's `leadIntakeUrl`; if that fails, `websiteOfficeLead` records the lead directly.

