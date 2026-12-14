# Abuse report to RackNerd — DRAFT, NOT SENT (Georges reviews first)

- **To:** reportabuse@racknerd.com. This is RackNerd's abuse contact in ARIN's registry (RAD128-ARIN, "RackNerd Abuse Department",
  phone +1-888-881-6373), the registrant of both address blocks (RackNerd LLC, RL-872).
- **Subject:** Abuse report: stolen cloud credentials used from 23.95.170.108 and 198.23.132.121 (29 Oct – 6 Nov 2026 UTC)
- **Before sending:** fill in the two [brackets] at the end. Send from the address you want their answer on. Evidence and how it was
  gathered: `docs/drafts/abuse-evidence-2026-11.md` (private; do not attach it).

---

Hello RackNerd Abuse Team,

I am reporting unauthorised access to our Google Cloud project from two servers on your network:

- **23.95.170.108** (block 23.95.170.0/24, CC-23-95-170-0-24, reverse DNS 23-95-170-108-host.colocrossing.com)
- **198.23.132.121** (block 198.23.132.96/27, CC-198-23-132-96-27, reverse DNS 198-23-132-121-host.colocrossing.com)

**What happened**

Someone obtained, without our permission, a service-account key (a credential file) belonging to our Google Cloud project. Using it, the
servers above made automated calls to Google Cloud APIs against our project. The calls tried to:
- turn on paid Google AI services (Vertex AI, Firebase AI Logic) and the API Keys service;
- list our service accounts and impersonate them, by creating access tokens for them;
- list our stored secrets and read their values;
- call Google's Gemini AI models at our expense.

Our security controls denied every attempt to impersonate an account and to read a secret value. Google's own policy checks blocked
the AI model calls.

We disabled the stolen key on **7 November 2026 at 10:37 UTC**. Our logs show no use of it since then. These two addresses made no other
calls to our project between 1 October and 13 December 2026.

**When (all times UTC)**
- 23.95.170.108: 15 calls, first 2026-10-29 08:15:53, last 2026-11-05 08:55:40.
  - User agents: python-requests/2.31.0 (29 Oct) and python-httpx/0.28.1 (5 Nov).
- 198.23.132.121: 25 calls, first 2026-11-06 13:07:04, last 2026-11-06 13:12:16.
  - User agents: python-httpx/0.26.0, then Python-urllib/3.12.

The same tooling and the same stolen credential were used from both addresses a week apart. This suggests one customer, or one
compromised machine, behind both.

**Log excerpt** (Google Cloud Audit Logs: the time Google received each call, its source IP, user agent, the API method, and whether
Google allowed or denied it)

| Time (UTC) | Source IP | User agent | Google Cloud API call | Result |
|---|---|---|---|---|
| 2026-10-29 08:15:53 | 23.95.170.108 | python-requests/2.31.0 | Service Usage: turn on the API Keys API | Allowed |
| 2026-10-29 08:15:54 | 23.95.170.108 | python-requests/2.31.0 | Service Usage: turn on the Firebase AI Logic (Vertex AI in Firebase) API | Allowed |
| 2026-10-29 08:15:55 | 23.95.170.108 | python-requests/2.31.0 | Service Usage: turn on the API Keys API | Allowed |
| 2026-10-29 08:15:56 | 23.95.170.108 | python-requests/2.31.0 | Service Usage: turn on the Firebase AI Logic (Vertex AI in Firebase) API | Allowed |
| 2026-11-05 08:51:34 | 23.95.170.108 | python-httpx/0.28.1 | IAM: list service accounts | Allowed |
| 2026-11-05 08:51:35 | 23.95.170.108 | python-httpx/0.28.1 | IAM Credentials: create an access token for a service account (impersonation) | Denied (no permission) |
| 2026-11-05 08:51:36 | 23.95.170.108 | python-httpx/0.28.1 | IAM Credentials: create an access token for a service account (impersonation) | Denied (no permission) |
| 2026-11-05 08:51:36 | 23.95.170.108 | python-httpx/0.28.1 | IAM Credentials: create an access token for a service account (impersonation) | Denied (no permission) |
| 2026-11-05 08:52:38 | 23.95.170.108 | python-httpx/0.28.1 | Secret Manager: list secret names | Allowed |
| 2026-11-05 08:55:39 | 23.95.170.108 | python-httpx/0.28.1 | Resource Manager: read the access policy | Allowed |
| 2026-11-05 08:55:39 | 23.95.170.108 | python-httpx/0.28.1 | Secret Manager: list secret names | Allowed |
| 2026-11-05 08:55:39 | 23.95.170.108 | python-httpx/0.28.1 | IAM: list service accounts | Allowed |
| 2026-11-05 08:55:40 | 23.95.170.108 | python-httpx/0.28.1 | Secret Manager: read a secret value | Denied (no permission) |
| 2026-11-05 08:55:40 | 23.95.170.108 | python-httpx/0.28.1 | Secret Manager: read a secret value | Denied (no permission) |
| 2026-11-05 08:55:40 | 23.95.170.108 | python-httpx/0.28.1 | Secret Manager: read a secret value | Denied (no permission) |
| 2026-11-06 13:07:04 | 198.23.132.121 | python-httpx/0.26.0 | Resource Manager: read project details | Allowed |
| 2026-11-06 13:07:05 | 198.23.132.121 | python-httpx/0.26.0 | IAM: list service accounts | Allowed |
| 2026-11-06 13:07:05 | 198.23.132.121 | python-httpx/0.26.0 | Service Usage: turn on the Vertex AI API | Allowed |
| 2026-11-06 13:07:07 | 198.23.132.121 | python-httpx/0.26.0 | Service Usage: turn on the Vertex AI API | Allowed |
| 2026-11-06 13:07:11 | 198.23.132.121 | python-httpx/0.26.0 | IAM Credentials: create an access token for a service account (impersonation) | Denied (no permission) |
| 2026-11-06 13:07:11 | 198.23.132.121 | python-httpx/0.26.0 | IAM Credentials: create an access token for a service account (impersonation) | Denied (no permission) |
| 2026-11-06 13:07:12 | 198.23.132.121 | python-httpx/0.26.0 | IAM Credentials: create an access token for a service account (impersonation) | Denied (no permission) |
| 2026-11-06 13:07:12 | 198.23.132.121 | python-httpx/0.26.0 | IAM Credentials: create an access token for a service account (impersonation) | Denied (no permission) |
| 2026-11-06 13:09:43 | 198.23.132.121 | python-httpx/0.26.0 | Vertex AI: Gemini model call (GenerateContent) | Denied (blocked by Google policy) |
| 2026-11-06 13:10:50 | 198.23.132.121 | python-httpx/0.26.0 | IAM: list service accounts | Allowed |
| 2026-11-06 13:10:51 | 198.23.132.121 | python-httpx/0.26.0 | IAM Credentials: create an access token for a service account (impersonation) | Denied (no permission) |
| 2026-11-06 13:10:52 | 198.23.132.121 | python-httpx/0.26.0 | IAM Credentials: create an access token for a service account (impersonation) | Denied (no permission) |
| 2026-11-06 13:10:53 | 198.23.132.121 | python-httpx/0.26.0 | IAM Credentials: create an access token for a service account (impersonation) | Denied (no permission) |
| 2026-11-06 13:10:55 | 198.23.132.121 | python-httpx/0.26.0 | IAM Credentials: create an access token for a service account (impersonation) | Denied (no permission) |
| 2026-11-06 13:12:08 | 198.23.132.121 | Python-urllib/3.12 | Vertex AI: Gemini model call (GenerateContent) | Denied (blocked by Google policy) |
| 2026-11-06 13:12:08 | 198.23.132.121 | Python-urllib/3.12 | Service Usage: turn on the Vertex AI API | Allowed |
| 2026-11-06 13:12:14 | 198.23.132.121 | Python-urllib/3.12 | Vertex AI: Gemini model call (GenerateContent) | Denied (blocked by Google policy) |
| 2026-11-06 13:12:14 | 198.23.132.121 | Python-urllib/3.12 | Resource Manager: read project details | Allowed |
| 2026-11-06 13:12:15 | 198.23.132.121 | Python-urllib/3.12 | IAM: list service accounts | Allowed |
| 2026-11-06 13:12:15 | 198.23.132.121 | Python-urllib/3.12 | IAM Credentials: create an access token for a service account (impersonation) | Denied (no permission) |
| 2026-11-06 13:12:15 | 198.23.132.121 | Python-urllib/3.12 | IAM Credentials: create an access token for a service account (impersonation) | Denied (no permission) |
| 2026-11-06 13:12:15 | 198.23.132.121 | Python-urllib/3.12 | IAM Credentials: create an access token for a service account (impersonation) | Denied (no permission) |
| 2026-11-06 13:12:16 | 198.23.132.121 | Python-urllib/3.12 | IAM Credentials: create an access token for a service account (impersonation) | Denied (no permission) |
| 2026-11-06 13:12:16 | 198.23.132.121 | Python-urllib/3.12 | IAM Credentials: create an access token for a service account (impersonation) | Denied (no permission) |
| 2026-11-06 13:12:16 | 198.23.132.121 | Python-urllib/3.12 | IAM Credentials: create an access token for a service account (impersonation) | Denied (no permission) |

**What we ask**
1. Please investigate the customer(s) or machine(s) using these addresses at those times, and stop this activity. It may be a
   compromised server.
2. Please preserve your records for these addresses and times (customer account, connection and payment records). Law enforcement may
   request them.
3. Please let us know what action you took, and any ticket or reference number.

We can provide the full log entries on request, if your process needs them.

Regards,
[Your name], ProHost
[Contact email for replies]
