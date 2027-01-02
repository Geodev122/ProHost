#!/usr/bin/env node
/**
 * Google Play publishing through the Android Publisher API (edits), run by the release workflow with the CI service
 * account (GOOGLE_APPLICATION_CREDENTIALS). The account needs "Release to production…" permission for the app in Play
 * Console › Users and permissions; a 401/403 says so.
 *
 *   node scripts/release/play-publish.js probe
 *       Read-only: what each track currently holds (+ its Google Group testers), the uploaded version codes, the listing
 *       languages, and the public store page (the live version: a production change is live only after Google's review). The edit is
 *       deleted, nothing changes.
 *   node scripts/release/play-publish.js publish <track> <aab> <notes.txt> [userFraction] [mapping.txt] [native-symbols.zip]
 *       Uploads the bundle (+ R8 mapping and native symbols), puts it on <track> with the notes, and commits.
 *       userFraction < 1 makes a staged rollout ("inProgress"); 1 releases to everyone ("completed").
 *   node scripts/release/play-publish.js halt <versionCode> [apply]
 *       Stops a bad production release: nobody else gets it, new installs get the release before it again. Phones that already
 *       updated keep it, so the repair is still a newer version. Without "apply" Google only checks the change and nothing is kept.
 *
 * Results are printed as GitHub annotations (::notice / ::error) so they are readable without the logs.
 */
const fs = require("fs");
const path = require("path");

const PACKAGE = "app.geonajjar.prohost";
const API = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PACKAGE}`;
const UPLOAD = `https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/${PACKAGE}`;

function notice(msg) { console.log(`::notice title=play::${msg.replace(/\n/g, " ")}`); }
function warning(msg) { console.log(`::warning title=play::${msg.replace(/\n/g, " ")}`); }
function fail(msg) { console.log(`::error title=play::${msg.replace(/\n/g, " ")}`); process.exit(1); }

/** The account's email (not a secret) — the one to invite in Play Console. */
function serviceAccountEmail() {
  try {
    return JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS, "utf8")).client_email || "the CI service account";
  } catch {
    return "the CI service account";
  }
}

async function client() {
  const { GoogleAuth } = require("google-auth-library");
  return new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/androidpublisher"] }).getClient();
}

async function call(c, opts) {
  try {
    return (await c.request(opts)).data;
  } catch (e) {
    const st = e.response?.status;
    const msg = e.response?.data?.error?.message || e.message;
    const hint = st === 401 || st === 403
      ? ` — invite ${serviceAccountEmail()} in Play Console › Users and permissions with "Release to production, exclude devices, and use Play App Signing" (and "Release apps to testing tracks") for ProHost`
      : "";
    throw new Error(`${opts.method || "GET"} ${opts.url.replace(API, "").replace(UPLOAD, "upload")} → HTTP ${st}: ${String(msg).slice(0, 300)}${hint}`);
  }
}

/** docs/release/<version>-notes.txt: <en-US>…</en-US><ar>…</ar>… → [{language, text}] */
function parseNotes(file) {
  const raw = fs.readFileSync(file, "utf8");
  const out = [];
  for (const m of raw.matchAll(/<([a-zA-Z-]+)>\n?([\s\S]*?)\n?<\/\1>/g)) out.push({ language: m[1], text: m[2].trim() });
  if (!out.length) throw new Error(`no <lang>…</lang> blocks in ${file}`);
  for (const n of out) if (n.text.length > 500) throw new Error(`${n.language} notes are ${n.text.length} characters (Play allows 500)`);
  return out;
}

async function probe() {
  const c = await client();
  const edit = await call(c, { url: `${API}/edits`, method: "POST", data: {} });
  try {
    const tracks = (await call(c, { url: `${API}/edits/${edit.id}/tracks` })).tracks || [];
    for (const t of tracks) {
      const rel = (t.releases || []).map((r) => `${r.name || "?"}[${(r.versionCodes || []).join(",")}] ${r.status}${r.userFraction ? ` ${r.userFraction * 100}%` : ""}`);
      notice(`track ${t.track}: ${rel.join(" | ") || "empty"}`);
      if (t.track !== "production") {
        // Google Groups only: Play's API has no access to the email tester lists (Play Console › Testers tab).
        const groups = await call(c, { url: `${API}/edits/${edit.id}/testers/${t.track}` }).then((r) => r.googleGroups || [], (e) => e);
        notice(`testers ${t.track}: ${Array.isArray(groups) ? `${groups.length} Google Group(s)` : `not readable (${String(groups.message).slice(0, 120)})`}`);
      }
    }
    const bundles = (await call(c, { url: `${API}/edits/${edit.id}/bundles` })).bundles || [];
    notice(`uploaded bundle version codes: ${bundles.map((b) => b.versionCode).sort((a, b) => a - b).slice(-8).join(", ") || "none"}`);
    // Store-listing details are informational: a Google 5xx here must not hide the track result above (30 Nov 2026, HTTP 503).
    try {
      const listings = (await call(c, { url: `${API}/edits/${edit.id}/listings` })).listings || [];
      notice(`listing languages: ${listings.map((l) => l.language).join(", ")}`);
      const details = await call(c, { url: `${API}/edits/${edit.id}/details` });
      notice(`default language: ${details.defaultLanguage}`);
    } catch (e) {
      warning(`store listing details not readable now: ${String(e.message || e).slice(0, 160)}`);
    }
  } finally {
    await call(c, { url: `${API}/edits/${edit.id}`, method: "DELETE" }).catch(() => {});
  }
  await publicListing();
}

/** Owner rule (29 Nov 2026): no testing tracks. Removes every Google Group tester from the testing tracks (email lists are
 *  Play Console-only), then prints the probe again. */
async function closeTesters() {
  const c = await client();
  const edit = await call(c, { url: `${API}/edits`, method: "POST", data: {} });
  let changed = 0;
  try {
    const tracks = (await call(c, { url: `${API}/edits/${edit.id}/tracks` })).tracks || [];
    for (const t of tracks.filter((x) => x.track !== "production")) {
      const groups = (await call(c, { url: `${API}/edits/${edit.id}/testers/${t.track}` })).googleGroups || [];
      if (!groups.length) continue;
      await call(c, { url: `${API}/edits/${edit.id}/testers/${t.track}`, method: "PUT", data: { googleGroups: [] } });
      notice(`testers ${t.track}: removed ${groups.length} Google Group(s)`);
      changed++;
    }
    if (changed) await call(c, { url: `${API}/edits/${edit.id}:commit`, method: "POST" });
    else notice("no Google Group testers on any testing track");
  } finally {
    if (!changed) await call(c, { url: `${API}/edits/${edit.id}`, method: "DELETE" }).catch(() => {});
  }
  await probe();
}

/**
 * What the public is served right now. The tracks above are what was submitted; a production change is live only after
 * Google's review (and the "Publish" click when Managed publishing is on). The anonymous store page shows the live state.
 */
async function publicListing() {
  try {
    const res = await fetch(`https://play.google.com/store/apps/details?id=${PACKAGE}&hl=en&gl=US`, { headers: { "User-Agent": "Mozilla/5.0" } });
    const html = await res.text();
    const versions = [...new Set([...html.matchAll(/"(1\.0\.\d+)"/g)].map((m) => m[1]))];
    const updated = html.match(/Updated on<\/div>\s*<div[^>]*>([^<]+)</)?.[1] || "not found";
    notice(`public store page (HTTP ${res.status}): version ${versions.join(", ") || "not shown"} · updated on ${updated}`);
  } catch (e) {
    notice(`public store page not readable: ${String(e.message).slice(0, 160)}`);
  }
}

/** Release notes for every language of the store listing (Play rejects others); a language without its exact note takes its base language's. */
async function releaseNotesFor(c, editId, notes) {
  const listings = (await call(c, { url: `${API}/edits/${editId}/listings` })).listings || [];
  const details = await call(c, { url: `${API}/edits/${editId}/details` });
  const langs = new Set([details.defaultLanguage, ...listings.map((l) => l.language)]);
  const byLang = new Map(notes.map((n) => [n.language, n]));
  const releaseNotes = [...langs].map((lang) => {
    const exact = byLang.get(lang);
    const base = notes.find((n) => n.language.split("-")[0] === lang.split("-")[0]);
    return exact || base ? { language: lang, text: (exact || base).text } : null;
  }).filter(Boolean);
  const used = new Set(releaseNotes.map((n) => n.language.split("-")[0]));
  const skipped = notes.filter((n) => !used.has(n.language.split("-")[0])).map((n) => n.language);
  if (!releaseNotes.length) throw new Error(`none of the notes' languages (${notes.map((n) => n.language)}) is in the listing (${[...langs]})`);
  return { releaseNotes, skipped };
}

async function publish(track, aab, notesFile, fraction, mapping, symbols) {
  const userFraction = Number(fraction || "1");
  if (!(userFraction > 0 && userFraction <= 1)) throw new Error(`userFraction must be in (0, 1], got ${fraction}`);
  const notes = parseNotes(notesFile);
  const c = await client();
  const edit = await call(c, { url: `${API}/edits`, method: "POST", data: {} });
  let committed = false;
  try {
    const { releaseNotes, skipped } = await releaseNotesFor(c, edit.id, notes);

    // Play refuses a version code it has seen before ("already been used"): bump versionCode for a new upload.
    const bundle = await call(c, {
      url: `${UPLOAD}/edits/${edit.id}/bundles?uploadType=media`, method: "POST",
      headers: { "Content-Type": "application/octet-stream" }, data: fs.createReadStream(aab),
      timeout: 15 * 60 * 1000,
    });
    const versionCode = bundle.versionCode;
    notice(`uploaded bundle versionCode ${versionCode} (sha256 ${bundle.sha256})`);

    for (const [file, type] of [[mapping, "proguard"], [symbols, "nativeCode"]]) {
      if (!file || !fs.existsSync(file) || fs.statSync(file).size === 0) continue;
      await call(c, {
        url: `${UPLOAD}/edits/${edit.id}/apks/${versionCode}/deobfuscationFiles/${type}?uploadType=media`, method: "POST",
        headers: { "Content-Type": "application/octet-stream" }, data: fs.createReadStream(file), timeout: 10 * 60 * 1000,
      });
      notice(`uploaded ${type} symbols (${path.basename(file)})`);
    }

    // Release name "1.0.43 (43)": the version from the notes file name, the code from Play.
    const name = `${path.basename(notesFile).replace("-notes.txt", "")} (${versionCode})`;
    const release = {
      name, versionCodes: [String(versionCode)], releaseNotes,
      status: userFraction < 1 ? "inProgress" : "completed",
      ...(userFraction < 1 ? { userFraction } : {}),
    };
    await call(c, { url: `${API}/edits/${edit.id}/tracks/${track}`, method: "PUT", data: { track, releases: [release] } });
    await call(c, { url: `${API}/edits/${edit.id}:commit`, method: "POST" });
    committed = true;
    notice(`released ${name} on ${track} at ${Math.round(userFraction * 100)}% (notes: ${releaseNotes.map((n) => n.language).join(", ")}${skipped.length ? `; not in listing: ${skipped.join(", ")}` : ""})`);
  } finally {
    if (!committed) await call(c, { url: `${API}/edits/${edit.id}`, method: "DELETE" }).catch(() => {});
  }
}

/**
 * Releases a version code Play already has (e.g. the internal-track build) on `track` with new notes, without uploading again:
 * Play refuses a second upload of the same version code, so production gets exactly the build testers used.
 */
async function promote(track, versionCode, notesFile, fraction = "0.2") {
  const userFraction = Number(fraction);
  if (!(userFraction > 0 && userFraction <= 1)) throw new Error(`userFraction must be in (0, 1], got ${fraction}`);
  if (!/^\d+$/.test(String(versionCode))) throw new Error(`versionCode must be a number, got ${versionCode}`);
  const notes = parseNotes(notesFile);
  const c = await client();
  const edit = await call(c, { url: `${API}/edits`, method: "POST", data: {} });
  let committed = false;
  try {
    const bundles = (await call(c, { url: `${API}/edits/${edit.id}/bundles` })).bundles || [];
    if (!bundles.some((b) => String(b.versionCode) === String(versionCode))) {
      throw new Error(`Play has no uploaded bundle with versionCode ${versionCode} (uploaded: ${bundles.map((b) => b.versionCode).slice(-5).join(", ")})`);
    }
    const { releaseNotes, skipped } = await releaseNotesFor(c, edit.id, notes);
    const name = `${path.basename(notesFile).replace("-notes.txt", "")} (${versionCode})`;
    const release = {
      name, versionCodes: [String(versionCode)], releaseNotes,
      status: userFraction < 1 ? "inProgress" : "completed",
      ...(userFraction < 1 ? { userFraction } : {}),
    };
    await call(c, { url: `${API}/edits/${edit.id}/tracks/${track}`, method: "PUT", data: { track, releases: [release] } });
    await call(c, { url: `${API}/edits/${edit.id}:commit`, method: "POST" });
    committed = true;
    notice(`promoted ${name} to ${track} at ${Math.round(userFraction * 100)}% without a new upload (notes: ${releaseNotes.map((n) => n.language).join(", ")}${skipped.length ? `; not in listing: ${skipped.join(", ")}` : ""})`);
  } finally {
    if (!committed) await call(c, { url: `${API}/edits/${edit.id}`, method: "DELETE" }).catch(() => {});
  }
}

/** The release that holds `versionCode` on production goes to "halted" (Google: also after 100 %, when an earlier release can serve again). */
async function halt(versionCode, apply) {
  if (!/^\d+$/.test(String(versionCode))) throw new Error(`versionCode must be a number, got ${versionCode}`);
  const c = await client();
  const edit = await call(c, { url: `${API}/edits`, method: "POST", data: {} });
  let committed = false;
  try {
    const track = await call(c, { url: `${API}/edits/${edit.id}/tracks/production` });
    const release = (track.releases || []).find((r) => (r.versionCodes || []).includes(String(versionCode)));
    if (!release) throw new Error(`version code ${versionCode} isn't on production`);
    if (release.status === "halted") return notice(`version code ${versionCode} is already halted`);
    await call(c, { url: `${API}/edits/${edit.id}/tracks/production`, method: "PUT", data: { track: "production", releases: [{ versionCodes: [String(versionCode)], status: "halted" }] } });
    await call(c, { url: `${API}/edits/${edit.id}:validate`, method: "POST" });
    if (apply !== "apply") return notice(`dry run: Google accepts halting ${release.name || versionCode} (now ${release.status}); nothing changed`);
    await call(c, { url: `${API}/edits/${edit.id}:commit`, method: "POST" });
    committed = true;
    notice(`HALTED ${release.name || versionCode} on production`);
  } finally {
    if (!committed) await call(c, { url: `${API}/edits/${edit.id}`, method: "DELETE" }).catch(() => {});
  }
}

(async () => {
  const [cmd, ...args] = process.argv.slice(2);
  try {
    if (cmd === "probe") await probe();
    else if (cmd === "publish") await publish(...args);
    else if (cmd === "promote") await promote(...args);
    else if (cmd === "halt") await halt(...args);
    else if (cmd === "closetesters") await closeTesters();
    else fail("usage: play-publish.js probe | publish <track> <aab> <notes> [fraction] [mapping] [symbols] | promote <track> <versionCode> <notes> [fraction] | halt <versionCode> [apply] | closetesters");
  } catch (e) {
    fail(e.message);
  }
})();
