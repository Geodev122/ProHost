# ProHost on LinkedIn: Page kit and December plan (posted by hand)

Owner's decisions (5 Dec 2026): no Orshot; while LinkedIn reviews the Community Management API (status "Under review"), every Page post is made by hand from the Page; the Page's location is Beirut, Lebanon (the only place that names a country or city: captions, slides and the website stay without one); the founder post goes out only after the Page is complete.

Owner's page with every file, copy button and tick box (ticks saved in its database, collection `ticks`): https://claude.ai/artifact/CwRooQ2drJBLTLhw44c29t. Regenerate this file and `plan.json` with `python3 marketing/linkedin/plan.py`.

## Files
| What | File |
|---|---|
| Logo 400 × 400 (paper; navy variant beside it) | `page/prohost-linkedin-logo-400.png` (`-800`, `-navy-400`, `-navy-800`) |
| Cover 1128 × 191 (also at 2×) | `page/prohost-linkedin-cover-1128x191.png`, `page/prohost-linkedin-cover-2256x382.png` |
| Document P1 (7 pages) | `documents/prohost-what-we-do-7-slides.pdf` |
| Document P4 (8 pages) | `documents/prohost-one-room-five-ways.pdf` |
| Images P3, P6, P9, P10 (comment CTA instead of the Instagram DM keyword) | `posts/linkedin-post1*.jpg` (sources `marketing/social/li_post1*.html`) |
| Videos P2, P5, P8, P11 (end card without "Link in bio", narration ends before it) | `videos/linkedin-v*-en.mp4` (made by `licut.py`); thumbnails `marketing/kit-december/grid-covers/grid-cover-v*-en.jpg` |

Sources: `marketing/studio/projects/2026-12-05-linkedin-page/` (logo, cover, the two documents; `make-pdf.py`).

## Page setup (before the founder post)

Community Management API: approved 13 Dec 2026 (Development tier) and connected the same day. Page posts are still made by hand from this kit (or through the API, your OK per post). The AI assistant now reads the 3 newest Page posts every 90 minutes and answers comments as ProHost; anything negative is flagged to you instead.

- **Logo** (Page admin view › Edit page › Header › Logo): `page/prohost-linkedin-logo-400.png`
  400 × 400 PNG, the checkmark on paper. A navy version is in the downloads if you prefer it.
- **Cover image** (Edit page › Header › Cover image): `page/prohost-linkedin-cover-2256x382.png`
  1128 × 191 at double size. The text starts right of the logo, so nothing hides under it on a computer; check it once on your phone.
- **Page name** (Edit page › Page info › Name)

  ```
  ProHost
  ```
- **Tagline** (Edit page › Page info › Tagline)

  ```
  Rent offices, clinics and studios by the hour, the shift, the day or the month. On Google Play and the App Store.
  ```
- **Overview (About)** (Edit page › Details › Overview)

  ```
  ProHost is an app for renting workspace by the time you need. Space owners list offices, clinics, studios, meeting rooms and training rooms, and professionals book only the hours they use.
  
  For space owners
  • Choose how each room is rented: by the hour, the shift, the day or the month, or per seat for workshops and training. One listing can mix them.
  • Your prices, your yes or no. Booking requests arrive in the app, and tenants reach you directly on WhatsApp.
  • No booking commission.
  
  For professionals
  • Therapists, psychologists, consultants, trainers, coaches and freelancers find a room on the map and request the hours they need.
  • Searching and booking are free.
  
  On Google Play and the App Store, in English and Arabic.
  Website: https://pro-host.tech
  Instagram: @prohost.app
  ```
- **Website** (Edit page › Details › Website URL)

  ```
  https://pro-host.tech
  ```
- **Industry** (Edit page › Details › Industry)

  ```
  Internet Marketplace Platforms
  ```
  If LinkedIn doesn't offer it, pick Technology, Information and Internet.
- **Company size** (Edit page › Details › Company size)
  Your true size: 0–1 employees if it is only you, 2–10 if others work on it.
- **Company type** (Edit page › Details › Company type)
  Your true legal form. Sole proprietorship matches the website footer (ProHost operated by you); Privately held only if ProHost is a registered company.
- **Founded** (Edit page › Details › Year founded)
  The year ProHost first went live.
- **Specialties** (Edit page › Details › Specialties (add one at a time))

  ```
  Flexible workspace
  Hourly office rental
  Clinic room rental
  Therapy room rental
  Meeting room rental
  Training room rental
  Studio rental
  Coworking
  Space sharing
  Workspace marketplace
  ```
- **Location** (Edit page › Locations › Add location)

  ```
  Country/Region: Lebanon
  City: Beirut
  ```
  Tick Primary. The street address is optional: leave it empty if it would be a home address. This is the only place that names a country or city: captions, slides and the website stay without one.
- **Custom button** (Edit page › Header › Buttons › Custom button)

  ```
  Visit website
  https://pro-host.tech/list-your-office?utm_source=linkedin&utm_medium=page_button&utm_campaign=li_page
  ```
  Changed 14 Dec 2026 (your OK): the button opens the office-owner form, tagged LinkedIn, so a lead from it arrives marked LinkedIn (admin email, alerts, address book). If you already set pro-host.tech/li (the app stores), replace it with this link; the posts still link to the app.
- **Arabic version** (Edit page › Page info › Manage languages (Add language › Arabic))

  ```
  Name: ProHost
  
  Tagline:
  أجّر مكاتب وعيادات واستوديوهات بالساعة، بالشيفت، باليوم أو بالشهر. على Google Play و App Store.
  
  Overview:
  ProHost تطبيق لتأجير مساحات الشغل عَ قدّ الوقت يلّي بتحتاجو. أصحاب المكاتب والعيادات والاستوديوهات وقاعات الاجتماعات والتدريب بيعرضوا مساحتهم، والمحترفين بيحجزوا بس الساعات يلّي بيستعملوها.
  
  لأصحاب المساحات
  • إنت بتختار كيف بتتأجّر كل غرفة: بالساعة، بالشيفت، باليوم أو بالشهر، أو بالمقعد للورش والتدريب. وفيك تجمعن بنفس الإعلان.
  • أسعارك إلك، والقبول أو الرفض إلك. طلبات الحجز بتوصل عالتطبيق، والمستأجر بيحكيك مباشرة عالواتساب.
  • بلا عمولة على الحجز.
  
  للمحترفين
  • المعالجين والأخصائيين النفسيين، الاستشاريين، المدرّبين، الكوتشز والفريلانسرز بيلاقوا غرفة عالخريطة وبيطلبوا الساعات يلّي بدّن ياها.
  • البحث والحجز ببلاش.
  
  على Google Play و App Store، بالعربي والإنكليزي.
  الموقع: https://pro-host.tech
  إنستغرام: @prohost.app
  ```
  People whose LinkedIn is in Arabic see this version.
- **Your profile** (Your profile › Add section › Position)

  ```
  Title: Founder
  Company: ProHost (pick the Page from the list so its logo shows)
  Employment type: Self-employed
  ```
  Start date: when you started ProHost. Optionally add "Founder, ProHost" to your headline.
- **First Page post, featured** (Post P1 on Mon 7 Dec, then its ••• menu › Feature on top of Page)
  The Page should not be empty when people arrive from your founder post.

## Founder post (Your personal profile (not the Page)): Tue 8 Dec 09:30, only after the Page is complete

Publish only when every Page item above is ticked and P1 is live and featured. If that isn't true on Tue 8 Dec, wait: the date moves, the order doesn't.

English:
```
I've been building something, and today I'm introducing it here: ProHost.

The idea is simple. A lot of rooms sit empty for most of the week: clinics, offices, studios, meeting and training rooms, paid for by the month and used for a few hours. At the same time, many professionals need a room for a few hours, not a lease.

ProHost connects the two.
→ Space owners list a room and choose how it's rented: by the hour, the shift, the day or the month, or per seat for workshops. Their prices, their yes or no, no booking commission.
→ Professionals find a room on the map, pick the hours they need and send a request. Searching and booking are free.
→ Both sides talk directly on WhatsApp.

ProHost is live on Google Play and the App Store, and the ProHost page is now open here on LinkedIn. Follow @ProHost for short, practical posts on flexible workspace.

If you own a room that sits empty, or you've ever paid a full month for a few hours a week, I'd love to hear from you in the comments.

Get the app: https://pro-host.tech/get?utm_source=linkedin&utm_medium=social&utm_campaign=li_founder

#ProHost #FlexibleWorkspace #Founder
```

Arabic (optional, a separate post on another day):
```
صرلي فترة عم بشتغل على شي، واليوم حابب عرّفكن عليه هون: ProHost.

الفكرة بسيطة. في غرف كتير بتضل فاضية أغلب الجمعة: عيادات، مكاتب، استوديوهات، قاعات اجتماعات وتدريب، بتندفع بالشهر وبتنستعمل كم ساعة. وبنفس الوقت في محترفين كتار بدّن غرفة لكم ساعة، مش عقد.

ProHost بيجمع الطرفين.
← صاحب المساحة بيعرض غرفته وبيختار كيف بتتأجّر: بالساعة، بالشيفت، باليوم أو بالشهر، أو بالمقعد للورش. أسعارو إلو، والقبول أو الرفض إلو، وبلا عمولة على الحجز.
← المحترف بيلاقي غرفة عالخريطة، بيختار الساعات يلّي بدّو ياها وبيبعت طلب. البحث والحجز ببلاش.
← والطرفين بيحكوا بعض مباشرة عالواتساب.

ProHost موجود على Google Play و App Store، وصفحة ProHost صارت مفتوحة هون عاللينكد إن. تابعوا @ProHost.

إذا عندك غرفة بتضل فاضية، أو دفعت شهر كامل عَ كم ساعة بالجمعة، خبّرني بالكومنتات.

نزّل التطبيق: https://pro-host.tech/get?utm_source=linkedin&utm_medium=social&utm_campaign=li_founder_ar
```

Optional, only if it is true, in your own words: one or two lines on why this matters to you (for example your own experience with a room that sat empty part of the week). Put them after "ProHost connects the two" block. Claude didn't write this part for you because only you know it.

1. Post it from your own profile (Start a post at the top of your feed), in English, Arabic or both as two separate posts on different days.
2. Type @ProHost and pick the Page from the list, so the name turns blue and links to the Page. Replace the plain @ProHost in the text with it.
3. No media is needed. If you add one, use a real photo of you, or the P1 PDF "What ProHost does, in 7 slides".
4. Post it live (not scheduled) so you can answer the first comments yourself in the first hour.
5. Then, as the Page, repost it: switch to the Page admin view, find the post under Activity › Mentions (or open it) and choose Repost.
6. The same day: Page admin view › Invite to follow (top right) › invite your relevant connections. LinkedIn gives the Page a monthly number of invitations.

## Page posts (10:00 Beirut)

| # | Day | Format | For | Media | Link |
|---|---|---|---|---|---|
| P1 | Mon 7 Dec | document | Everyone | `documents/prohost-what-we-do-7-slides.pdf` | `pro-host.tech/get?utm_source=linkedin&utm_medium=social&utm_campaign=li_p1_intro` |
| P2 | Wed 9 Dec | video | Space owners | `videos/linkedin-v1-empty-office-en.mp4` | `pro-host.tech/reddecember?utm_source=linkedin&utm_medium=social&utm_campaign=li_p2_v1` |
| P3 | Thu 10 Dec | image | Therapists and psychologists | `posts/linkedin-post14_psychologists.jpg` | `pro-host.tech/get?utm_source=linkedin&utm_medium=social&utm_campaign=li_p3_therapists` |
| P4 | Mon 14 Dec | document | Space owners | `documents/prohost-one-room-five-ways.pdf` | `pro-host.tech/list-your-space?utm_source=linkedin&utm_medium=social&utm_campaign=li_p4_fiveways` |
| P5 | Wed 16 Dec | video | Professionals | `videos/linkedin-v2-whole-month-en.mp4` | `pro-host.tech/get?utm_source=linkedin&utm_medium=social&utm_campaign=li_p5_v2` |
| P6 | Thu 17 Dec | image | Brokers, consultants, advisers | `posts/linkedin-post15_insurance_brokers.jpg` | `pro-host.tech/get?utm_source=linkedin&utm_medium=social&utm_campaign=li_p6_meetings` |
| P7 | Mon 21 Dec | text | Space owners | none | `pro-host.tech/reddecember?utm_source=linkedin&utm_medium=social&utm_campaign=li_p7_rd` |
| P8 | Tue 22 Dec | video | Everyone | `videos/linkedin-v3-by-the-hour-en.mp4` | `pro-host.tech/get?utm_source=linkedin&utm_medium=social&utm_campaign=li_p8_v3` |
| P9 | Wed 23 Dec | image | Coworking operators | `posts/linkedin-post16_coworking_spaces.jpg` | `pro-host.tech/list-your-space?utm_source=linkedin&utm_medium=social&utm_campaign=li_p9_coworking` |
| P10 | Mon 28 Dec | image | Space owners | `posts/linkedin-post12_add_price_publish.jpg` | `pro-host.tech/list-your-space?utm_source=linkedin&utm_medium=social&utm_campaign=li_p10_howto` |
| P11 | Tue 29 Dec | video | Everyone | `videos/linkedin-v4-two-winners-en.mp4` | `pro-host.tech/get?utm_source=linkedin&utm_medium=social&utm_campaign=li_p11_v4` |
| P12 | Wed 30 Dec | text | Space owners | none | `pro-host.tech/reddecember?utm_source=linkedin&utm_medium=social&utm_campaign=li_p12_rd` |

### P1 · Mon 7 Dec 10:00 · document · Everyone
- Document title: **What ProHost does, in 7 slides**
- After it is live: ••• › Feature on top of Page.

```
Clinics sit empty for part of the week. Professionals need a room for a few hours, not a lease.

ProHost connects the two. Owners list offices, clinics and studios; professionals find a room on the map and book only the hours they need: by the hour, the shift, the day or the month.

How it works, in 7 slides 👉

Get the app on Google Play or the App Store: https://pro-host.tech/get?utm_source=linkedin&utm_medium=social&utm_campaign=li_p1_intro

#ProHost #FlexibleWorkspace #WorkspaceRental
```

### P2 · Wed 9 Dec 10:00 · video · Space owners
- Thumbnail: `marketing/kit-december/grid-covers/grid-cover-v1-empty-office-en.jpg`

```
Every empty hour in your office is income you never see.

List it on ProHost and professionals book it by the hour, the shift, the day or the month. Your prices, your yes or no, no booking commission.

🎁 Red December: new hosts get the first year of ProHost Premium (1 listing, yearly plan) free with code REDDECEMBER, until 31 December. After the free year it renews yearly unless cancelled; the store shows the price and the date before you confirm.

https://pro-host.tech/reddecember?utm_source=linkedin&utm_medium=social&utm_campaign=li_p2_v1

#ProHost #RedDecember #SpaceOwners
```

### P3 · Thu 10 Dec 10:00 · image · Therapists and psychologists
- Alt text: ProHost post on white: "For psychologists. Book the shift, not the lease. Calm therapy rooms by the morning, afternoon or hour." Orange band: "Need a room? Tell us in the comments what you need."

```
You see clients two mornings a week. Your room shouldn't cost you five days.

On ProHost, therapists and psychologists book calm, private rooms by the shift or by the hour and pay only for the time they use.

Looking for a room for your practice? Tell us in the comments what you need.

https://pro-host.tech/get?utm_source=linkedin&utm_medium=social&utm_campaign=li_p3_therapists

#ProHost #PrivatePractice #Therapists
```

### P4 · Mon 14 Dec 10:00 · document · Space owners
- Document title: **One room, five ways to rent it**

```
One room can earn in five different ways.

On ProHost, owners choose how each room is rented: by the hour, by the shift, by the day, by the month, or per seat for workshops and training. One listing can mix them, and you keep your prices and your yes or no.

A short guide in 8 slides 👉

List your space: https://pro-host.tech/list-your-space?utm_source=linkedin&utm_medium=social&utm_campaign=li_p4_fiveways

#ProHost #SpaceOwners #FlexibleWorkspace
```

### P5 · Wed 16 Dec 10:00 · video · Professionals
- Thumbnail: `marketing/kit-december/grid-covers/grid-cover-v2-whole-month-en.jpg`

```
Paying a whole month for a room you use six hours a week?

On ProHost, therapists, consultants, trainers and other professionals find a clinic, an office or a studio on the map, pick their hours (Tuesday 4–7 pm? done) and send a request. The owner accepts, and you talk directly on WhatsApp.

Searching and booking are free.

https://pro-host.tech/get?utm_source=linkedin&utm_medium=social&utm_campaign=li_p5_v2

#ProHost #Freelancers #WorkspaceByTheHour
```

### P6 · Thu 17 Dec 10:00 · image · Brokers, consultants, advisers
- Alt text: ProHost post on navy: "For insurance brokers. A proper room for client meetings. Book a meeting room by the hour, only when you have an appointment." Orange button: "Ask us in the comments."

```
Client meetings don't follow a timetable, so your meeting room shouldn't either.

Brokers, consultants and advisers book a professional room on ProHost by the hour, only when an appointment is set.

Ask in the comments and we'll point you to rooms that fit.

https://pro-host.tech/get?utm_source=linkedin&utm_medium=social&utm_campaign=li_p6_meetings

#ProHost #MeetingRoom #Consultants
```

### P7 · Mon 21 Dec 10:00 · text · Space owners

```
Own an office, a clinic or a studio that sits empty part of the week?

Until 31 December, new hosts get the first year of ProHost Premium free with code REDDECEMBER: one listing, yearly plan, 12 months free. Publish your space, receive booking requests and manage availability.

After the free year it renews yearly unless cancelled; the store shows the price and the date before you confirm.

On Google Play and the App Store: https://pro-host.tech/reddecember?utm_source=linkedin&utm_medium=social&utm_campaign=li_p7_rd

#ProHost #RedDecember #SpaceOwners
```

### P8 · Tue 22 Dec 10:00 · video · Everyone
- Thumbnail: `marketing/kit-december/grid-covers/grid-cover-v3-by-the-hour-en.jpg`

```
Hotels rent by the night. What if offices and clinics rented by the hour?

ProHost connects people who have space (clinics, offices, studios, meeting rooms) with professionals who need it for a few hours, a shift, a day or a month.

On Google Play and the App Store: https://pro-host.tech/get?utm_source=linkedin&utm_medium=social&utm_campaign=li_p8_v3

#ProHost #ClinicSpace #WorkspaceByTheHour
```

### P9 · Wed 23 Dec 10:00 · image · Coworking operators
- Alt text: ProHost post on white: "For coworking spaces. Fill your quiet hours. Rent your meeting and training rooms by the hour, day or per seat." Below: "List your rooms on ProHost. Ask us in the comments how to start."

```
Quiet hours in a coworking space are income waiting to happen.

Coworking operators list their meeting and training rooms on ProHost and rent them by the hour, by the day, or per seat for workshops, alongside their memberships.

Run a coworking space? Ask in the comments how to start.

https://pro-host.tech/list-your-space?utm_source=linkedin&utm_medium=social&utm_campaign=li_p9_coworking

#ProHost #CoworkingSpace #FlexibleWorkspace
```

### P10 · Mon 28 Dec 10:00 · image · Space owners
- Alt text: ProHost post on white: "How it works. Add it. Price it. Publish it. Photos, prices by the hour, shift or day. Tenants reach you on WhatsApp." Orange band: "Questions? Ask us in the comments."

```
Add it. Price it. Publish it.

List a room in minutes: upload photos, set a price by the hour, shift or day, and publish. Booking requests arrive in the app, and tenants reach you directly on WhatsApp.

Want a walk-through? Ask in the comments.

https://pro-host.tech/list-your-space?utm_source=linkedin&utm_medium=social&utm_campaign=li_p10_howto

#ProHost #ListYourSpace #WorkspaceRental
```

### P11 · Tue 29 Dec 10:00 · video · Everyone
- Thumbnail: `marketing/kit-december/grid-covers/grid-cover-v4-two-winners-en.jpg`

```
One clinic. Two winners.

The owner fills empty afternoons. The therapist books only the hours they need, without paying for a whole month.

Hosts: the first year of ProHost Premium is free with code REDDECEMBER until 31 December (1 listing, yearly plan; renews yearly unless cancelled). Professionals: searching and booking are free.

https://pro-host.tech/get?utm_source=linkedin&utm_medium=social&utm_campaign=li_p11_v4

#ProHost #ClinicSpace #RedDecember
```

### P12 · Wed 30 Dec 10:00 · text · Space owners

```
Last call for Red December: the last day to join is tomorrow, 31 December.

If you own an office, a clinic or a studio, join ProHost with code REDDECEMBER and your first year of ProHost Premium (1 listing, yearly plan) is free. After the free year it renews yearly unless cancelled; the store shows the price and the date before you confirm.

https://pro-host.tech/reddecember?utm_source=linkedin&utm_medium=social&utm_campaign=li_p12_rd

#ProHost #RedDecember #SpaceOwners
```

## How to post and schedule (Page admin view)

- **open**: On a computer (easier than the phone for thumbnails, alt text and document titles), open linkedin.com. Me (top right) › under Manage, click ProHost. You are now in the Page admin view. Create › Start a post. Check that the box says ProHost at the top, not your own name.
- **image**: Click the photo icon, pick the JPG. In the image editor click Alt text, paste the alt text, Save, then Next.
- **video**: Click the photo/video icon, pick the MP4 (the sound is in the video). Click the pencil (Edit) on the video › Thumbnail › Upload › pick the grid cover JPG › Save, then Next.
- **document**: Click + (More) › Add a document › Choose file › pick the PDF. Type the document title exactly as given, then Done.
- **text**: Nothing to attach: paste the caption only.
- **schedule**: Paste the caption (the link stays in the text; LinkedIn shows no link preview when media is attached). Click the clock next to Post › pick the date and 10:00 (check the time zone shown is Beirut) › Next › Schedule. To check or change: the clock again › View all scheduled posts. If the clock is missing for a post type, post it live at the planned time.
- **after**: Answer comments as ProHost the same day: in the Page admin view, Activity › Comments, or on the post switch the commenting avatar to ProHost. The assistant answers comments too, within about 90 minutes: check the Page's comments once a day and answer the ones it flagged to you; don't write that an AI replies on LinkedIn until you've seen it answer a real comment. Tick the post on this page when it is scheduled, and again when it is live.

## LinkedIn API (approved and connected 13 Dec 2026)

- Done 13 Dec: LinkedIn approved the Community Management API (Development tier: 100 calls a day, no notifications), and you pressed Connect LinkedIn. Claude checked everything end to end without posting: the connection (token active for 59 days and renewing itself, all 3 permissions, the ProHost organization, LinkedIn switched on), then fixed four things: LinkedIn had retired the API version the agent used (every call was refused), post text now keeps ( ) @ _ # as written, replies sit under the comment they answer, and the console's LinkedIn card refreshes by itself after Connect.
- Now: the assistant reads the 3 newest Page posts every 90 minutes and answers comments (Live mode): a short public answer to questions, thanks for kind words, anything negative or a partnership lead is flagged to you.
- Posting through the API: single-image posts from captions.json with lipublish (dry run first, your OK per post). Text, PDF document and video posts aren't wired yet: ask Claude if you want them, otherwise post those by hand from this kit.
- post13 ("Ask ProHost", about the assistant answering in comments) can go out once you've seen it answer a real LinkedIn comment.
- Within 12 months: request the Standard tier (Developer Portal › My Apps › Products › Community Management API › Request upgrade: a form and a screen recording of the app in use).
- In early July 2027 Claude moves the agent to a newer LinkedIn API version (you get an email reminder from May 2027).
