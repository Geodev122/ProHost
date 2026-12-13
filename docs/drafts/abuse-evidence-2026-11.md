# Evidence: misuse of the stolen App Engine key, 29 Oct – 6 Nov 2026 (PRIVATE — for ProHost only)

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
