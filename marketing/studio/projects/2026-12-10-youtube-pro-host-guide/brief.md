# Brief: Pro Host guide videos for YouTube (10 Dec 2026)

- **Format**: YouTube Shorts 1080×1920 and landscape 1920×1080, from one page (`guide.html?fmt=short|wide`).
- **Audience**: a clinic or office owner who just installed ProHost and wants to rent out their space (the whole place or divisions).
- **Goal**: get them from sign-up to a live listing, then show how to run it. Viewers should finish the video and do it.
- **Videos**: V1 sign-up → Pro Host → new listing → published (about 60 s). V2 requests → Manage (availability)
  → edit availability and price → Renting Progress → Financials (about 70 s). Both in English and in Lebanese Arabic: 8 files.
- **Screens**: real app screens rendered by the Design Screenshots workflow in tutorial mode (`data=tutorial`, refs
  `refs/design-shots/tutorial-v2` and `tutorial-v2b` for the Change price steps), with neutral sample data; what the
  app still shows (amounts, the city line, the phone prefix) is blurred by `prep.py`.
- **Voice**: English, Cloud TTS Chirp 3 HD "Achird" (`scripts/marketing/ytg_en.json`, free). Arabic, ElevenLabs v4
  "Fadi" through Creative Claw (`scripts/marketing/ytg_ar.json`, owner's OK on 10 Dec; 52 credits used).
- **Music**: `marketing/audio/music/post1_hosts.wav` (ours, used on earlier Reels), ducked under the voice.
- **Rules**: no presenter or synthetic people, no prices, no URLs, no place names, no offer (the guides are evergreen).
  The voice names the app's labels as the screen shows them; in Arabic the bottom tabs and top-bar titles stay English
  because the app shows them that way.
- **Deadline**: 10 Dec 2026. Deliver the 8 files, thumbnails, and YouTube titles, descriptions with chapters, and tags.
