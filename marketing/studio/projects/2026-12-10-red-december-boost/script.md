# Script: Red December boost ad v2 (Reel, 24.9 s EN / 28.0 s AR, 3D)

v2 (10 Dec 2026, the owner's notes on v1): Lebanese accent; أسبوع (never جمعة for "week"), ديسمبر (never كانون الأوّل);
make it clear that listing your space is the only paid part and that it is free this December; a light line that booking a
clinic is always free; more modern, more 3D. The English got the same content changes so the two stay a pair.

Voice: EN `scripts/marketing/rdad_en.json` (Chirp 3 HD Achird, en-GB, CI `voiceover.yml`); AR `rdad_ar.json` lines are the
script of record, spoken by ElevenLabs v4 voice **Fadi** (Levantine) through Creative Claw (Chirp 3 HD has no Lebanese
accent and Vertex stays off). Line times are real (`report.json`, voice mixed at 0 s); word times come from silencedetect on
the voice file (ElevenLabs' own word timings run ~0.3 s late). `reel.html` reads both from its `R` table.

| Beat | EN line (s) | AR line (s) | On screen (muted works) | Motion (3D) | Sound |
|---|---|---|---|---|---|
| A hook | 1 · 0.25–1.99 "Your clinic costs you money every day." | 0.25–2.61 "عيادتك عم تكلّفك مصاري، كلّ يوم." | kicker "For clinic & office owners"; "Your office→space→clinic"; "costs you money"; "every day." + underline | the word rolls on a 3D prism; a tilted, swaying 3D clock drops tumbling coins on "money"; a perspective floor glides toward us; shake on "every day" | clicks, swish, ticks, sparkle, impact |
| B problem | 2 · 2.35–4.23 "But most of the week, it's empty." | 3.05–4.97 "بس أغلب الأسبوع... فاضية." | "Your week" / "Most of the week, it's empty."; a week board 7 × 4 | horizontal cube turn; 28 blocks rise from a 3D board, 23 sink to empty slots on "empty" | whoosh, pops, swish, impact |
| B answer | 3a · 4.59–7.76 "On Pro-Host, doctors and therapists book those empty hours:" | 5.39–9.16 "عَ Pro Host، في دكاترة ومعالجين بيحجزوا هالساعات الفاضية:" | "On ProHost, doctors & therapists book the empty hours."; legend In use / Empty / Booked on ProHost | orange ✓ blocks spring up in the empty slots while the board orbits | swish, pops, chime |
| C how | 3b · 8.11–9.99 "by the hour, the shift or the day." | 9.51–11.55 "بالساعة، بالشيفت، أو باليوم." | "Rent it" + three slabs "by the hour / shift / day", each on its word | vertical cube; extruded slabs fly in from depth and land on the word, the stack floats | swish + pop per slab |
| D1 the paid part | 4 · 10.35–12.75 "Listing your space is the only part you pay for." | 11.9–14.91 "الشي الوحيد اللي بيندفع عليه، إنّك تنزّل مساحتك." | "For hosts" / "Listing your space is the only part you pay for."; phone: "Your clinic", Listed toggle, "List your space"; tag "Premium" | fly-through (C rushes past the camera); a thick 3D phone sways; the Listed toggle switches and a Premium tag drops and swings | riser, whoosh, swish, click, chime |
| D2 the offer | 5 · 13.11–16.8 "This December, with code Red December, your first year is free." | 15.23–19.1 "بس بديسمبر، مع الكود Red December، أوّل سنة ببلاش!" | "Red December" / "This December, with code"; gold slab types REDDECEMBER; extruded 12 + "months of Premium,"; FREE / ببلاش stamp; fine print | full-screen card flip; the code slab drops flat; the 3D 12 turns to show its depth; the stamp slams from the camera; 3D gold confetti | riser, whoosh, impact, typing, ticks, impact |
| E action | 6 · 17.16–20.61 "Download Pro-Host and list your office or clinic before the end of December." | 19.41–22.93 "نزّل Pro Host، وحطّ مكتبك أو عيادتك، قبل آخر ديسمبر." | grid-look end card: logo, "Download ProHost", "List your office or clinic before 31 December.", store badges, fine print, "Code REDDECEMBER · Link in bio" | the card swings shut like a door; the logo mark spins once; badges flip down | whoosh, sparkle, pops, chime |
| E aside | 7 · 20.97–23.23 "Looking for a clinic? Booking is always free." | 23.36–26.43 "وإذا عم تفتّش عَ عيادة؟ الحجز دايماً ببلاش." | chip "Looking for a clinic? Booking is always free." | the chip flips in; "Booking is always free." pops on its words | swish, chime |

Fine print (offerClaims.ts): "New hosts · 1 listing, yearly plan · use the code by 31 Dec. After the free year it renews
yearly unless cancelled." (The code ends 31 Dec; the free period is 12 months. Never write "free until 31 Dec".)
"Booking is free. Hosting is Premium." is an approved claim (`public/index.html`, `marketing/README.md`).
No URL, no price, no people, no place names, no "studio" in the video.
