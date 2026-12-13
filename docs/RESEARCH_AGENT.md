# Prospect research agent — moved to the social agent

On 13 Dec 2026 (owner request: "make the Lead Engine run on the social agent project and use the Meta setup there") the prospect
research agent moved out of ProHost. Its code, docs and Maintenance tasks now live in the social agent:

- Repo **Geodev122/social-agent**: `functions/src/research/`, `docs/RESEARCH_AGENT.md` (segments, sources, brain, jobs, setup, App
  Review texts, troubleshooting), Maintenance `metatokens`, `researchsetup`, `researchprobe`, `researchrun`, `researchstats`,
  `researchdigest`.
- It runs in Cloud Functions in **social-agent-999** as `run-agent@social-agent-999.iam.gserviceaccount.com`, only while the agent's
  runtime switch is on, and keeps the agent's boundary: it never reads ProHost's database.
- Meta: the agent console's write-only `research_token`, else the brand's WhatsApp System User token (never-expiring; hashtag search
  works with it). Model: the agent's Anthropic key. No GitHub secret in ProHost.

What ProHost still does for it:

| Piece | Where |
|---|---|
| Evening digest email | `agentAdapter` op `sendAdminMail`, only to `app_config/agent_adapter.mailTo` (Maintenance `adaptermail add <email>`; admin@pro-host.tech when empty) |
| Opt-outs | `agentAdapter` op `suppressed` (v2): which of up to 200 addresses unsubscribed in `mailing_list` |
| ProHost Premium Leads sheet | The agent writes the `Leads` tab; the sheet is shared as Editor with `run-agent@social-agent-999` |

Cleanup of ProHost's old copy (deployed 12 Dec, never switched on), done 13 Dec 2026: the deploy of the removal deleted the four
functions (`researchPlan`, `researchWork`, `researchDigest`, `onResearchRequest`; `fndelete` still lists them, for a dry check), and
`researchpurge` found nothing left (0 `research_*` docs, no `app_config/research` / `research_secrets`).
