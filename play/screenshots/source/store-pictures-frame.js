// The Google Play pictures around the app's own pages (shots.html?real=1). usage: node store-pictures-frame.js <out folder>
const path = require("path"), fs = require("fs"), { pathToFileURL } = require("url");
const { chromium } = require("playwright");
const SRC = pathToFileURL(path.join(__dirname, "shots.html")).href, OUT = path.resolve(process.argv[2]);
const NAMES = ["01-explore-map", "02-search-and-filter", "03-room-details", "04-book-slots", "05-my-rentals", "06-list-your-space", "07-accept-requests", "08-occupancy-and-revenue"];
const FORMATS = { phone: ["phone", 1080, 1920, 1], tab7: ["tablet-7in", 1080, 1920, 1], tab10: ["tablet-10in", 1080, 1920, 4 / 3], desk: ["desktop", 1920, 1080, 1], xr: ["android-xr", 1920, 1080, 1] };
(async () => {
  const b = await chromium.launch({ args: ["--force-color-profile=srgb", "--allow-file-access-from-files"] });
  for (const lang of ["en", "ar"]) for (const [f, [dir, width, height, deviceScaleFactor]] of Object.entries(FORMATS)) {
    if (lang === "ar" && (f === "desk" || f === "xr")) continue;
    const out = path.join(OUT, lang, dir); fs.mkdirSync(out, { recursive: true });
    const pg = await b.newPage({ viewport: { width, height }, deviceScaleFactor });
    for (let i = 1; i <= NAMES.length; i++) {
      await pg.goto(`${SRC}?f=${f}&lang=${lang}&real=1#${i}`); await pg.reload();
      await pg.waitForFunction("document.fonts.ready.then(() => true)");
      await pg.waitForFunction("Array.from(document.images).every(i => i.complete)");
      const bad = await pg.evaluate("Array.from(document.images).filter(i => !i.naturalWidth).map(i => i.src)");
      if (bad.length) { console.log(`MISSING ${lang}/${f}/${i}: ${bad}`); continue; }
      await pg.waitForTimeout(300);
      await pg.screenshot({ path: path.join(out, `${NAMES[i - 1]}.png`) });
    }
    await pg.close(); console.log(lang, f, "done");
  }
  await b.close();
})();
// Run again whenever the pages under refs/design-shots/store-pictures-* are taken again.
