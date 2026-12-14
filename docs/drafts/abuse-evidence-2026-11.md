# Evidence: misuse of the stolen App Engine key, 29 Oct – 6 Nov 2026

**This repository is PUBLIC** (found 14 Dec 2026), so this file holds no secret values, no owner IP and no personal email. Do not attach
it to the provider reports.

Gathered 13 Dec 2026, read only, for the abuse reports in `docs/drafts/abuse-report-racknerd-DRAFT.md` and
`docs/drafts/abuse-report-zappie-DRAFT.md`. Nothing was sent or submitted. Background: `docs/INCIDENT_2026-11-appspot-key.md`.

**What is in the repo**
- **Raw log entries** (all 46, complete Cloud Audit Log JSON): `docs/incidents/evidence/audit-20261213-49157751870.jsonl`.
  - People's emails are masked and key ids are cut to their first 8 characters. Service-account names are kept.
  - Google keeps the Data Access entries in `_Default` for only 90 days, so they leave Cloud Logging around 27 Jan – 4 Feb 2027. This file
    keeps them.
  - The Admin Activity entries (EnableService, the disable) stay 400 days in `_Required`.
- **How it was gathered** (all Maintenance, read only):
  - `logerrors "range:2026-10-28:2026-11-08:e5b6952d"`: run 49155322495, 46 entries.
  - `logerrors "rangejson:…"`: run 49157751870, which committed the JSONL.
  - The same search by each IP over 1 Oct – 14 Dec, to catch any call not made with this key. Runs 49156479021, 49156629831 and
    49156762687 were all complete: 15, 2 and 25 entries, the same calls as below. **These IPs made no other call.**
  - The key over 7 Nov – 14 Dec: run 49156938227. Only our own disable and the alert-policy creation; **no use since it was disabled.**
  - `ipwhois`: run 49155783502 (registry RDAP, ARIN / RIPE).
- **The query**, to re-download the raw entries from Logs Explorer (prohost-f766f, before late Jan 2027):
  `logName:"cloudaudit.googleapis.com" AND timestamp>="2026-10-28T00:00:00Z" AND timestamp<"2026-11-08T00:00:00Z" AND "e5b6952d"`

## How the key leaked (found 14 Dec 2026, read only)
**Through this public repository.** Commit `2d2b36d3`, on 5 Oct 2026 at 20:30 UTC, by GeoNajjar ("docs(env): Populate exact release
keystore SHA-1 and SHA-256 fingerprints in .env.example"), put the whole key file into `.env.example`, base64-encoded, as
`PLAY_SA_JSON_B64`. The blob is b7efe487… and decodes to key id e5b6952d…, the appspot account. It went to `main` of `Geodev122/ProHost`,
whose GitHub visibility is **public**.
- Most likely public since it was created on 29 Aug: on 8 Sep a Claude commit (`bb6abd97`) already called a Maps key in the same file
  "public".
- The key is still in `.env.example` on `main`, 44 of 46 branches and 29 PR refs. It stops mattering once the key is deleted.
- Base64 hides a key file from GitHub secret scanning. No Google "exposed credential" mail came; scrapers that decode base64 found it.

**Timeline (UTC):**
- 5 Oct 05:58:20: the key was created by the owner's Google account, in a browser (Admin Activity, Maintenance run 49159139502).
- 5 Oct 09:57–09:58: its only legitimate use. A Claude Code cloud session (Google-internal address, Node.js client) switched the Auth
  mailer and created the App Check tester debug token (commits `5f309ac0`, `143e18dc`).
- 5 Oct 20:30: commit `2d2b36d3` made it public.
- 29 Oct 08:15: first attacker call, 23.5 days later.
- 7 Nov 10:37: disabled. Not used since.

**Checked and ruled out:**
- Git history of every ref (46 branches, 54 PR refs, 28 design-shot refs; about 13,000 files, plain and base64): this one copy only.
- Every GitHub Actions job log from 5 Oct 05:00 to 29 Oct 08:16 (1,233 logs, 483 runs): no key. The remaining jobs were skipped or
  cancelled with 0 steps.
- Forks: none.
- social-agent: private, clean.
- The owner's other public repos: last pushed in 2025, before the key existed.
- Drive: no key file. Gmail: no key.
- Actions secrets could not be listed from a Claude sandbox; not needed.
- A Claude Code cloud environment ("Setup") also stores credentials as plain variables. That is private, not how it leaked, but it is on
  the owner's clean-up list.

**Also public in `.env.example` and the repo root (names only):**
- the upload keystore `my-upload-key.jks` (+ `upload_certificate.pem`) with `STORE_PASSWORD` / `KEY_PASSWORD`;
- `FCM_SERVER_KEY`;
- `GOOGLE_API_KEY`, `GOOGLE_DEVELOPER_API_KEY`, `MAPS_API_KEY`, `PLACES_API_KEY`, `FIREBASE_API_KEY`.

No build reads `.env.example`: `app/build.gradle.kts` takes the passwords from env or `local.properties`, and CI from repo secrets. Owner
steps: `docs/OWNER_TODO.md` "New 14 Dec 2026".

## Every attacker call, allowed or denied (UTC, 2026)
- **19 allowed:** turning APIs on 9, listing service accounts 5, listing secret names 2 (names only), reading the IAM policy 1, reading
  project details 2.
- **23 denied:** all 17 impersonations, all 3 secret-value reads, all 3 Gemini calls (Google policy).
- **No secret value was read, and Gemini never ran.**
```
 1. 10-29 08:15:53 23.95.170.108 — turn on the API Keys API — ALLOWED
 2. 10-29 08:15:54 23.95.170.108 — turn on the Firebase AI API — ALLOWED
 3. 10-29 08:15:55 23.95.170.108 — turn on the API Keys API — ALLOWED
 4. 10-29 08:15:56 23.95.170.108 — turn on the Firebase AI API — ALLOWED
 5. 11-02 05:21:38 185.121.179.67 — turn on the Vertex AI API — ALLOWED
 6. 11-02 05:21:40 185.121.179.67 — turn on the Vertex AI API — ALLOWED
 7. 11-05 08:51:34 23.95.170.108 — list service accounts — ALLOWED
 8. 11-05 08:51:35 23.95.170.108 — impersonate service account run-admin — DENIED
 9. 11-05 08:51:36 23.95.170.108 — impersonate service account firebase-adminsdk-fbsvc — DENIED
10. 11-05 08:51:36 23.95.170.108 — impersonate service account compute-default — DENIED
11. 11-05 08:52:38 23.95.170.108 — list secret names (no values) — ALLOWED
12. 11-05 08:55:39 23.95.170.108 — read the IAM policy — ALLOWED
13. 11-05 08:55:39 23.95.170.108 — list secret names (no values) — ALLOWED
14. 11-05 08:55:39 23.95.170.108 — list service accounts — ALLOWED
15. 11-05 08:55:40 23.95.170.108 — read the value of secret BOOTSTRAP_SECRET — DENIED
16. 11-05 08:55:40 23.95.170.108 — read the value of secret EMAIL_VERIFICATION_SECRET — DENIED
17. 11-05 08:55:40 23.95.170.108 — read the value of the SMTP password secret — DENIED
18. 11-06 13:07:04 198.23.132.121 — read project details — ALLOWED
19. 11-06 13:07:05 198.23.132.121 — list service accounts — ALLOWED
20. 11-06 13:07:05 198.23.132.121 — turn on the Vertex AI API — ALLOWED
21. 11-06 13:07:07 198.23.132.121 — turn on the Vertex AI API — ALLOWED
22. 11-06 13:07:11 198.23.132.121 — impersonate service account compute-default — DENIED
23. 11-06 13:07:11 198.23.132.121 — impersonate service account appspot (itself) — DENIED
24. 11-06 13:07:12 198.23.132.121 — impersonate service account run-admin — DENIED
25. 11-06 13:07:12 198.23.132.121 — impersonate service account firebase-adminsdk-fbsvc — DENIED
26. 11-06 13:09:43 198.23.132.121 — call Gemini (Vertex AI) — DENIED by Google policy
27. 11-06 13:10:50 198.23.132.121 — list service accounts — ALLOWED
28. 11-06 13:10:51 198.23.132.121 — impersonate service account compute-default — DENIED
29. 11-06 13:10:52 198.23.132.121 — impersonate service account appspot (itself) — DENIED
30. 11-06 13:10:53 198.23.132.121 — impersonate service account run-admin — DENIED
31. 11-06 13:10:55 198.23.132.121 — impersonate service account firebase-adminsdk-fbsvc — DENIED
32. 11-06 13:12:08 198.23.132.121 — call Gemini (Vertex AI) — DENIED by Google policy
33. 11-06 13:12:08 198.23.132.121 — turn on the Vertex AI API — ALLOWED
34. 11-06 13:12:14 198.23.132.121 — call Gemini (Vertex AI) — DENIED by Google policy
35. 11-06 13:12:14 198.23.132.121 — read project details — ALLOWED
36. 11-06 13:12:15 198.23.132.121 — list service accounts — ALLOWED
37. 11-06 13:12:15 198.23.132.121 — impersonate service account compute-default — DENIED
38. 11-06 13:12:15 198.23.132.121 — impersonate service account appspot (itself) — DENIED
39. 11-06 13:12:15 198.23.132.121 — impersonate service account run-admin — DENIED
40. 11-06 13:12:16 198.23.132.121 — impersonate service account firebase-adminsdk-fbsvc — DENIED
41. 11-06 13:12:16 198.23.132.121 — impersonate service account run-ig — DENIED
42. 11-06 13:12:16 198.23.132.121 — impersonate service account meta-ads-play — DENIED
```

## Who the addresses belong to (registry data, 13 Dec 2026)
| IP | Calls | First seen (UTC) | Last seen (UTC) | Network (registry) | ASN · location | Abuse contact (registry) |
|---|---|---|---|---|---|---|
| 23.95.170.108 | 15 | 2026-10-29 08:15:53 | 2026-11-05 08:55:40 | ARIN `CC-23-95-170-0-24` (23.95.170.0/24), registrant **RackNerd LLC** (RL-872), parent NET-23-94-0-0-1 (ColoCrossing); rDNS 23-95-170-108-host.colocrossing.com | AS36352 (ColoCrossing, now HostPapa) · Buffalo NY, US | RAD128-ARIN, RackNerd Abuse Department, **reportabuse@racknerd.com**, +1-888-881-6373 |
| 185.121.179.67 | 2 | 2026-11-02 05:21:38 | 2026-11-02 05:21:40 | RIPE `WEYRO-NET` (185.121.179.0/24, country NL), maintainers WEYRO-MNT and **ZAPPIE-MNT**; no rDNS | AS214716 WEYRO LTD · Frankfurt, DE (geolocation) | ZAPP-RIPE, Zappie Host – RIPE Admin, **abuse@zappiehost.com** |
| 198.23.132.121 | 25 | 2026-11-06 13:07:04 | 2026-11-06 13:12:16 | ARIN `CC-198-23-132-96-27` (198.23.132.96/27), registrant **RackNerd LLC** (RL-872), parent NET-198-23-128-0-1; rDNS 198-23-132-121-host.colocrossing.com | AS36352 · Dallas TX, US | RAD128-ARIN, **reportabuse@racknerd.com**, +1-888-881-6373 |

## What each address did
Every call was signed with the stolen key (principal `prohost-f766f@appspot.gserviceaccount.com`, key e5b6952d…).
- **23.95.170.108** (RackNerd):
  - 29 Oct, `python-requests/2.31.0`: turned on the API Keys API and the Firebase AI Logic (Vertex AI in Firebase) API, twice each.
    **Allowed.**
  - 5 Nov, `python-httpx/0.28.1`:
    - listed service accounts (2×) — allowed;
    - tried to create access tokens for run-admin, firebase-adminsdk-fbsvc and the compute default account (3×) — **denied**;
    - listed secret names (2×) — allowed;
    - read the project's IAM policy (1×) — allowed;
    - tried to read the values of BOOTSTRAP_SECRET, EMAIL_VERIFICATION_SECRET and firestore-send-email-SMTP_PASSWORD (3×) — **denied**.
  - The secret values were never read. We still listed them for rotation (owner item 4).
- **185.121.179.67** (Zappie Host / WEYRO):
  - 2 Nov, a desktop-Chrome user agent string: turned on the Vertex AI API (2×). **Allowed.**
- **198.23.132.121** (RackNerd):
  - 6 Nov, `python-httpx/0.26.0`, then `Python-urllib/3.12`:
    - read project details (2×) and listed service accounts (3×) — allowed;
    - turned on the Vertex AI API (3×) — allowed;
    - tried 14 times to create access tokens for six service accounts: run-admin, run-ig, meta-ads-play, firebase-adminsdk-fbsvc, the
      compute default account and the App Engine account itself — all **denied**;
    - called Gemini on Vertex AI three times (13:09:43, 13:12:08, 13:12:14) — all **denied by Google's policy check** ("Request
      rejected in accordance with our terms of use and policies").
- **No IP recorded:**
  - 2× `GetResourceBillingInfo` under the same key, on 5 Nov at 08:51:37 and 6 Nov at 13:12:08. Both fall inside the 23.95.170.108 and
    198.23.132.121 sessions; the second is 0.6 s before an EnableService.
  - These look like Google's own billing check, triggered by those calls. Not attributed to a provider.
- **Ours:**
  - 7 Nov 10:37:58 UTC: the key was disabled (`claude-remediation`, owner's "go implement").
  - 10:40:00 UTC: the alert policy "Disabled-appspot-key-used" was created. It has never fired.

## Every entry (one line each, from the JSONL)
```
2026-10-29T08:15:53.607825Z ip=23.95.170.108 agent="python-requests/2.31.0,gzip(gfe)" serviceusage.googleapis.com google.api.serviceusage.v1.ServiceUsage.EnableService res=projects/prohost-f766f/services/apikeys.googleapis.com ALLOWED principal=prohost-f766f@appspot.gserviceaccount.com insertId=1s3qt0rddri9
2026-10-29T08:15:54.375516Z ip=23.95.170.108 agent="python-requests/2.31.0,gzip(gfe)" serviceusage.googleapis.com google.api.serviceusage.v1.ServiceUsage.EnableService res=projects/prohost-f766f/services/firebasevertexai.googleapis.com ALLOWED principal=prohost-f766f@appspot.gserviceaccount.com insertId=2t9bmgd3177
2026-10-29T08:15:55.831279067Z ip=23.95.170.108 agent="python-requests/2.31.0,gzip(gfe)" serviceusage.googleapis.com google.api.serviceusage.v1.ServiceUsage.EnableService res=projects/prohost-f766f/services/apikeys.googleapis.com ALLOWED principal=prohost-f766f@appspot.gserviceaccount.com insertId=oz3rgvd3zug
2026-10-29T08:15:56.421435117Z ip=23.95.170.108 agent="python-requests/2.31.0,gzip(gfe)" serviceusage.googleapis.com google.api.serviceusage.v1.ServiceUsage.EnableService res=projects/prohost-f766f/services/firebasevertexai.googleapis.com ALLOWED principal=prohost-f766f@appspot.gserviceaccount.com insertId=-ef2a9wdgw2m
2026-11-02T05:21:38.729971Z ip=185.121.179.67 agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, l" serviceusage.googleapis.com google.api.serviceusage.v1.ServiceUsage.EnableService res=projects/prohost-f766f/services/aiplatform.googleapis.com ALLOWED principal=prohost-f766f@appspot.gserviceaccount.com insertId=gebsu6dgybk
2026-11-02T05:21:40.612273237Z ip=185.121.179.67 agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, l" serviceusage.googleapis.com google.api.serviceusage.v1.ServiceUsage.EnableService res=projects/prohost-f766f/services/aiplatform.googleapis.com ALLOWED principal=prohost-f766f@appspot.gserviceaccount.com insertId=d2sy0udpove
2026-11-05T08:51:34.789400516Z ip=23.95.170.108 agent="python-httpx/0.28.1,gzip(gfe)" iam.googleapis.com google.iam.admin.v1.ListServiceAccounts res=projects/prohost-f766f ALLOWED principal=prohost-f766f@appspot.gserviceaccount.com insertId=6xwvrqf294czc
2026-11-05T08:51:35.268301485Z ip=23.95.170.108 agent="python-httpx/0.28.1,gzip(gfe)" iamcredentials.googleapis.com GenerateAccessToken res=projects/-/serviceAccounts/111618861885725907333 target=run-admin@prohost-f766f.iam.gserviceaccount.com DENIED(code 7: Permission 'iam.serviceAccounts.getAccessToken' denied on resource (or it may not exist).) principal=prohost-f766f@appspot.gserviceaccount.com insertId=t6wkuwecrll7
2026-11-05T08:51:36.029004691Z ip=23.95.170.108 agent="python-httpx/0.28.1,gzip(gfe)" iamcredentials.googleapis.com GenerateAccessToken res=projects/-/serviceAccounts/116805453257012510188 target=firebase-adminsdk-fbsvc@prohost-f766f.iam.gserviceaccount.com DENIED(code 7: Permission 'iam.serviceAccounts.getAccessToken' denied on resource (or it may not exist).) principal=prohost-f766f@appspot.gserviceaccount.com insertId=volcs0ecs93b
2026-11-05T08:51:36.890869027Z ip=23.95.170.108 agent="python-httpx/0.28.1,gzip(gfe)" iamcredentials.googleapis.com GenerateAccessToken res=projects/-/serviceAccounts/104816671287796006455 target=646730915838-compute@developer.gserviceaccount.com DENIED(code 7: Permission 'iam.serviceAccounts.getAccessToken' denied on resource (or it may not exist).) principal=prohost-f766f@appspot.gserviceaccount.com insertId=1ohysue5dct9
2026-11-05T08:51:37.266562Z ip=? agent="" cloudbilling.googleapis.com GetResourceBillingInfo res=projects/prohost-f766f ALLOWED principal=prohost-f766f@appspot.gserviceaccount.com insertId=z0zkqxdwu2y
2026-11-05T08:52:38.762912903Z ip=23.95.170.108 agent="python-httpx/0.28.1,gzip(gfe)" secretmanager.googleapis.com google.cloud.secretmanager.v1.SecretManagerService.ListSecrets res=projects/646730915838 ALLOWED principal=prohost-f766f@appspot.gserviceaccount.com insertId=1aygmj4e1p2ht
2026-11-05T08:55:39.005429Z ip=23.95.170.108 agent="python-httpx/0.28.1,gzip(gfe)" cloudresourcemanager.googleapis.com GetIamPolicy res=projects/prohost-f766f ALLOWED principal=prohost-f766f@appspot.gserviceaccount.com insertId=z0zf73d5f7s
2026-11-05T08:55:39.022692707Z ip=23.95.170.108 agent="python-httpx/0.28.1,gzip(gfe)" secretmanager.googleapis.com google.cloud.secretmanager.v1.SecretManagerService.ListSecrets res=projects/646730915838 ALLOWED principal=prohost-f766f@appspot.gserviceaccount.com insertId=y5e997e2iggw
2026-11-05T08:55:39.032108564Z ip=23.95.170.108 agent="python-httpx/0.28.1,gzip(gfe)" iam.googleapis.com google.iam.admin.v1.ListServiceAccounts res=projects/prohost-f766f ALLOWED principal=prohost-f766f@appspot.gserviceaccount.com insertId=m7ttfef16jz3c
2026-11-05T08:55:40.359523760Z ip=23.95.170.108 agent="python-httpx/0.28.1,gzip(gfe)" secretmanager.googleapis.com google.cloud.secretmanager.v1.SecretManagerService.AccessSecretVersion res=secrets/BOOTSTRAP_SECRET/versions/latest DENIED(code 7: Permission 'secretmanager.versions.access' denied on resource (or it may not exist).) principal=prohost-f766f@appspot.gserviceaccount.com insertId=1ubm1xje24joy
2026-11-05T08:55:40.576794036Z ip=23.95.170.108 agent="python-httpx/0.28.1,gzip(gfe)" secretmanager.googleapis.com google.cloud.secretmanager.v1.SecretManagerService.AccessSecretVersion res=secrets/EMAIL_VERIFICATION_SECRET/versions/latest DENIED(code 7: Permission 'secretmanager.versions.access' denied on resource (or it may not exist).) principal=prohost-f766f@appspot.gserviceaccount.com insertId=17llefpe4934u
2026-11-05T08:55:40.897734526Z ip=23.95.170.108 agent="python-httpx/0.28.1,gzip(gfe)" secretmanager.googleapis.com google.cloud.secretmanager.v1.SecretManagerService.AccessSecretVersion res=secrets/firestore-send-email-SMTP_PASSWORD/versions/latest DENIED(code 7: Permission 'secretmanager.versions.access' denied on resource (or it may not exist).) principal=prohost-f766f@appspot.gserviceaccount.com insertId=1pzy5nedm7wq
2026-11-06T13:07:04.739692Z ip=198.23.132.121 agent="python-httpx/0.26.0,gzip(gfe)" cloudresourcemanager.googleapis.com GetProject res=projects/prohost-f766f ALLOWED principal=prohost-f766f@appspot.gserviceaccount.com insertId=h84zyydatfy
2026-11-06T13:07:05.260542639Z ip=198.23.132.121 agent="python-httpx/0.26.0,gzip(gfe)" iam.googleapis.com google.iam.admin.v1.ListServiceAccounts res=projects/prohost-f766f ALLOWED principal=prohost-f766f@appspot.gserviceaccount.com insertId=1wkbh26dcp2c
2026-11-06T13:07:05.901491Z ip=198.23.132.121 agent="python-httpx/0.26.0,gzip(gfe)" serviceusage.googleapis.com google.api.serviceusage.v1.ServiceUsage.EnableService res=projects/prohost-f766f/services/aiplatform.googleapis.com ALLOWED principal=prohost-f766f@appspot.gserviceaccount.com insertId=b4lt58civq
2026-11-06T13:07:07.337656757Z ip=198.23.132.121 agent="python-httpx/0.26.0,gzip(gfe)" serviceusage.googleapis.com google.api.serviceusage.v1.ServiceUsage.EnableService res=projects/prohost-f766f/services/aiplatform.googleapis.com ALLOWED principal=prohost-f766f@appspot.gserviceaccount.com insertId=jzmrsle1poo6
2026-11-06T13:07:11.149152119Z ip=198.23.132.121 agent="python-httpx/0.26.0,gzip(gfe)" iamcredentials.googleapis.com GenerateAccessToken res=projects/-/serviceAccounts/104816671287796006455 target=646730915838-compute@developer.gserviceaccount.com DENIED(code 7: Permission 'iam.serviceAccounts.getAccessToken' denied on resource (or it may not exist).) principal=prohost-f766f@appspot.gserviceaccount.com insertId=8mbsxne94c3i
2026-11-06T13:07:11.873146964Z ip=198.23.132.121 agent="python-httpx/0.26.0,gzip(gfe)" iamcredentials.googleapis.com GenerateAccessToken res=projects/-/serviceAccounts/105229704607988960326 target=prohost-f766f@appspot.gserviceaccount.com DENIED(code 7: Permission 'iam.serviceAccounts.getAccessToken' denied on resource (or it may not exist).) principal=prohost-f766f@appspot.gserviceaccount.com insertId=bzwn1seht7s7
2026-11-06T13:07:12.347450270Z ip=198.23.132.121 agent="python-httpx/0.26.0,gzip(gfe)" iamcredentials.googleapis.com GenerateAccessToken res=projects/-/serviceAccounts/111618861885725907333 target=run-admin@prohost-f766f.iam.gserviceaccount.com DENIED(code 7: Permission 'iam.serviceAccounts.getAccessToken' denied on resource (or it may not exist).) principal=prohost-f766f@appspot.gserviceaccount.com insertId=errzqme7cgn0
2026-11-06T13:07:12.805995356Z ip=198.23.132.121 agent="python-httpx/0.26.0,gzip(gfe)" iamcredentials.googleapis.com GenerateAccessToken res=projects/-/serviceAccounts/116805453257012510188 target=firebase-adminsdk-fbsvc@prohost-f766f.iam.gserviceaccount.com DENIED(code 7: Permission 'iam.serviceAccounts.getAccessToken' denied on resource (or it may not exist).) principal=prohost-f766f@appspot.gserviceaccount.com insertId=8mbsxne94c4o
2026-11-06T13:09:43.046667646Z ip=198.23.132.121 agent="python-httpx/0.26.0,gzip(gfe)" aiplatform.googleapis.com google.cloud.aiplatform.v1.PredictionService.GenerateContent res=publishers/google/models/gemini-4-argon DENIED(code 7: Request rejected in accordance with our terms of use and policies.) principal=prohost-f766f@appspot.gserviceaccount.com insertId=1pbmel0e10u21
2026-11-06T13:10:50.231129463Z ip=198.23.132.121 agent="python-httpx/0.26.0,gzip(gfe)" iam.googleapis.com google.iam.admin.v1.ListServiceAccounts res=projects/prohost-f766f ALLOWED principal=prohost-f766f@appspot.gserviceaccount.com insertId=1wkbh26dcujp
2026-11-06T13:10:51.431933708Z ip=198.23.132.121 agent="python-httpx/0.26.0,gzip(gfe)" iamcredentials.googleapis.com GenerateAccessToken res=projects/-/serviceAccounts/104816671287796006455 target=646730915838-compute@developer.gserviceaccount.com DENIED(code 7: Permission 'iam.serviceAccounts.getAccessToken' denied on resource (or it may not exist).) principal=prohost-f766f@appspot.gserviceaccount.com insertId=199qz0ee1udsn
2026-11-06T13:10:52.827083582Z ip=198.23.132.121 agent="python-httpx/0.26.0,gzip(gfe)" iamcredentials.googleapis.com GenerateAccessToken res=projects/-/serviceAccounts/105229704607988960326 target=prohost-f766f@appspot.gserviceaccount.com DENIED(code 7: Permission 'iam.serviceAccounts.getAccessToken' denied on resource (or it may not exist).) principal=prohost-f766f@appspot.gserviceaccount.com insertId=95y3awe96fix
2026-11-06T13:10:53.935256225Z ip=198.23.132.121 agent="python-httpx/0.26.0,gzip(gfe)" iamcredentials.googleapis.com GenerateAccessToken res=projects/-/serviceAccounts/111618861885725907333 target=run-admin@prohost-f766f.iam.gserviceaccount.com DENIED(code 7: Permission 'iam.serviceAccounts.getAccessToken' denied on resource (or it may not exist).) principal=prohost-f766f@appspot.gserviceaccount.com insertId=errzqme7cktf
2026-11-06T13:10:55.063645673Z ip=198.23.132.121 agent="python-httpx/0.26.0,gzip(gfe)" iamcredentials.googleapis.com GenerateAccessToken res=projects/-/serviceAccounts/116805453257012510188 target=firebase-adminsdk-fbsvc@prohost-f766f.iam.gserviceaccount.com DENIED(code 7: Permission 'iam.serviceAccounts.getAccessToken' denied on resource (or it may not exist).) principal=prohost-f766f@appspot.gserviceaccount.com insertId=95y3awe96fkn
2026-11-06T13:12:08.281891Z ip=? agent="" cloudbilling.googleapis.com GetResourceBillingInfo res=projects/prohost-f766f ALLOWED principal=prohost-f766f@appspot.gserviceaccount.com insertId=6q05kzdgkmw
2026-11-06T13:12:08.446380393Z ip=198.23.132.121 agent="Python-urllib/3.12,gzip(gfe)" aiplatform.googleapis.com google.cloud.aiplatform.v1.PredictionService.GenerateContent res=publishers/google/models/gemini-4-argon DENIED(code 7: Request rejected in accordance with our terms of use and policies.) principal=prohost-f766f@appspot.gserviceaccount.com insertId=16r77updlrbz
2026-11-06T13:12:08.867268Z ip=198.23.132.121 agent="Python-urllib/3.12,gzip(gfe)" serviceusage.googleapis.com google.api.serviceusage.v1.ServiceUsage.EnableService res=projects/prohost-f766f/services/aiplatform.googleapis.com ALLOWED principal=prohost-f766f@appspot.gserviceaccount.com insertId=1a3cmqye11ghh
2026-11-06T13:12:14.581363524Z ip=198.23.132.121 agent="Python-urllib/3.12,gzip(gfe)" aiplatform.googleapis.com google.cloud.aiplatform.v1.PredictionService.GenerateContent res=publishers/google/models/gemini-4-argon DENIED(code 7: Request rejected in accordance with our terms of use and policies.) principal=prohost-f766f@appspot.gserviceaccount.com insertId=12l97hqdh1xe
2026-11-06T13:12:14.876586Z ip=198.23.132.121 agent="Python-urllib/3.12,gzip(gfe)" cloudresourcemanager.googleapis.com GetProject res=projects/prohost-f766f ALLOWED principal=prohost-f766f@appspot.gserviceaccount.com insertId=-odkyzkd98cc
2026-11-06T13:12:15.224390887Z ip=198.23.132.121 agent="Python-urllib/3.12,gzip(gfe)" iam.googleapis.com google.iam.admin.v1.ListServiceAccounts res=projects/prohost-f766f ALLOWED principal=prohost-f766f@appspot.gserviceaccount.com insertId=1amthm2dvh45
2026-11-06T13:12:15.406248934Z ip=198.23.132.121 agent="Python-urllib/3.12,gzip(gfe)" iamcredentials.googleapis.com GenerateAccessToken res=projects/-/serviceAccounts/104816671287796006455 target=646730915838-compute@developer.gserviceaccount.com DENIED(code 7: Permission 'iam.serviceAccounts.getAccessToken' denied on resource (or it may not exist).) principal=prohost-f766f@appspot.gserviceaccount.com insertId=bzwn1sehtfjw
2026-11-06T13:12:15.582719876Z ip=198.23.132.121 agent="Python-urllib/3.12,gzip(gfe)" iamcredentials.googleapis.com GenerateAccessToken res=projects/-/serviceAccounts/105229704607988960326 target=prohost-f766f@appspot.gserviceaccount.com DENIED(code 7: Permission 'iam.serviceAccounts.getAccessToken' denied on resource (or it may not exist).) principal=prohost-f766f@appspot.gserviceaccount.com insertId=3noy7ae3nk7k
2026-11-06T13:12:15.789453249Z ip=198.23.132.121 agent="Python-urllib/3.12,gzip(gfe)" iamcredentials.googleapis.com GenerateAccessToken res=projects/-/serviceAccounts/111618861885725907333 target=run-admin@prohost-f766f.iam.gserviceaccount.com DENIED(code 7: Permission 'iam.serviceAccounts.getAccessToken' denied on resource (or it may not exist).) principal=prohost-f766f@appspot.gserviceaccount.com insertId=bzwn1sehtfkg
2026-11-06T13:12:16.069380783Z ip=198.23.132.121 agent="Python-urllib/3.12,gzip(gfe)" iamcredentials.googleapis.com GenerateAccessToken res=projects/-/serviceAccounts/116805453257012510188 target=firebase-adminsdk-fbsvc@prohost-f766f.iam.gserviceaccount.com DENIED(code 7: Permission 'iam.serviceAccounts.getAccessToken' denied on resource (or it may not exist).) principal=prohost-f766f@appspot.gserviceaccount.com insertId=199qz0ee1ufzs
2026-11-06T13:12:16.275849916Z ip=198.23.132.121 agent="Python-urllib/3.12,gzip(gfe)" iamcredentials.googleapis.com GenerateAccessToken res=projects/-/serviceAccounts/102312358369602147649 target=run-ig@prohost-f766f.iam.gserviceaccount.com DENIED(code 7: Permission 'iam.serviceAccounts.getAccessToken' denied on resource (or it may not exist).) principal=prohost-f766f@appspot.gserviceaccount.com insertId=95y3awe96hgn
2026-11-06T13:12:16.569000607Z ip=198.23.132.121 agent="Python-urllib/3.12,gzip(gfe)" iamcredentials.googleapis.com GenerateAccessToken res=projects/-/serviceAccounts/100822609041609045146 target=meta-ads-play@prohost-f766f.iam.gserviceaccount.com DENIED(code 7: Permission 'iam.serviceAccounts.getAccessToken' denied on resource (or it may not exist).) principal=prohost-f766f@appspot.gserviceaccount.com insertId=8mbsxne94i8p
2026-11-07T10:37:58.004784308Z ip=gce-internal-ip agent="google-cloud-sdk gcloud/570.0.0 agent-name/claude_code command/gcloud." iam.googleapis.com google.iam.admin.v1.DisableServiceAccountKey res=serviceAccounts/105229704607988960326/keys/e5b6952d… ALLOWED principal=claude-remediation@prohost-f766f.iam.gserviceaccount.com insertId=1tsy08ke2g0if
2026-11-07T10:40:00.862549801Z ip=gce-internal-ip agent="curl/8.5.0,gzip(gfe)" monitoring.googleapis.com google.monitoring.v3.AlertPolicyService.CreateAlertPolicy res=projects/prohost-f766f ALLOWED principal=claude-remediation@prohost-f766f.iam.gserviceaccount.com insertId=1b7nr0if2f5e6l
```
