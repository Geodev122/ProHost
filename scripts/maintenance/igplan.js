"use strict";
// Instagram publishing plan for one item of marketing/social/captions.json (used by Maintenance `igpublish`).
// Pure: turns an item into the containers to create, in order, so it can be tested without the API.
//
// Item shapes (files are served from https://pro-host.tech/social/<file>, i.e. public/social/ after a site deploy):
//   single image post  { "file": "x.jpg", "caption": "…", "alt": "…" }
//   carousel           { "carousel": ["a.jpg", "b.jpg", "c.mp4"], "caption": "…", "alts": ["…", "…"] }   2-20 items, images or videos
//   Reel               { "reel": true, "file": "x.mp4", "cover": "x_cover.jpg", "caption": "…", "shareToFeed": true, "thumbOffset": 1500 }
//   Story              { "story": true, "file": "x.jpg|x.mp4", "manual": true, "link": "…" }   manual = post from the app (link sticker)
// "alt" / "alts" become alt_text on image containers; videos have no alt text in the API.
// The API takes JPEG only for images (export carousels with `carousel.js --jpg` or convert PNGs first).

const BASE = "https://pro-host.tech/social/";
const isVideo = (f) => /\.(mp4|mov)$/i.test(String(f));
const isJpeg = (f) => /\.jpe?g$/i.test(String(f));

function kindOf(it) {
  if (it.story) return "STORY";
  if (Array.isArray(it.carousel)) return "CAROUSEL";
  if (it.reel) return "REEL";
  return "IMAGE";
}

/** Every file the item needs online before publishing. */
function filesOf(it) {
  const k = kindOf(it);
  if (k === "CAROUSEL") return it.carousel.slice();
  return [it.file, ...(k === "REEL" && it.cover ? [it.cover] : [])].filter(Boolean);
}

/**
 * The containers to create: { children: [body…], parent: body }. For a carousel each child is created first and the
 * parent gets `children` filled in by the caller with the child container ids.
 */
function planOf(it, base = BASE) {
  const k = kindOf(it);
  const url = (f) => base + f;
  const errors = [];
  for (const f of filesOf(it)) if (!isVideo(f) && !isJpeg(f)) errors.push(`${f}: Instagram's API accepts JPEG images only`);
  if (k === "CAROUSEL") {
    const n = it.carousel.length;
    if (n < 2 || n > 20) errors.push(`a carousel needs 2-20 items, this one has ${n}`);
    if (it.alts && it.alts.length !== n) errors.push(`alts has ${it.alts.length} entries for ${n} slides`);
    const children = it.carousel.map((f, i) => isVideo(f)
      ? { media_type: "VIDEO", video_url: url(f), is_carousel_item: true }
      : { image_url: url(f), is_carousel_item: true, ...(it.alts && it.alts[i] ? { alt_text: it.alts[i] } : {}) });
    return { kind: k, children, parent: { media_type: "CAROUSEL", caption: it.caption || "" }, errors };
  }
  if (k === "REEL") {
    if (!isVideo(it.file)) errors.push(`a Reel needs an .mp4 file, got ${it.file}`);
    const parent = { media_type: "REELS", video_url: url(it.file), caption: it.caption || "", share_to_feed: it.shareToFeed !== false };
    if (it.cover) parent.cover_url = url(it.cover);
    else if (Number.isFinite(it.thumbOffset)) parent.thumb_offset = it.thumbOffset;
    return { kind: k, children: [], parent, errors };
  }
  if (k === "STORY") {
    return { kind: k, children: [], parent: { media_type: "STORIES", ...(isVideo(it.file) ? { video_url: url(it.file) } : { image_url: url(it.file) }) }, errors };
  }
  if (isVideo(it.file)) errors.push(`${it.file} is a video: mark the item "reel": true (single video posts are Reels)`);
  return { kind: k, children: [], parent: { image_url: url(it.file), caption: it.caption || "", ...(it.alt ? { alt_text: it.alt } : {}) }, errors };
}

/** One line for the dry-run plan. */
function describe(key, it, base = BASE) {
  const p = planOf(it, base);
  const what = p.kind === "CAROUSEL" ? `CAROUSEL of ${it.carousel.length} (${it.carousel.join(", ")})`
    : p.kind === "REEL" ? `REEL ${it.file}${it.cover ? " cover " + it.cover : ""}${p.parent.share_to_feed ? "" : " (Reels tab only)"}`
    : p.kind === "STORY" ? `STORY ${it.file}${it.manual ? " (post from the Instagram app with a link sticker: " + it.link + ")" : ""}`
    : `IMAGE post ${it.file}`;
  const alt = p.kind === "CAROUSEL" ? (it.alts ? ` alt×${it.alts.length}` : " no alt text") : p.kind === "IMAGE" ? (it.alt ? " alt" : " no alt text") : "";
  return `plan ${key}: ${what}${alt}${p.errors.length ? " ERRORS: " + p.errors.join("; ") : ""}${it.caption ? " caption=" + JSON.stringify(it.caption.slice(0, 120)) : ""}`;
}

module.exports = { BASE, isVideo, isJpeg, kindOf, filesOf, planOf, describe };
