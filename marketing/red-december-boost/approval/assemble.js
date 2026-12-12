// Writes <site>/index.html for the Instagram approval page from page.head.html + page.body.html + items.json + TaskSync + page.script.js.
// usage: node marketing/red-december-boost/approval/assemble.js [<site dir>]   (media come from build.js)
const fs = require("fs"), path = require("path");
const here = (f) => fs.readFileSync(path.join(__dirname, f), "utf8");
const site = path.resolve(process.argv[2] || path.join(__dirname, "site"));
const data = JSON.stringify(JSON.parse(here("items.json"))).replace(/</g, "\\u003c");
const tasksync = fs.readFileSync(path.join(__dirname, "../../../tools/tasksync/tasksync.js"), "utf8").replace(/<\/script/gi, "<\\/script");
const html = here("page.head.html") + here("page.body.html") + "\n" +
  `<script type="application/json" id="data">${data}</script>\n<script>${tasksync}</script>\n<script>\n${here("page.script.js")}</script>\n`;
fs.mkdirSync(site, { recursive: true });
fs.writeFileSync(path.join(site, "index.html"), html);
console.log("wrote", path.join(site, "index.html"), html.length, "bytes");
