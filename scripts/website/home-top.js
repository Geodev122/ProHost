#!/usr/bin/env node
// What can be switched on at the top of the home pages (/ and /ar), both OFF until the owner says so. Settings: home-top.json.
//   incentive        the incentive program: its 3D section at the top, the link in the menus and in every footer, and the side menu on phones.
//                    Turn it on only once /refer takes requests (docs/SALES_API.md "Requests to join").
//   quickCharacter   the button that stays in the corner of a phone's screen. It shows ProHost's character, so it is on only when this names his
//                    approved picture under public/, e.g. "/img/incentive/character.webp" (square, 192 px). It is off while it is "".
// Switch:   node scripts/website/home-top.js incentive on        (or off; or: quickCharacter /img/incentive/character.webp, or: quickCharacter off)
// It writes the setting, public/index.html (between the <!--top:…--> marks) and, through build-seo-pages.js, every generated page. While a part is
// off the pages hold nothing of it: no link, no file, no weight. Then run check-home-top.js and commit.
const fs = require("fs");
const path = require("path");

const SETTINGS = path.join(__dirname, "home-top.json");
const PUB = path.join(__dirname, "..", "..", "public");
/** Bump with every change to incentive.css, incentive.js, incentive3d.js, quick.css, quick.js or anything in /img/incentive/. */
const V = "1";
const read = () => JSON.parse(fs.readFileSync(SETTINGS, "utf8"));
const set = read();

const refer = (ar, medium) => `/refer?lang=${ar ? "ar" : "en"}&amp;utm_source=website&amp;utm_medium=${medium}`;
const W = {
  en: { eyebrow: "ProHost incentive program", title: "Make money by referring", lead: "Share your code with people who could use ProHost. When they pay for a subscription, you earn a commission.",
    steps: ["Share your code", "They subscribe", "You earn"], apply: "Apply to join", fine: "Commission is for paid subscriptions only. Results aren't guaranteed, and ProHost reviews every request.",
    nav: "Incentive program", menu: "Menu", close: "Close the menu", small: "Share your code, earn when they subscribe", app: "Get the app", quick: "Quick actions", download: "Download the app" },
  ar: { eyebrow: "برنامج حوافز ProHost", title: "اكسب المال من إحالاتك", lead: "شارك كودك مع من قد يفيده ProHost. عندما يدفعون ثمن اشتراك، تحصل على عمولة.",
    steps: ["شارك كودك", "يشتركون", "تكسب"], apply: "قدّم طلب انضمام", fine: "العمولة على الاشتراكات المدفوعة فقط. الاستفادة غير مضمونة، ويراجع ProHost كل طلب.",
    nav: "برنامج الحوافز", menu: "القائمة", close: "أغلق القائمة", small: "شارك كودك، واستفد عندما يشتركون", app: "حمّل التطبيق", quick: "خطوات سريعة", download: "حمّل التطبيق" },
};
const BARS = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`, CROSS = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>`;
const still = (ar) => `/img/incentive/still-${ar ? "ar" : "en"}`;

/** The pieces for one page; each is "" while its part is off. `links`: the page's own menu links, for the side menu. */
function pieces(ar, links, getApp) {
  const w = ar ? W.ar : W.en, inc = set.incentive, quick = !!set.quickCharacter;
  return {
    head: [inc && `<link rel="stylesheet" href="/incentive.css?v=${V}">`, inc && `<link rel="preload" as="image" type="image/webp" href="${still(ar)}.webp?v=${V}" imagesrcset="${still(ar)}-640.webp?v=${V} 640w, ${still(ar)}.webp?v=${V} 1280w" imagesizes="(max-width: 520px) 108vw, 628px" fetchpriority="high">`,
      quick && `<link rel="stylesheet" href="/quick.css?v=${V}">`].filter(Boolean).join("\n"),
    nav: inc ? `<a href="${refer(ar, "nav")}">${w.nav}</a>` : "",
    button: inc ? `<button class="menu-btn" type="button" aria-haspopup="dialog" aria-expanded="false" aria-controls="menu" aria-label="${w.menu}">${BARS}</button>` : "",
    section: !inc ? "" : `<section class="inc" aria-labelledby="inc-title">
  <div class="wrap inc-grid">
    <div class="inc-say"><span class="eyebrow">${w.eyebrow}</span><h2 id="inc-title">${w.title}</h2><p class="inc-lead">${w.lead}</p></div>
    <div class="inc-see">
      <!-- /incentive.js brings the 3D scene in over this picture (its own first frame); without it the picture stays. -->
      <div class="inc-stage" data-incentive3d><div class="inc-view"><img src="${still(ar)}.webp?v=${V}" srcset="${still(ar)}-640.webp?v=${V} 640w, ${still(ar)}.webp?v=${V} 1280w" sizes="(max-width: 520px) 108vw, 628px" alt="" width="1280" height="800" fetchpriority="high" draggable="false"></div></div>
      <ol class="inc-steps">${w.steps.map((s) => `<li>${s}</li>`).join("")}</ol>
    </div>
    <div class="inc-act"><a class="btn" href="${refer(ar, "home_top")}">${w.apply}</a><p class="inc-fine">${w.fine}</p></div>
  </div>
</section>`,
    footer: inc ? `<a href="${refer(ar, "footer")}">${w.title}</a>` : "",
    end: [inc && `<dialog class="menu" id="menu" aria-label="${w.menu}">
  <div class="menu-top"><b dir="ltr">Pro<i>Host</i></b><button class="menu-btn" type="button" aria-label="${w.close}">${CROSS}</button></div>
  <nav aria-label="${w.menu}"><a class="menu-inc" href="${refer(ar, "menu")}"><span>${w.nav}<small>${w.small}</small></span><img src="${still(ar)}-640.webp?v=${V}" alt="" width="104" height="65" loading="lazy"></a>${links}</nav>
  <a class="btn btn-orange" href="${getApp}">${w.app}</a>
</dialog>
<script src="/incentive.js?v=${V}" defer></script>`,
    quick && `<div class="quick">
  <button class="quick-btn" type="button" aria-expanded="false" aria-controls="quick-list" aria-label="${w.quick}"><img src="${set.quickCharacter}?v=${V}" alt="" width="64" height="64" loading="lazy"><span class="x">${CROSS}</span></button>
  <ul class="quick-list" id="quick-list" hidden>${inc ? `<li><a href="${refer(ar, "quick")}"><i><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.600 10.600l6.800-4M8.600 13.400l6.800 4"/></svg></i>${w.nav}</a></li>` : ""}<li><a href="/get?utm_source=website&amp;utm_medium=quick&amp;utm_campaign=launch"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg></i>${w.download}</a></li></ul>
</div>
<script src="/quick.js?v=${V}" defer></script>`].filter(Boolean).join("\n"),
  };
}

/** public/index.html is written by hand: its pieces go between <!--top:name--> and <!--/top--> marks. */
function writeIndex() {
  const file = path.join(PUB, "index.html");
  let html = fs.readFileSync(file, "utf8");
  const links = /<nav aria-label="Main">\s*([\s\S]*?)(?:<!--top:nav-->[\s\S]*?<!--\/top-->)?\s*<\/nav>/.exec(html)[1].replace(/<!--top:nav-->[\s\S]*?<!--\/top-->/, "").trim();
  const p = pieces(false, links, "/get?utm_source=website&amp;utm_medium=menu&amp;utm_campaign=launch");
  Object.keys(p).forEach((name) => {
    const mark = new RegExp(`<!--top:${name}-->[\\s\\S]*?<!--/top-->`);
    if (!mark.test(html)) throw new Error(`index.html: no <!--top:${name}--> mark`);
    html = html.replace(mark, () => `<!--top:${name}-->${p[name]}<!--/top-->`);
  });
  fs.writeFileSync(file, html);
}

module.exports = { pieces };   // before the run below: build-seo-pages.js asks for it

if (require.main === module) {
  const [name, value] = process.argv.slice(2);
  if (name) {
    if (name === "incentive" && /^(on|off)$/.test(value || "")) set.incentive = value === "on";
    else if (name === "quickCharacter" && value === "off") set.quickCharacter = "";
    else if (name === "quickCharacter" && /^\/[\w./-]+$/.test(value || "") && fs.existsSync(path.join(PUB, value))) set.quickCharacter = value;
    else { console.error("node scripts/website/home-top.js incentive on|off\nnode scripts/website/home-top.js quickCharacter off|/path/of/his/approved/picture.webp (must exist under public/)"); process.exit(1); }
    fs.writeFileSync(SETTINGS, JSON.stringify(set, null, 2) + "\n");
  }
  writeIndex();
  require("./build-seo-pages");
  console.log(`incentive program: ${set.incentive ? "ON" : "off"} · quick button: ${set.quickCharacter || "off"}`);
}
