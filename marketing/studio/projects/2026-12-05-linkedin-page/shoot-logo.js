const { chromium } = require("playwright"), path = require("path"), url = require("url");
(async () => {
  const b = await chromium.launch({ args: ["--allow-file-access-from-files"] });
  for (const [s, n] of [[1, "400"], [2, "800"]]) {
    const p = await b.newPage({ viewport: { width: 400, height: 400 }, deviceScaleFactor: s });
    await p.goto(url.pathToFileURL(path.resolve("logo-paper.html")).href);
    await p.screenshot({ path: `../../../linkedin/page/prohost-linkedin-logo-paper-${n}.png` });
  }
  await b.close();
})();
