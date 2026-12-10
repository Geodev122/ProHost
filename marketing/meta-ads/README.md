# Meta app campaign: Red December (10 Dec 2026)

Owner request (10 Dec): prepare and link ProHost for a Meta app-install campaign. The app must be live in the stores and
registered in the Meta App Dashboard, the app link must take people straight to the store (with a clean fallback for any deep
link), and the campaign must be created ready to edit and run from Ads Manager. Everything is created **PAUSED**. Nothing
spends until the owner publishes it in Ads Manager.

| What | Value |
|---|---|
| Android package (Google Play) | `app.geonajjar.prohost` · live (1.0.58, `docs/release/published.txt`) |
| Meta app (App Dashboard) | ProHost · App ID `2128164094482376` (registered by the owner, 10 Dec 2026) |
| Android class name | `com.example.MainActivity` (the launcher activity) |
| iOS bundle ID | `app.geonajjar.prohost` · iPhone only (no iPad Store ID) · live (1.0.2) |
| iPhone Store ID | `6831983164` |
| Store links | https://play.google.com/store/apps/details?id=app.geonajjar.prohost · https://apps.apple.com/app/id6831983164 |
| Privacy / terms / data deletion | https://pro-host.tech/privacy · https://pro-host.tech/terms · https://pro-host.tech/delete-account |
| App icon (1024 px) | `app-icon-1024.png` in this folder (the iOS icon) |
| Deep link (Android ad) | `prohost://redeem?code=REDDECEMBER`: if the app is installed, it opens Subscriptions with the code filled in; if not, the ad's store link opens Google Play |
| Smart link (web) | https://pro-host.tech/reddecember: Android tries the app (`intent://redeem…`) and falls back to Google Play; iPhone opens the App Store's offer-code page with REDDECEMBER filled in |

## What Meta allows without its SDK (read from Meta's docs, 10 Dec 2026)

- App ads need the app registered in the App Dashboard with its store IDs, the ad account authorised on the app, and a
  **Facebook Page** to run from (Marketing API "App Ads" prerequisites). The ad set's `object_store_url` must belong to that app.
- **Android**: an app-install campaign works with the Play URL. ProHost has no Meta SDK, so Meta can't see installs: it may
  only optimise for link clicks (the script asks for installs first and falls back to link clicks if Meta refuses).
- **iPhone**: iOS 14+ app-install campaigns need the Meta SDK 8.0+ or a measurement partner's SDK (Marketing API errors
  2446693 / 2446694). ProHost has neither, so the iPhone campaign is a traffic campaign to the Red December page, whose top
  button opens the App Store with the code filled in.
- Adding the Meta SDK is a separate decision (new tracking in the app, Play data safety and App Store privacy updates, consent):
  `docs/migration/DECISIONS.md` (10 Dec 2026). Not done.

## Owner steps in the browser (Claude can't do these: Meta has no API for them)

**A. Business portfolio** (business.facebook.com → Settings)
1. Accounts → Ad accounts: note the ad account number (`act_…`); you must be an admin of it.
2. Accounts → Pages: a ProHost Facebook Page must be there. If there is none, create one (name ProHost, category App page).
3. Accounts → Instagram accounts: add @prohost.app and give the ad account access; on the Page, link @prohost.app
   (Page settings → Linked accounts) so the ads show as @prohost.app on Instagram.

**B. Meta app** (developers.facebook.com/apps)
4. Create app → name **ProHost** → use cases "Create & manage app ads with Meta Ads Manager" and "Create & manage ads with
   Marketing API" (Meta's wording may differ slightly) → choose the ProHost business portfolio.
5. App settings → Basic: privacy, terms and data-deletion URLs above; category Business; the 1024 icon; contact email.
6. Add platform → **Android**: package `app.geonajjar.prohost`, class `com.example.MainActivity`, key hashes empty (only the
   Meta SDK or Facebook Login needs them), Single Sign On off, **Deep linking on**. Save.
7. Add platform → **iOS**: bundle ID `app.geonajjar.prohost`, iPhone Store ID `6831983164`, Single Sign On off. Save.
   Lessons from the first save (10 Dec): Bundle ID is a tag field, so type it and press Enter until it becomes a tag, or Meta
   says "Enter a Bundle ID, iPhone Store ID or iPad Store ID"; delete any extra empty iOS card. Leave **App domains** empty
   (only Facebook Login on a website needs it); with `pro-host.tech` there and no Website platform, Meta refuses the save
   ("App domains must match the domain of … Site URL").
8. App settings → Advanced → Advertising accounts → Authorised ad account IDs: add the ad account number. Save.
9. Publish the app (Live mode), so Ads Manager can pick it.

**C. A short-lived token for Claude**
10. developers.facebook.com/tools/explorer → Meta App **ProHost** → Get User Access Token with `ads_management`, `ads_read`,
    `business_management`, `pages_show_list`, `pages_read_engagement`, `instagram_basic` → Generate.
11. Make it last: developers.facebook.com/tools/debug/accesstoken → paste it → Debug → "Extend Access Token" (about 60 days).
12. Save it yourself, never in chat: session title bar → cloud environment "ProHost" → Edit → Network secrets → add host
    `graph.facebook.com`, header `Authorization`, `Bearer` + the token; add the same for `graph-video.facebook.com` (video
    uploads). If your app only offers environment variables: name `META_ACCESS_TOKEN`, value the token. A new session may be
    needed to pick it up; remove it after the campaign is created.

## Then Claude runs

```bash
node marketing/meta-ads/create.js --check
```

```bash
node marketing/meta-ads/create.js --apply
```

`--check` lists the ad account, app, Page and Instagram account the token sees and what is missing. `--apply` uploads the two
videos and covers, then creates (all PAUSED):

| Campaign | Objective | Ad sets | Ad |
|---|---|---|---|
| ProHost · Red December · Android installs | App promotion, Play URL | EN (English locale), AR (Arabic locale); Android, mobile | the EN / AR video, button Install now, deep link above |
| ProHost · Red December · iPhone (App Store code page) | Traffic | EN, AR; iOS, mobile | the EN / AR video, button Learn more → the Red December page (`utm_content=iphone_en/ar`) |

Placeholders the owner changes in Ads Manager before publishing: country (Lebanon), ages 25-65, daily budget (10 / 5 in the
account's currency, campaign budget), the end (31 Dec 23:59 Beirut, when the code ends), and Meta's "Advantage+ creative"
options (the ads already have their own sound and text). Copy: `caption.md` of the studio project (primary text without the
hashtags) and the headline "Your first year of Premium, free" / "أوّل سنة Premium ببلاش". Created IDs go to `state.json`
(no secrets); running `--apply` again only adds what is missing.

If Meta asks for a special ad category: ProHost rents clinics and offices to professionals, not housing; the script sends none.
