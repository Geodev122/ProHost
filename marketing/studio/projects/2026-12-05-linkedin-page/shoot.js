// Renders logo.html (400 and 800 px) and cover.html (1128x191 at 1x and 2x) to PNG.
const { chromium } = require("playwright"), path = require("path"), url = require("url");
const OUT = process.argv[2];
(async () => {
  const b = await chromium.launch({ args: ["--force-color-profile=srgb", "--font-render-hinting=none", "--allow-file-access-from-files"] });
  const jobs = [["logo.html", 400, 400, 1, "prohost-linkedin-logo-400.png"], ["logo.html", 400, 400, 2, "prohost-linkedin-logo-800.png"],
    ["cover.html", 1128, 191, 1, "prohost-linkedin-cover-1128x191.png"], ["cover.html", 1128, 191, 2, "prohost-linkedin-cover-2256x382.png"]];
  for (const [f, w, h, s, name] of jobs) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: s });
    await p.goto(url.pathToFileURL(path.resolve(f)).href);
    await p.evaluate(async () => { await Promise.all(Array.from(document.fonts).map((x) => x.load().catch(() => {}))); await document.fonts.ready; });
    await p.screenshot({ path: path.join(OUT, name) });
    await p.close();
  }
  await b.close();
})();
