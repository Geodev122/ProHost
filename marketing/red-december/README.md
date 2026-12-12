# Red December kit (1–31 December 2026)

**The offer:** ProHost Premium · 1 listing, yearly plan, **first year free** with code **REDDECEMBER**. For new subscribers, until 31 December 2026. After the free year it renews yearly unless cancelled; the store shows the price and the date before the person confirms. This is the only promotion now.

**One link for everyone:** https://pro-host.tech/reddecember (short: **pro-host.tech/rd**). An iPhone opens the App Store with the code already filled in. An Android phone opens the app on the Red December card, or installs the app from Google Play first. A computer shows both stores and a QR code.

## Images (in `public/social/`, served at `https://pro-host.tech/social/<file>`)
| Use | English | Arabic |
|---|---|---|
| Instagram / Facebook story (1080×1920) | `story_red_december.jpg` | `story_red_december_ar.jpg` |
| Feed post (1080×1350) | `post17_red_december.jpg` | `post17_red_december_ar.jpg` |
| WhatsApp / Facebook square (1080×1080) | `square_red_december.jpg` | `square_red_december_ar.jpg` |
| "Now on the App Store" story / post | `story_both_stores.jpg`, `post18_both_stores.jpg` | `story_both_stores_ar.jpg` |
| QR code (print) | `public/img/reddecember-qr.png` | |

The sources are in `marketing/social/*red_december*.html` and `red.css`. Re-render them with `python3 marketing/social/render_posts.py <name>`.

## Instagram bio (until 31 December; at most 150 characters)
```
Rent rooms by the hour, shift, day or month 🏢
🎁 Red December: 1st year of Premium free · code REDDECEMBER
📱 Android & iPhone ↓
```
Set the bio link to `pro-host.tech/rd`. In January, change it back to `pro-host.tech/ig`, which opens the right store on each phone.

## WhatsApp / message text
**English**
> 🎁 Red December at ProHost: list your space and get your first year of ProHost Premium (1 listing) free with code REDDECEMBER. On Android and iPhone, until 31 December: https://pro-host.tech/rd

**العربية**
> 🎁 ديسمبر الأحمر من ProHost: اعرض مساحتك واحصل على سنتك الأولى من ProHost Premium (مساحة واحدة) مجانًا مع الرمز REDDECEMBER. على Android و iPhone، حتى 31 ديسمبر: https://pro-host.tech/rd

## Captions
The feed captions are in `marketing/social/captions.json` (items `post17_rd`, `post17_rd_ar`, `post18_stores`). The `linkedin` field of each item is the version for LinkedIn.

## Stories with a link sticker (optional, from the Instagram app)
The API can't add link stickers. The stories already show the link as text and say "link in bio". To add a sticker, post the same JPEG from the Instagram app, add a **Link** sticker set to `https://pro-host.tech/rd`, and place it in the empty band above the link text.
