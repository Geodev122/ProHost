# Abuse report to Zappie Host — DRAFT, NOT SENT (Georges reviews first)

- **To:** abuse@zappiehost.com, the abuse contact in RIPE's registry (ZAPP-RIPE, "Zappie Host – RIPE Admin").
  - The address is in RIPE block WEYRO-NET (185.121.179.0/24), maintained by WEYRO-MNT and ZAPPIE-MNT, announced by AS214716 WEYRO LTD.
- **Subject:** Abuse report: stolen cloud credentials used from 185.121.179.67 (2 Nov 2026, 05:21 UTC)
- **Before sending:** fill in the two [brackets] at the end. Evidence and how it was gathered: `docs/drafts/abuse-evidence-2026-11.md`
  (private; do not attach it).

---

Hello Zappie Host Abuse Team,

I am reporting unauthorised access to our Google Cloud project from an address on your network: **185.121.179.67** (RIPE block
WEYRO-NET 185.121.179.0/24, AS214716).

**What happened**

Someone obtained, without our permission, a service-account key (a credential file) belonging to our Google Cloud project. On
**2 November 2026**, this address used that stolen key to call Google Cloud's Service Usage API, which turned on the paid Vertex AI
(Google AI) service in our project. The request was made twice.

The same stolen key was used between 29 October and 6 November 2026, from other providers' servers, to try to:
- impersonate our service accounts;
- read our stored secrets;
- call Google's Gemini AI models at our expense.

Those attempts were denied. The call from your network fits that same campaign: it switched the AI service on so that it could be
billed to us.

We disabled the stolen key on **7 November 2026 at 10:37 UTC**. Our logs show no use of it since then. This address made no other
calls to our project between 1 October and 13 December 2026.

**When (UTC):** 2 calls, 2026-11-02 05:21:38 and 05:21:40. User agent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36
(KHTML, like Gecko) Chrome/140.0 Safari/537.36". That is a browser string on an automated API call, which suggests a script or a proxy.

**Log excerpt** (Google Cloud Audit Logs: the time Google received each call, its source IP, user agent, the API method, and whether
Google allowed or denied it)

| Time (UTC) | Source IP | User agent | Google Cloud API call | Result |
|---|---|---|---|---|
| 2026-11-02 05:21:38 | 185.121.179.67 | Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36 | Service Usage: turn on the Vertex AI API | Allowed |
| 2026-11-02 05:21:40 | 185.121.179.67 | Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36 | Service Usage: turn on the Vertex AI API | Allowed |

**What we ask**
1. Please investigate the customer or machine using 185.121.179.67 at that time, and stop this activity. It may be a compromised
   server, VPN or proxy.
2. Please preserve your records for this address and time (customer account, connection and payment records). Law enforcement may
   request them.
3. Please let us know what action you took, and any ticket or reference number.

We can provide the full log entries on request, if your process needs them.

Regards,
[Your name], ProHost
[Contact email for replies]
