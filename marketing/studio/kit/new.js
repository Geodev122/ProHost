#!/usr/bin/env node
/* Project starter: copies the right templates (grid look by default) into marketing/studio/projects/<date>-<slug>/,
 * fixes their relative paths for the deeper folder, and writes brief.md and caption.md skeletons.
 *
 * usage: node new.js <kind> "<slug or title>" [--date YYYY-MM-DD] [--force]
 *   kind: reel      cover.html (grid look) + reel.html (motion template) + brief + caption
 *         carousel  carousel.html (grid look, 6 slides) + brief + caption
 *         post      post.html (single 4:5 grid post) + brief + caption
 *         story     story.html (grid look Story frame) + brief
 *         cover     cover.html only (a cover for footage edited elsewhere) + brief + caption
 *         campaign  all of the above, for one idea across formats
 * Then: fill brief.md, write the copy into the HTML's C = { en: …, ar: … } block, export (commands are in each file's
 * header comment), test the cover with covertest.js --grid, and add the item to marketing/social/captions.json.
 */
"use strict";
const fs = require("fs");
const path = require("path");

const argv = process.argv.slice(2);
const A = { _: [] };
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith("--")) { A._.push(argv[i]); continue; }
  const k = argv[i].slice(2), n = argv[i + 1];
  if (n === undefined || n.startsWith("--")) A[k] = true; else { A[k] = n; i++; }
}
const KINDS = {
  reel: [["cover-9x16.html", "cover.html"], ["reel-9x16.html", "reel.html"]],
  carousel: [["carousel-4x5.html", "carousel.html"]],
  post: [["post-4x5.html", "post.html"]],
  story: [["story-9x16.html", "story.html"]],
  cover: [["cover-9x16.html", "cover.html"]],
};
KINDS.campaign = [...KINDS.reel, ...KINDS.carousel, ...KINDS.post, ...KINDS.story];
const [kind, title] = A._;
if (!KINDS[kind] || !title) { console.error(fs.readFileSync(__filename, "utf8").split("*/")[0]); process.exit(1); }

const studio = path.resolve(__dirname, "..");
const slug = String(title).toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 48) || "project";
const date = A.date || new Date().toISOString().slice(0, 10);
const dir = path.join(studio, "projects", `${date}-${slug}`);
if (fs.existsSync(dir) && !A.force) { console.error(`${path.relative(process.cwd(), dir)} exists (use --force to add files to it)`); process.exit(1); }
fs.mkdirSync(dir, { recursive: true });

// Templates live one level below the studio; projects two. Every relative URL that starts with ../ gets one more ../,
// and the template's own file name in its header comment becomes the project's.
const deepen = (html, from, to) => html
  .replace(/(["'(\s=,])\.\.\//g, "$1../../")
  .split(from).join(to)
  .split(from.replace(/\.html$/, "")).join(to.replace(/\.html$/, ""));

const written = [];
for (const [src, dst] of KINDS[kind]) {
  const out = path.join(dir, dst);
  if (fs.existsSync(out) && !A.force) continue;
  fs.writeFileSync(out, deepen(fs.readFileSync(path.join(studio, "templates", src), "utf8"), src, dst));
  written.push(dst);
}

const formats = KINDS[kind].map(([, d]) => d.replace(".html", "")).join(", ");
const brief = `# ${title}

Started ${date} with \`kit/new.js ${kind}\`. Pipeline and rules: \`.claude/skills/content-studio/SKILL.md\`.

- **Goal:** (reach / saves / sends / DMs / sign-ups) and the one number that says it worked
- **Who it's for:** (one person, their situation in their words)
- **Formats:** ${formats}
- **Language:** English / Lebanese Arabic / both (Arabic written for itself, never translated)
- **Theme:** navy or paper, the opposite of the newest grid tile (\`covertest.js --grid\` says which)
- **Hook:** (from \`hooks.md\`: 10+ drafts, scored, one winner; see the \`instagram-agent\` skill)
- **Structure:** (beat or slide list, see \`claude-instagram/references/retention.md\`)
- **CTA:** one action (DM us WORD / save / send / link in bio)
- **Offer or price:** none, or only what \`functions/src/billing/offerClaims.ts\` allows today
- **Proof / facts used:** (every number with its source; no invented stats or testimonials)
- **Deadline / posting slot:**

## Checks before it goes out
- [ ] Lint 0 errors on every export; Arabic checked as well
- [ ] \`covertest.js --grid ../../../live/post01.jpg,…\`: rhythm OK, words read in the tile
- [ ] Caption's first ~125 characters carry the hook; alt text written
- [ ] Images exported as JPEG (\`--jpg\`) if Maintenance \`igpublish\` will post them
- [ ] Owner approved the final files and caption
`;
const caption = `# Caption: ${title}

**First line (≤125 characters, carries the hook):**

**Body:** (short lines; one idea; the voice file decides the words)

**CTA:** DM us WORD / Save this / Send it to…

**Hashtags:** 3-5 specific ones (no #love #instagood)

**Alt text:** (what the image or the first slide says and shows, for screen readers)

## captions.json item (for Maintenance igpublish; shapes in scripts/maintenance/igplan.js)
\`\`\`json
${JSON.stringify(
  kind === "carousel" ? { [slug]: { carousel: ["<slug>-01.jpg", "<slug>-02.jpg", "…"], caption: "…", alts: ["…", "…"] } }
  : kind === "story" ? { [slug]: { story: true, file: "<slug>_story.jpg", manual: true, link: "https://pro-host.tech/…" } }
  : kind === "post" ? { [slug]: { file: "<slug>.jpg", caption: "…", alt: "…" } }
  : { [slug]: { reel: true, file: "<slug>.mp4", cover: "<slug>_cover.jpg", caption: "…", shareToFeed: true } }, null, 2)}
\`\`\`
Files go to \`public/social/\` (served at https://pro-host.tech/social/ after the site deploys), then
\`igpublish\` with an empty code prints the plan; publishing needs the owner's OK.
`;
for (const [f, body] of [["brief.md", brief], ...(kind === "story" ? [] : [["caption.md", caption]])]) {
  const p = path.join(dir, f);
  if (!fs.existsSync(p)) { fs.writeFileSync(p, body); written.push(f); }
}
const rel = path.relative(process.cwd(), dir) || ".";
console.log(`project: ${rel}`);
console.log(`files:   ${written.join(", ") || "(nothing new)"}`);
console.log(`next:    fill brief.md, then edit the C = { en, ar } copy block in ${KINDS[kind].map(([, d]) => d).join(" / ")}`);
