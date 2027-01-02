# Website (pro-host.tech) and SEO

<!-- Moved verbatim from CLAUDE.md on 29 Nov 2026 (tracker H1). CLAUDE.md keeps the hard rules and points here. -->

- Website (pro-host.tech, `public/`): `index.html` is the Premium-conversion landing page (every CTA goes to the smart link
  `/get?utm_*`, which sends iPhones to the App Store and Android to Google Play; Red December ended 31 Dec 2026: `/reddecember`, `/red-december` and `/rd` 302 to `/get`, `reddecember.html` is gone and no page names it (offerClaims.test `ENDED_CLAIMS`); `build-og-images.js` takes `OG_ONLY=<file>` to re-render one preview; `/ig /fb /wa /li /qr /app` are tagged redirects in firebase.json; `/academy`, linked in the footer, leads to the agents' course in the sales console, 25 Dec 2026). Contact + newsletter forms call the
  `websiteContact` / `websiteSubscribe` callables (`functions/src/website/`, plain fetch, honeypot + per-IP/address limits)
  → address book `mailing_list/{sha256(email)[0:32]}` + `mailing_messages`; contact requests are emailed to
  admin@pro-host.tech (reply-to the visitor). `/admin` (footer link) is the code-locked console: the code is checked only
  server-side (`mailingAdminLogin`; salted scrypt hash in `app_config/mailing_admin`, set/rotated by Maintenance task
  `mailingcode` — never put the code in client code or docs), 12 h sessions in `mailing_admin_sessions`. Console: Excel
  export (SheetJS), campaigns to `subscribed == true` only, one `mail` doc per recipient from noreply@pro-host.tech with a
  personal unsubscribe link + RFC 8058 List-Unsubscribe headers, admin BCC'd once per campaign, progress from the
  extension's `delivery.state` (`mailingAdminCampaign`, Retry failed). Template: `website/mailTemplates.ts`
  (unit-tested). `/unsubscribe` (→ `mailingUnsubscribe`) confirms on GET and unsubscribes on POST. Live check: Maintenance
  task `mailingsmoke` with the code. All four collections are server-only (rules + rules tests).
- Pictures, like texts, name no country or city. (The old hero and link-preview pictures did, an exception of 3 Dec 2026; replaced on 1 Jan 2027.)
- SEO (pro-host.tech): ProHost is open to every market, so the website names **no country or city**: no "Lebanon"/"Beirut" in
  slugs, titles, copy, JSON-LD (`areaServed`, `addressCountry`) or the OG image. Search landing pages (`/clinic-room-rental`,
  `/therapy-room-rental`, `/meeting-room-rental`, `/training-room-rental`, `/coworking-space-rental`, `/office-space-by-the-hour`,
  `/list-your-space`) are generated — edit `scripts/website/seo-pages.js` and run
  `node scripts/website/build-seo-pages.js` (never hand-edit the HTML); shared CSS `public/landing.css`. The retired
  `-lebanon` / `-beirut` slugs (`LEGACY_SLUGS`) are 301-redirected in `firebase.json`; `sitemapXml.test.ts` fails if one
  comes back or a sitemap page has no file/canonical. Hosting uses `cleanUrls`. `/sitemap.xml` is the `siteSitemap`
  function (static pages + publicly browsable listings, `website/sitemapXml.ts`, unit-tested — add new pages to
  `STATIC_PAGES`); `/listing/{id}` (`listingShareLanding`) is indexable only for listings passing `isPublicListing`, with
  Place/BreadcrumbList JSON-LD whose place comes from the listing itself (`listings/listingLocation.ts`: stored
  country/city win; only legacy blank-country listings inside Lebanon count as Lebanon, like the app's `effectiveCountry`).
  The legal pages (terms governing law and arbitration seat, privacy) are a separate, deliberate decision: Terms Section 17 (Lebanese law, Beirut arbitration) stays as the owner wrote it.
- No "studio" (owner, 10 Dec 2026): visitors read "studio" as a photo, music or yoga studio. The site speaks of clinics, therapy
  rooms, offices, coworking spaces (hot desks, shared offices), meeting rooms and training rooms. `/studio-rental` and
  `/studio-rental-beirut` 301 to `/coworking-space-rental` (`LEGACY_SLUGS`, `firebase.json`, `public/_redirects`). The app's own
  space type STUDIO keeps its name; the Play and App Store texts (`play/store-listing/`, `ios/store/metadata.json`) say coworking too.
- Home page in two languages (owner, 1 Jan 2027): `/` and `/ar` are ONE page, `scripts/website/home.js`: every text is a pair `t("English", "العربية")` inside the one
  layout, `home.css` writes sides as start and end, and `build-seo-pages.js` makes both files. Never edit `public/index.html` or `public/ar.html` by hand, and never
  give one language a section, picture or link of its own; a text without its pair stops the build. Arabic uses the app's own words (بالمناوبة, لكل شخص, مضيف, إيجاراتي).
- What the home page may say (checked against the code, 1 Jan 2027): booking is NOT advertised as free (owner: stopped); no "verified professionals" or "verified phone"
  (renters add a photo and a WhatsApp number; only listings can be verified); slots lock on acceptance; dates are picked one by one, up to 31 a request (no weekly
  repeat); the host's number is not printed on the listing (the WhatsApp button still opens it); no store price and no offer on the page. `check-home3d.js` (WORDS) refuses these.
- 3D on the home page (owner, 10 Dec 2026; real models since 1 Jan 2027, "everything 3D modelled"): the building, the phone and the small models are Blender models drawn
  with three.js by `/3d/site.js`, brought in over their own pictures by `/home.js` without a tap; the films play muted by themselves (read only when the visitor nears them: with the page they slowed it by 2 s on a slow phone line). How, and what to run after a change:
  `scripts/website/site3d/README.md`. Check: `node scripts/website/check-home3d.js` (both languages the same, words, widths, names on the building, 3D, films).
- Incentive program at the top of `/` and `/ar` (owner, voice, 1 Jan 2027), OFF until `/refer` takes requests: a 3D section (own models, three.js, a
  still picture first), its link in the menu and every footer, and a side menu on phones and tablets, all with ONE switch:
  `node scripts/website/home-top.js incentive on|off` (`home-top.json`; off = nothing of it in the pages). Same file, `quickCharacter`: the button that
  stays in the corner of phones with ProHost's character (robot 10, face approved by the owner on 2 Jan 2027; picture: `quick-character.py`), ON and live since that day (the website went out alone, `bb886793`; the phone pictures, films and a few lines of the coming look wait for the full update). It opens the program and the
  app's download; while the program is off, the download alone. Every 5 s he comes
  up and folds his arms, looks around or waves (owner, 2 Jan 2027): one picture of frames an act, about 100 KB, read by `/quick.js` after the page and only then; never with motion off or data saver. Do not revert a3acefe9 to open joining: the switch replaces that old band and its footer links. Words: member / منتسب, no
  percentage, no amounts. Checks: `check-home-top.js` (every state) and `check-home3d.js`; the 3D itself: `scripts/website/site3d/README.md`.
  Privacy policy (Jan 2027, not live yet): `public/privacy-ar.html` and `public/terms-ar.html` are the Arabic versions, line for line; change both languages together. Its and the
  Terms' `{{...}}` date (one day for everyone) is written by `scripts/legal/privacy_release.py date <day>`, and site-deploy refuses to publish without it.
  The app shows the files an admin uploads (`docs/legal/privacy-for-the-app.html`, `docs/legal/terms-for-the-app.html`), not `LegalContent.kt`. Each holds both
  languages and shows the one its address ends in (`#arabic`, `legalUrlInLanguage`; no script), so upload those files and not the website's pages. Steps: `docs/legal/legal-change-notice-2027-01.md`.
  Legal text (8 Nov 2026): `public/privacy.html`, `public/terms.html` and `public/delete-account.html` are the single source; the app's in-app Privacy/Terms
  (`shared/.../legal/LegalContent.kt`, between the GENERATED markers) are produced by `python3 scripts/legal/sync_legal_content.py` (CI runs `--check`), the function copy of the
  delete page is `functions/src/legal/deleteAccountPage.ts` (a test keeps it equal), and `EFFECTIVE_DATE` (Kotlin) must equal `CURRENT_CONSENT_VERSION`
  (`functions/src/roles/assignInitialRole.ts`). The operator's legal name/address go at the `<!--OPERATOR-->` markers. Apple/Play answers: `docs/APPLE_DECLARATIONS.md`, `docs/PLAY_DECLARATIONS.md`.
  Share cards: `scripts/website/build-og-images.js` renders 1200x630 previews with the building (`public/img/og-hero.jpg` for `/` and policy pages, `og-hero-ar.jpg` for `/ar`, `public/img/og/<slug>.jpg` per landing page; commit the JPGs after changing a headline). Titles stay <= 60 chars, descriptions <= 160. The sitemap carries the en/ar hreflang pair.
  `/refer` (1 Jan 2027): joining the incentive program, one page for the app, the site and every post or ad (`refer.html`, `refer.js`, `refer.css`, `idcheck.js`; Arabic and English in one file, `?lang=`; `docs/SALES_API.md` "Requests to join"). It sends the signed request to the sales console and nothing to ProHost. No analytics and no third-party script on it: it takes ID numbers and signatures. Bump `?v=` in `refer.html` with every change to its CSS or JS. Linked from `/`, `/ar` and the footers by the switch in `home-top.js` (below).
  `/partner` (generated by `partner()` in `build-seo-pages.js`, noindex, not in the sitemap) is the strategic-partner offer linked from the outreach email's closing line; its form posts `websiteContact` with `topic: "partner"` (tagged subject, X-ProHost headers, address-book tags; `docs/EMAIL.md`).
  Google site verification: `public/google74844ccf6165ffc0.html` (served at `prohost-f766f.web.app` and pro-host.tech) must never be removed or edited, even after verification succeeds (owner, 16 Nov 2026).
  Utility pages (`/get`, `/admin`, `/redeem`, `/emaillink`) are noindex. Maintenance `prodcheck` step `seo` verifies the
  sitemap pages and the legacy 301s live.
  Play screenshots: `play/screenshots/` (rendered from `source/shots.html`); listing text: `play/store-listing/`.
