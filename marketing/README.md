# ProHost marketing kit

Ten Instagram videos telling one story in the second person: *You're a… / You run a…* → the problem → *With ProHost /
Now you can / Finally…* → the solution in the app → **Download ProHost** + **Red December: the first year of ProHost Premium
(1 listing, yearly plan) free with code REDDECEMBER** (new subscribers, until 31 December 2026; one link for every device:
`pro-host.tech/reddecember`). Videos aimed at professionals add "Booking is free · Premium is for listing your space".

> **RETIRED, do not post (2 Dec 2026, tracker L8).** The rendered videos in `01`–`06` and the recorded voiceovers in
> `audio/voiceovers-english/` and `audio/voiceovers-arabic/` still promise launch offers that have ended. **Post from `red-december-boost/` instead** (the boost ad in EN and AR and the 3-tile grid row, `red-december-boost/README.md`). The `kit-december/` plan was cancelled by the owner on 10 Dec 2026; its files stay as source material.
> These files stay only as source material: to reuse one, re-record its voiceover and re-render it first (`source/README.md`),
> with the offer text from `functions/src/billing/offerClaims.ts` (after 31 December 2026: no offer line at all).

Red December is the only promotion (`functions/src/billing/offerClaims.ts`). The scripts, captions and templates below
already say Red December; the rendered files in `01`–`06` do not.

## Folders

| Folder | What's inside | Use it for |
|---|---|---|
| `01-reels-english-9x16/` | 10 Reels, 1080×1920, 16 s · British English voiceover + music + UI sounds | Instagram/Facebook Reels, Stories, TikTok, YouTube Shorts |
| `02-reels-arabic-9x16/` | the same 10 Reels with the Lebanese Arabic voiceover | Lebanese audience |
| `03-landscape-16x9/` | Reel 1 (space owners) re-laid out at 1920×1080, English and Arabic, + cover | YouTube, LinkedIn, Facebook feed, website, presentations |
| `04-feed-posts-4x5-music/` | the 10 videos as 4:5 feed posts (1080×1350), music + UI sounds, no voice | Instagram/Facebook feed |
| `05-covers/` | `reels-9x16/` covers, `grid-previews-3x4/` (what the profile grid shows), `feed-posts-4x5/` covers | choose as cover when posting |
| `06-silent-videos-9x16/` | the Reels with no audio | re-editing with your own music or voice |
| `audio/` | `voiceovers-english/`, `voiceovers-arabic/` (full 16 s tracks, single lines, timing report) and `music/` (Lyria tracks) | re-mixing |
| `backgrounds/` | the 13 photo backgrounds (Vertex AI, no people, no brands) | other designs |
| `source/` | animation templates, `render.py`, `mix.py`, `export.py` | regenerating everything |
| `red-december-boost/` | the Red December boost ad (EN and AR, 9:16) with covers, the 3-tile grid row (EN and AR) with profile previews, the approval page source | posting now (10 Dec 2026): `red-december-boost/README.md` |
| `studio/` | the content studio: skills-driven research, hooks, scripts, HTML motion kit (camera, motion blur, lint), Remotion explainer and transparent overlays (`studio/README.md`) | new videos, overlays, carousels and thumbnails |

Every file is numbered the same way in every folder: `01-space-owners`, `02-the-app`, `03-psychologist`,
`04-corporate-trainer`, `05-life-coach`, `06-dietitian`, `07-hotel`, `08-medical-center`, `09-training-center`, `10-yoga-studio`.

**Audio mix:** voiceover on top; the post's own Lyria music is dimmed and dips a further ~4 dB whenever the voice speaks;
UI sounds (whoosh on scene changes, pop on cards, click on taps, chime for a new request, sparkle on send/accept, impact
on the offer badge) follow the animation. Everything is levelled to -14 LUFS.

**Before posting:** the Red December offer must be live in both stores (Play offer `red-december` on the 1-listing yearly plan, App
Store offer code REDDECEMBER) and the videos re-rendered with the Red December end card (see above). The download
link goes in your bio: **pro-host.tech/ig** (tagged for Instagram; `/fb`, `/wa`, `/li`, `/qr` for other channels).

## Captions, hashtags and scripts

### 01-space-owners · Space owners (general)
**Caption:**
Your space, earning even on its quiet days. 🗝️ Rent it by the hour, shift, day or month with ProHost.
🎁 Red December: your first year of ProHost Premium (1 listing) free with code REDDECEMBER, until 31 December. pro-host.tech/reddecember

**Hashtags:** #ProHost #OfficeForRent #ClinicForRent #LebanonBusiness #PassiveIncome

**English voiceover** (Achird, male):
> Got an office, a clinic or a studio… sitting empty half the week?  
> With ProHost, rent it by the hour, the shift, the day or the month.  
> Requests, bookings and prices, all in one app.  
> Download ProHost today. This Red December, your first year of Premium is free.  

**Arabic voiceover** (Achird, male):
> عِنْدَك office، clinic أو studio… وقاعِد فاضي نُصّ الجِمْعَة؟  
> مع ProHost، أَجّْرو بِالساعَة، بِالـ shift، بِاليوم أو بِالشَّهِر.  
> الـ requests، الـ bookings والأَسْعار… بِـ app واحِد.  
> نَزِّل ProHost، وبِـ Red December أَوَّل سِنِة Premium بِبَلاش.  

### 02-the-app · The app (general)
**Caption:**
You need a space, not a lease. 📍 Clinics, offices and studios across Lebanon, bookable in a tap.
Download ProHost, it's free to book.

**Hashtags:** #ProHost #WorkspaceLebanon #BeirutFreelancers #CoworkingBeirut #FlexibleWorkspace

**English voiceover** (Sulafat, female):
> Need a space to work, not a lease?  
> Clinics, offices and studios, all on one map.  
> Book by the hour, and chat to the host on WhatsApp.  
> Got a space? Rent it out from the same app.  
> Download ProHost today. This Red December, your first year of Premium is free.  

**Arabic voiceover** (Sulafat, female):
> بَدَّك مَحَل تِشْتِغِل فيه… مِش عَقْد؟  
> مع ProHost، الـ clinics والـ offices كِلُّن عَ الـ map.  
> احْجُز بِالساعَة، وِحْكي الـ host عَ WhatsApp.  
> وإذا عِنْدَك space، أَجّْرا مِن نَفْس الـ app.  
> نَزِّل ProHost، وبِـ Red December أَوَّل سِنِة Premium بِبَلاش.  

### 03-psychologist · Psychologist (by the shift)
**Caption:**
Two mornings a week? Then pay for two mornings. 🧠 Book therapy rooms by the shift.
Download ProHost, free to book.

**Hashtags:** #PsychologistLebanon #TherapistLife #PrivatePractice #TherapyRoom #ProHost

**English voiceover** (Algieba, male):
> You're a psychologist. You don't need a clinic all week, just two mornings?  
> Now you can book the morning shift on Tuesdays and Thursdays with ProHost, and only pay for your time.  
> Download ProHost, booking's free. Got a space? This Red December, Premium's first year is free.  

**Arabic voiceover** (Algieba, male):
> إنتَ psychologist، وما بْتِحْتاج clinic كِل الجِمْعَة… بَس يومين؟  
> هَلَّأ فيك، مع ProHost، تِحْجُز الـ morning shift التَّلاتا والخَميس، وتِدْفَع بَس عَ وَئْتَك.  
> نَزِّل ProHost، الـ booking بِبَلاش… وإذا عِنْدَك space، بِـ Red December أَوَّل سِنِة Premium بِبَلاش.  

### 04-corporate-trainer · Corporate trainer (per attendee)
**Caption:**
18 trainees, zero stress. 🎤 Training rooms priced per seat, coffee break included.
Download ProHost and book in a minute.

**Hashtags:** #CorporateTraining #TrainingRoom #WorkshopLebanon #ConferenceRoom #ProHost

**English voiceover** (Despina, female):
> You're a trainer with eighteen people on Saturday… and no proper room?  
> With ProHost, conference rooms are priced per seat. Set the headcount, add a coffee break, and send your request.  
> Download ProHost, booking's free. Got a space? This Red December, Premium's first year is free.  

**Arabic voiceover** (Despina, female):
> إنتَ trainer، وعِنْدَك workshop لَتْمَنْطَعْش شَخْص… وما في قاعَة؟  
> مع ProHost، الـ conference room بِسِعْر عَ الشَّخْص: بِتْحُط العَدَد، بْتْزيد coffee break، وبْتِبْعَت الـ request.  
> نَزِّل ProHost، الـ booking بِبَلاش… وإذا عِنْدَك space، بِـ Red December أَوَّل سِنِة Premium بِبَلاش.  

### 05-life-coach · Life coach (by the hour)
**Caption:**
Two sessions today. Not a month's rent. ✨ Book a quiet room by the hour.
Download ProHost, free to book.

**Hashtags:** #LifeCoachLebanon #CoachingSessions #HourlyOffice #BeirutFreelancers #ProHost

**English voiceover** (Umbriel, male):
> You're a life coach with two sessions today. Why pay a whole month's rent?  
> Finally, you can book a room by the hour. See what's free, pick your time, and you're done.  
> Download ProHost, booking's free. Got a space? This Red December, Premium's first year is free.  

**Arabic voiceover** (Umbriel, male):
> إنتَ life coach، وعِنْدَك جَلْسْتَيْن اليوم… ليش تِدْفَع إيجار شَهِر؟  
> أَخيراً فيك تِحْجُز room بِالساعَة: بْتْشوف شو فاضي، بِتْنَقّي الساعَة، وخَلْصِت.  
> نَزِّل ProHost، الـ booking بِبَلاش… وإذا عِنْدَك space، بِـ Red December أَوَّل سِنِة Premium بِبَلاش.  

### 06-dietitian · Dietitian (monthly)
**Caption:**
Your own clinic, no long lease. 🥗 Month to month, extend whenever you grow.
Download ProHost.

**Hashtags:** #DietitianLebanon #NutritionClinic #ClinicForRent #PrivateClinic #ProHost

**English voiceover** (Callirrhoe, female):
> You're a dietitian, ready for your own clinic… but not a long lease?  
> With ProHost, rent a ready-made clinic month to month, and grow whenever you like.  
> Download ProHost, booking's free. Got a space? This Red December, Premium's first year is free.  

**Arabic voiceover** (Callirrhoe, female):
> إنتَ dietitian وجاهِز لَـ clinic إِلَك… بَس بلا عَقْد طَويل؟  
> مع ProHost بْتِسْتَأْجِر clinic جاهْزِة شَهِر بِشَهِر، وبْتْكَبِّر وَئْت ما بَدَّك.  
> نَزِّل ProHost، الـ booking بِبَلاش… وإذا عِنْدَك space، بِـ Red December أَوَّل سِنِة Premium بِبَلاش.  

### 07-hotel · Hotel (meeting rooms, per attendee)
**Caption:**
Empty meeting rooms on weekdays? Fill them. 🏨 Rent by the day or per attendee and accept requests in a tap.
🎁 Red December: your first year of ProHost Premium (1 listing) free with code REDDECEMBER, until 31 December. pro-host.tech/reddecember

**Hashtags:** #HotelLebanon #MeetingRooms #ConferenceVenue #HospitalityBusiness #ProHost

**English voiceover** (Charon, male):
> You run a hotel, and your meeting rooms sit empty most weekdays?  
> With ProHost, rent them by the day or per attendee, and accept requests in a single tap.  
> Download ProHost today. This Red December, your first year of Premium is free.  

**Arabic voiceover** (Charon, male):
> عِنْدَك hotel، والـ meeting rooms فاضْيِة أَغْلَب أيّام الجِمْعَة؟  
> مع ProHost، بْتْأَجِّرُن بِاليوم أو عَ الشَّخْص، وبْتِقْبَل الـ requests بِكَبْسِة.  
> نَزِّل ProHost، وبِـ Red December أَوَّل سِنِة Premium بِبَلاش.  

### 08-medical-center · Medical center (by the shift)
**Caption:**
Free clinic rooms every afternoon = lost income. 🩺 Rent them by the shift to doctors and specialists.
🎁 Red December: your first year of ProHost Premium (1 listing) free with code REDDECEMBER, until 31 December. pro-host.tech/reddecember

**Hashtags:** #MedicalCenter #ClinicForRent #HealthcareLebanon #DoctorsLebanon #ProHost

**English voiceover** (Achernar, female):
> You run a medical centre, and your clinic rooms are free every afternoon?  
> Now you can rent them by the shift to doctors and specialists, and approve every request yourself.  
> Download ProHost today. This Red December, your first year of Premium is free.  

**Arabic voiceover** (Achernar, female):
> عِنْدَك medical center، والـ clinics فاضْيِة كِل بَعْد الضُّهِر؟  
> هَلَّأ فيك تْأَجِّرُن بِالـ shift لَدَكاتْرِة وأَخِصّائِيّين، وإنتَ بْتْوافِق عَ كِل request.  
> نَزِّل ProHost، وبِـ Red December أَوَّل سِنِة Premium بِبَلاش.  

### 09-training-center · Training center (per attendee)
**Caption:**
Empty classrooms every evening and weekend? Let them earn. 🎓 Rent by the hour or per attendee.
🎁 Red December: your first year of ProHost Premium (1 listing) free with code REDDECEMBER, until 31 December. pro-host.tech/reddecember

**Hashtags:** #TrainingCenter #ClassroomRental #EducationLebanon #WorkshopSpace #ProHost

**English voiceover** (Iapetus, male):
> You run a training centre, and your classrooms are empty every evening and weekend?  
> Finally, they can earn. Rent them by the hour or per attendee, with every request in the app.  
> Download ProHost today. This Red December, your first year of Premium is free.  

**Arabic voiceover** (Iapetus, male):
> عِنْدَك training center، والصُّفوف فاضْيِة كِل مَسا وكِل weekend؟  
> مع ProHost، بْتْأَجِّرُن بِالساعَة أو عَ الشَّخْص، والـ requests بْتوصَلَك عَ الـ app.  
> نَزِّل ProHost، وبِـ Red December أَوَّل سِنِة Premium بِبَلاش.  

### 10-yoga-studio · Yoga studio (by the hour)
**Caption:**
Quiet until 6 PM? Your free hours can pay. 🧘 Instructors book them every week.
🎁 Red December: your first year of ProHost Premium (1 listing) free with code REDDECEMBER, until 31 December. pro-host.tech/reddecember

**Hashtags:** #YogaStudio #StudioRental #PilatesLebanon #FitnessBusiness #ProHost

**English voiceover** (Vindemiatrix, female):
> You run a yoga studio, and it's quiet until six?  
> Now your free hours can pay. Instructors book them every week, right in ProHost.  
> Download ProHost today. This Red December, your first year of Premium is free.  

**Arabic voiceover** (Vindemiatrix, female):
> عِنْدَك yoga studio، وما بْيِمْتِلي قَبِل السِّتّة؟  
> أَخيراً فيك تْأَجِّر الساعات الفاضْيِة لَـ instructors كِل جِمْعَة، مع ProHost.  
> نَزِّل ProHost، وبِـ Red December أَوَّل سِنِة Premium بِبَلاش.  

## Posting plan
1. **Week 1, space owners:** 01-space-owners, then 07-hotel, 08-medical-center, 09-training-center, 10-yoga-studio. Boost to
   business and property owners in Lebanon.
2. **Week 2, professionals:** 02-the-app, then 03-psychologist, 04-corporate-trainer, 05-life-coach, 06-dietitian.
3. Post the Reels from `01`/`02`, and the matching 4:5 version from `04` to the feed if you want both. Pin 01 and 02.
4. Bio link: `pro-host.tech/ig`. Red December (the only promotion, until 31 December 2026): `pro-host.tech/reddecember`, code REDDECEMBER.

## Regenerating
- **Voiceovers:** edit `scripts/marketing/voiceover_en.json` (English) or `voiceover.json` (Arabic), then run Actions ›
  "Marketing voiceovers (manual)" with the matching config. Output: `audio/voiceovers-*`.
- **Music:** `scripts/marketing/music.json` → Actions › "Marketing music (manual)" → `audio/music/`.
- **Backgrounds:** `scripts/marketing/backgrounds.json` → Actions › "Marketing backgrounds (manual)" → `backgrounds/`.
- **Videos:** see `source/README.md` (render → mix → export).


## Instagram grid, posts 4-6 and the DM Story (`social/`)

The live account (@prohost.app) shows three single 4:5 typographic posts in a light / dark / light rhythm (read with Maintenance `igmedia`, images in `live/`).
**Design DNA:** flat navy `#001f4e` or off-white `#fefefc`, the checkmark logo + ProHost wordmark top-left, a huge tightly-tracked bold grotesque headline (Inter ExtraBold, -4 px), one thin orange `#fd631d` rule, one regular-weight line of value, one orange call-to-action block (or full-width orange band on light posts); no photos, no gradients. Captions: a hook, one value paragraph, one call to action (message us / link in bio), three hashtags.

The grid continues **dark, light, dark** (publish order matters: oldest first):

| Post | Theme | Headline | CTA | Source |
|---|---|---|---|---|
| 11 | dark | Rent it your way. | DM us LIST to get started. | `social/post11_rent_your_way.html` |
| 12 | light | Add it. Price it. Publish it. | Questions? DM us HOW and we'll walk you through. | `social/post12_add_price_publish.html` |
| 13 | dark | Questions at 2 am? | Send us a DM. | `social/post13_ask_prohost.html` |

| 14 | light | Book the shift, not the lease. (psychologists) | Need a room? DM us ROOM. | `social/post14_psychologists.html` |
| 15 | dark | A proper room for client meetings. (insurance brokers) | DM us MEET to get started. | `social/post15_insurance_brokers.html` |
| 16 | light | Fill your quiet hours. (coworking spaces) | List your rooms on ProHost. DM us LIST. | `social/post16_coworking_spaces.html` |

The niche posts 14-16 keep the alternation going (light, dark, light) and speak to one profession each.

Captions and the Story entry are in `social/captions.json`; `python social/render_posts.py` renders the PNG/JPEG into `social/out/` and checks the safe margins. The agent answers a DM or comment with LIST or HOW through the normal AI flow (no extra rules).

**Story (`source/story_dm_agent.html`, 18 s, 1080x1920):** hook, a DM thread showing the agent's real opening flow, languages and topics, end card "Send us a DM." with the arrow towards Instagram's *Send message* bar (top 250 px / bottom 340 px kept free). British English voice-over (`scripts/marketing/voiceover_en.json`, `story_dm_agent`, voice Sulafat), Lyria music (`scripts/marketing/music.json`), UI sounds, mixed with `LENGTH=18 VOICE=audio/voiceovers-english python mix.py story_dm_agent` (renderer: `VIEWPORT=1080x1920 python render.py story_dm_agent.html 18 30`). -14 LUFS.

**Publishing:** files are served from `public/social/` (Firebase Hosting) and published with Maintenance `igpublish` (code = an item id such as `post11` or `story`; images, carousels, Reels with cover and Stories, shapes in `scripts/maintenance/igplan.js`; empty = dry-run plan; never publishes an item twice, `ig_stats/published`). The posts avoid prices and offers on purpose; any future offer text must match `functions/src/billing/offerClaims.ts`.
