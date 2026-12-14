"""ProHost on LinkedIn, December 2026: the Page kit, the founder post and 12 Page posts, posted by hand from the Page (the
Community Management API was approved and connected on 13 Dec 2026: the assistant answers comments). One source for README.md, plan.json and the owner's artifact page.
usage: python3 marketing/linkedin/plan.py [--site <dir>]   (--site also copies the media and writes <dir>/index.html from page.html)"""
import json, pathlib, shutil, subprocess, sys
HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
U = lambda path, c: f"https://pro-host.tech/{path}?utm_source=linkedin&utm_medium=social&utm_campaign={c}"

RD_TERMS = ("After the free year it renews yearly unless cancelled; the store shows the price and the date before you confirm.")

PAGE = {
    "status": "Community Management API: approved 13 Dec 2026 (Development tier) and connected the same day. Page posts are still made "
              "by hand from this kit (or through the API, your OK per post). The AI assistant now reads the 3 newest Page posts every "
              "90 minutes and answers comments as ProHost; anything negative is flagged to you instead.",
    "fields": [
        {"id": "s1", "label": "Logo", "where": "Page admin view › Edit page › Header › Logo",
         "file": "page/prohost-linkedin-logo-400.png", "note": "400 × 400 PNG, the checkmark on paper. A navy version is in the downloads if you prefer it."},
        {"id": "s2", "label": "Cover image", "where": "Edit page › Header › Cover image",
         "file": "page/prohost-linkedin-cover-2256x382.png",
         "note": "1128 × 191 at double size. The text starts right of the logo, so nothing hides under it on a computer; check it once on your phone."},
        {"id": "s3", "label": "Page name", "where": "Edit page › Page info › Name", "value": "ProHost"},
        {"id": "s4", "label": "Tagline", "where": "Edit page › Page info › Tagline", "limit": 120,
         "value": "Rent offices, clinics and studios by the hour, the shift, the day or the month. On Google Play and the App Store."},
        {"id": "s5", "label": "Overview (About)", "where": "Edit page › Details › Overview", "limit": 2000,
         "value": "ProHost is an app for renting workspace by the time you need. Space owners list offices, clinics, studios, meeting rooms "
                  "and training rooms, and professionals book only the hours they use.\n\n"
                  "For space owners\n"
                  "• Choose how each room is rented: by the hour, the shift, the day or the month, or per seat for workshops and training. "
                  "One listing can mix them.\n"
                  "• Your prices, your yes or no. Booking requests arrive in the app, and tenants reach you directly on WhatsApp.\n"
                  "• No booking commission.\n\n"
                  "For professionals\n"
                  "• Therapists, psychologists, consultants, trainers, coaches and freelancers find a room on the map and request the hours they need.\n"
                  "• Searching and booking are free.\n\n"
                  "On Google Play and the App Store, in English and Arabic.\n"
                  "Website: https://pro-host.tech\n"
                  "Instagram: @prohost.app"},
        {"id": "s6", "label": "Website", "where": "Edit page › Details › Website URL", "value": "https://pro-host.tech"},
        {"id": "s7", "label": "Industry", "where": "Edit page › Details › Industry", "value": "Internet Marketplace Platforms",
         "note": "If LinkedIn doesn't offer it, pick Technology, Information and Internet."},
        {"id": "s8", "label": "Company size", "where": "Edit page › Details › Company size", "value": "",
         "note": "Your true size: 0–1 employees if it is only you, 2–10 if others work on it."},
        {"id": "s9", "label": "Company type", "where": "Edit page › Details › Company type", "value": "",
         "note": "Your true legal form. Sole proprietorship matches the website footer (ProHost operated by you); Privately held only if ProHost is a registered company."},
        {"id": "s10", "label": "Founded", "where": "Edit page › Details › Year founded", "value": "", "note": "The year ProHost first went live."},
        {"id": "s11", "label": "Specialties", "where": "Edit page › Details › Specialties (add one at a time)",
         "value": "Flexible workspace\nHourly office rental\nClinic room rental\nTherapy room rental\nMeeting room rental\nTraining room rental\n"
                  "Studio rental\nCoworking\nSpace sharing\nWorkspace marketplace"},
        {"id": "s12", "label": "Location", "where": "Edit page › Locations › Add location",
         "value": "Country/Region: Lebanon\nCity: Beirut",
         "note": "Tick Primary. The street address is optional: leave it empty if it would be a home address. This is the only place "
                 "that names a country or city: captions, slides and the website stay without one."},
        {"id": "s13", "label": "Custom button", "where": "Edit page › Header › Buttons › Custom button",
         "value": "Visit website\nhttps://pro-host.tech/list-your-office?utm_source=linkedin&utm_medium=page_button&utm_campaign=li_page",
         "note": "Changed 14 Dec 2026 (your OK): the button opens the office-owner form, tagged LinkedIn, so a lead from it arrives "
                 "marked LinkedIn (admin email, alerts, address book). If you already set pro-host.tech/li (the app stores), replace it "
                 "with this link; the posts still link to the app."},
        {"id": "s14", "label": "Arabic version", "where": "Edit page › Page info › Manage languages (Add language › Arabic)",
         "value": "Name: ProHost\n\nTagline:\nأجّر مكاتب وعيادات واستوديوهات بالساعة، بالشيفت، باليوم أو بالشهر. على Google Play و App Store.\n\n"
                  "Overview:\n"
                  "ProHost تطبيق لتأجير مساحات الشغل عَ قدّ الوقت يلّي بتحتاجو. أصحاب المكاتب والعيادات والاستوديوهات وقاعات الاجتماعات "
                  "والتدريب بيعرضوا مساحتهم، والمحترفين بيحجزوا بس الساعات يلّي بيستعملوها.\n\n"
                  "لأصحاب المساحات\n"
                  "• إنت بتختار كيف بتتأجّر كل غرفة: بالساعة، بالشيفت، باليوم أو بالشهر، أو بالمقعد للورش والتدريب. وفيك تجمعن بنفس الإعلان.\n"
                  "• أسعارك إلك، والقبول أو الرفض إلك. طلبات الحجز بتوصل عالتطبيق، والمستأجر بيحكيك مباشرة عالواتساب.\n"
                  "• بلا عمولة على الحجز.\n\n"
                  "للمحترفين\n"
                  "• المعالجين والأخصائيين النفسيين، الاستشاريين، المدرّبين، الكوتشز والفريلانسرز بيلاقوا غرفة عالخريطة وبيطلبوا الساعات يلّي بدّن ياها.\n"
                  "• البحث والحجز ببلاش.\n\n"
                  "على Google Play و App Store، بالعربي والإنكليزي.\n"
                  "الموقع: https://pro-host.tech\n"
                  "إنستغرام: @prohost.app",
         "note": "People whose LinkedIn is in Arabic see this version."},
        {"id": "s15", "label": "Your profile", "where": "Your profile › Add section › Position",
         "value": "Title: Founder\nCompany: ProHost (pick the Page from the list so its logo shows)\nEmployment type: Self-employed",
         "note": "Start date: when you started ProHost. Optionally add \"Founder, ProHost\" to your headline."},
        {"id": "s16", "label": "First Page post, featured", "where": "Post P1 on Mon 7 Dec, then its ••• menu › Feature on top of Page",
         "value": "", "note": "The Page should not be empty when people arrive from your founder post."},
    ],
}

FOUNDER = {
    "id": "F", "date": "2026-12-08", "time": "09:30", "where": "Your personal profile (not the Page)",
    "gate": "Publish only when every Page item above is ticked and P1 is live and featured. If that isn't true on Tue 8 Dec, wait: the date moves, the order doesn't.",
    "en": "I've been building something, and today I'm introducing it here: ProHost.\n\n"
          "The idea is simple. A lot of rooms sit empty for most of the week: clinics, offices, studios, meeting and training rooms, "
          "paid for by the month and used for a few hours. At the same time, many professionals need a room for a few hours, not a lease.\n\n"
          "ProHost connects the two.\n"
          "→ Space owners list a room and choose how it's rented: by the hour, the shift, the day or the month, or per seat for workshops. "
          "Their prices, their yes or no, no booking commission.\n"
          "→ Professionals find a room on the map, pick the hours they need and send a request. Searching and booking are free.\n"
          "→ Both sides talk directly on WhatsApp.\n\n"
          "ProHost is live on Google Play and the App Store, and the ProHost page is now open here on LinkedIn. Follow @ProHost for short, "
          "practical posts on flexible workspace.\n\n"
          "If you own a room that sits empty, or you've ever paid a full month for a few hours a week, I'd love to hear from you in the comments.\n\n"
          f"Get the app: {U('get', 'li_founder')}\n\n"
          "#ProHost #FlexibleWorkspace #Founder",
    "ar": "صرلي فترة عم بشتغل على شي، واليوم حابب عرّفكن عليه هون: ProHost.\n\n"
          "الفكرة بسيطة. في غرف كتير بتضل فاضية أغلب الجمعة: عيادات، مكاتب، استوديوهات، قاعات اجتماعات وتدريب، "
          "بتندفع بالشهر وبتنستعمل كم ساعة. وبنفس الوقت في محترفين كتار بدّن غرفة لكم ساعة، مش عقد.\n\n"
          "ProHost بيجمع الطرفين.\n"
          "← صاحب المساحة بيعرض غرفته وبيختار كيف بتتأجّر: بالساعة، بالشيفت، باليوم أو بالشهر، أو بالمقعد للورش. أسعارو إلو، "
          "والقبول أو الرفض إلو، وبلا عمولة على الحجز.\n"
          "← المحترف بيلاقي غرفة عالخريطة، بيختار الساعات يلّي بدّو ياها وبيبعت طلب. البحث والحجز ببلاش.\n"
          "← والطرفين بيحكوا بعض مباشرة عالواتساب.\n\n"
          "ProHost موجود على Google Play و App Store، وصفحة ProHost صارت مفتوحة هون عاللينكد إن. تابعوا @ProHost.\n\n"
          "إذا عندك غرفة بتضل فاضية، أو دفعت شهر كامل عَ كم ساعة بالجمعة، خبّرني بالكومنتات.\n\n"
          f"نزّل التطبيق: {U('get', 'li_founder_ar')}",
    "optional": "Optional, only if it is true, in your own words: one or two lines on why this matters to you (for example your own "
                "experience with a room that sat empty part of the week). Put them after \"ProHost connects the two\" block. Claude didn't "
                "write this part for you because only you know it.",
    "steps": [
        "Post it from your own profile (Start a post at the top of your feed), in English, Arabic or both as two separate posts on different days.",
        "Type @ProHost and pick the Page from the list, so the name turns blue and links to the Page. Replace the plain @ProHost in the text with it.",
        "No media is needed. If you add one, use a real photo of you, or the P1 PDF \"What ProHost does, in 7 slides\".",
        "Post it live (not scheduled) so you can answer the first comments yourself in the first hour.",
        "Then, as the Page, repost it: switch to the Page admin view, find the post under Activity › Mentions (or open it) and choose Repost.",
        "The same day: Page admin view › Invite to follow (top right) › invite your relevant connections. LinkedIn gives the Page a monthly number of invitations.",
    ],
}

def post(id, date, kind, audience, caption, link, **kw):
    return {"id": id, "date": date, "time": kw.pop("time", "10:00"), "kind": kind, "audience": audience, "caption": caption, "link": link, **kw}

POSTS = [
    post("P1", "2026-12-07", "document", "Everyone",
         "Clinics sit empty for part of the week. Professionals need a room for a few hours, not a lease.\n\n"
         "ProHost connects the two. Owners list offices, clinics and studios; professionals find a room on the map and book only the hours "
         "they need: by the hour, the shift, the day or the month.\n\n"
         "How it works, in 7 slides 👉\n\n"
         "Get the app on Google Play or the App Store: {link}\n\n#ProHost #FlexibleWorkspace #WorkspaceRental",
         U("get", "li_p1_intro"), title="What ProHost does, in 7 slides", file="documents/prohost-what-we-do-7-slides.pdf",
         preview="documents/prohost-what-we-do-7-slides_cover.jpg", slides="doc-a-what-is-prohost", feature=True),
    post("P2", "2026-12-09", "video", "Space owners",
         "Every empty hour in your office is income you never see.\n\n"
         "List it on ProHost and professionals book it by the hour, the shift, the day or the month. Your prices, your yes or no, "
         "no booking commission.\n\n"
         "🎁 Red December: new hosts get the first year of ProHost Premium (1 listing, yearly plan) free with code REDDECEMBER, "
         f"until 31 December. {RD_TERMS}\n\n{{link}}\n\n#ProHost #RedDecember #SpaceOwners",
         U("reddecember", "li_p2_v1"), file="videos/linkedin-v1-empty-office-en.mp4", thumb="kit-december/grid-covers/grid-cover-v1-empty-office-en.jpg"),
    post("P3", "2026-12-10", "image", "Therapists and psychologists",
         "You see clients two mornings a week. Your room shouldn't cost you five days.\n\n"
         "On ProHost, therapists and psychologists book calm, private rooms by the shift or by the hour and pay only for the time they use.\n\n"
         "Looking for a room for your practice? Tell us in the comments what you need.\n\n{link}\n\n#ProHost #PrivatePractice #Therapists",
         U("get", "li_p3_therapists"), file="posts/linkedin-post14_psychologists.jpg",
         alt="ProHost post on white: \"For psychologists. Book the shift, not the lease. Calm therapy rooms by the morning, afternoon or hour.\" "
             "Orange band: \"Need a room? Tell us in the comments what you need.\""),
    post("P4", "2026-12-14", "document", "Space owners",
         "One room can earn in five different ways.\n\n"
         "On ProHost, owners choose how each room is rented: by the hour, by the shift, by the day, by the month, or per seat for workshops "
         "and training. One listing can mix them, and you keep your prices and your yes or no.\n\n"
         "A short guide in 8 slides 👉\n\nList your space: {link}\n\n#ProHost #SpaceOwners #FlexibleWorkspace",
         U("list-your-space", "li_p4_fiveways"), title="One room, five ways to rent it", file="documents/prohost-one-room-five-ways.pdf",
         preview="documents/prohost-one-room-five-ways_cover.jpg", slides="doc-b-five-ways"),
    post("P5", "2026-12-16", "video", "Professionals",
         "Paying a whole month for a room you use six hours a week?\n\n"
         "On ProHost, therapists, consultants, trainers and other professionals find a clinic, an office or a studio on the map, pick their "
         "hours (Tuesday 4–7 pm? done) and send a request. The owner accepts, and you talk directly on WhatsApp.\n\n"
         "Searching and booking are free.\n\n{link}\n\n#ProHost #Freelancers #WorkspaceByTheHour",
         U("get", "li_p5_v2"), file="videos/linkedin-v2-whole-month-en.mp4", thumb="kit-december/grid-covers/grid-cover-v2-whole-month-en.jpg"),
    post("P6", "2026-12-17", "image", "Brokers, consultants, advisers",
         "Client meetings don't follow a timetable, so your meeting room shouldn't either.\n\n"
         "Brokers, consultants and advisers book a professional room on ProHost by the hour, only when an appointment is set.\n\n"
         "Ask in the comments and we'll point you to rooms that fit.\n\n{link}\n\n#ProHost #MeetingRoom #Consultants",
         U("get", "li_p6_meetings"), file="posts/linkedin-post15_insurance_brokers.jpg",
         alt="ProHost post on navy: \"For insurance brokers. A proper room for client meetings. Book a meeting room by the hour, only when you "
             "have an appointment.\" Orange button: \"Ask us in the comments.\""),
    post("P7", "2026-12-21", "text", "Space owners",
         "Own an office, a clinic or a studio that sits empty part of the week?\n\n"
         "Until 31 December, new hosts get the first year of ProHost Premium free with code REDDECEMBER: one listing, yearly plan, "
         "12 months free. Publish your space, receive booking requests and manage availability.\n\n"
         f"{RD_TERMS}\n\nOn Google Play and the App Store: {{link}}\n\n#ProHost #RedDecember #SpaceOwners",
         U("reddecember", "li_p7_rd")),
    post("P8", "2026-12-22", "video", "Everyone",
         "Hotels rent by the night. What if offices and clinics rented by the hour?\n\n"
         "ProHost connects people who have space (clinics, offices, studios, meeting rooms) with professionals who need it for a few hours, "
         "a shift, a day or a month.\n\nOn Google Play and the App Store: {link}\n\n#ProHost #ClinicSpace #WorkspaceByTheHour",
         U("get", "li_p8_v3"), file="videos/linkedin-v3-by-the-hour-en.mp4", thumb="kit-december/grid-covers/grid-cover-v3-by-the-hour-en.jpg"),
    post("P9", "2026-12-23", "image", "Coworking operators",
         "Quiet hours in a coworking space are income waiting to happen.\n\n"
         "Coworking operators list their meeting and training rooms on ProHost and rent them by the hour, by the day, or per seat for "
         "workshops, alongside their memberships.\n\nRun a coworking space? Ask in the comments how to start.\n\n{link}\n\n"
         "#ProHost #CoworkingSpace #FlexibleWorkspace",
         U("list-your-space", "li_p9_coworking"), file="posts/linkedin-post16_coworking_spaces.jpg",
         alt="ProHost post on white: \"For coworking spaces. Fill your quiet hours. Rent your meeting and training rooms by the hour, day or "
             "per seat.\" Below: \"List your rooms on ProHost. Ask us in the comments how to start.\""),
    post("P10", "2026-12-28", "image", "Space owners",
         "Add it. Price it. Publish it.\n\n"
         "List a room in minutes: upload photos, set a price by the hour, shift or day, and publish. Booking requests arrive in the app, "
         "and tenants reach you directly on WhatsApp.\n\nWant a walk-through? Ask in the comments.\n\n{link}\n\n"
         "#ProHost #ListYourSpace #WorkspaceRental",
         U("list-your-space", "li_p10_howto"), file="posts/linkedin-post12_add_price_publish.jpg",
         alt="ProHost post on white: \"How it works. Add it. Price it. Publish it. Photos, prices by the hour, shift or day. Tenants reach you "
             "on WhatsApp.\" Orange band: \"Questions? Ask us in the comments.\""),
    post("P11", "2026-12-29", "video", "Everyone",
         "One clinic. Two winners.\n\n"
         "The owner fills empty afternoons. The therapist books only the hours they need, without paying for a whole month.\n\n"
         "Hosts: the first year of ProHost Premium is free with code REDDECEMBER until 31 December (1 listing, yearly plan; renews yearly "
         "unless cancelled). Professionals: searching and booking are free.\n\n{link}\n\n#ProHost #ClinicSpace #RedDecember",
         U("get", "li_p11_v4"), file="videos/linkedin-v4-two-winners-en.mp4", thumb="kit-december/grid-covers/grid-cover-v4-two-winners-en.jpg"),
    post("P12", "2026-12-30", "text", "Space owners",
         "Last call for Red December: the last day to join is tomorrow, 31 December.\n\n"
         "If you own an office, a clinic or a studio, join ProHost with code REDDECEMBER and your first year of ProHost Premium "
         f"(1 listing, yearly plan) is free. {RD_TERMS}\n\n{{link}}\n\n#ProHost #RedDecember #SpaceOwners",
         U("reddecember", "li_p12_rd")),
]
for p in POSTS:
    p["caption"] = p["caption"].replace("{link}", p["link"])
    assert len(p["caption"]) <= 3000 and "link in bio" not in p["caption"].lower()

HOWTO = {
    "open": ["On a computer (easier than the phone for thumbnails, alt text and document titles), open linkedin.com.",
             "Me (top right) › under Manage, click ProHost. You are now in the Page admin view.",
             "Create › Start a post. Check that the box says ProHost at the top, not your own name."],
    "image": ["Click the photo icon, pick the JPG.", "In the image editor click Alt text, paste the alt text, Save, then Next."],
    "video": ["Click the photo/video icon, pick the MP4 (the sound is in the video).",
              "Click the pencil (Edit) on the video › Thumbnail › Upload › pick the grid cover JPG › Save, then Next."],
    "document": ["Click + (More) › Add a document › Choose file › pick the PDF.", "Type the document title exactly as given, then Done."],
    "text": ["Nothing to attach: paste the caption only."],
    "schedule": ["Paste the caption (the link stays in the text; LinkedIn shows no link preview when media is attached).",
                 "Click the clock next to Post › pick the date and 10:00 (check the time zone shown is Beirut) › Next › Schedule.",
                 "To check or change: the clock again › View all scheduled posts.",
                 "If the clock is missing for a post type, post it live at the planned time."],
    "after": ["Answer comments as ProHost the same day: in the Page admin view, Activity › Comments, or on the post switch the "
              "commenting avatar to ProHost.",
              "The assistant answers comments too, within about 90 minutes: check the Page's comments once a day and answer the ones "
              "it flagged to you; don't write that an AI replies on LinkedIn until you've seen it answer a real comment.",
              "Tick the post on this page when it is scheduled, and again when it is live."],
}

LATER = ["Done 13 Dec: LinkedIn approved the Community Management API (Development tier: 100 calls a day, no notifications), and "
         "you pressed Connect LinkedIn. Claude checked everything end to end without posting: the connection (token active for 59 days "
         "and renewing itself, all 3 permissions, the ProHost organization, LinkedIn switched on), then fixed four things: LinkedIn "
         "had retired the API version the agent used (every call was refused), post text now keeps ( ) @ _ # as written, replies sit "
         "under the comment they answer, and the console's LinkedIn card refreshes by itself after Connect.",
         "Now: the assistant reads the 3 newest Page posts every 90 minutes and answers comments (Live mode): a short public answer "
         "to questions, thanks for kind words, anything negative or a partnership lead is flagged to you.",
         "Posting through the API: single-image posts from captions.json with lipublish (dry run first, your OK per post). Text, PDF "
         "document and video posts aren't wired yet: ask Claude if you want them, otherwise post those by hand from this kit.",
         "post13 (\"Ask ProHost\", about the assistant answering in comments) can go out once you've seen it answer a real LinkedIn comment.",
         "Within 12 months: request the Standard tier (Developer Portal › My Apps › Products › Community Management API › Request "
         "upgrade: a form and a screen recording of the app in use).",
         "In early July 2027 Claude moves the agent to a newer LinkedIn API version (you get an email reminder from May 2027)."]

def plan():
    return {"generated": "2026-12-05", "page": PAGE, "founder": FOUNDER, "posts": POSTS, "howto": HOWTO, "later": LATER}

DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
def day(iso):
    import datetime; d = datetime.date.fromisoformat(iso); return f"{DOW[d.weekday()]} {d.day} Dec"

def readme(P):
    o = ["# ProHost on LinkedIn: Page kit and December plan (posted by hand)", "",
         "Owner's decisions (5 Dec 2026): no Orshot; while LinkedIn reviews the Community Management API (status \"Under review\"), "
         "every Page post is made by hand from the Page; the Page's location is Beirut, Lebanon (the only place that names a country or "
         "city: captions, slides and the website stay without one); the founder post goes out only after the Page is complete.",
         "", "Owner's page with every file, copy button and tick box (ticks saved in its database, collection `ticks`): https://claude.ai/artifact/CwRooQ2drJBLTLhw44c29t. "
         "Regenerate this file and `plan.json` with `python3 marketing/linkedin/plan.py`.", "",
         "## Files", "| What | File |", "|---|---|",
         "| Logo 400 × 400 (paper; navy variant beside it) | `page/prohost-linkedin-logo-400.png` (`-800`, `-navy-400`, `-navy-800`) |",
         "| Cover 1128 × 191 (also at 2×) | `page/prohost-linkedin-cover-1128x191.png`, `page/prohost-linkedin-cover-2256x382.png` |",
         "| Document P1 (7 pages) | `documents/prohost-what-we-do-7-slides.pdf` |",
         "| Document P4 (8 pages) | `documents/prohost-one-room-five-ways.pdf` |",
         "| Images P3, P6, P9, P10 (comment CTA instead of the Instagram DM keyword) | `posts/linkedin-post1*.jpg` (sources `marketing/social/li_post1*.html`) |",
         "| Videos P2, P5, P8, P11 (end card without \"Link in bio\", narration ends before it) | `videos/linkedin-v*-en.mp4` (made by `licut.py`); thumbnails `marketing/kit-december/grid-covers/grid-cover-v*-en.jpg` |",
         "", "Sources: `marketing/studio/projects/2026-12-05-linkedin-page/` (logo, cover, the two documents; `make-pdf.py`).", "",
         "## Page setup (before the founder post)", ""]
    o.append(P["page"]["status"]); o.append("")
    for f in P["page"]["fields"]:
        o.append(f"- **{f['label']}** ({f['where']})" + (f": `{f['file']}`" if f.get("file") else ""))
        if f.get("value"):
            o += ["", "  ```", *["  " + l for l in f["value"].split("\n")], "  ```"]
        if f.get("note"): o.append(f"  {f['note']}")
    F = P["founder"]
    o += ["", f"## Founder post ({F['where']}): {day(F['date'])} {F['time']}, only after the Page is complete", "", F["gate"], "",
          "English:", "```", F["en"], "```", "", "Arabic (optional, a separate post on another day):", "```", F["ar"], "```", "", F["optional"], ""]
    o += [f"{i}. {s}" for i, s in enumerate(F["steps"], 1)]
    o += ["", "## Page posts (10:00 Beirut)", "", "| # | Day | Format | For | Media | Link |", "|---|---|---|---|---|---|"]
    for p in P["posts"]:
        o.append(f"| {p['id']} | {day(p['date'])} | {p['kind']} | {p['audience']} | {('`' + p['file'] + '`') if p.get('file') else 'none'} | `{p['link'].replace('https://', '')}` |")
    for p in P["posts"]:
        o += ["", f"### {p['id']} · {day(p['date'])} {p['time']} · {p['kind']} · {p['audience']}"]
        if p.get("title"): o.append(f"- Document title: **{p['title']}**")
        if p.get("thumb"): o.append(f"- Thumbnail: `marketing/{p['thumb']}`")
        if p.get("alt"): o.append(f"- Alt text: {p['alt']}")
        if p.get("feature"): o.append("- After it is live: ••• › Feature on top of Page.")
        o += ["", "```", p["caption"], "```"]
    o += ["", "## How to post and schedule (Page admin view)", ""]
    for k, v in P["howto"].items():
        o.append(f"- **{k}**: " + " ".join(v))
    o += ["", "## LinkedIn API (approved and connected 13 Dec 2026)", ""] + [f"- {x}" for x in P["later"]]
    return "\n".join(o) + "\n"

if __name__ == "__main__":
    P = plan()
    (HERE / "plan.json").write_text(json.dumps(P, ensure_ascii=False, indent=1) + "\n")
    (HERE / "README.md").write_text(readme(P))
    if "--site" in sys.argv:
        site = pathlib.Path(sys.argv[sys.argv.index("--site") + 1]); med = site / "media"; med.mkdir(parents=True, exist_ok=True)
        files = {f["file"] for f in P["page"]["fields"] if f.get("file")} | {"page/prohost-linkedin-logo-800.png", "page/prohost-linkedin-logo-navy-400.png",
                 "page/prohost-linkedin-cover-1128x191.png"}
        for p in P["posts"]:
            for k in ("file", "preview"):
                if p.get(k): files.add(p[k])
        for f in files:
            (med / f).parent.mkdir(parents=True, exist_ok=True); shutil.copy(HERE / f, med / f)
        for p in P["posts"]:
            if p.get("thumb"):
                dst = med / "thumbs" / pathlib.Path(p["thumb"]).name; dst.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy(ROOT / "marketing" / p["thumb"], dst); p["thumbSite"] = "thumbs/" + dst.name
                sm = med / "thumbs" / ("sm-" + dst.name)
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(dst), "-vf", "scale=270:480", "-q:v", "4", str(sm)], check=True)
                p["thumbSm"] = "thumbs/" + sm.name
            if p.get("slides"):
                out = ROOT / "marketing/studio/projects/2026-12-05-linkedin-page/out"; names = []
                for s in sorted(out.glob(p["slides"] + "-[0-9][0-9].jpg")):
                    d = med / "slides" / s.name; d.parent.mkdir(parents=True, exist_ok=True)
                    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(s), "-vf", "scale=432:540", "-q:v", "4", str(d)], check=True)
                    names.append("slides/" + s.name)
                p["slideImgs"] = names
            if p["kind"] == "image":
                sm = med / "posts" / ("sm-" + pathlib.Path(p["file"]).name)
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(HERE / p["file"]), "-vf", "scale=432:540", "-q:v", "4", str(sm)], check=True)
                p["sm"] = "posts/" + sm.name
        data = json.dumps(P, ensure_ascii=False).replace("<", "\\u003c")
        tasksync = (ROOT / "tools/tasksync/tasksync.js").read_text().replace("</script", "<\\/script")
        (site / "index.html").write_text((HERE / "page.html").read_text().replace("__DATA__", data).replace("__TASKSYNC__", tasksync))
        print("site", site, len(files), "files")
    print("README.md, plan.json written;", len(P["posts"]), "posts")
