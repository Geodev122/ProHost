#!/usr/bin/env node
/* Creates the Red December app campaigns in Meta Ads Manager from campaign.json, everything PAUSED, so the owner edits
 * budget, audience and dates in Ads Manager and publishes them himself.
 *
 * usage: node marketing/meta-ads/create.js --plan     no network: what would be created, with the copy and files
 *        node marketing/meta-ads/create.js --check    read-only: token, ad account, app, Page, Instagram account
 *        node marketing/meta-ads/create.js --apply [--account act_123] [--app 123] [--page 123] [--ig 123] [--only android]
 *                                                  [--start YYYY-MM-DD]   first day (Beirut); default: tomorrow
 *
 * No token lives in this script or in state.json. The owner saves the Meta token in the cloud environment's settings: as a
 * network secret for graph.facebook.com (the proxy adds it to each request), or as the environment variable META_ACCESS_TOKEN
 * (handed to curl through stdin). Nothing here prints, logs or stores it.
 * Safe to run again: every object is looked up by name (and in state.json) before anything new is made.
 */
"use strict";
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "../..");
const C = JSON.parse(fs.readFileSync(path.join(__dirname, "campaign.json"), "utf8"));
const STATE = path.join(__dirname, "state.json");
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf("--" + k); return i >= 0 ? argv[i + 1] : undefined; };
const MODE = argv.includes("--apply") ? "apply" : argv.includes("--check") ? "check" : "plan";
const ONLY = opt("only");
const BASE = `https://graph.facebook.com/${C.apiVersion}`;
const state = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, "utf8")) : {};
const save = () => fs.writeFileSync(STATE, JSON.stringify(state, null, 1) + "\n");
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const LANGS = ["en", "ar"];
const camps = C.campaigns.filter((c) => !ONLY || c.key === ONLY);
const USED = LANGS.filter((l) => camps.some((c) => c.adsets.includes(l)));   // languages the chosen campaigns run in
const BEIRUT = 2 * 3600e3;   // Beirut is UTC+2 from late October to late March (the whole campaign)
const beirut = (ms) => new Date(ms + BEIRUT).toISOString().slice(0, 19) + "+0200";
function schedule() {
  // Lifetime budgets need fixed dates: start at Beirut midnight (tomorrow, or --start), end budget.days later, never after endTime.
  const want = opt("start");
  if (want && !/^\d{4}-\d{2}-\d{2}$/.test(want)) throw new Error("--start takes a date, YYYY-MM-DD");
  const local = new Date(Date.now() + BEIRUT);
  const start = want ? Date.parse(want + "T00:00:00Z") - BEIRUT
    : Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + 1) - BEIRUT;
  const end = Math.min(start + C.budget.days * 864e5 - 60e3, Date.parse(C.endTime));
  if (start < Date.now() - 36e5) throw new Error(`--start ${want} is in the past`);
  if (end - start < 864e5) throw new Error("the schedule is shorter than a day (Meta needs more than 24 hours)");
  return { start: beirut(start), end: beirut(end) };
}

// ---- copy: caption.md's first two code blocks are the English and Arabic ad captions; ads drop the hashtag line
const md = fs.readFileSync(path.join(ROOT, C.captionFile), "utf8");
const blocks = [...md.matchAll(/```\n([\s\S]*?)\n```/g)].map((m) => m[1].trim());
const noTags = (t) => t.split("\n").filter((l) => !/^#/.test(l.trim())).join("\n").trim();
const primary = { en: noTags(blocks[0]), ar: noTags(blocks[1]) };
if (!/REDDECEMBER/.test(primary.en) || !/REDDECEMBER/.test(primary.ar)) throw new Error("caption.md: the first two blocks must be the ad captions");
const storeUrl = (c) => (c.os === "iOS" ? C.app.metaItunesUrl : C.app.playUrl);   // the store URL as registered on the Meta app
const linkFor = (c, lang) => (c.link === "playUrl" ? C.app.playUrl : c.link === "appStoreUrl" ? C.app.appStoreUrl : c.link[lang]);

// ---- Graph API through curl (curl goes through the session proxy with its CA bundle)
const enc = (v) => (typeof v === "string" ? v : JSON.stringify(v));
function api(method, p, params = {}, files = {}) {
  const url = p.startsWith("https://") ? p : BASE + p;
  const args = ["-sS", "--max-time", "600", "-w", "\n%{http_code}"];
  if (method === "GET") {
    args.push("-G");
    for (const [k, v] of Object.entries(params)) args.push("--data-urlencode", `${k}=${enc(v)}`);
  } else {
    args.push("-X", method);
    for (const [k, v] of Object.entries(params)) if (v !== undefined) args.push("--form-string", `${k}=${enc(v)}`);
    for (const [k, f] of Object.entries(files)) args.push("-F", `${k}=@${f}`);
  }
  args.push(url);
  // Token: normally added by the proxy (network secret for graph.facebook.com). If the environment has META_ACCESS_TOKEN
  // instead, it goes to curl through stdin as a config line, so it never appears in argv, the process list or a log.
  const tok = process.env.META_ACCESS_TOKEN;
  if (tok) args.unshift("-K", "-");
  const out = execFileSync("curl", args, { maxBuffer: 1 << 26, input: tok ? `header = "Authorization: Bearer ${tok.trim()}"\n` : undefined }).toString();
  const i = out.lastIndexOf("\n"), code = +out.slice(i + 1), body = out.slice(0, i);
  let j; try { j = JSON.parse(body); } catch { j = { raw: body.slice(0, 200) }; }
  if (code >= 400 || j.error) {
    const e = j.error || {};
    const err = new Error(`${method} ${p.replace(/^https:\/\/[^/]+/, "")}: HTTP ${code} ${e.message || j.raw || ""}` +
      (e.error_user_title ? ` | ${e.error_user_title}: ${e.error_user_msg}` : "") + (e.code ? ` (code ${e.code}${e.error_subcode ? "/" + e.error_subcode : ""})` : ""));
    err.meta = e; throw err;
  }
  return j;
}
const list = (p, params) => api("GET", p, { limit: 100, ...params }).data || [];
const byName = (p, name, fields = "id,name,status") =>
  list(p, { fields, filtering: [{ field: "name", operator: "EQUAL", value: name }] })[0];

// ---- plan (no network)
function plan() {
  const sch = state.schedule || schedule();
  console.log(`Plan · API ${C.apiVersion} · all PAUSED · ${C.audience.countries.join(",")} · ages ${C.audience.ageMin}-${C.audience.ageMax}`);
  console.log(`  budget ${C.budget.total} ${C.budget.currency} in total over ${C.budget.days} days: ${sch.start} → ${sch.end}${state.schedule ? " (saved)" : " (if run now)"}`);
  for (const lang of USED) {
    const m = C.media[lang];
    for (const f of [m.video, m.thumb]) { const s = fs.statSync(path.join(ROOT, f)); console.log(`  file ${f} (${(s.size / 1048576).toFixed(1)} MB)`); }
  }
  for (const c of camps) {
    console.log(`\nCampaign "${c.name}"  ${c.objective}  lifetime budget ${c.lifetimeBudget} ${C.budget.currency}`);
    for (const lang of c.adsets) {
      console.log(`  Ad set ${lang.toUpperCase()}: ${c.os} · ${C.audience.localeTargeting ? `locale ${C.audience.locales[lang]}` : "any phone language"} · optimise ${c.optimization.join(" → ")}`);
      console.log(`    Ad: video ${C.media[lang].video} · button ${c.cta} → ${linkFor(c, lang)}` + (c.key === "android" ? ` (opens the app at ${C.app.androidDeepLink} if installed)` : ""));
      console.log(`    Headline: ${C.headline[lang]}`);
      console.log(`    Primary text (${primary[lang].length} chars): ${primary[lang].split("\n")[0]} …`);
    }
  }
}

// ---- discovery (read-only)
function discover() {
  const me = api("GET", "/me", { fields: "id,name" });
  console.log(`token ok · signed in as ${me.name}`);
  const accts = list("/me/adaccounts", { fields: "id,name,account_status,currency,timezone_name" });
  const want = opt("account") || state.account;
  const acct = want ? accts.find((a) => a.id === want || a.id === "act_" + want) : accts.length === 1 ? accts[0] : null;
  for (const a of accts) console.log(`  ad account ${a.id} "${a.name}" ${a.currency} ${a.timezone_name} status ${a.account_status}${acct && a.id === acct.id ? "  ← used" : ""}`);
  if (!acct) throw new Error(accts.length ? "several ad accounts: run again with --account act_…" : "this token sees no ad account");
  state.account = acct.id; state.currency = acct.currency;

  let app = null;
  const appId = opt("app") || C.app.metaAppId;
  try {
    const apps = list(`/${acct.id}/advertisable_applications`, { fields: "id,name,object_store_urls,supported_platforms" });
    for (const a of apps) console.log(`  app ${a.id} "${a.name}" ${JSON.stringify(a.object_store_urls || {})}`);
    app = apps.find((a) => (appId && a.id === appId) || JSON.stringify(a.object_store_urls || {}).includes(C.app.androidPackage));
  } catch (e) { console.log(`  apps: ${e.message}`); }
  if (!app && opt("app")) app = api("GET", `/${opt("app")}`, { fields: "id,name" });
  if (!app && appId) console.log(`  app ${appId} (ProHost) is not in this ad account's advertisable apps yet: App Dashboard → App settings → Advanced → Authorised ad account IDs, and Live mode`);
  if (!app) console.log(`  MISSING: no app with Play package ${C.app.androidPackage} is authorised for ${acct.id} (App Dashboard → Advanced → Advertising accounts)`);
  else { state.app = app.id; console.log(`  app used: ${app.id} "${app.name}"`); }

  let pages = [];
  try { pages = list(`/${acct.id}/promote_pages`, { fields: "id,name,instagram_business_account{id,username}" }); } catch (e) { console.log(`  promote_pages: ${e.message}`); }
  if (!pages.length) try { pages = list("/me/accounts", { fields: "id,name,instagram_business_account{id,username}" }); } catch (e) { console.log(`  pages: ${e.message}`); }
  for (const p of pages) console.log(`  Page ${p.id} "${p.name}"${p.instagram_business_account ? ` · Instagram @${p.instagram_business_account.username}` : ""}`);
  const page = opt("page") ? pages.find((p) => p.id === opt("page")) || { id: opt("page") } : pages.find((p) => /pro\s*host/i.test(p.name)) || (pages.length === 1 ? pages[0] : null);
  if (!page) console.log("  MISSING: no Facebook Page to run the ads from (Meta requires one for app ads)");
  else { state.page = page.id; console.log(`  Page used: ${page.id}${page.name ? ` "${page.name}"` : ""}`); }

  let ig = opt("ig") || page?.instagram_business_account?.id;
  if (!ig) try {
    const igs = list(`/${acct.id}/instagram_accounts`, { fields: "id,username" });
    for (const a of igs) console.log(`  Instagram on the ad account: ${a.id} @${a.username}`);
    ig = (igs.find((a) => /pro\s*host/i.test(a.username)) || igs[0] || {}).id;
  } catch (e) { console.log(`  instagram_accounts: ${e.message}`); }
  if (ig) { state.ig = ig; console.log(`  Instagram used: ${ig}`); } else console.log("  no Instagram account: ads will show under the Page's name on Instagram");

  if (C.budget.currency && acct.currency !== C.budget.currency)
    console.log(`  MISMATCH: the ad account is in ${acct.currency}, the budget in campaign.json is in ${C.budget.currency}: --apply stops until they match`);
  for (const lang of C.audience.localeTargeting ? USED : []) {
    const want = C.audience.locales[lang];
    const hits = list("/search", { type: "adlocale", q: want });
    const hit = hits.find((h) => h.name === `${want} (All)`) || hits.find((h) => h.name === want) || hits[0];
    if (!hit) throw new Error(`no ad locale for ${want}`);
    state.locales = { ...(state.locales || {}), [lang]: hit.key };
    console.log(`  locale ${lang}: ${hit.name} (${hit.key})`);
  }
  save();
  return { acct, app, page, ig };
}

// ---- create (PAUSED)
const ZERO_DECIMAL = new Set(["JPY", "KRW", "VND", "CLP", "ISK", "HUF", "TWD", "COP", "IDR", "PYG", "UGX"]);
const minor = (amount) => String(Math.round(amount * (ZERO_DECIMAL.has(state.currency) ? 1 : 100)));

function uploadMedia(acct) {
  state.videos = state.videos || {}; state.thumbs = state.thumbs || {};
  for (const lang of USED) {
    if (!state.thumbs[lang]) {
      const r = api("POST", `/${acct.id}/adimages`, {}, { filename: path.join(ROOT, C.media[lang].thumb) });
      state.thumbs[lang] = Object.values(r.images)[0].hash; save();
      console.log(`  thumbnail ${lang} uploaded`);
    }
    if (!state.videos[lang]) {
      const r = api("POST", `/${acct.id}/advideos`, { name: `ProHost Red December ad ${lang.toUpperCase()} v2` }, { source: path.join(ROOT, C.media[lang].video) });
      state.videos[lang] = r.id; save();
      console.log(`  video ${lang} uploaded (${r.id}), processing…`);
    }
    for (let i = 0; i < 60; i++) {
      const s = api("GET", `/${state.videos[lang]}`, { fields: "status" }).status || {};
      if (s.video_status === "ready") { console.log(`  video ${lang} ready`); break; }
      if (s.video_status === "error") throw new Error(`video ${lang} failed processing on Meta`);
      if (i === 59) throw new Error(`video ${lang} still processing after 5 minutes: run --apply again later`);
      sleep(5000);
    }
  }
}

function apply() {
  const { acct, app, page, ig } = discover();
  if (!page) throw new Error("a Facebook Page is needed (see README step A2)");
  if (C.budget.currency && acct.currency !== C.budget.currency)
    throw new Error(`the ad account is in ${acct.currency}, campaign.json's budget is in ${C.budget.currency}: convert lifetimeBudget (and budget.currency) first`);
  const sum = camps.reduce((n, c) => n + c.lifetimeBudget, 0);
  if (!ONLY && Math.abs(sum - C.budget.total) > 0.001) throw new Error(`the campaigns' lifetimeBudget add up to ${sum}, budget.total is ${C.budget.total}`);
  state.schedule = state.schedule || schedule(); save();
  console.log(`schedule ${state.schedule.start} → ${state.schedule.end} (Beirut), budget ${sum} ${acct.currency} in total`);
  uploadMedia(acct);
  state.campaigns = state.campaigns || {};
  for (const c of camps) {
    if (c.objective === "OUTCOME_APP_PROMOTION" && !app) { console.log(`skip "${c.name}": the app is not authorised for this ad account yet`); continue; }
    const s = (state.campaigns[c.key] = state.campaigns[c.key] || { adsets: {}, ads: {} });
    let camp = s.id ? { id: s.id } : byName(`/${acct.id}/campaigns`, c.name);
    if (!camp) {
      camp = api("POST", `/${acct.id}/campaigns`, { name: c.name, objective: c.objective, status: "PAUSED", special_ad_categories: [],
        lifetime_budget: minor(c.lifetimeBudget), bid_strategy: "LOWEST_COST_WITHOUT_CAP" });
      console.log(`campaign "${c.name}" created (${camp.id}), lifetime budget ${c.lifetimeBudget} ${acct.currency}`);
    } else console.log(`campaign "${c.name}" exists (${camp.id})`);
    s.id = camp.id; save();

    for (const lang of c.adsets) {
      const asName = `${c.name} · ${lang.toUpperCase()}`;
      let as = s.adsets[lang] ? { id: s.adsets[lang] } : byName(`/${acct.id}/adsets`, asName);
      if (!as) {
        const targeting = { geo_locations: { countries: C.audience.countries }, age_min: C.audience.ageMin, age_max: C.audience.ageMax,
          ...(C.audience.localeTargeting ? { locales: [state.locales[lang]] } : {}),
          user_os: [c.os], device_platforms: ["mobile"], targeting_automation: { advantage_audience: 0 } };
        const base = { name: asName, campaign_id: camp.id, status: "PAUSED", billing_event: "IMPRESSIONS",
          start_time: state.schedule.start, end_time: state.schedule.end, targeting };
        if (c.objective === "OUTCOME_APP_PROMOTION") base.promoted_object = { application_id: app.id, object_store_url: storeUrl(c) };
        else base.destination_type = "WEBSITE";
        let lastErr;
        for (const goal of c.optimization) {
          try { as = api("POST", `/${acct.id}/adsets`, { ...base, optimization_goal: goal }); s.goal = goal; console.log(`  ad set ${lang} created (${as.id}), optimising for ${goal}`); break; }
          catch (e) { lastErr = e; console.log(`  ad set ${lang} with ${goal} refused: ${e.message}`); }
        }
        if (!as) throw lastErr;
      } else console.log(`  ad set ${lang} exists (${as.id})`);
      s.adsets[lang] = as.id; save();

      const adName = `${asName} · video`;
      if (s.ads[lang] || byName(`/${acct.id}/ads`, adName)) { console.log(`  ad ${lang} exists`); continue; }
      const cta = c.key === "android"
        ? { type: c.cta, value: { link: C.app.playUrl, app_link: C.app.androidDeepLink } }
        : { type: c.cta, value: { link: linkFor(c, lang) } };   // iPhone: the App Store page (no iOS deep link for the code)
      const spec = (withDeep) => ({ page_id: page.id, ...(ig ? { instagram_user_id: ig } : {}), video_data: { video_id: state.videos[lang],
        image_hash: state.thumbs[lang], message: primary[lang], title: C.headline[lang],
        call_to_action: withDeep ? cta : { type: cta.type, value: { link: cta.value.link } } } });
      s.creatives = s.creatives || {};
      let cr = s.creatives[lang] ? { id: s.creatives[lang] } : list(`/${acct.id}/adcreatives`, { fields: "id,name" }).find((x) => (x.name || "").startsWith(`${adName} creative`));   // Meta appends a date and hash
      if (cr) console.log(`  creative ${lang} exists (${cr.id})`);
      else try { cr = api("POST", `/${acct.id}/adcreatives`, { name: `${adName} creative`, object_story_spec: spec(true) }); }
      catch (e) {
        if (!cta.value.app_link) throw e;
        console.log(`  creative ${lang} with the deep link refused (${e.message}); trying without it`);
        cr = api("POST", `/${acct.id}/adcreatives`, { name: `${adName} creative`, object_story_spec: spec(false) }); s.noDeepLink = true;
      }
      s.creatives[lang] = cr.id; save();
      const ad = api("POST", `/${acct.id}/ads`, { name: adName, adset_id: as.id, creative: { creative_id: cr.id }, status: "PAUSED" });
      s.ads[lang] = ad.id; save();
      console.log(`  ad ${lang} created (${ad.id}), PAUSED`);
    }
  }
  const n = acct.id.replace("act_", "");
  console.log(`\nAll PAUSED. Open: https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${n}`);
}

try {
  if (MODE === "plan") plan();
  else if (MODE === "check") discover();
  else apply();
} catch (e) {
  console.error(`\nstopped: ${e.message}`);
  if (e.meta && e.meta.code === 31) console.error("Meta wants the account owner to confirm their identity: open Ads Manager in a browser, follow its security prompt, then run --apply again (it resumes; nothing is duplicated).");
  if (e.meta && (e.meta.code === 190 || e.meta.code === 2500 || e.meta.code === 104)) console.error("The Meta token is missing or expired: save a fresh one in the ProHost environment's settings (network secret for graph.facebook.com, or META_ACCESS_TOKEN).");
  process.exit(1);
}
