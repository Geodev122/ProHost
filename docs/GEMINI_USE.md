# Google generative AI use in prohost-f766f

Kept current for Google Cloud Trust & Safety (Generative AI Prohibited Use Policy warning, Oct 2026). Update it when a use changes.

| Use | Model | Trigger | Volume |
|---|---|---|---|
| Instagram/WhatsApp support assistant for our own accounts (`functions/src/instagram/`) | Claude (Anthropic API, `claude-haiku-5-5`) since 31 Oct 2026; before that Gemini Flash-Lite (`gemini-3.1-flash-lite`) via an AI Studio key | inbound DMs and comments, polled every minute | capped 300 replies/day, 12/person/hour, kill switch, dry-run until `live` |
| Narration for our own Story/posts | Cloud Text-to-Speech (`scripts/marketing/voiceover*.json`; the Gemini-TTS-on-Vertex path no longer works) | manual workflow | a few runs a month |

Not Google (for completeness): the Arabic narration of the Red December ad v2 (10 Dec 2026) is ElevenLabs (voice Fadi, via Creative Claw), because Cloud TTS has no Lebanese voice; one take, our own script, synthetic narrator over motion graphics, no person shown.

Access: Cloud Functions (europe-west1), GitHub Actions (US). Audience: Lebanon and the wider Middle East; English, Arabic, French, Spanish.

Removed (Oct 2026): the AI-presenter video pipeline (Veo, Gemini image keyframes, lip-sync). It was only used for internal tests; nothing was published.

Rules: the assistant always says it is an AI and never claims to be human; no fabricated testimonials or synthetic people; no bulk/cold outreach, scraping, fake reviews, or sexual/violent/deceptive content; opt-out and hand-off are honoured; contact details are saved only after consent.

History: until 31 Oct 2026 the live support assistant ran on Gemini (Status `ai_provider = gemini`). It now runs on Claude through Anthropic's API (key in the `ANTHROPIC_API_KEY` repo secret, workspace id in Status `ai_workspace_id`). The Gemini provider code was removed (`aiLlm.ts` is Anthropic-only). Text generation no longer touches Google Cloud.

Vertex AI (1 Nov 2026): the Vertex code path (Claude on Vertex, quota helpers, `aiprobe`/`aiquota` tasks) is removed and `aiplatform.googleapis.com`, `cloudaicompanion.googleapis.com` and `visionai.googleapis.com` are disabled with Maintenance `apis apply`. Music (Lyria) and empty-room photos (Imagen) no longer run; their workflows and scripts were deleted on 7 Nov 2026 (existing assets stay). Only Cloud Text-to-Speech (our own narration) remains as Google AI.

Not Google generative AI: the prospect research agent (moved to the social agent's project on 13 Dec 2026; `docs/RESEARCH_AGENT.md`) runs on Claude through
Anthropic's API (`claude-haiku-5-5`: web search, an intent judge for unclear posts, a weekly term strategist), never on Vertex AI or Gemini. It reads
official Meta APIs, search results and public business pages, contacts nobody, and only feeds an internal sheet our team reviews by hand.
