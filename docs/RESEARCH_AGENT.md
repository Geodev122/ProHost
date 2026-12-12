# Prospect research agent

A backend agent that searches public social media and the web every day for people and businesses **in Lebanon** with a
clinic, therapy room or professional room to rent (or a space they could rent by the hour), and gives each a fit
score. It records them in the **ProHost Premium Leads** sheet (tab `Leads`, the sheet behind the ProHost Premium
Management page) and emails the day's list every evening. It replaces the claude.ai "Lead Engine" artifact and its
Claude Code routines, which could not open web pages from their sandbox.

Code: `functions/src/research/`. Jobs run in Cloud Functions (europe-west1), on the Asia/Beirut clock.

It **never contacts anyone**. It reads official APIs, search results and the public pages a business publishes. It
never logs in anywhere and never guesses or builds an email address. People send outreach by hand from the
Premium Management page.

## Segments

Who we look for. These were analysed from pro-host.tech, the Play listing and the app's categories, and decided
with the owner in Dec 2026. Target segments get 85 % of the daily budget; low-priority segments get 15 %. The
sheet's Segment dropdown is coarse, so the fine segment opens the Notes cell (`[Private clinic] Instagram @x · …`).

| # | Segment | Priority | Sheet "Segment" |
|---|---|---|---|
| 1 | Private clinics (doctors and dentists renting by day or shift) | target | Clinics and Medical Centers |
| 2 | Polyclinics and medical centers | target | Clinics and Medical Centers |
| 3 | Independent practitioners with their own room | target | Clinics and Medical Centers |
| 4 | Therapy, rehab and wellness centers | target | Clinics and Medical Centers |
| 5 | Beauty and aesthetic centers | target | Clinics and Medical Centers |
| 6 | Coworking spaces and business centers | target | Coworking and Business Centers |
| 7 | Companies and office owners with a spare office or room | target | Other |
| 8 | Hotels with meeting rooms | target | Hospitality Companies |
| 9 | Event venues and banquet halls | target | Hospitality Companies |
| 10 | Training centers, institutes, schools | target | Training Centers and Studios |
| 11 | Yoga, pilates, dance and fitness studios | low | Training Centers and Studios |
| 12 | Creative studios (photo, video, podcast, music) | low | Training Centers and Studios |
| 13 | Real-estate agencies posting clinics or offices | low | Real Estate Agencies |
| 14 | Individual landlords (office or clinic for rent) | target | Property Managers |
| 15 | Re-renters sharing a clinic or office they rent | target | Other |
| 16 | NGOs, cultural and community centers, halls | low | Other |

Each segment's signal pack lives in `signals.ts`: identity words, offer words, hashtags, Facebook Pages queries and
web query templates, in English, Arabic, Franco-Arabic and French. `classify.test.ts` holds the caption cases.
Override a segment with `researchsetup segment.11=target|low|off`.

## Sources ("skills")

| Source | File | Needs | Gives |
|---|---|---|---|
| Instagram Business Discovery | `metaFb.ts` | System User token (no App Review) | Name, bio, website and the last 12 captions of a professional account, by username |
| Instagram hashtag search | `metaFb.ts` | App Review: Instagram Public Content Access | Recent and top posts per hashtag (4 a day, at most 28 unique tags in any 7 days; Meta's limit is 30) |
| Facebook Pages search | `metaFb.ts` | App Review: Page Public Metadata Access | Page name, link, phone, emails, website, address, category, about |
| Web search | `webSearch.ts` | Anthropic API key | Claude Haiku with the web search tool (Lebanon location) reads results only; every handle, page and site it returns must appear in a real result (`sanitizeHits`) |
| Website contacts | `siteContacts.ts` | nothing | Homepage plus up to 2 contact pages: mailto, plain emails, tel and wa.me links. Respects robots.txt, 8 s timeout, 300 KB, public addresses only (SSRF guard) |
| LinkedIn (later) | `plan.ts` | `researchsetup linkedin=on` | Only web-search results that point to linkedin.com company pages. LinkedIn is never fetched |

Usernames for Business Discovery come from @mentions in captions, from instagram.com links in search results, and
from `seeds=`. Hashtag and Pages search stay on `auto` until `researchprobe` proves they work, i.e. after Meta
approves the App Review.

## Brain

- `extract.ts`: Lebanese phone numbers in E.164, including Arabic-Indic digits, +961/00961/961 prefixes, mobile and
  landline rules, wa.me links, `03/123456`, and skipping dates. Also emails (including `[at]` obfuscation), @mentions,
  URLs, Instagram and Facebook handles, and link-in-bio pages.
- `gazetteer.ts`: Lebanese areas in English, French and Arabic. It gives the most specific place ("Beirut (Hamra)"),
  plus foreign-country signals.
- `classify.ts`: rule-based, no AI. It decides intent (offering, owner, seeking or irrelevant), segment, Lebanon,
  freshness (offers count for 120 days) and fit:
  - **High**: a current offer, in Lebanon, with a phone or email.
  - **Medium**: an offer in Lebanon that we can reach, or an owner in Lebanon with a direct contact (not segment 13).
  - **Low**: everything else that matches. Low prospects go into the digest only, never the sheet.
- `judge.ts`: only unclear items go to Claude Haiku, in batches of 20, with JSON-schema output and a cached prompt
  (60 items a day at most).
- `plan.ts`: each morning's plan picks queries per segment and city. It uses an epsilon-greedy rotation on yield
  (new sheet-worthy prospects per call): 20 % of picks explore, a query that found nothing in 5 tries is retired,
  and no query repeats within 3 days. Feedback from the sheet adjusts segment weights between 0.5 and 2: Status
  Replied, Code sent or Premium count up; Declined or Bounced count down; at least 3 answers are needed.
- `strategist.ts`: on Sundays, one Haiku call proposes up to 3 hashtags and 3 queries from the week's High-fit finds.
  They are validated, and each list keeps at most 20 learned terms.
- `budget.ts`: daily caps in `app_config/research.caps`. Defaults: `webSearches` 20, `judgeItems` 60, `hashtags` 4,
  `discovery` 150, `pageSearches` 60, `siteFetches` 200, `dollars` 0.5. Paid calls stop at the dollar cap. Expect
  about $0.30–0.45 a day, well under the owner's $15/month.

## Jobs (Asia/Beirut)

| Function | When | Does |
|---|---|---|
| `researchPlan` | 05:30 | Builds the day's plan in `research_runs/{day}` and applies retention |
| `researchWork` | hourly 06:00–14:00, 540 s each | Runs the next tasks, then follow-ups (Business Discovery, website contacts), judges, dedupes and writes the sheet |
| `researchDigest` | 19:00 | Emails the day's prospects: a High/Medium table, Low candidates, demand seen, counts per source, budget and health |
| `onResearchRequest` | on `research_requests/{id}` | Maintenance requests: `probe`, `run`, `plan`, `digest` |

Dedupe keys are the Instagram username, Facebook page, website domain, phone, email and a long name. They are
checked against `research_prospects` and the sheet's own Prospect, Email, Phone, Website and Source link columns,
so rows the old engine wrote are not added twice. Anyone unsubscribed in `mailing_list` has their email dropped.

### The sheet row (columns A–O)

Each row fills these columns:

- ID: left empty; the Premium Management page assigns it.
- Prospect, Segment (dropdown value), Country = Lebanon, City, Fit, Status = New, Contact.
- Title: left empty.
- Email, Phone, Website, and Source link (the Instagram or Facebook profile, or the page).
- Notes: `[Label] Instagram @x · "excerpt" (date) · post URL`.
- Source: `ProHost Research Agent · <source>`.

Cells starting with `= + - @` are neutralised.

**Dry-run** (the default mode) writes nothing to the sheet. Sheet-worthy rows stay `pending` and are written on the
first live run, so the dry-run days are not lost.

## Data (all server-only; `firestore.rules` deny clients; rules test "prospect research agent collections")

| Collection | What | Retention |
|---|---|---|
| `app_config/research` | `enabled`, `mode`, `sheetId`, `sheetTab`, `digestTo`, `model`, `caps`, `segments`, `sources`, `seeds`, `probe` | — |
| `app_config/research_secrets` | `metaToken`, `igUserId`, `pageId`, `anthropicKey` (falls back to the Instagram agent's key) | — |
| `research_prospects/{id}` | Every prospect, its `keys`, fit, contacts as published, and `sheet` (pending / written / low / skipped) | 180 days unless written |
| `research_runs/{day}` | Plan, task status, `used` (meters and USD), `counts`, demand seen, errors, lock | 120 days |
| `research_queue/{id}` | Follow-ups: `disc_<username>`, `site_<url>` | 45 days |
| `research_seen/{id}` | Media, pages and result URLs already read | 130 days |
| `research_stats/main` | Query yields, hashtag window, segment weights, learned terms | — |
| `research_requests/{id}` | Maintenance ↔ function requests | deleted by the caller |

## Maintenance tasks

| Task | Code |
|---|---|
| `researchsetup` | Stores the GitHub secrets `META_SYSTEM_USER_TOKEN` and `ANTHROPIC_API_KEY`, and resolves the Page and Instagram account (prefers @prohost.app). Options: `on`/`off`, `live`/`dry`, `to=a@x,b@y`, `sheet=ID`, `seeds=u1,u2`, `cap.<meter>=N`, `segment.<n>=target\|low\|off`, `hashtags\|pages=auto\|on\|off`, `web\|sites\|discovery\|linkedin=on\|off` |
| `researchprobe` | Checks which sources work now (Business Discovery, hashtags, Pages search, web search, sheet header and edit access) and saves the result |
| `researchrun` | One run now. Dry by default; add `live` to write the sheet, and a number of minutes (1–8) |
| `researchstats` | Read-only: today's run and the last 7 days, spend, prospects by sheet status, best queries, learned terms |
| `researchdigest` | Sends the digest now: `YYYY-MM-DD`, and `to=` to send it to one address |

Workflow logs carry counts only: rows are summarised as fit, segment, city, phone yes/no, email yes/no and source
host. Names and contacts appear only in the digest email and the sheet.

## Setup (owner)

1. In Meta Business Settings › Users › System users, add a system user (Admin). Assign it the ProHost Facebook Page,
   the @prohost.app Instagram account and the app. Generate a token that never expires, with `instagram_basic`,
   `instagram_manage_insights`, `pages_show_list`, `pages_read_engagement` and `business_management`. Save it as the
   GitHub secret **`META_SYSTEM_USER_TOKEN`**, never in chat or code.
2. Share the ProHost Premium Leads sheet as **Editor** with the functions runtime account
   `run-triggers@prohost-f766f.iam.gserviceaccount.com` (the research functions run as `run-triggers`: `runAs("triggers")`, `scripts/gcp-remediation/services.map`, `docs/GCP_IAM.md`).
3. Run Maintenance `researchsetup` with code `on`, then `researchprobe`, then `researchrun`. Check the digest in
   both inboxes. To set the recipients, run `researchsetup` with code `to=admin@pro-host.tech,<owner>`; otherwise
   the digest goes to admin@pro-host.tech plus every ADMIN account's email.
4. After three good dry-run digests, run `researchsetup` with code `live`.
5. Submit Meta App Review for **Instagram Public Content Access** and **Page Public Metadata Access** (texts below).
   Once approved, run `researchprobe` and the `auto` sources switch on by themselves.

### App Review texts

**Instagram Public Content Access**: "ProHost (pro-host.tech) is a marketplace where clinics, therapy centers and
business centers in Lebanon rent rooms by the hour, shift or day. Our server searches a small rotating set of
hashtags (about 4 a day, for example #clinicforrent, #عيادة_للايجار, #coworkingbeirut) and reads public posts in
which businesses advertise rooms for rent. Our team reviews these businesses in an internal sheet and may invite them
to list on ProHost. We store only the public post link, the caption excerpt and the contact details the business
published in it. We do not message anyone automatically, show the content publicly or build profiles of people."

**Page Public Metadata Access**: "ProHost searches public Facebook Pages by category and city (for example
'polyclinic Jounieh', 'coworking Beirut', 'hotel Batroun') to find businesses in Lebanon that have rooms they could
rent through ProHost. We read the Page's name, link, category, address and the public contact fields (phone, email,
website) so that our team can review the business and invite it to list. We make about 60 searches a day, store only
these public fields, never contact anyone automatically and never display the data publicly."

Screencast for both: Maintenance `researchprobe` → `researchrun` → the digest email → the row in the internal sheet.

## Troubleshooting

- **"Meta: no System User token stored"**: set the GitHub secret, then rerun `researchsetup`.
- **Business Discovery `permission`**: the token lacks `instagram_basic`, `pages_read_engagement` or
  `instagram_manage_insights`, or the Page/Instagram account isn't assigned to the system user.
- **"Sheet: READ-ONLY"** or a 403: share the sheet with the functions account (step 2).
- **"header CHANGED"**: someone moved columns in `Leads`. Restore A–O (`EXPECTED_HEADER` in `sheetWriter.ts`) before
  going live.
- **Nothing written in live mode**: run `researchstats`. Prospects may be `low` (no contact) or `skipped` (already
  in the sheet).
- **Spend**: `researchstats` shows USD per day. Lower `cap.webSearches` or `cap.dollars` if needed.
