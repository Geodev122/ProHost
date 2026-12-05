// One-off production maintenance, run only by the manual "Maintenance" workflow
// (.github/workflows/maintenance.yml) with the CI service account. Reuses the compiled Cloud
// Functions code (functions/lib) so every step is the same logic as the admin buttons.
//
//   node scripts/maintenance/run.js audit            read-only integrity + billing health report
//   node scripts/maintenance/run.js agentquiet|agentbootstrap|agentcopy|agentcutover|agentcleanup  the AI agent's move to its own
//                                                    project (plan G1): see scripts/maintenance/agentmove.js
//   node scripts/maintenance/run.js activityaudit [days]  read-only: Admin Activity log by method/principal (IAM, keys, APIs, VMs flagged), Cloud Run warnings, VMs
//   node scripts/maintenance/run.js j8               production data hygiene (backup → cleanup)
//   node scripts/maintenance/run.js retiregrowth     retired plans (growth/enterprise): holders → permanent grant, rows closed
//   node scripts/maintenance/run.js occupancy        rebuild booking_occupancy from ACCEPTED bookings
//   node scripts/maintenance/run.js lifecycle [apply]     Storage retention: delete listing_verification_docs/ and booking_agreements/ after 365 days (dry run shows the bucket's rules)
//   node scripts/maintenance/run.js ttl [apply]           Firestore TTL policies on notifications.ttlAt (48 h) and mail.expireAt (30 d): dry run shows state, apply creates them
//   node scripts/maintenance/run.js favrecount [apply] listing save counts (favoriteCount) recounted from user_profiles.savedSpaceIds,
//                                                    the owner's own save excluded; dry run prints counts only, apply writes
//   node scripts/maintenance/run.js officeleadsmoke  live check of pro-host.tech/list-your-office: posts ONE test lead from
//                                                    admin@pro-host.tech to websiteOfficeLead and checks the address-book tag, the
//                                                    Leads-tab queue (ig_leads) and the admin email (no personal data printed)
//   node scripts/maintenance/run.js emailauth        read-only: why sign-in emails fail (Auth config, mail, limits)
//   node scripts/maintenance/run.js enableemaillink  turn on Firebase Auth "Email link (passwordless)" sign-in
//   node scripts/maintenance/run.js mailtest         queue one test email to the extension's reply-to (owner) address
//   node scripts/maintenance/run.js clearstalesecrets drop retired HOSTINGER_* secret bindings that block deploys
//   node scripts/maintenance/run.js authorphans      read-only: Auth users with no profile, grouped by provider, day and
//                                                    test-robot domain (no emails printed)
//   node scripts/maintenance/run.js authuser UID     read-only: one account — Auth record, profile, audit log and the
//                                                    sign-in calls around its creation, with a verdict on how it got in
//                                                    (no provider = email 6-digit code: custom-token sign-in)
//   node scripts/maintenance/run.js authconfig [apply|retire] email + password sign-in config: dry run prints it; apply sets
//                                                    the password policy (8+, lowercase, number) and the authorized
//                                                    domain; retire turns the old email code / magic link off
//   node scripts/maintenance/run.js passwordinvites [send|resend] accounts from the retired email code / magic link:
//                                                    dry run counts them; send mails each a 30-day "set your password" link
//   node scripts/maintenance/run.js integrity [enable] Play Integrity: API state + a dummy decode with the functions'
//                                                    own credentials (400 = OK, 403 = body says what's missing)
//   node scripts/maintenance/run.js logerrors [HOURS] read-only: function errors and warnings over HOURS (default 48), grouped
//   node scripts/maintenance/run.js mailingcode CODE set (or rotate) the pro-host.tech/admin access code; stores only a
//                                                    salted scrypt hash in app_config/mailing_admin and signs out all
//                                                    admin sessions. Without CODE: reports whether a code is set.
//   node scripts/maintenance/run.js mailingsmoke CODE live check of the website mailing stack: admin login with CODE,
//                                                    address book, preview, a test campaign to admin@pro-host.tech
//                                                    (waits for delivery), one contact-form request from
//                                                    admin@pro-host.tech (waits for the email), /admin and /unsubscribe
//   node scripts/maintenance/run.js igsetup [SHEET_ID] Instagram automation: stores IG_APP_SECRET / IG_ACCESS_TOKEN / IG_VERIFY_TOKEN
//                                                    (GitHub secrets) in the server-only app_config/instagram, checks the token
//                                                    belongs to the Instagram account, subscribes the webhook fields and
//                                                    optionally stores the control-room Sheet id. Prints masked results only.
//   node scripts/maintenance/run.js igsmoke          Instagram automation live check: webhook handshake, wrong token / bad
//                                                    signature rejected, signed empty event accepted, config + health summary
//   node scripts/maintenance/run.js igtest           Instagram pipeline test in dry-run: posts a signed synthetic comment ("link please"), a story reply, a text-less story reaction and a
//                                                    STOP DM from a fake person to /ig-webhook, waits for the engine's decision
//                                                    and prints what it would send. Refuses unless mode is dry-run. Sends nothing.
//   node scripts/maintenance/run.js igmedia         read-only: the account's latest posts (type, slides, caption, permalink, a temporary image URL) and whether
//                                                    the token may publish (content_publishing_limit); used to analyse the live grid
//   node scripts/maintenance/run.js igpublish [ID]  publishes ONE item of marketing/social/captions.json to the Instagram account: image post, carousel
//                                                    (2-20 images/videos), Reel (with cover) or Story, from https://pro-host.tech/social/<file>
//                                                    (shapes in scripts/maintenance/igplan.js); without ID it only prints the plan (dry run).
//                                                    Never publishes the same item twice (ig_stats/published); needs instagram_business_content_publish.
//   node scripts/maintenance/run.js iginsights [N]  read-only: Insights of the latest N posts (default 12; views, reach, saves, shares, watch time…) and the
//                                                    account (last 7 and 28 days, followers); writes marketing/live/insights.json + insights.md
//                                                    (committed by the workflow). Says plainly when the token lacks instagram_business_manage_insights.
//   node scripts/maintenance/run.js apis [apply]     Google APIs the project no longer uses (aiplatform, cloudaicompanion, visionai): dry run shows state + who depends on them; code "apply" disables them
//   node scripts/maintenance/run.js aitest [MODEL] [EFFORT]  eval of the DM agent on sample conversations through Claude (nothing is sent anywhere): tokens, $ and checks
//   node scripts/maintenance/run.js prodcheck        production readiness (read-only apart from one RTDN self-test
//                                                    message): deployed functions + indexes, public pages, Play catalog
//                                                    as this account sees it, RTDN topic → function, then the audit
//
// Results are printed as GitHub "::notice::" annotations (no PII: counts and display codes only).
"use strict";
const path = require("path");
const LIB = path.join(__dirname, "../../functions/lib");
const admin = require(path.join(__dirname, "../../functions/node_modules/firebase-admin"));

const notice = (msg) => console.log(`::notice::${String(msg).replace(/\r?\n/g, " ")}`);
let failures = 0;
const fail = (msg) => { failures++; console.log(`::error::${String(msg).replace(/\r?\n/g, " ")}`); };
const ADMIN_REQ = (data = {}) => ({
  auth: { uid: "maintenance-workflow", token: { role: "ADMIN", email: "maintenance@pro-host.tech" } },
  data,
  rawRequest: { headers: {} },
});
const RETIRED_COLLECTIONS = ["package_plans", "subscription_formulas", "whish_transactions"];

async function step(name, fn) {
  try {
    const out = await fn();
    notice(`${name}: ${typeof out === "string" ? out : JSON.stringify(out)}`);
    return out;
  } catch (e) {
    fail(`${name} failed: ${e && (e.code || "")} ${e && e.message}`);
    return undefined;
  }
}

async function audit(db, auth) {
  const profiles = await db.collection("user_profiles").get();
  const ids = new Set(profiles.docs.map((d) => d.id));
  let orphanProfiles = 0;
  let profilesNoCode = 0;
  let legacyProfileFields = 0;
  for (const d of profiles.docs) {
    if (!d.data().displayCode) profilesNoCode++;
    if ("subscriptionExpiryMillis" in d.data()) legacyProfileFields++;
    try { await auth.getUser(d.id); } catch (e) { if (e.code === "auth/user-not-found") orphanProfiles++; else throw e; }
  }
  let authUsers = 0;
  let authNoProfile = 0;
  const methods = {};
  const odd = [];
  let page;
  do {
    const r = await auth.listUsers(1000, page);
    r.users.forEach((u) => {
      authUsers++;
      if (!ids.has(u.uid)) authNoProfile++;
      const m = signInMethod(u);
      methods[m] = (methods[m] || 0) + 1;
      // Every provider-less account should be an email-code sign-in (verified email, custom token).
      if (m.startsWith("none") && m !== "none(email-code)") {
        odd.push(`${m}:${maskEmail(u.email) || "-"}:${u.metadata.creationTime.slice(5, 16)}`);
      }
    });
    page = r.pageToken;
  } while (page);
  notice(`profiles=${profiles.size} orphanProfiles=${orphanProfiles} profilesWithoutCode=${profilesNoCode} ` +
    `legacyProfileFields=${legacyProfileFields} authUsers=${authUsers} authUsersWithoutProfile=${authNoProfile}`);
  notice(`signInMethods=${JSON.stringify(methods).replace(/[{}"]/g, "")} unexplainedProviderless=[${odd.slice(0, 20).join(", ")}]`);

  const listings = await db.collection("workspace_listings").get();
  let legacy = 0; let demo = 0; let noCode = 0; let ownerEmail = 0;
  listings.docs.forEach((d) => {
    const l = d.data();
    if ("rentalFormulas" in l || "subscriptionExpiryMillis" in l) legacy++;
    if ("ownerEmail" in l) ownerEmail++;
    if (l.isDemo || /^demo-/i.test(d.id)) demo++;
    if (!l.displayCode) noCode++;
  });
  notice(`listings=${listings.size} legacyFields=${legacy} ownerEmail=${ownerEmail} demo=${demo} withoutCode=${noCode}`);

  const bookings = await db.collection("booking_requests").get();
  const noCodeB = bookings.docs.filter((d) => !d.data().displayCode).length;
  notice(`bookings=${bookings.size} withoutCode=${noCodeB}`);

  const retiredCounts = [];
  for (const c of RETIRED_COLLECTIONS) retiredCounts.push(`${c}=${(await db.collection(c).count().get()).data().count}`);
  notice(`retired: ${retiredCounts.join(" ")}`);

  // Email delivery through the Trigger Email extension (it writes delivery.state on each mail doc).
  const since = Date.now() - 24 * 60 * 60 * 1000;
  const mail = await db.collection("mail").where("createdAt", ">=", admin.firestore.Timestamp.fromMillis(since)).get();
  const states = {};
  let lastError = "";
  mail.docs.forEach((d) => {
    const st = d.data().delivery?.state ?? "NOT_PICKED_UP";
    states[st] = (states[st] || 0) + 1;
    if (st === "ERROR" && d.data().delivery?.error) lastError = String(d.data().delivery.error).slice(0, 160);
  });
  notice(`mail last 24h: ${JSON.stringify(states)}${lastError ? ` lastError=${lastError}` : ""}`);

  const pros = profiles.docs.filter((d) => d.data().role === "PRO_HOST")
    .map((d) => `${d.data().displayCode || "?"}:${d.data().ownerPackageId || "-"}/${d.data().entitlementSource || "-"}`);
  notice(`proHosts=[${pros.join(", ")}]`);

  // Base plan ids exactly as Google Play returned them (subscriptions/* is written from Play's API).
  const subs = await db.collection("subscriptions").get();
  const plans = {};
  subs.docs.forEach((d) => { const k = `${d.data().productId || "?"}/${d.data().basePlanId || "null"}:${d.data().status || "?"}`; plans[k] = (plans[k] || 0) + 1; });
  notice(`playSubscriptions=${subs.size} ${JSON.stringify(plans).replace(/[{}]/g, "")}`);

  const hb = (await db.doc("app_config/billing_health").get()).data() || {};
  const iso = (ms) => (ms ? new Date(ms).toISOString() : "never");
  notice(`RTDN lastRtdnAt=${iso(hb.lastRtdnAt)} lastSelfTestAt=${iso(hb.lastSelfTestAt)}`);

  const pending = await db.collection("play_billing_pending").where("resolved", "==", false).get();
  const rows = [];
  for (const d of pending.docs) {
    const r = d.data();
    const code = r.uid ? (await db.collection("user_profiles").doc(r.uid).get()).data()?.displayCode : null;
    rows.push(`${code || "?"}:${r.productId}:needsAdmin=${!!r.needsAdmin}`);
  }
  notice(`parkedPurchases=[${rows.join(", ")}]`);

}

async function j8(db, auth) {
  const bucket = admin.storage().bucket();
  const stamp = new Date().toISOString().slice(0, 10);
  // 0. Backup first: everything this run touches, plus the retired collections.
  await step("backup", async () => {
    const dump = {};
    for (const c of ["user_profiles", "workspace_listings", "booking_requests", "display_codes", ...RETIRED_COLLECTIONS]) {
      const s = await db.collection(c).get();
      dump[c] = Object.fromEntries(s.docs.map((d) => [d.id, d.data()]));
    }
    await bucket.file(`archive/${stamp}-pre-cleanup-backup.json`).save(JSON.stringify(dump), { contentType: "application/json" });
    const retired = Object.fromEntries(RETIRED_COLLECTIONS.map((c) => [c, dump[c]]));
    await bucket.file(`archive/${stamp}-retired-collections.json`).save(JSON.stringify(retired), { contentType: "application/json" });
    return `archive/${stamp}-*.json written`;
  });

  const { migrateLegacyListingFields } = require(`${LIB}/admin/migrateLegacyFields`);
  await step("migrateLegacyListingFields", () => migrateLegacyListingFields.run(ADMIN_REQ()));

  const { purgeDemoContent } = require(`${LIB}/admin/purgeDemoContent`);
  await step("purgeDemoContent", () => purgeDemoContent.run(ADMIN_REQ()));

  const { cleanUpAccountData } = require(`${LIB}/lib/accountCleanup`);
  await step("orphanProfiles", async () => {
    let cleaned = 0;
    for (const d of (await db.collection("user_profiles").get()).docs) {
      try {
        await auth.getUser(d.id);
      } catch (e) {
        if (e.code !== "auth/user-not-found") throw e;
        await cleanUpAccountData(d.id, d.data().email || "");
        cleaned++;
      }
    }
    return `cleaned=${cleaned}`;
  });

  const { runBillingSyncOnce } = require(`${LIB}/billing/billingSyncJob`);
  await step("billingSync (legacy entitlement migration)", () => runBillingSyncOnce());

  const { backfillDisplayCodes } = require(`${LIB}/ids/displayCodes`);
  await step("backfillDisplayCodes", () => backfillDisplayCodes.run(ADMIN_REQ()));

  await step("retiredCollections", async () => {
    const out = {};
    for (const c of RETIRED_COLLECTIONS) {
      const s = await db.collection(c).get();
      const w = db.bulkWriter();
      s.docs.forEach((d) => { w.delete(d.ref).catch(() => undefined); });
      await w.close();
      out[c] = s.size;
    }
    return out;
  });

  const { recordAuditLog } = require(`${LIB}/lib/auditLog`);
  await step("auditLog", () => recordAuditLog({
    actionType: "DATA_HYGIENE",
    details: "Production cleanup (maintenance workflow): legacy fields migrated, demo purged, orphan profiles removed, " +
      "legacy entitlements migrated, display codes backfilled, retired collections archived to Storage and deleted.",
    actorEmail: "maintenance@pro-host.tech",
    severity: "SECURE",
  }).then(() => "recorded"));
}

// Free ProHost Premium by an admin (owner, 28 Nov 2026), same server code as Admin › Packages › Grant Premium for free.
// code: "<uid>" = dry run (account, role, current plan) · "<uid> unlimited|single apply" = grant WITHOUT the email ·
// "<uid> email" = send the congratulation email for the account's current free grant. Addresses are masked in the log.
async function grantpremium(db, auth, arg) {
  const [uid, action, confirm] = String(arg || "").trim().split(/\s+/);
  if (!uid) throw new Error("code = <uid> [unlimited|single apply | email]");
  const mask = (e) => (e && e.includes("@") ? `${e[0]}***${e.slice(e.indexOf("@"))}` : "-");
  const show = async (label) => {
    const u = await auth.getUser(uid);
    const p = (await db.collection("user_profiles").doc(uid).get()).data() || {};
    notice(`${label}: ${p.displayCode || "?"} email=${mask(u.email)} claim=${(u.customClaims || {}).role || "-"} role=${p.role || "-"} ` +
      `plan=${p.ownerPackageId || "-"} source=${p.entitlementSource || "-"} limit=${p.ownerListingLimit ?? "none"} ` +
      `platform=${p.subscriptionPlatform || "-"} profile=${Object.keys(p).length > 0}`);
    return p;
  };
  const before = await show("before");
  const { adminGrantPremium, sendPremiumGrantEmail } = require(`${LIB}/admin/adminGrantPremium`);
  if (action === "email") {
    const tier = before.ownerPackageId === "admin_forced_single" ? "SINGLE" : "UNLIMITED";
    if (before.entitlementSource !== "admin_forced") throw new Error("no free grant on this account: grant first");
    await step(`email ${tier}`, async () => ((await sendPremiumGrantEmail(uid, tier)) ? "queued (mail collection)" : "NOT queued"));
    // One in-app notification with the email (stored in the notification centre; reaches the phone once push is allowed).
    const { sendPushToUser } = require(`${LIB}/lib/push`);
    await step("push", async () => {
      await sendPushToUser(uid, `Welcome to ProHost Premium ${tier === "SINGLE" ? "(1 listing)" : "Unlimited"}`,
        "Your guide to publishing your first listing is in your email. Open Listings › Create listing to start.",
        { category: "PACKAGE_ACTIVATED", targetTab: "manage_listings" });
      return "sent (in-app notification centre + device if allowed)";
    });
    return;
  }
  if ((action === "unlimited" || action === "single") && confirm === "apply") {
    await step(`grant ${action}`, async () => {
      const r = await adminGrantPremium(uid, action.toUpperCase(), { uid: "maintenance", email: "maintenance@prohost.app" }, { sendEmail: false });
      return `plan=${r.planId} email=${r.emailQueued ? "queued" : "not sent"}`;
    });
    await show("after");
    return;
  }
  notice("dry run: code '<uid> unlimited apply' or '<uid> single apply' grants (no email); '<uid> email' sends the email");
}

// Retired-plan Google Play subscriptions (owner, 29 Nov 2026): the sync ignores retired products, so a stored ACTIVE status can be
// stale. Dry run reads the live state of every retired-plan purchase; `apply` cancels the ones still renewing (Play v1
// purchases.subscriptions.cancel: no refund, the subscription runs to its expiry and stops). Holders keep their admin grant.
// Tokens are never printed.
async function retiredsubcancel(db, arg) {
  const SUPPORTED = new Set(["package_pro_mrr", "package_single_mrr"]);
  const apply = String(arg || "").trim() === "apply";
  const { GoogleAuth } = require(path.join(__dirname, "../../functions/node_modules/google-auth-library"));
  const client = await new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/androidpublisher"] }).getClient();
  const base = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/app.geonajjar.prohost/purchases";
  const live = async (token) => (await client.request({ url: `${base}/subscriptionsv2/tokens/${encodeURIComponent(token)}` })).data;
  const retired = (await db.collection("subscriptions").get()).docs.filter((d) => d.data().productId && !SUPPORTED.has(d.data().productId) && d.data().purchaseToken);
  if (!retired.length) { notice("retiredsubcancel: no retired-plan Play purchases on record"); return; }
  for (const d of retired) {
    const x = d.data();
    const p = x.userId ? (await db.collection("user_profiles").doc(x.userId).get()).data() || {} : {};
    const who = `${p.displayCode || "?"} (${x.productId}/${x.basePlanId || "-"}, grant=${p.entitlementSource || "-"})`;
    let st;
    try { st = await live(x.purchaseToken); } catch (e) { fail(`${who}: Play lookup failed ${e.response?.status || ""} ${e.message}`); continue; }
    const auto = (st.lineItems || []).some((li) => li.autoRenewingPlan?.autoRenewEnabled);
    const expiry = (st.lineItems || []).map((li) => li.expiryTime).filter(Boolean).sort().pop() || "-";
    notice(`${who}: live=${st.subscriptionState} autoRenew=${auto} expiry=${expiry}`);
    const renewing = auto && ["SUBSCRIPTION_STATE_ACTIVE", "SUBSCRIPTION_STATE_IN_GRACE_PERIOD", "SUBSCRIPTION_STATE_ON_HOLD", "SUBSCRIPTION_STATE_PAUSED"].includes(st.subscriptionState);
    if (!renewing) { await d.ref.update({ liveState: st.subscriptionState || "", liveCheckedAt: Date.now() }).catch(() => undefined); continue; }
    if (!apply) { notice(`${who}: would cancel (run again with code apply)`); continue; }
    await step(`cancel ${p.displayCode || "?"}`, async () => {
      await client.request({ url: `${base}/subscriptions/${encodeURIComponent(x.productId)}/tokens/${encodeURIComponent(x.purchaseToken)}:cancel`, method: "POST" });
      const after = await live(x.purchaseToken);
      const stillAuto = (after.lineItems || []).some((li) => li.autoRenewingPlan?.autoRenewEnabled);
      await d.ref.update({ liveState: after.subscriptionState || "", retiredCancelledAt: Date.now(), liveCheckedAt: Date.now() });
      const { recordAuditLog } = require(`${LIB}/lib/auditLog`);
      await recordAuditLog({ actionType: "RETIRED_PLAN_CANCELLED", actorEmail: "maintenance@pro-host.tech", severity: "WARN", details: `${p.displayCode || "?"} ${x.productId}: Play subscription stopped renewing (owner request 29 Nov 2026)` }).catch(() => undefined);
      return `live=${after.subscriptionState} autoRenew=${stillAuto}`;
    });
  }
}

async function retiregrowth(db) {
  // Only package_pro_mrr exists now. Whoever still has Pro Host through a retired plan keeps it
  // as a permanent admin grant (owner's decision, Oct 2026); every open billing row for a
  // retired plan is closed and admin overrides on retired tokens are removed.
  const SUPPORTED = "package_pro_mrr";
  const { grantProHost } = require(`${LIB}/billing/entitlementManager`);
  const { ADMIN_FORCED_PLAN_ID, LIFETIME_EXPIRY_MILLIS } = require(`${LIB}/billing/playCatalog`);
  const { recordAuditLog } = require(`${LIB}/lib/auditLog`);

  const retiredSubs = (await db.collection("subscriptions").get()).docs.filter((d) => d.data().productId !== SUPPORTED);
  const holders = new Set(retiredSubs.map((d) => d.data().userId).filter(Boolean));
  const converted = [];
  for (const uid of holders) {
    const p = (await db.collection("user_profiles").doc(uid).get()).data();
    if (!p) continue;
    const code = p.displayCode || "?";
    if (p.role === "PRO_HOST" && p.entitlementSource !== "admin_forced") {
      await step(`grant ${code}`, async () => {
        await grantProHost(uid, {
          source: "admin_forced", planId: ADMIN_FORCED_PLAN_ID, expiryMillis: LIFETIME_EXPIRY_MILLIS,
          orderId: "admin:retire-growth",
        });
        const after = (await db.collection("user_profiles").doc(uid).get()).data() || {};
        return `role=${after.role} plan=${after.ownerPackageId} source=${after.entitlementSource}`;
      });
      converted.push(code);
    } else {
      notice(`${code}: role=${p.role} source=${p.entitlementSource || "-"} — left as is`);
    }
  }
  for (const d of retiredSubs) await d.ref.update({ retired: true }).catch(() => undefined);

  await step("closeRetiredRows", async () => {
    let pending = 0; let unlinked = 0;
    for (const d of (await db.collection("play_billing_pending").where("resolved", "==", false).get()).docs) {
      if (d.data().productId !== SUPPORTED) { await d.ref.update({ resolved: true, outcome: "retired_ignored", resolvedAt: Date.now() }); pending++; }
    }
    for (const d of (await db.collection("play_billing_unresolved").where("resolved", "==", false).get()).docs) {
      if (d.data().productId !== SUPPORTED) { await d.ref.update({ resolved: true, outcome: "retired_ignored", resolvedAt: Date.now() }); unlinked++; }
    }
    return `pending=${pending} unlinked=${unlinked}`;
  });
  await step("removeRetiredOverrides", async () => {
    let n = 0;
    for (const d of (await db.collection("play_purchase_links").get()).docs) {
      if (d.data().productId && d.data().productId !== SUPPORTED) { await d.ref.delete(); n++; }
    }
    return `deleted=${n}`;
  });
  await step("auditLog", () => recordAuditLog({
    actionType: "RETIRED_PLANS_REMOVED",
    details: `Retired Play plans removed (maintenance workflow). Permanent Pro Host grant for: ${converted.join(", ") || "nobody"}.`,
    actorEmail: "maintenance@pro-host.tech",
    severity: "SECURE",
  }).then(() => "recorded"));
}

// Owner, 23 Nov 2026: saves moved from listings to rooms and the old listing saves are cleared (not converted). Removes every
// savedSpaceIds entry without a room ("#"); favoritesSync lowers the counters. Counts only. Dry run unless code "apply".
async function clearsaves(db, arg) {
  await step(arg === "apply" ? "clearsaves apply" : "clearsaves (dry run)", async () => {
    const w = arg === "apply" ? db.bulkWriter() : null;
    let people = 0, removed = 0;
    for (const d of (await db.collection("user_profiles").select("savedSpaceIds").get()).docs) {
      const ids = d.get("savedSpaceIds");
      if (!Array.isArray(ids) || ids.length === 0) continue;
      const keep = ids.filter((x) => typeof x === "string" && x.includes("#"));
      if (keep.length === ids.length) continue;
      people++; removed += ids.length - keep.length;
      if (w) w.update(d.ref, { savedSpaceIds: keep });
    }
    if (w) await w.close();
    return `profiles=${people} oldSaves=${removed}${w ? " cleared" : " — run with code apply to clear"}`;
  });
}

async function favrecount(db, arg) {
  // Counts only (no ids, no people). The trigger keeps favoriteCount current; this fixes drift and
  // the self-saves the old trigger counted.
  const { recountFavorites } = require(`${LIB}/users/favoritesSync`);
  await step(arg === "apply" ? "favrecount apply" : "favrecount (dry run)", async () => {
    const savedBy = new Map();
    for (const d of (await db.collection("user_profiles").select("savedSpaceIds").get()).docs) {
      const ids = d.get("savedSpaceIds");
      // Saves are per room since 23 Nov 2026 ("<listingId>#<roomId>"); each counts for its listing.
      for (const key of new Set(Array.isArray(ids) ? ids.filter((x) => typeof x === "string" && x) : [])) {
        const id = key.split("#")[0];
        if (!savedBy.has(id)) savedBy.set(id, []);
        savedBy.get(id).push(d.id);
      }
    }
    const listings = await db.collection("workspace_listings").select("ownerId", "favoriteCount").get();
    const w = arg === "apply" ? db.bulkWriter() : null;
    let changed = 0, up = 0, down = 0, total = 0;
    for (const d of listings.docs) {
      if (!d.get("ownerId")) continue; // ownerless ghost docs are ignored everywhere
      const want = recountFavorites(savedBy.get(d.id) || [], d.get("ownerId"));
      const have = typeof d.get("favoriteCount") === "number" ? d.get("favoriteCount") : 0;
      total += want;
      if (want !== have) {
        changed++; if (want > have) up++; else down++;
        if (w) w.update(d.ref, { favoriteCount: want });
      }
    }
    if (w) await w.close();
    return `listings=${listings.size} changed=${changed} (up ${up}, down ${down}) totalSaves=${total}${w ? " written" : " — run with code apply to write"}`;
  });
}

async function ttl(db, arg) {
  // Firestore TTL policies (owner approved 9 Nov 2026): notifications.ttlAt (48 h, Timestamp mirror of expireAt) and
  // mail.expireAt (30 days). Dry run lists the current state; code `apply` creates the policies (idempotent).
  const project = process.env.GCLOUD_PROJECT;
  const targets = [["notifications", "ttlAt"], ["mail", "expireAt"]];
  const base = (group, field) => `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/collectionGroups/${group}/fields/${field}`;
  for (const [group, field] of targets) {
    await step(`ttl ${group}.${field}${arg === "apply" ? " apply" : ""}`, async () => {
      const get = async () => {
        const r = await googleApi(base(group, field));
        if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
        return r.json();
      };
      let f = await get();
      let note = "";
      if (arg === "apply" && !f.ttlConfig) {
        const r = await googleApi(`${base(group, field)}?updateMask=ttlConfig`, { method: "PATCH", body: JSON.stringify({ ttlConfig: {} }) });
        if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
        note = " policy requested;";
        f = await get();
      }
      return `${note} ttlState=${f.ttlConfig ? f.ttlConfig.state : "none"}${f.ttlConfig || arg === "apply" ? "" : " — run with code apply to create"}`;
    });
  }
  await step("ttl backlog", async () => {
    const now = new Date();
    const mail = await db.collection("mail").where("expireAt", "<", now).count().get();
    const n = await db.collectionGroup("notifications").where("expireAt", "<", Date.now()).count().get();
    return `expired mail docs=${mail.data().count} expired notifications (old prune job handles these)=${n.data().count}`;
  });
}

async function lifecycle(arg) {
  // Storage retention (owner approved 9 Nov 2026, D16): verification documents and booking agreements are deleted
  // about one year after upload (~ one year after review). Dry run prints the bucket's current rules; code `apply`
  // adds (never replaces) the two rules. Age counts from upload, so an agreement for a booking longer than a year goes too.
  const bucket = admin.storage().bucket().name;
  const url = `https://storage.googleapis.com/storage/v1/b/${bucket}?fields=lifecycle`;
  const WANT = ["listing_verification_docs/", "booking_agreements/"].map((prefix) => ({
    action: { type: "Delete" }, condition: { age: 365, matchesPrefix: [prefix] },
  }));
  await step(arg === "apply" ? "lifecycle apply" : "lifecycle (dry run)", async () => {
    const r = await googleApi(url);
    if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
    const rules = (await r.json()).lifecycle?.rule || [];
    const has = (w) => rules.some((x) => x.action?.type === "Delete" && x.condition?.age === 365 && JSON.stringify(x.condition.matchesPrefix) === JSON.stringify(w.condition.matchesPrefix));
    const missing = WANT.filter((w) => !has(w));
    const show = rules.map((x) => `${x.action?.type}:${JSON.stringify(x.condition)}`).join(" ; ") || "none";
    if (arg === "apply" && missing.length) {
      const p = await googleApi(`https://storage.googleapis.com/storage/v1/b/${bucket}`, { method: "PATCH", body: JSON.stringify({ lifecycle: { rule: [...rules, ...missing] } }) });
      if (!p.ok) throw new Error(`HTTP ${p.status} ${(await p.text()).slice(0, 200)}`);
      return `bucket=${bucket} added ${missing.length} rule(s); had: ${show}`;
    }
    return `bucket=${bucket} existing rules: ${show}; missing=${missing.length}${missing.length && arg !== "apply" ? " — run with code apply to add" : ""}`;
  });
}

async function backups(arg) {
  // Firestore backups (E12, 3 Dec 2026; already on: PITR, delete protection, daily 7 d + weekly 8 w). Dry run shows the database's protection, backup schedules and the
  // newest backups; code `apply` adds one daily schedule kept 7 days and turns on delete protection (both idempotent).
  // Code `drill` restores the newest backup into a temporary database `restore-drill`, counts a few collections there,
  // compares with production, then deletes the temporary database (counts only, no data printed).
  const project = process.env.GCLOUD_PROJECT;
  const v1 = `https://firestore.googleapis.com/v1/projects/${project}`;
  const json = async (r) => { if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 200)}`); return r.json(); };
  const dbInfo = await json(await googleApi(`${v1}/databases/(default)`));
  const loc = dbInfo.locationId;
  await step(arg === "apply" ? "backups apply" : "backups (dry run)", async () => {
    let schedules = (await json(await googleApi(`${v1}/databases/(default)/backupSchedules`))).backupSchedules || [];
    const notes = [];
    if (arg === "apply" && !schedules.some((x) => x.dailyRecurrence)) {
      await json(await googleApi(`${v1}/databases/(default)/backupSchedules`, { method: "POST", body: JSON.stringify({ retention: "604800s", dailyRecurrence: {} }) }));
      notes.push("daily schedule created (7 days)");
      schedules = (await json(await googleApi(`${v1}/databases/(default)/backupSchedules`))).backupSchedules || [];
    }
    let protection = dbInfo.deleteProtectionState || "UNSPECIFIED";
    if (arg === "apply" && protection !== "DELETE_PROTECTION_ENABLED") {
      await json(await googleApi(`${v1}/databases/(default)?updateMask=deleteProtectionState`, { method: "PATCH", body: JSON.stringify({ deleteProtectionState: "DELETE_PROTECTION_ENABLED" }) }));
      notes.push("delete protection on"); protection = "DELETE_PROTECTION_ENABLED (requested)";
    }
    const show = schedules.map((x) => `${x.dailyRecurrence ? "daily" : x.weeklyRecurrence ? `weekly ${x.weeklyRecurrence.day}` : "?"} keep ${x.retention}`).join(", ") || "none";
    return `${notes.length ? notes.join("; ") + "; " : ""}location=${loc} pitr=${dbInfo.pointInTimeRecoveryEnablement || "?"} deleteProtection=${protection} schedules=${show}${!schedules.length && arg !== "apply" ? " — run with code apply to add" : ""}`;
  });
  await step("backups list", async () => {
    const list = ((await json(await googleApi(`${v1}/locations/${loc}/backups`))).backups || [])
      .filter((b) => String(b.database || "").endsWith("/databases/(default)"))
      .sort((a, b) => String(b.snapshotTime).localeCompare(String(a.snapshotTime)));
    return `backups=${list.length}${list[0] ? ` newest=${list[0].snapshotTime} state=${list[0].state} expires=${list[0].expireTime}` : ""}`;
  });
  if (arg !== "drill") return;
  await step("backups drill (restore into restore-drill, compare counts, delete)", async () => {
    const id = "restore-drill";
    const started = Date.now();
    let snapshot = "(restore already started earlier)";
    const existing = await googleApi(`${v1}/databases/${id}`);
    if (!existing.ok) {
      const list = ((await json(await googleApi(`${v1}/locations/${loc}/backups`))).backups || [])
        .filter((b) => String(b.database || "").endsWith("/databases/(default)") && b.state === "READY")
        .sort((a, b) => String(b.snapshotTime).localeCompare(String(a.snapshotTime)));
      if (!list.length) return "no READY backup yet — run again after the first daily backup";
      snapshot = list[0].snapshotTime;
      let op = await json(await googleApi(`${v1}/databases:restore`, { method: "POST", body: JSON.stringify({ databaseId: id, backup: list[0].name }) }));
      while (!op.done && Date.now() - started < 25 * 60 * 1000) {
        await new Promise((r) => setTimeout(r, 15000));
        op = await json(await googleApi(`https://firestore.googleapis.com/v1/${op.name}`));
      }
      if (op.error) throw new Error(`restore failed: ${JSON.stringify(op.error).slice(0, 200)}`);
    }
    const { getFirestore } = require(path.join(__dirname, "../../functions/node_modules/firebase-admin/lib/firestore/index.js"));
    const drill = getFirestore(admin.app(), id);
    const prod = admin.firestore();
    const out = [];
    try {
      // The database exists before its data is ready: reads answer FAILED_PRECONDITION until the restore ends.
      for (;;) {
        try { await drill.collection("user_profiles").limit(1).get(); break; } catch (e) {
          if (!/undergoing a restore|FAILED_PRECONDITION/.test(String(e.message)) || Date.now() - started > 40 * 60 * 1000) throw e;
          await new Promise((r) => setTimeout(r, 30000));
        }
      }
      const minutes = ((Date.now() - started) / 60000).toFixed(1);
      for (const c of ["user_profiles", "workspace_listings", "booking_requests"]) {
        const [a, b] = await Promise.all([drill.collection(c).count().get(), prod.collection(c).count().get()]);
        out.push(`${c} restored=${a.data().count} now=${b.data().count}`);
      }
      out.unshift(`snapshot=${snapshot} readable after ${minutes} min`);
    } finally {
      let del = await googleApi(`${v1}/databases/${id}`, { method: "DELETE" });
      let why = del.ok ? "" : (await del.text()).slice(0, 160);
      if (!del.ok && /protection/i.test(why)) {
        // A restored copy can carry delete protection: switch it off on the temporary copy only, then delete.
        await googleApi(`${v1}/databases/${id}?updateMask=deleteProtectionState`, { method: "PATCH", body: JSON.stringify({ deleteProtectionState: "DELETE_PROTECTION_DISABLED" }) });
        del = await googleApi(`${v1}/databases/${id}`, { method: "DELETE" });
        why = del.ok ? "" : (await del.text()).slice(0, 160);
      }
      out.push(`temp database ${del.ok ? "deleted" : `NOT deleted (HTTP ${del.status}: ${why}) — run backups drill again to clean up`}`);
    }
    return out.join("; ");
  });
}

async function occupancy(db) {
  // One-off backfill of the public occupancy projection (the trigger keeps it current after that).
  const { OCCUPANCY_COLLECTION, occupancyFields } = require(`${LIB}/bookings/occupancyProjection`);
  await step("occupancy", async () => {
    const accepted = await db.collection("booking_requests").where("status", "==", "ACCEPTED").get();
    const keep = new Set(accepted.docs.map((d) => d.id));
    const w = db.bulkWriter();
    accepted.docs.forEach((d) => { if (typeof d.data().spaceId === "string") w.set(db.collection(OCCUPANCY_COLLECTION).doc(d.id), occupancyFields(d.data())); });
    let removed = 0;
    for (const d of (await db.collection(OCCUPANCY_COLLECTION).get()).docs) {
      if (!keep.has(d.id)) { w.delete(d.ref); removed++; }
    }
    await w.close();
    return `written=${accepted.size} removedStale=${removed}`;
  });
}

async function googleApi(url, init = {}) {
  const { access_token: token } = await admin.app().options.credential.getAccessToken();
  const project = process.env.GCLOUD_PROJECT;
  return fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "x-goog-user-project": project, "Content-Type": "application/json" },
  });
}

async function enableemaillink() {
  // Email/Password provider with "Email link (passwordless sign-in)" on: enabled + passwordRequired=false.
  // Password sign-in is unaffected for existing accounts; the app only uses links and codes.
  await step("enableEmailLink", async () => {
    const project = process.env.GCLOUD_PROJECT;
    const res = await googleApi(
      `https://identitytoolkit.googleapis.com/admin/v2/projects/${project}/config?updateMask=signIn.email.enabled,signIn.email.passwordRequired`,
      { method: "PATCH", body: JSON.stringify({ signIn: { email: { enabled: true, passwordRequired: false } } }) }
    );
    if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
    const c = await res.json();
    return `raw signIn.email=${JSON.stringify(c.signIn?.email || {}).replace(/[{}]/g, "")}`;
  });
}

async function clearstalesecrets() {
  // Old deploys bound HOSTINGER_SMTP_* secrets to some functions. The code no longer declares them, but the
  // binding stays on the Cloud Run service and every redeploy fails with "Permission denied on secret".
  // Remove only those bindings; the next CI deploy then ships the current code.
  const project = process.env.GCLOUD_PROJECT;
  const base = `https://cloudfunctions.googleapis.com/v2/projects/${project}/locations/europe-west1/functions`;
  const fns = [];
  let pageToken = "";
  do {
    const res = await googleApi(`${base}?pageSize=200${pageToken ? `&pageToken=${pageToken}` : ""}`);
    if (!res.ok) throw new Error(`list HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
    const j = await res.json();
    fns.push(...(j.functions || []));
    pageToken = j.nextPageToken || "";
  } while (pageToken);
  const isStale = (v) => /^HOSTINGER/i.test(v.secret || "");
  const stale = fns.filter((f) => (f.serviceConfig?.secretEnvironmentVariables || []).some(isStale));
  notice(`functions=${fns.length} withStaleSecret=${stale.length}: ${stale.map((f) => f.name.split("/").pop()).join(" ")}`);
  for (const f of stale) {
    await step(`clear ${f.name.split("/").pop()}`, async () => {
      const keep = f.serviceConfig.secretEnvironmentVariables.filter((v) => !isStale(v));
      const res = await googleApi(`https://cloudfunctions.googleapis.com/v2/${f.name}?updateMask=serviceConfig.secretEnvironmentVariables`, {
        method: "PATCH",
        body: JSON.stringify({ serviceConfig: { secretEnvironmentVariables: keep } }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
      let op = await res.json();
      for (let i = 0; i < 60 && !op.done; i++) {
        await new Promise((r) => setTimeout(r, 5000));
        op = await (await googleApi(`https://cloudfunctions.googleapis.com/v2/${op.name}`)).json();
      }
      if (!op.done) return "still updating after 5 min";
      return op.error ? `error ${JSON.stringify(op.error).slice(0, 200)}` : `removed (kept ${keep.length} other secrets)`;
    });
  }
}

async function mailtest(db) {
  // One real email through the Trigger Email extension, to the owner's own reply-to address.
  await step("mailtest", async () => {
    const project = process.env.GCLOUD_PROJECT;
    const res = await googleApi(`https://firebaseextensions.googleapis.com/v1beta/projects/${project}/instances`);
    const inst = res.ok ? ((await res.json()).instances || []).find((i) => /firestore-send-email/.test(i.config?.extensionRef || "")) : null;
    const to = inst?.config?.params?.DEFAULT_REPLY_TO;
    if (!to) throw new Error("no DEFAULT_REPLY_TO on the Trigger Email extension");
    const ref = await db.collection("mail").add({
      to,
      message: {
        subject: "ProHost email delivery test",
        text: "This is an automatic delivery test from the ProHost maintenance workflow. No action needed.",
        html: "<p>This is an automatic delivery test from the ProHost maintenance workflow. No action needed.</p>",
      },
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    for (let i = 0; i < 18; i++) {
      await new Promise((r) => setTimeout(r, 5000));
      const d = (await ref.get()).data()?.delivery;
      if (d && ["SUCCESS", "ERROR"].includes(d.state)) {
        return `state=${d.state}${d.error ? ` error=${String(d.error).slice(0, 220)}` : ""} attempts=${d.attempts ?? "?"}`;
      }
    }
    const d = (await ref.get()).data()?.delivery;
    return `state=${d?.state || "NOT_PICKED_UP"} after 90 s (extension never processed the document)`;
  });
}

async function emailauth(db) {
  // 1. Firebase Auth (Identity Toolkit) config: is email / email-link sign-in enabled?
  await step("authConfig", async () => {
    const project = process.env.GCLOUD_PROJECT;
    const res = await googleApi(`https://identitytoolkit.googleapis.com/admin/v2/projects/${project}/config`);
    if (!res.ok) return `HTTP ${res.status} ${(await res.text()).slice(0, 200)}`;
    const c = await res.json();
    const email = c.signIn?.email || {};
    // Proto JSON omits false fields: a missing passwordRequired means false (email link allowed).
    return `raw signIn.email=${JSON.stringify(email).replace(/[{}]/g, "")} emailLinkAllowed=${!!email.enabled && email.passwordRequired !== true} ` +
      `(email link needs enabled && passwordRequired=false) authorizedDomains=[${(c.authorizedDomains || []).join(" ")}] ` +
      `emailPrivacy.enumerationProtection=${!!c.emailPrivacyConfig?.enableImprovedEmailPrivacy}`;
  });

  // 2. Mail queue (Trigger Email extension) over 72 h, newest error.
  await step("mailQueue72h", async () => {
    const since = admin.firestore.Timestamp.fromMillis(Date.now() - 72 * 3600 * 1000);
    const mail = await db.collection("mail").where("createdAt", ">=", since).get();
    const states = {};
    let lastError = "";
    let newest = 0;
    mail.docs.forEach((d) => {
      const st = d.data().delivery?.state ?? "NOT_PICKED_UP";
      states[st] = (states[st] || 0) + 1;
      const t = d.data().createdAt?.toMillis?.() ?? 0;
      if (st === "ERROR" && t >= newest) { newest = t; lastError = String(d.data().delivery?.error || "").slice(0, 200); }
    });
    const total = (await db.collection("mail").count().get()).data().count;
    return `allTime=${total} last72h=${mail.size} ${JSON.stringify(states).replace(/[{}]/g, "")}` +
      (lastError ? ` lastError=${lastError}` : "");
  });

  // 3. Is the extension installed at all? It stamps delivery.* on docs it has seen.
  await step("extensionSeenAnyMail", async () => {
    const s = await db.collection("mail").orderBy("createdAt", "desc").limit(20).get();
    const seen = s.docs.filter((d) => d.data().delivery).length;
    return `${seen}/${s.size} recent mail docs have delivery status`;
  });

  // 3b. Installed extensions (Trigger Email = firebase/firestore-send-email) and their state.
  await step("extensions", async () => {
    const project = process.env.GCLOUD_PROJECT;
    const res = await googleApi(`https://firebaseextensions.googleapis.com/v1beta/projects/${project}/instances`);
    if (!res.ok) return `HTTP ${res.status} (CI account can't list extensions)`;
    const list = (await res.json()).instances || [];
    return list.length === 0 ? "none installed" : list.map((i) =>
      `${i.name.split("/").pop()}=${i.config?.extensionRef || "?"}:${i.state}` +
      ` params=${Object.entries(i.config?.params || {})
        .filter(([k]) => !/PASSWORD|SECRET|URI|API_KEY/i.test(k))
        .map(([k, v]) => `${k}:${String(v).slice(0, 40)}`).join(",")}` +
      (i.errorStatus ? ` error=${JSON.stringify(i.errorStatus).slice(0, 200)}` : "")).join(" ");
  });

  // 3b2. Function logs for the email path over 7 days (needs Logs Viewer on the CI account).
  await step("functionLogs7d", async () => {
    const project = process.env.GCLOUD_PROJECT;
    const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
    const events = ["email_queued", "email_queue_failed", "generate_sign_in_link_failed", "sign_in_link_sent",
      "sign_in_link_email_failed", "app_check_unverified"];
    const filter = `timestamp>="${since}" AND (${events.map((e) => `jsonPayload.message="${e}"`).join(" OR ")} ` +
      `OR (severity>=ERROR AND (resource.labels.service_name=("sendemailotp" OR "sendsigninemaillink") ` +
      `OR resource.labels.function_name=("sendEmailOtp" OR "sendSignInEmailLink"))))`;
    const res = await googleApi("https://logging.googleapis.com/v2/entries:list", {
      method: "POST",
      body: JSON.stringify({ resourceNames: [`projects/${project}`], filter, orderBy: "timestamp desc", pageSize: 200 }),
    });
    if (!res.ok) return `HTTP ${res.status} (CI account can't read logs)`;
    const entries = (await res.json()).entries || [];
    const counts = {};
    let lastErr = "";
    for (const e of entries) {
      const m = e.jsonPayload?.message || "error";
      counts[m] = (counts[m] || 0) + 1;
      if (!lastErr && (m.includes("failed") || m === "error")) {
        lastErr = `${e.timestamp} ${String(e.jsonPayload?.error || e.textPayload || JSON.stringify(e.jsonPayload || {}))
          .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "<email>").slice(0, 220)}`;
      }
    }
    return `${JSON.stringify(counts).replace(/[{}]/g, "")}${lastErr ? ` last=${lastErr}` : ""}`;
  });

  // 3c. Did the email callables ever run? (They take a send slot before queueing mail.)
  await step("sendLimitDocsAllTime", async () => {
    const s = await db.collection("email_send_limits").get();
    const kinds = {};
    s.docs.forEach((d) => { const k = d.id.replace(/_[0-9a-f]{40}$/, ""); kinds[k] = (kinds[k] || 0) + (d.data().count || 0); });
    const otps = (await db.collection("email_otps").count().get()).data().count;
    return `docs=${s.size} sendsByKind=${JSON.stringify(kinds).replace(/[{}]/g, "")} emailOtpDocs=${otps}`;
  });

  // 4. Addresses currently at the send limit (counts only).
  await step("sendLimits", async () => {
    const s = await db.collection("email_send_limits").get();
    const hour = 3600 * 1000;
    const active = s.docs.filter((d) => Date.now() - (d.data().windowStart || 0) < hour);
    const blocked = active.filter((d) => (d.data().count || 0) >= 5);
    const kinds = {};
    blocked.forEach((d) => { const k = d.id.split("_")[0]; kinds[k] = (kinds[k] || 0) + 1; });
    return `activeWindows=${active.length} atLimit=${blocked.length} ${JSON.stringify(kinds).replace(/[{}]/g, "")}`;
  });
}

async function authorphans(db, auth) {
  // Who signed in but never got a profile (assignInitialRole creates it on first sign-in)?
  // Play's pre-launch robots and reviewers sign in with @cloudtestlabaccounts.com accounts.
  const ids = new Set((await db.collection("user_profiles").select().get()).docs.map((d) => d.id));
  const byProvider = {}; const byDay = {}; const byKind = {}; let total = 0; let signedInAgain = 0;
  let page;
  do {
    const r = await auth.listUsers(1000, page);
    for (const u of r.users) {
      if (ids.has(u.uid)) continue;
      total++;
      const prov = (u.providerData || []).map((p) => p.providerId).sort().join("+") || "none";
      byProvider[prov] = (byProvider[prov] || 0) + 1;
      const day = new Date(u.metadata.creationTime).toISOString().slice(0, 10);
      byDay[day] = (byDay[day] || 0) + 1;
      const domain = (u.email || "").split("@")[1] || "";
      const kind = /cloudtestlabaccounts\.com$/i.test(domain) ? "playTestRobot" :
        u.email ? "email" : u.phoneNumber ? "phoneOnly" : "anonymous";
      byKind[kind] = (byKind[kind] || 0) + 1;
      if (u.metadata.lastSignInTime && u.metadata.lastSignInTime !== u.metadata.creationTime) signedInAgain++;
    }
    page = r.pageToken;
  } while (page);
  const j = (o) => JSON.stringify(o).replace(/[{}"]/g, "");
  notice(`authWithoutProfile=${total} signedInAgainLater=${signedInAgain} kinds=${j(byKind)}`);
  notice(`byProvider=${j(byProvider)}`);
  notice(`createdByDay=${j(byDay)}`);
  // The audit log shows whether assignInitialRole ever ran for them (INITIAL_ROLE_ASSIGNED).
  const since = Date.now() - 14 * 24 * 3600 * 1000;
  const logs = await db.collection("audit_security_logs").where("timestamp", ">=", since).get();
  const types = {};
  logs.docs.forEach((d) => { const t = d.data().actionType; types[t] = (types[t] || 0) + 1; });
  notice(`auditLog14d=${j(types)}`);
}

// Sign in with Apple accounts (24 Nov 2026: a tester's sign-up crashed and left an account with a private-relay address).
// Lists them masked; code `delete:<uid>` deletes ONE Apple account whose profile was never completed (Auth user + the
// incomplete profile doc), so the person can start again. Completed profiles are never deleted here.
async function appleusers(db, auth, arg) {
  const del = /^delete:(.+)$/.exec((arg || "").trim());
  if (del) {
    const uid = del[1].trim();
    const u = await auth.getUser(uid);
    if (!(u.providerData || []).some((p) => p.providerId === "apple.com")) throw new Error("not a Sign in with Apple account");
    const ref = db.collection("user_profiles").doc(uid);
    const snap = await ref.get();
    const name = snap.exists ? String(snap.get("fullName") || "").trim() : "";
    if (name) throw new Error("this account has a completed profile; not deleted (use the admin console)");
    if (snap.exists) await ref.delete();
    await auth.deleteUser(uid);
    await db.collection("audit_security_logs").add({
      actionType: "ADMIN_ACCOUNT_DELETED", targetUid: uid, reason: "incomplete Sign in with Apple sign-up (maintenance appleusers)",
      timestamp: Date.now(), actor: "maintenance",
    });
    notice(`appleusers: deleted Auth user ${uid}${snap.exists ? " and its incomplete profile" : ""}`);
    return;
  }
  let page; let n = 0;
  do {
    const r = await auth.listUsers(1000, page);
    for (const u of r.users) {
      const providers = (u.providerData || []).map((p) => p.providerId);
      if (!providers.includes("apple.com")) continue;
      n++;
      const snap = await db.collection("user_profiles").doc(u.uid).get();
      const name = snap.exists ? String(snap.get("fullName") || "").trim() : "";
      const relay = /privaterelay\.appleid\.com$/i.test(u.email || "");
      notice(`apple uid=${u.uid} email=${maskEmail(u.email)}${relay ? " (Hide My Email relay)" : ""} providers=${providers.join("+")} ` +
        `created=${u.metadata.creationTime} lastSignIn=${u.metadata.lastSignInTime} profile=${snap.exists ? (name ? `complete (${name[0]}.)` : "INCOMPLETE") : "none"}`);
    }
    page = r.pageToken;
  } while (page);
  notice(`appleusers: ${n} Sign in with Apple account(s). Fresh start for an incomplete one: code delete:<uid>`);
}

// Crashlytics (no PII: issue titles, versions, top frames). code = days back (default 3), optional "android".
async function crashes(arg) {
  // Which account these calls run as (an account email, not key material), so a 403 names who lacks the role.
  try {
    const who = JSON.parse(require("fs").readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS, "utf8")).client_email;
    notice(`crashes: calling as ${who}`);
  } catch { /* credentials file unreadable: the calls below still report their status */ }
  const parts = (arg || "").trim().split(/\s+/).filter(Boolean);
  const days = Number(parts.find((p) => /^\d+$/.test(p)) || 3);
  const appId = parts.includes("android") ? "1:646730915838:android:345a7e12d5994456c8eaaf" : "1:646730915838:ios:b816bc76af193424c8eaaf";
  const base = `https://firebasecrashlytics.googleapis.com/v1alpha/projects/646730915838/apps/${appId}`;
  const start = new Date(Date.now() - days * 86400000).toISOString();
  const end = new Date().toISOString();
  const q = `filter.interval.start_time=${encodeURIComponent(start)}&filter.interval.end_time=${encodeURIComponent(end)}`;
  if (parts.includes("enable")) {
    // The Crashlytics read API (firebasecrashlytics.googleapis.com) is off by default; it only reads crash reports.
    const r = await googleApi("https://serviceusage.googleapis.com/v1/projects/prohost-f766f/services/firebasecrashlytics.googleapis.com:enable", { method: "POST", body: "{}" });
    notice(`crashes: enable Crashlytics API -> HTTP ${r.status}`);
    await new Promise((ok) => setTimeout(ok, 60000));
  }
  const get = async (url) => {
    const r = await googleApi(url, { method: "GET" });
    const t = await r.text();
    if (!r.ok) throw new Error(`HTTP ${r.status} ${t.slice(0, 300)}`);
    return JSON.parse(t || "{}");
  };
  const issueIds = [];
  try {
    const rep = await get(`${base}/reports/topIssues?${q}&page_size=10`);
    for (const g of rep.groups || []) {
      const i = g.issue || {};
      const m = (g.metrics || [])[0] || {};
      if (i.id) issueIds.push(i.id);
      notice(`issue ${i.id} ${i.errorType || ""} "${String(i.title || "").slice(0, 120)}" — ${String(i.subtitle || "").slice(0, 120)} events=${m.eventsCount || "?"} users=${m.impactedUsersCount || "?"}`);
    }
    if (!(rep.groups || []).length) notice(`crashes: no issues in the last ${days} day(s) (${appId.split(":")[2]})`);
  } catch (e) { notice(`crashes: topIssues failed: ${e.message}`); }
  // The events list needs an issue: read the latest 2 events of each of the top 4 issues.
  for (const issueId of issueIds.slice(0, 4)) try {
    const ev = await get(`${base}/events?${q}&filter.issue.id=${encodeURIComponent(issueId)}&page_size=2`);
    for (const e of ev.events || []) {
      const frames = [];
      for (const x of [...(e.exceptions || []), ...(e.errors || []), ...(e.threads || []).filter((t) => t.crashed || t.blamed)]) {
        for (const f of (x.frames || []).slice(0, 14)) frames.push(`${f.library || ""}:${f.symbol || f.address || ""}`.slice(0, 110));
        if (frames.length) break;
      }
      const head = (e.exceptions || [])[0] || (e.errors || [])[0] || {};
      notice(`event ${e.eventTime} v${(e.version || {}).displayVersion || "?"}(${(e.version || {}).buildVersion || "?"}) ${(e.issue || {}).id || ""} ` +
        `${head.type || head.exceptionType || ""} ${String(head.exceptionMessage || head.reason || "").slice(0, 160)} | ${frames.join(" < ")}`.slice(0, 1800));
    }
    if (!(ev.events || []).length) notice(`crashes: no events returned for ${issueId}`);
  } catch (e) { notice(`crashes: events for ${issueId} failed: ${e.message}`); }
}

const maskEmail = (e) => { if (!e) return ""; const at = e.indexOf("@"); return at <= 0 ? "***" : `${e[0]}***${e.slice(at)}`; };
const redact = (v) => String(v || "").replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, (m) => maskEmail(m)).replace(/\s+/g, " ");
// Sign-in method from the Auth record: no provider = custom token = the email 6-digit code (verifyEmailOtp /
// clickEmailOtpLink create the user with the Admin SDK and return a custom token).
const signInMethod = (u) => {
  const p = (u.providerData || []).map((x) => x.providerId).sort().join("+");
  if (p) return p;
  if (u.email) return u.emailVerified ? "none(email-code)" : "none(email-unverified)";
  return u.phoneNumber ? "none(phone)" : "none(no-email)";
};
async function logEntries(filter, pageSize = 200) {
  const res = await googleApi("https://logging.googleapis.com/v2/entries:list", {
    method: "POST",
    body: JSON.stringify({ resourceNames: [`projects/${process.env.GCLOUD_PROJECT}`], filter, orderBy: "timestamp asc", pageSize }),
  });
  if (!res.ok) throw new Error(`logs HTTP ${res.status}`);
  return (await res.json()).entries || [];
}

async function authuser(db, auth, uid) {
  // An email address works too (owner support, 29 Nov 2026): it is looked up and only ever printed masked.
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(uid || "").trim())) {
    try { uid = (await auth.getUserByEmail(String(uid).trim().toLowerCase())).uid; }
    catch (e) { if (e.code === "auth/user-not-found") { notice("auth: no Auth user with this email"); return; } throw e; }
    const hasPassword = (await auth.getUser(uid)).providerData.some((p) => p.providerId === "password");
    notice(`auth: found by email · password sign-in ${hasPassword ? "SET" : "NOT set (a password reset creates one)"}`);
    // The reset / verify emails open Firebase's hosted action page; Firebase Hosting has been restricted since Nov 2026.
    try {
      const r = await fetch("https://prohost-f766f.firebaseapp.com/__/auth/action?mode=resetPassword&oobCode=probe&apiKey=probe&lang=en", { redirect: "manual" });
      const body = (await r.text()).slice(0, 4000);
      notice(`firebase action page: HTTP ${r.status} ${/Site Not Found/i.test(body) ? "SITE NOT FOUND (reset links cannot open)" : /firebase/i.test(body) ? "serves the Firebase auth handler (reset links open)" : "unexpected content"}`);
    } catch (e) { notice(`firebase action page: unreachable (${e.message})`); }
  }
  if (!/^[A-Za-z0-9]{20,40}$/.test(String(uid || ""))) throw new Error("pass the Auth uid (or the email) in the code input");
  let u;
  try { u = await auth.getUser(uid); } catch (e) {
    if (e.code !== "auth/user-not-found") throw e;
    notice("auth: no Auth user with this uid (deleted?)");
  }
  if (u) {
    notice(`auth: method=${signInMethod(u)} providers=[${(u.providerData || []).map((p) => p.providerId).join(",")}] ` +
      `email=${maskEmail(u.email)} emailVerified=${u.emailVerified} phone=${u.phoneNumber ? "yes" : "no"} disabled=${u.disabled} ` +
      `created=${u.metadata.creationTime} lastSignIn=${u.metadata.lastSignInTime} lastRefresh=${u.metadata.lastRefreshTime || "-"} ` +
      `claims=${JSON.stringify(u.customClaims || {})}`);
  }
  const snap = await db.collection("user_profiles").doc(uid).get();
  if (!snap.exists) notice("profile: none (registration form never submitted)");
  else {
    const p = snap.data();
    const ts = (v) => (v && v.toDate ? v.toDate().toISOString() : v ? new Date(v).toISOString() : "-");
    notice(`profile: code=${p.displayCode || "-"} role=${p.role || "-"} complete=${!!String(p.fullName || "").trim()} ` +
      `photo=${!!p.profilePictureUrl} whatsapp=${!!p.phone} country=${p.country || "-"} city=${p.city ? "yes" : "no"} ` +
      `emailVerified=${!!p.emailVerified} specialty=${p.specialty ? "yes" : "no"} createdAt=${ts(p.createdAtMillis)} ` +
      `lastSignIn=${ts(p.lastSignInAtMillis)} tosAccepted=${ts(p.tosAcceptedAtMillis)} suspended=${!!p.isSuspended} ` +
      `package=${p.ownerPackageId || "-"} analyticsConsent=${p.analyticsConsent ?? "-"}`);
  }
  const listings = (await db.collection("workspace_listings").where("ownerId", "==", uid).count().get()).data().count;
  const bookings = (await db.collection("booking_requests").where("practitionerId", "==", uid).count().get()).data().count;
  notice(`activity: listings=${listings} bookingsAsSpecialist=${bookings}`);
  // Audit entries name the account in `details` (uid) or `actorEmail`; scan the last 60 days.
  const recent = await db.collection("audit_security_logs").where("timestamp", ">=", Date.now() - 60 * 24 * 3600 * 1000).get();
  const acts = recent.docs.filter((d) => String(d.data().details || "").includes(uid) ||
    (u?.email && d.data().actorEmail === u.email))
    .map((d) => `${d.data().actionType}@${new Date(d.data().timestamp || 0).toISOString().slice(0, 16)}`);
  notice(`auditLog60d: ${acts.length ? acts.join(", ") : "none"}`);
  if (!u) return;

  // Sign-in calls around the account's creation (Cloud Run request logs + the functions' own logs).
  await step("signInCallsAroundCreation", async () => {
    const t = new Date(u.metadata.creationTime).getTime();
    const from = new Date(t - 15 * 60 * 1000).toISOString();
    const to = new Date(t + 15 * 60 * 1000).toISOString();
    const svcs = ["sendemailotp", "verifyemailotp", "clickemailotplink", "sendsigninemaillink", "assigninitialrole"];
    const entries = await logEntries(`timestamp>="${from}" AND timestamp<="${to}" AND ` +
      `resource.labels.service_name=(${svcs.map((s) => `"${s}"`).join(" OR ")})`, 300);
    const rows = {};
    for (const e of entries) {
      const svc = e.resource?.labels?.service_name;
      const what = e.httpRequest ? `${e.httpRequest.requestMethod} ${e.httpRequest.status}` :
        redact(e.jsonPayload?.message || e.textPayload || "").slice(0, 60);
      const k = `${svc} ${what}`;
      rows[k] = rows[k] || { n: 0, first: e.timestamp };
      rows[k].n++;
    }
    const masked = maskEmail(u.email);
    const otpForThisAddress = entries.some((e) => e.jsonPayload?.message === "email_otp_sent" && e.jsonPayload?.email === masked);
    const linkForThisAddress = entries.some((e) => e.jsonPayload?.message === "sign_in_link_sent" && e.jsonPayload?.email === masked);
    const okVerify = entries.some((e) => ["verifyemailotp", "clickemailotplink"].includes(e.resource?.labels?.service_name) &&
      e.httpRequest && e.httpRequest.status < 400);
    const method = signInMethod(u);
    const verdict = method === "none(email-code)" && (okVerify || otpForThisAddress) ? "email 6-digit code (custom token) — expected" :
      method.includes("google.com") ? "Google sign-in" :
      method === "password" ? (u.passwordHash ? "email + password" : "email magic link (no password yet)") : `UNEXPLAINED (${method}; no matching code verification in the logs)`;
    notice(`verdict: ${verdict} | codeEmailedToThisAddress=${otpForThisAddress} magicLinkSent=${linkForThisAddress} codeVerifiedOk=${okVerify}`);
    return Object.entries(rows).map(([k, v]) => `${v.first.slice(11, 19)} ${v.n}x ${k}`).join(" | ") || "no sign-in calls in ±15 min";
  });
}

// Function logs over the last N hours (default 48), grouped. GitHub shows at most 10 notices per step, so this
// is its own task: one notice per severity, the top groups in each.
// App Check readiness (roadmap E2): verified vs unverified callable traffic per function over N days (code = days, default 7),
// from the app_check_verified / app_check_unverified log lines written by lib/callable.ts. Enforce only at >= 99 % verified.
async function appcheck(arg) {
  const days = Math.max(1, Math.min(30, parseInt(arg, 10) || 7));
  await step(`appCheck${days}d`, async () => {
    const project = process.env.GCLOUD_PROJECT;
    const since = new Date(Date.now() - days * 24 * 3600 * 1000).toISOString();
    const filter = `timestamp>="${since}" AND jsonPayload.message=("app_check_verified" OR "app_check_unverified")`;
    const per = {};
    let token = "";
    let total = 0;
    for (let page = 0; page < 20; page++) {
      const res = await googleApi("https://logging.googleapis.com/v2/entries:list", {
        method: "POST",
        body: JSON.stringify({ resourceNames: [`projects/${project}`], filter, pageSize: 1000, ...(token ? { pageToken: token } : {}) }),
      });
      if (!res.ok) return `HTTP ${res.status} (CI account can't read logs)`;
      const j = await res.json();
      for (const e of j.entries || []) {
        const fnName = e.jsonPayload?.fn || "unknown";
        per[fnName] = per[fnName] || { ok: 0, no: 0 };
        if (e.jsonPayload?.message === "app_check_verified") per[fnName].ok++; else per[fnName].no++;
        total++;
      }
      token = j.nextPageToken || "";
      if (!token) break;
    }
    const ok = Object.values(per).reduce((a, x) => a + x.ok, 0);
    const worst = Object.entries(per).sort((a, b) => (a[1].ok / (a[1].ok + a[1].no)) - (b[1].ok / (b[1].ok + b[1].no))).slice(0, 8)
      .map(([k, v]) => `${k} ${Math.round(100 * v.ok / (v.ok + v.no))}% of ${v.ok + v.no}`).join(" · ");
    const share = total ? (100 * ok / total).toFixed(1) : "n/a";
    return `calls=${total} verified=${share}% (enforce only at >= 99%) · lowest: ${worst || "-"}`;
  });
}

async function logerrors(arg) {
  const [h, needle] = String(arg || "").split(/:(.*)/s);
  const hours = Math.min(Math.max(parseInt(h, 10) || 48, 1), 720);
  const since = new Date(Date.now() - hours * 3600 * 1000).toISOString();
  if (needle) {
    // "HOURS:text" — the full text of a few entries containing `text` (where they come from and what they say).
    const entries = await logEntries(`timestamp>="${since}" AND severity>=WARNING AND "${needle.replace(/"/g, "")}"`, 200);
    notice(`matches=${entries.length} for "${needle}"`);
    for (const e of entries.slice(-6)) {
      notice(`${e.timestamp} ${e.severity} log=${String(e.logName || "").split("/").pop()} res=${e.resource?.type} ` +
        `${JSON.stringify(e.resource?.labels || {})} method=${e.protoPayload?.methodName || "-"} ` +
        `msg=${redact(e.protoPayload?.status?.message || e.jsonPayload?.message || e.textPayload || "").slice(0, 600)} ` +
        `fields=${redact(JSON.stringify({ ...(e.jsonPayload || {}), message: undefined, uid: undefined })).slice(0, 300)}`);
    }
    return;
  }
  for (const [label, sev] of [["errors", "severity>=ERROR"], ["warnings", "severity=WARNING"]]) {
    await step(`${label}${hours}h`, async () => {
      const entries = await logEntries(`${sev} AND (resource.type="cloud_run_revision" OR resource.type="cloud_function") ` +
        `AND timestamp>="${since}"`, 1000);
      const groups = {};
      for (const e of entries) {
        const m = redact(e.jsonPayload?.message || e.textPayload || e.protoPayload?.status?.message ||
          (e.httpRequest ? `HTTP ${e.httpRequest.status} ${e.httpRequest.requestMethod}` : "")).slice(0, 80);
        const k = `${e.resource?.labels?.service_name || e.resource?.labels?.function_name || "?"}: ${m}`;
        groups[k] = groups[k] || { n: 0, last: e.timestamp };
        groups[k].n++;
        if (e.timestamp > groups[k].last) groups[k].last = e.timestamp;
      }
      return `${entries.length} entries${entries.length === 1000 ? "+" : ""}` + (entries.length ? " — " +
        Object.entries(groups).sort((x, y) => y[1].n - x[1].n).slice(0, 14)
          .map(([k, v]) => `${v.n}x ${k} (last ${v.last.slice(5, 16)})`).join(" || ") : "");
    });
  }
}

// ─── Email + password sign-in (1.0.44) ───────────────────────────────────────────

const PASSWORD_POLICY = {
  enforcementState: "ENFORCE",
  forceUpgradeOnSignin: false,
  constraints: { requireLowercase: true, requireNumeric: true, minLength: 8, maxLength: 4096 },
};

async function authconfig(db, auth, arg) {
  const project = process.env.GCLOUD_PROJECT;
  const cfgUrl = `https://identitytoolkit.googleapis.com/admin/v2/projects/${project}/config`;
  const read = async () => {
    const r = await googleApi(cfgUrl);
    if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
    return r.json();
  };
  if (arg === "apply") {
    await step("passwordPolicy", async () => {
      await auth.projectConfigManager().updateProjectConfig({ passwordPolicyConfig: PASSWORD_POLICY });
      return "ENFORCE: min 8, a lowercase letter, a number";
    });
    await step("emailPasswordAndDomain", async () => {
      const c = await read();
      const domains = new Set(c.authorizedDomains || []);
      domains.add("pro-host.tech");
      const res = await googleApi(`${cfgUrl}?updateMask=signIn.email.enabled,authorizedDomains`, {
        method: "PATCH",
        body: JSON.stringify({ signIn: { email: { enabled: true } }, authorizedDomains: [...domains] }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
      return `email/password enabled, authorizedDomains=${[...domains].join(",")}`;
    });
  } else if (arg === "retire") {
    await step("retireLegacyEmail", async () => {
      const res = await googleApi(`${cfgUrl}?updateMask=signIn.email.passwordRequired`, {
        method: "PATCH", body: JSON.stringify({ signIn: { email: { enabled: true, passwordRequired: true } } }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
      await db.doc("app_config/auth").set({ legacyEmailSignIn: false, retiredAt: Date.now() }, { merge: true });
      return "magic link off (passwordRequired=true); app_config/auth.legacyEmailSignIn=false";
    });
  }
  await step("authConfig", async () => {
    const c = await read();
    const pc = await auth.projectConfigManager().getProjectConfig();
    const sw = (await db.doc("app_config/auth").get()).data() || {};
    return `signIn.email=${JSON.stringify(c.signIn?.email || {}).replace(/[{}"]/g, "")} ` +
      `authorizedDomains=${(c.authorizedDomains || []).join(",")} ` +
      `enumerationProtection=${c.emailPrivacyConfig?.enableImprovedEmailPrivacy === true} ` +
      `passwordPolicy=${JSON.stringify(pc.passwordPolicyConfig || "none").replace(/"/g, "")} ` +
      `legacyEmailSignIn=${sw.legacyEmailSignIn !== false}${sw.retiredAt ? ` retiredAt=${new Date(sw.retiredAt).toISOString()}` : ""}`;
  });
}

async function passwordinvites(db, auth, arg) {
  const { needsPasswordSetup, factsOf, sendPasswordSetupInvite, INVITES } = require(`${LIB}/auth/passwordReset`);
  const targets = [];
  let page;
  do {
    const r = await auth.listUsers(1000, page);
    for (const u of r.users) {
      const cat = needsPasswordSetup(factsOf(u));
      if (cat) targets.push({ uid: u.uid, email: u.email, cat, created: u.metadata.creationTime });
    }
    page = r.pageToken;
  } while (page);
  const invited = new Set((await db.collection(INVITES).select().get()).docs.map((d) => d.id));
  const counts = {};
  targets.forEach((t) => { counts[t.cat] = (counts[t.cat] || 0) + 1; });
  notice(`needPassword=${targets.length} ${JSON.stringify(counts).replace(/[{}"]/g, "")} alreadyInvited=${targets.filter((t) => invited.has(t.uid)).length}`);
  notice(`accounts: ${targets.map((t) => `${maskEmail(t.email)}(${t.cat}${invited.has(t.uid) ? ",invited" : ""})`).join(", ") || "none"}`);
  if (arg !== "send" && arg !== "resend") { notice("dry run — run with code=send to mail them"); return; }
  const sent = [];
  for (const t of targets) {
    if (invited.has(t.uid) && arg !== "resend") continue;
    if (await sendPasswordSetupInvite(t.uid, t.email, t.cat)) sent.push(t.email);
  }
  notice(`invitesQueued=${sent.length}`);
  await step("inviteDelivery", async () => {
    const end = Date.now() + 120 * 1000;
    let states = {};
    while (Date.now() < end) {
      states = {};
      for (const email of sent) {
        const m = await db.collection("mail").where("to", "==", email).orderBy("createdAt", "desc").limit(1).get()
          .catch(() => db.collection("mail").where("to", "==", email).get());
        const st = m.docs[0]?.data().delivery?.state ?? "NOT_PICKED_UP";
        states[st] = (states[st] || 0) + 1;
      }
      if (!Object.keys(states).some((k) => ["NOT_PICKED_UP", "PENDING", "PROCESSING", "RETRY"].includes(k))) break;
      await new Promise((r) => setTimeout(r, 5000));
    }
    return JSON.stringify(states).replace(/[{}"]/g, "") || "nothing sent";
  });
}

async function integrity(db, arg) {
  const project = process.env.GCLOUD_PROJECT;
  const svc = `https://serviceusage.googleapis.com/v1/projects/${project}/services/playintegrity.googleapis.com`;
  if (arg === "enable") {
    await step("enableApi", async () => {
      const r = await googleApi(`${svc}:enable`, { method: "POST", body: "{}" });
      return `HTTP ${r.status} ${(await r.text()).replace(/\s+/g, " ").slice(0, 160)}`;
    });
  }
  await step("apiState", async () => {
    const r = await googleApi(svc);
    if (!r.ok) return `HTTP ${r.status} ${(await r.text()).replace(/\s+/g, " ").slice(0, 160)}`;
    return (await r.json()).state;
  });
  await step("decodeProbe", async () => {
    const r = await serverTask(db, "integrityProbe");
    const verdict = r.status === 400 ? "OK — credentials, scope and Play Console link work (only the dummy token is rejected)" :
      r.status === 403 ? "BLOCKED — see body (API off, Cloud project not linked in Play Console, or permission)" : "unexpected";
    return `status=${r.status} ${verdict} body=${r.body}`;
  });
}

async function prodcheck(db, auth) {
  const project = process.env.GCLOUD_PROJECT;
  // 1. Every function the code exports is deployed, ACTIVE, and on the expected runtime.
  await step("deployedFunctions", async () => {
    const exported = Object.keys(require(`${LIB}/index`));
    const deployed = {};
    let pageToken = "";
    do {
      const res = await googleApi(`https://cloudfunctions.googleapis.com/v2/projects/${project}/locations/-/functions?pageSize=200${pageToken ? `&pageToken=${pageToken}` : ""}`);
      if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
      const j = await res.json();
      (j.functions || []).forEach((f) => { deployed[f.name.split("/").pop()] = f; });
      pageToken = j.nextPageToken || "";
    } while (pageToken);
    const missing = exported.filter((n) => !deployed[n]);
    const extra = Object.keys(deployed).filter((n) => !exported.includes(n));
    const notActive = Object.entries(deployed).filter(([, f]) => f.state !== "ACTIVE").map(([n, f]) => `${n}:${f.state}`);
    const runtimes = {};
    Object.values(deployed).forEach((f) => { const r = f.buildConfig?.runtime || "?"; runtimes[r] = (runtimes[r] || 0) + 1; });
    // Runtime account per function (3 Dec 2026: every function runs as its group account, docs/GCP_IAM.md). Nothing of ours
    // should run as a default account (compute, or App Engine for 1st gen); only the Trigger Email extension has its own.
    const accounts = {};
    const onCompute = [];
    Object.entries(deployed).forEach(([n, f]) => {
      const sa = String(f.serviceConfig?.serviceAccountEmail || "?").split("@")[0];
      const key = /^\d+-compute$/.test(sa) ? "compute" : sa === project ? "appEngineDefault" : sa;
      accounts[key] = (accounts[key] || 0) + 1;
      if (key === "compute" || key === "appEngineDefault") onCompute.push(n);
    });
    const summary = `exported=${exported.length} deployed=${Object.keys(deployed).length} missing=[${missing.join(",")}] ` +
      `notInCode=[${extra.join(",")}] notActive=[${notActive.join(",")}] runtimes=${JSON.stringify(runtimes).replace(/[{}"]/g, "")} ` +
      `accounts=${JSON.stringify(accounts).replace(/[{}"]/g, "")} onCompute=[${onCompute.join(",")}]`;
    // Strict since 28 Nov 2026: a missing or inactive function, or one on another runtime, fails the run (was a notice only).
    const wrongRuntime = Object.keys(runtimes).filter((r) => r !== "nodejs22");
    if (missing.length || notActive.length || wrongRuntime.length) throw new Error(`NOT READY ${summary}`);
    return summary;
  });
  // 2. Firestore composite indexes are built.
  await step("firestoreIndexes", async () => {
    const res = await googleApi(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/collectionGroups/-/indexes`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const idx = (await res.json()).indexes || [];
    const states = {};
    idx.forEach((i) => { states[i.state] = (states[i.state] || 0) + 1; });
    return `indexes=${idx.length} ${JSON.stringify(states).replace(/[{}"]/g, "")}`;
  });
  // 2b. Cloud Billing: Blaze is required for Cloud Functions, Secret Manager and outbound calls.
  await step("cloudBilling", async () => {
    const res = await googleApi(`https://cloudbilling.googleapis.com/v1/projects/${project}/billingInfo`);
    if (!res.ok) return `unknown (HTTP ${res.status} — check console.cloud.google.com/billing)`;
    const b = await res.json();
    let account = "";
    if (b.billingAccountName) {
      const a = await googleApi(`https://cloudbilling.googleapis.com/v1/${b.billingAccountName}`);
      account = a.ok ? ` accountOpen=${(await a.json()).open}` : ` account=…${b.billingAccountName.slice(-4)} (status not readable: HTTP ${a.status})`;
    }
    return `billingEnabled=${b.billingEnabled === true}${account}${b.billingEnabled ? "" : " — FUNCTIONS AT RISK: re-link a billing account"}`;
  });
  // 2d. Cloud Run state behind two functions, and their recent errors.
  await step("cloudRunState", async () => {
    const out = [];
    for (const svc of ["legaldocumentpage", "changeslotprice", "playbillingrtdn"]) {
      const r = await googleApi(`https://run.googleapis.com/v2/projects/${project}/locations/europe-west1/services/${svc}`);
      if (!r.ok) { out.push(`${svc}=HTTP${r.status}`); continue; }
      const j = await r.json();
      const c = j.terminalCondition || {};
      out.push(`${svc}=${c.state || "?"}${c.reason ? `/${c.reason}` : ""}${c.message ? `:${String(c.message).slice(0, 80)}` : ""}`);
    }
    return out.join(" | ");
  });
  // The same functions through Cloud Run's own URL (bypasses the cloudfunctions.net front door).
  await step("runAppServing", async () => {
    const out = [];
    for (const svc of ["legaldocumentpage", "changeslotprice", "assigninitialrole"]) {
      const r = await googleApi(`https://run.googleapis.com/v2/projects/${project}/locations/europe-west1/services/${svc}`);
      if (!r.ok) { out.push(`${svc}=api${r.status}`); continue; }
      const { uri } = await r.json();
      const isPage = svc === "legaldocumentpage";
      const res = await fetch(isPage ? `${uri}/privacy` : uri, isPage ? {} :
        { method: "POST", headers: { "Content-Type": "application/json" }, body: "{\"data\":{}}" });
      out.push(`${svc}=${res.status} ${(await res.text()).replace(/\s+/g, " ").slice(0, 70)}`);
    }
    return out.join(" | ");
  });
  await step("recentFunctionErrors", async () => {
    const since = new Date(Date.now() - 6 * 3600 * 1000).toISOString();
    const r = await googleApi("https://logging.googleapis.com/v2/entries:list", {
      method: "POST",
      body: JSON.stringify({
        resourceNames: [`projects/${project}`], orderBy: "timestamp desc", pageSize: 50,
        filter: `severity>=ERROR AND (resource.type="cloud_run_revision" OR resource.type="cloud_function") AND timestamp>="${since}"`,
      }),
    });
    if (!r.ok) return `logs not readable (HTTP ${r.status})`;
    const groups = {};
    for (const e of (await r.json()).entries || []) {
      const m = String(e.textPayload || e.jsonPayload?.message || e.protoPayload?.status?.message || "")
        .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "<email>").replace(/\s+/g, " ").slice(0, 90);
      const k = `${e.resource?.labels?.service_name || "?"}: ${m}`;
      groups[k] = (groups[k] || 0) + 1;
    }
    return Object.entries(groups).slice(0, 6).map(([k, v]) => `${v}x ${k}`).join(" || ") || "none in 6h";
  });
  // 2c. Deployed functions answer: an HTTP page and an unauthenticated callable (expects UNAUTHENTICATED).
  await step("functionsServing", async () => {
    const base = `https://europe-west1-${project}.cloudfunctions.net`;
    const page = await fetch(`${base}/legalDocumentPage/privacy`);
    const call = await fetch(`${base}/changeSlotPrice`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{\"data\":{}}" });
    const callBody = (await call.text()).slice(0, 80).replace(/\s+/g, " ");
    return `legalDocumentPage=${page.status} changeSlotPrice(no auth)=${call.status} ${callBody}`;
  });
  // 3. Public pages that Play and the app link to.
  await step("publicPages", async () => {
    const out = [];
    for (const page of ["privacy.html", "terms.html", "delete-account.html", "redeem.html", "emaillink.html", "get", "get-qr.svg", ".well-known/assetlinks.json"]) {
      const r = await fetch(`https://pro-host.tech/${page}`);
      out.push(`${page}=${r.status}`);
    }
    for (const alias of ["ig", "qr", "app"]) {  // marketing short links redirect to /get with campaign tags
      const r = await fetch(`https://pro-host.tech/${alias}`, { redirect: "manual" });
      out.push(`/${alias}=${r.status}→${r.headers.get("location") || "-"}`);
    }
    return out.join(" ");
  });
  // 3b. SEO: sitemap (static pages + live listings), every sitemap page answers 200 with a canonical, robots.txt.
  await step("seo", async () => {
    const xml = await (await fetch("https://pro-host.tech/sitemap.xml")).text();
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    const bad = [];
    for (const u of locs.filter((l) => !l.includes("/listing/")).concat(locs.filter((l) => l.includes("/listing/")).slice(0, 3))) {
      const r = await fetch(u);
      const html = r.ok ? await r.text() : "";
      if (!r.ok || !/rel="canonical"/.test(html) || /noindex/.test(html)) bad.push(`${u.replace("https://pro-host.tech", "")}=${r.status}`);
    }
    const robots = await (await fetch("https://pro-host.tech/robots.txt")).text();
    // Retired country-named slugs (-lebanon / -beirut) must still 301 to their country-neutral pages.
    const { LEGACY_SLUGS } = require(path.join(__dirname, "../website/seo-pages"));
    const lost = [];
    for (const [oldSlug, newSlug] of Object.entries(LEGACY_SLUGS)) {
      const r = await fetch(`https://pro-host.tech/${oldSlug}`, { redirect: "manual" });
      if (r.status !== 301 || !(r.headers.get("location") || "").endsWith(`/${newSlug}`)) lost.push(`${oldSlug}=${r.status}`);
    }
    return `sitemap urls=${locs.length} (listings=${locs.filter((l) => l.includes("/listing/")).length}) problems=[${bad.join(" ")}] legacyRedirects=${lost.length ? `BROKEN[${lost.join(" ")}]` : `${Object.keys(LEGACY_SLUGS).length} ok`} robotsSitemap=${/Sitemap: https:\/\/pro-host.tech\/sitemap.xml/.test(robots)}`;
  });
  // 4. The Play catalog as this (CI) account sees it (needs the androidpublisher scope and the account
  //    invited in Play Console › Users and permissions). Read-only: base plans and their offers.
  await step("playCatalog", async () => {
    const { GoogleAuth } = require(path.join(__dirname, "../../functions/node_modules/google-auth-library"));
    const client = await new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/androidpublisher"] }).getClient();
    const base = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/app.geonajjar.prohost/subscriptions/package_pro_mrr";
    try {
      const sub = (await client.request({ url: base })).data;
      const plans = (sub.basePlans || []).map((bp) => {
        const lb = (bp.regionalConfigs || []).find((c) => c.regionCode === "LB");
        const price = lb?.price ? `${lb.price.units || 0}.${String(lb.price.nanos || 0).padStart(9, "0").slice(0, 2)} ${lb.price.currencyCode}` : "no LB price";
        return `${bp.basePlanId}:${bp.state}:${bp.autoRenewingBasePlanType?.billingPeriodDuration || "?"}:LB=${price}`;
      });
      let offers = "";
      try {
        const o = (await client.request({ url: `${base}/basePlans/-/offers` })).data;
        offers = (o.subscriptionOffers || []).map((x) => `${x.basePlanId}/${x.offerId}:${x.state}`).join(", ") || "none";
      } catch (e) { offers = `offers HTTP ${e.response?.status}`; }
      return `basePlans=[${plans.join(" | ")}] offers=[${offers}]`;
    } catch (e) {
      const st = e.response?.status;
      return `HTTP ${st} ${String(e.response?.data?.error?.message || e.message).slice(0, 160)}`;
    }
  });
  // 5. RTDN topic → playBillingRtdn: the same self-test message the admin button publishes.
  await step("rtdnSelfTest", async () => {
    const before = (await db.doc("app_config/billing_health").get()).data()?.lastSelfTestAt || 0;
    const message = {
      version: "1.0", packageName: "app.geonajjar.prohost", eventTimeMillis: String(Date.now()),
      selfTest: true, testNotification: { version: "1.0" },
    };
    const res = await googleApi(`https://pubsub.googleapis.com/v1/projects/${project}/topics/play-billing-rtdn:publish`, {
      method: "POST",
      body: JSON.stringify({ messages: [{ data: Buffer.from(JSON.stringify(message)).toString("base64") }] }),
    });
    if (!res.ok) throw new Error(`publish HTTP ${res.status} ${(await res.text()).slice(0, 160)}`);
    for (let i = 0; i < 24; i++) {
      await new Promise((r) => setTimeout(r, 5000));
      const now = (await db.doc("app_config/billing_health").get()).data()?.lastSelfTestAt || 0;
      if (now > before) return `delivered to playBillingRtdn in ~${(i + 1) * 5}s`;
    }
    throw new Error("published, but playBillingRtdn didn't record it within 2 min");
  });
  await audit(db, auth);
  // Strict (28 Nov 2026): any failed prodcheck step fails the workflow run, not just an annotation.
  if (failures > 0) process.exitCode = 1;
}

async function mailingcode(db, code) {
  const ref = db.collection("app_config").doc("mailing_admin");
  if (!code) {
    const snap = await ref.get();
    notice(`mailing admin code: ${snap.exists && snap.get("hash") ? `set (updated ${snap.get("updatedAt")?.toDate?.().toISOString() ?? "?"})` : "NOT set"}`);
    return;
  }
  if (!/^\d{4,12}$/.test(code.trim())) throw new Error("the code must be 4-12 digits");
  const { hashAdminCode } = require(`${LIB}/website/mailingAdmin`);
  const salt = require("crypto").randomBytes(16).toString("hex");
  await ref.set({ salt, hash: hashAdminCode(code, salt), updatedAt: admin.firestore.FieldValue.serverTimestamp() });
  const sessions = await db.collection("mailing_admin_sessions").get();
  const batch = db.batch();
  sessions.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
  notice(`mailing admin code set (${code.trim().length} digits); ${sessions.size} old admin session(s) signed out`);
}

const maskId = (v) => (v ? `${String(v).slice(0, 4)}…${String(v).slice(-3)}` : "(none)");

async function igsetup(db, sheetId) {
  const secret = process.env.IG_APP_SECRET || "";
  const token = process.env.IG_ACCESS_TOKEN || "";
  const verify = process.env.IG_VERIFY_TOKEN || "";
  const missing = [["IG_APP_SECRET", secret], ["IG_ACCESS_TOKEN", token], ["IG_VERIFY_TOKEN", verify]].filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) throw new Error(`missing GitHub secrets: ${missing.join(", ")} (Settings › Secrets and variables › Actions)`);
  const graph = require(`${LIB}/instagram/graph`);
  const me = await graph.whoAmI(token);
  if (!me.id) throw new Error("the access token did not return an Instagram account");
  notice(`token belongs to @${me.username} (id ${maskId(me.id)})`);

  let expiresAt = Date.now() + 60 * 86400000;
  let accessToken = token;
  try {
    const r = await graph.refreshToken(token);
    if (r.token) { accessToken = r.token; expiresAt = Date.now() + r.expiresInSec * 1000; notice(`token refreshed, valid ${Math.floor(r.expiresInSec / 86400)} days`); }
  } catch (e) {
    notice(`token not refreshed yet (${String(e.message).slice(0, 80)}); assuming 60 days from now`);
  }

  const ref = db.collection("app_config").doc("instagram");
  const current = (await ref.get()).data() || {};
  await ref.set({
    appSecret: secret, verifyToken: verify, accessToken, igUserId: me.id, username: me.username, tokenExpiresAt: expiresAt,
    mode: current.mode === "live" ? "live" : "dry-run", killSwitch: Boolean(current.killSwitch),
    ...(sheetId ? { sheetId: sheetId.trim() } : {}),
    ...(process.env.ANTHROPIC_API_KEY ? { anthropicKey: process.env.ANTHROPIC_API_KEY } : {}),
    geminiKey: admin.firestore.FieldValue.delete(), // the Gemini text provider was removed (Oct 2026)
  }, { merge: true });
  if (process.env.ANTHROPIC_API_KEY) notice("Anthropic API key stored (only used when ai_provider = anthropic)");
  notice(`app_config/instagram saved (mode ${current.mode === "live" ? "live" : "dry-run"}${sheetId ? ", sheet linked" : current.sheetId ? ", sheet already linked" : ", NO sheet linked yet"})`);

  try {
    const ok = await graph.subscribeApp({ igUserId: me.id, token: accessToken });
    notice(`webhook subscription for @${me.username}: ${ok ? "active" : "not confirmed"}`);
  } catch (e) {
    fail(`webhook subscription failed: ${String(e.message).slice(0, 200)} (set the callback URL in the Meta app first)`);
  }
  const sid = sheetId || current.sheetId;
  if (sid) {
    try {
      const { google } = require(path.join(__dirname, "../../functions/node_modules/googleapis"));
      const sheets = google.sheets({ version: "v4", auth: new google.auth.GoogleAuth({ scopes: ["https://www.googleapis.com/auth/spreadsheets"] }) });
      await require(`${LIB}/instagram/sheetsBridge`).ensureTabs(sheets, sid);
      notice("sheet tabs OK (Rules, Log, Contacts, Status)");
    } catch (e) {
      notice(`sheet not reachable from this account yet (${String(e.message).slice(0, 100)}); the runtime service account must be an Editor of the sheet`);
    }
  }
}

async function igsmoke(db) {
  const BASE = "https://pro-host.tech/ig-webhook";
  const verify = process.env.IG_VERIFY_TOKEN || "";
  const secret = process.env.IG_APP_SECRET || "";
  if (!verify || !secret) throw new Error("IG_VERIFY_TOKEN and IG_APP_SECRET GitHub secrets are required");
  const check = (name, ok, extra) => (ok ? notice(`✓ ${name}${extra ? ` (${extra})` : ""}`) : fail(`✗ ${name}${extra ? ` (${extra})` : ""}`));
  const g1 = await fetch(`${BASE}?hub.mode=subscribe&hub.verify_token=${encodeURIComponent(verify)}&hub.challenge=smoke123`);
  check("handshake echoes the challenge", g1.status === 200 && (await g1.text()) === "smoke123", `HTTP ${g1.status}`);
  const g2 = await fetch(`${BASE}?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=x`);
  check("wrong verify token is refused", g2.status === 403, `HTTP ${g2.status}`);
  const body = JSON.stringify({ object: "instagram", entry: [] });
  const bad = await fetch(BASE, { method: "POST", headers: { "Content-Type": "application/json", "X-Hub-Signature-256": "sha256=00" }, body });
  check("bad signature is refused", bad.status === 403, `HTTP ${bad.status}`);
  const { sign } = require(`${LIB}/instagram/signature`);
  const good = await fetch(BASE, { method: "POST", headers: { "Content-Type": "application/json", "X-Hub-Signature-256": sign(body, secret) }, body });
  check("signed empty event is accepted", good.status === 200, `HTTP ${good.status}`);

  const c = (await db.collection("app_config").doc("instagram").get()).data() || {};
  const rules = await db.collection("ig_rules").get();
  const last = await db.collection("ig_events").orderBy("createdAt", "desc").limit(1).get();
  const left = c.tokenExpiresAt ? Math.floor((c.tokenExpiresAt - Date.now()) / 86400000) : null;
  const sync = (await db.collection("ig_stats").doc("sync").get()).data();
  const poll = (await db.collection("ig_stats").doc("comment_poll").get()).data();
  const dmPoll = (await db.collection("ig_stats").doc("dm_poll").get()).data();
  const pollLine = (label, d, what) => (d ? `${label}: ${d.lastError ? "FAILING " + String(d.lastError).slice(0, 200) : "ok"}, last run ${new Date(d.lastRun).toISOString()}, ${what} ${d.processed || 0}` : `${label}: has not run yet (first run sets the baseline)`);
  notice(`${pollLine("comment poller", poll, "comments processed")} · ${pollLine("DM poller", dmPoll, "DMs processed")}`);
  // The DM poller reads replies through the Conversations API (needs instagram_business_manage_messages on the token).
  try {
    const { listConversations, listMessages } = require(`${LIB}/instagram/graph`);
    const creds = { igUserId: String(c.igUserId || ""), token: String(c.accessToken || "") };
    const convs = await listConversations(creds, 10);
    const msgs = convs.length ? await listMessages(creds, convs[0].id, 5) : [];
    notice(`conversations API: ok · ${convs.length} recent conversation(s), newest updated ${convs[0] ? new Date(convs[0].updated).toISOString() : "-"} · its last ${msgs.length} message(s) readable${msgs.some((m) => m.text) ? " with text" : ""}`);
  } catch (e) {
    fail(`conversations API: ${String(e.message).slice(0, 250)} (the DM poller cannot read replies: the token needs instagram_business_manage_messages)`);
  }
  notice(sync ? `sheet sync: ${sync.ok ? "ok" : "FAILING"} at ${new Date(sync.at).toISOString()} ${sync.ok ? `(${String(sync.note || "")})` : String(sync.error || "").slice(0, 300)}` : "sheet sync: never ran since this version deployed");
  notice(`account @${c.username || "?"} · mode ${c.mode || "dry-run"}${c.killSwitch ? " · KILL SWITCH ON" : ""} · rules ${rules.size} · token ${left === null ? "?" : left + " days"} left · sheet ${c.sheetId ? "linked" : "NOT linked"} · last event ${last.empty ? "none yet" : new Date(last.docs[0].get("createdAt")).toISOString()}`);
}

async function igtest(db) {
  const secret = process.env.IG_APP_SECRET || "";
  if (!secret) throw new Error("IG_APP_SECRET GitHub secret is required");
  const cfg = (await db.collection("app_config").doc("instagram").get()).data() || {};
  if (cfg.mode === "live" && !cfg.killSwitch) throw new Error("mode is LIVE: igtest only runs in dry-run (or with the kill switch on)");
  if (!cfg.igUserId) throw new Error("run igsetup first");
  const { sign } = require(`${LIB}/instagram/signature`);
  const fake = `igtest${Date.now()}`;
  const post = async (body) => {
    const raw = JSON.stringify(body);
    const r = await fetch("https://pro-host.tech/ig-webhook", { method: "POST", headers: { "Content-Type": "application/json", "X-Hub-Signature-256": sign(raw, secret) }, body: raw });
    return r.status;
  };
  const wait = async (id) => {
    for (let i = 0; i < 30; i++) {
      const d = await db.collection("ig_events").doc(id).get();
      if (d.exists && d.get("status") && d.get("status") !== "processing") return d.data();
      await new Promise((r) => setTimeout(r, 1000));
    }
    return null;
  };
  const show = (label, d) => notice(d ? `${label}: status=${d.status} rule="${d.ruleName || "-"}" reason="${d.reason}" replies="${String(d.replies || "").slice(0, 160)}"` : `${label}: no result in 30 s`);
  const now = Math.floor(Date.now() / 1000);
  const cid = `${fake}c`;
  notice(`comment accepted: HTTP ${await post({ object: "instagram", entry: [{ id: cfg.igUserId, time: now, changes: [{ field: "comments", value: { id: cid, text: "link please", from: { id: fake, username: "igtest_user" }, media: { id: "igtest_media" } } }] }] })}`);
  show("comment 'link please'", await wait(`c_${cid}`));
  const comment = async (label, text) => {
    const id = `${fake}k${label}`;
    const sender = `${fake}ck${label}`;
    const code = await post({ object: "instagram", entry: [{ id: cfg.igUserId, time: now, changes: [{ field: "comments", value: { id, text, from: { id: sender, username: `igtest_${label}` }, media: { id: "igtest_media" } } }] }] });
    notice(`comment ${label} accepted: HTTP ${code}`);
    show(`comment ${label} "${text}"`, await wait(`c_${id}`));
    await db.collection("ig_contacts").doc(sender).delete();
    await db.collection("ig_threads").doc(sender).delete();
  };
  if ((cfg.ai || {}).enabled) {
    await comment("positive", "❤️🔥 love this, thank you");
    await comment("question", "How can I list my clinic room? price?");
    await comment("negative", "this looks like a scam");
    await comment("neutral", "I was there last summer with my cousins");
  } else notice("AI agent is off: comment-agent cases skipped");
  const mid = `${fake}m`;
  notice(`STOP dm accepted: HTTP ${await post({ object: "instagram", entry: [{ id: cfg.igUserId, time: now, messaging: [{ sender: { id: fake }, recipient: { id: cfg.igUserId }, timestamp: now * 1000, message: { mid, text: "STOP" } }] }] })}`);
  show("DM 'STOP'", await wait(`m_${mid}`));
  const story = async (label, text) => {
    const sid = `${fake}s${label}`;
    const code = await post({ object: "instagram", entry: [{ id: cfg.igUserId, time: now, messaging: [{ sender: { id: `${fake}${label}` }, recipient: { id: cfg.igUserId }, timestamp: now * 1000, message: { mid: sid, ...(text ? { text } : {}), reply_to: { story: { id: "igtest_story", url: "https://example.invalid" } } } }] }] });
    notice(`story ${label} accepted: HTTP ${code}`);
    show(`story ${label}`, await wait(`m_${sid}`));
    await db.collection("ig_contacts").doc(`${fake}${label}`).delete();
  };
  const dmAi = async (label, text) => {
    const sid = `${fake}a${label}`;
    const sender = `${fake}ai${label}`;
    const code = await post({ object: "instagram", entry: [{ id: cfg.igUserId, time: now, messaging: [{ sender: { id: sender }, recipient: { id: cfg.igUserId }, timestamp: now * 1000, message: { mid: sid, text } }] }] });
    notice(`AI dm ${label} accepted: HTTP ${code}`);
    show(`AI dm ${label} "${text}"`, await wait(`m_${sid}`));
    await db.collection("ig_contacts").doc(sender).delete();
    await db.collection("ig_threads").doc(sender).delete();
  };
  if ((cfg.ai || {}).enabled) {
    await dmAi("en", "how can I list my clinic room and what does it cost?");
    await dmAi("ar", "كيف أحمّل التطبيق وهل يوجد نسخة للآيفون؟");
  } else notice("AI agent is off (Status ai_enabled): AI DM cases skipped");
  await story("reply", "love this!");
  await story("reaction", "");
  await db.collection("ig_contacts").doc(fake).delete();
  notice("fake contact removed; the two test events stay in the log (they reach the sheet Log tab within a minute)");
}

async function officeleadsmoke(db) {
  const { leadDocId } = require(`${LIB}/website/officeLeads`);
  const email = "admin@pro-host.tech";
  const start = Date.now();
  await step("officeleadsmoke page", async () => `HTTP ${(await fetch("https://pro-host.tech/list-your-office")).status}`);
  // Both paths end in onOfficeLeadSaved (website/officeLeadSync.ts), which records each email|WhatsApp once: a fresh test
  // number per run makes this run record again.
  const testWa = "+961700" + String(start).slice(-5);
  await step("officeleadsmoke submit", async () => {
    const r = await fetch("https://europe-west1-prohost-f766f.cloudfunctions.net/websiteOfficeLead", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: { name: "ProHost smoke test", email, whatsapp: testWa, profession: "Life coach", city: "Test",
        message: "Automated live check (maintenance officeleadsmoke).", consent: true, lang: "en", utm_source: "maintenance", utm_medium: "smoke" } }),
    });
    const j = await r.json().catch(() => ({}));
    if (j.error) throw new Error(`${j.error.status} ${j.error.message}`);
    return "accepted";
  });
  await new Promise((res) => setTimeout(res, 8000));
  await step("officeleadsmoke address book", async () => {
    const q = await db.collection("mailing_list").where("email", "==", email).limit(1).get();
    const tags = q.empty ? [] : q.docs[0].get("tags") || [];
    if (!tags.includes("insta-leads-story")) throw new Error("tag insta-leads-story missing");
    return `tags ${tags.filter((t) => t !== "partner" && t !== "strategic-sponsor" && t !== "usd-24000").join(", ")}`;
  });
  await step("officeleadsmoke leads tab queue", async () => {
    // Since the agent moved (G3), website leads are handed to the agent project's leadIntake and recorded there (leadRecorder.ts).
    const handover = (await db.collection("app_config").doc("agent_adapter").get()).data() || {};
    let ldb = db;
    let where = "ProHost";
    if (handover.leadIntakeUrl && handover.agentProject) {
      const name = "agent-" + handover.agentProject;
      const app = admin.apps.find((a) => a && a.name === name) || admin.initializeApp({ projectId: handover.agentProject }, name);
      ldb = app.firestore();
      where = handover.agentProject;
    }
    let d = await ldb.collection("ig_leads").doc(leadDocId(email)).get();
    if (!d.exists) throw new Error("ig_leads row missing");
    for (let i = 0; i < 20 && !(Number(d.get("recordedAt")) >= start); i++) {
      await new Promise((res) => setTimeout(res, 3000));
      d = await ldb.collection("ig_leads").doc(leadDocId(email)).get();
    }
    if (!(Number(d.get("recordedAt")) >= start)) throw new Error(`not recorded in ${where} within 60 s`);
    return `in ${where}: source ${d.get("source")}, synced ${d.get("synced")}, recorded ${d.get("recordedFor")}`;
  });
  // The DM agent's intake writes the same kind of doc after consent (instagram/aiRuntime.ts): simulate one.
  await step("officeleadsmoke dm intake", async () => {
    const ref = db.collection("ig_leads").doc("smoke_dm");
    await ref.set({ kind: "office_owner", name: "ProHost smoke test (DM)", email: "admin+dmsmoke@pro-host.tech", whatsapp: "+961710" + String(start).slice(-5),
      profession: "Psychologist", city: "Test", role: "Psychologist", need: "list my office", lang: "en", instagram: "prohost.smoke",
      source: "instagram_dm", tags: ["insta-leads-story", "prospect", "office-owner", "psychologist"], consentAt: start, updatedAt: start, synced: false });
    for (let i = 0; i < 20; i++) {
      await new Promise((res) => setTimeout(res, 3000));
      const d = await ref.get();
      if (Number(d.get("recordedAt")) >= start) {
        const q = await db.collection("mailing_list").where("email", "==", "admin+dmsmoke@pro-host.tech").limit(1).get();
        const c = q.empty ? null : q.docs[0];
        if (!c || !(c.get("sources") || []).includes("instagram_dm")) throw new Error("recorded, but no instagram_dm contact-book entry");
        return `recorded; contact book tags ${(c.get("tags") || []).join(", ")}`;
      }
    }
    throw new Error("onOfficeLeadSaved did not record the DM lead within 60 s");
  });
  await step("officeleadsmoke whatsapp", async () => {
    const d = (await db.collection("app_config").doc("whatsapp").get()).data() || {};
    return d.enabled ? `on, last alert: ${d.lastResult || "none yet"}` : "off (set up at pro-host.tech/admin › WhatsApp alerts)";
  });
  await step("officeleadsmoke admin email", async () => {
    const q = await db.collection("mail").orderBy("message.subject").startAt("[ProHost Office lead]").endAt("[ProHost Office lead]\uf8ff").limit(20).get();
    const states = q.docs.map((d) => d.get("delivery.state") || "PENDING");
    return q.empty ? "no office-lead mail found" : `${q.size} office-lead mail(s): ${[...new Set(states)].join(", ")}`;
  });
}

async function mailingsmoke(db, code) {
  const FN = "https://europe-west1-prohost-f766f.cloudfunctions.net/";
  const call = async (name, data) => {
    const r = await fetch(FN + name, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data }) });
    const j = await r.json().catch(() => ({}));
    if (j.error) throw new Error(`${name}: ${j.error.status} ${j.error.message}`);
    return j.result;
  };
  const waitMail = async (query, label) => {
    for (let i = 0; i < 24; i++) {
      const docs = (await query.get()).docs;
      const states = docs.map((d) => d.get("delivery.state") || "PENDING");
      if (docs.length && states.every((s) => s === "SUCCESS" || s === "ERROR")) {
        notice(`${label}: ${states.join(",")}${states.includes("ERROR") ? ` (${docs.map((d) => d.get("delivery.error")).filter(Boolean).join("; ").slice(0, 200)})` : ""}`);
        return;
      }
      await new Promise((r) => setTimeout(r, 5000));
    }
    fail(`${label}: not delivered within 2 minutes`);
  };
  for (const page of ["", "admin", "get", "unsubscribe?t=smoketest-invalid-token"]) {
    const r = await fetch(`https://pro-host.tech/${page}`);
    notice(`page /${page} = ${r.status}`);
  }
  const { token } = await call("mailingAdminLogin", { code: String(code || "") });
  const data = await call("mailingAdminData", { token });
  notice(`address book: ${data.contacts.length} contacts, ${data.contacts.filter((c) => c.subscribed).length} subscribed, ${data.messages.length} messages`);
  const campaign = { subject: "ProHost mailing smoke test", heading: "Smoke test", body: "This is an automatic test of the ProHost campaign email.\n\n- Template\n- Delivery", ctaLabel: "Open ProHost", ctaUrl: "https://pro-host.tech/get" };
  const prev = await call("mailingAdminPreview", { token, campaign });
  notice(`preview html ${prev.html.length} chars, unsubscribe link ${prev.html.includes("/unsubscribe?t=") ? "present" : "MISSING"}`);
  const sent = await call("mailingAdminSend", { token, campaign, testOnly: true });
  await waitMail(db.collection("mail").where("campaignId", "==", sent.campaignId), "test campaign to admin");
  const status = await call("mailingAdminCampaign", { token, campaignId: sent.campaignId });
  notice(`campaign status: ${JSON.stringify(status.counts)}`);
  const before = Date.now();
  await call("websiteContact", { name: "ProHost smoke test", email: "admin@pro-host.tech", organization: "ProHost", role: "Other", message: "Automatic test of the pro-host.tech contact form. No action needed.", subscribe: false });
  await new Promise((r) => setTimeout(r, 3000));
  const since = admin.firestore.Timestamp.fromMillis(before - 5000);
  const last = (await db.collection("mail").where("createdAt", ">=", since).get()).docs
    .find((d) => d.get("to") === "admin@pro-host.tech" && !d.get("campaignId") && String(d.get("message.subject") || "").startsWith("New contact"));
  if (!last) fail("contact form: no notification email queued");
  else await waitMail(db.collection("mail").where(admin.firestore.FieldPath.documentId(), "==", last.id), "contact form email to admin");
}


// Live Play catalog / subscriptions, read by the functions' own service account (invited in Play Console)
// through the onMaintenanceRequest trigger: write maintenance_requests/{id}, wait for the result.
async function serverTask(db, task, arg = null) {
  const ref = db.collection("maintenance_requests").doc();
  await ref.set({ task, arg, createdAt: Date.now() });
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const d = (await ref.get()).data();
    if (d && d.status) {
      await ref.delete().catch(() => {});
      if (d.status !== "done") throw new Error(`${task} failed: ${d.result}`);
      return JSON.parse(d.result);
    }
  }
  throw new Error(`${task}: no answer from onMaintenanceRequest in 120 s (is it deployed?)`);
}

// Creates the single-listing subscription "ProHost Premium · 1 listing" (package_single_mrr: $4.49 / month, $44.99 /
// year, Play's own price conversion for every country Unlimited is sold in). Dry run unless the code is "apply"
// (or "apply:<regions version>"); an existing product is never overwritten, only its inactive base plans activated.
async function singleplan(db, arg) {
  const apply = String(arg || "").startsWith("apply");
  await step("playSinglePlan", async () => {
    const res = await serverTask(db, "playSinglePlan", apply ? String(arg) : null);
    if (!Array.isArray(res.steps)) throw new Error(`server answered: ${JSON.stringify(res).slice(0, 300)}`);
    res.steps.forEach((s) => notice(`playSinglePlan ${s.step}: ${s.action} → ${s.result}`));
    return `${apply ? "applied" : "dry run (code: apply to create)"}: ${res.steps.length} step(s)`;
  });
}

// Owner, 23 Nov 2026: Unlimited doubled ($17.99 / $159.99, absolute-price offers scaled). Dry run unless code "apply".
async function unlimitedprice(db, arg) {
  const apply = String(arg || "") === "apply";
  await step("playUnlimitedPrice", async () => {
    const res = await serverTask(db, "playUnlimitedPrice", apply ? "apply" : null);
    if (!Array.isArray(res.steps)) throw new Error(`server answered: ${JSON.stringify(res).slice(0, 300)}`);
    res.steps.forEach((s) => notice(`playUnlimitedPrice ${s.step}: ${s.action} → ${s.result}`));
    return `${apply ? "applied" : "dry run (code: apply to change Play)"}: ${res.steps.length} step(s)`;
  });
}

// Owner, 1 Dec 2026: one Red December push to everyone without a live ProHost Premium plan (Specialists and lapsed hosts; admin
// grants and paying members are skipped). Bilingual text (profiles hold no language). Stored in each in-app notification centre and
// pushed to every signed-in device; a tap opens Premium. Dry run (counts) unless code "apply"; the marker doc
// app_config/campaign_red_december_push makes a second "apply" refuse. Prints counts only.
// E11 (owner, 2 Dec 2026): one reminder email to people who signed in but never finished signing up (Auth account, no
// profile). Skips disabled accounts, no email, Play test robots, accounts younger than 24 h, an email that already has a
// profile under another account, and addresses sendEmail never delivers to. Counts only. Dry run unless code "apply";
// a marker doc blocks a second send. After sending, one copy goes to admin@ so the owner sees what went out.
async function profilereminder(db, auth, arg) {
  const apply = String(arg || "").trim() === "apply";
  const marker = db.collection("app_config").doc("profile_reminder_2026_12");
  const sent = (await marker.get()).data();
  if (sent && sent.sentAt) { notice(`profilereminder: already sent ${new Date(sent.sentAt).toISOString()} to ${sent.count}; nothing to do`); return; }
  const { profileReminderTemplate, signInMethodOf } = require(`${LIB}/lib/profileReminderEmail`);
  const { sendEmail, isUndeliverableAddress } = require(`${LIB}/lib/email`);
  const { ADMIN_FROM, ADMIN_REPLY_TO } = require(`${LIB}/lib/premiumGrantEmail`);
  const profiles = (await db.collection("user_profiles").select("email").get()).docs;
  const ids = new Set(profiles.map((d) => d.id));
  const profileEmails = new Set(profiles.map((d) => String(d.get("email") || "").trim().toLowerCase()).filter(Boolean));
  const counts = { noProfile: 0, disabled: 0, noEmail: 0, testRobot: 0, newerThan24h: 0, emailHasProfile: 0, undeliverable: 0, eligible: 0 };
  const byMethod = {};
  const targets = [];
  const dayAgo = Date.now() - 24 * 3600 * 1000;
  let page;
  do {
    const r = await auth.listUsers(1000, page);
    for (const u of r.users) {
      if (ids.has(u.uid)) continue;
      counts.noProfile++;
      const email = String(u.email || "").trim();
      if (u.disabled) { counts.disabled++; continue; }
      if (!email) { counts.noEmail++; continue; }
      if (/cloudtestlabaccounts\.com$/i.test(email)) { counts.testRobot++; continue; }
      if (new Date(u.metadata.creationTime).getTime() > dayAgo) { counts.newerThan24h++; continue; }
      if (profileEmails.has(email.toLowerCase())) { counts.emailHasProfile++; continue; }
      if (isUndeliverableAddress(email)) { counts.undeliverable++; continue; }
      const method = signInMethodOf((u.providerData || []).map((p) => p.providerId));
      byMethod[method] = (byMethod[method] || 0) + 1;
      counts.eligible++;
      targets.push({ email, name: u.displayName || "", method });
    }
    page = r.pageToken;
  } while (page);
  notice(`profilereminder: ${JSON.stringify(counts)} byMethod=${JSON.stringify(byMethod)}`);
  if (!apply) { notice("profilereminder: dry run (code: apply sends once)"); return; }
  const now = Date.now();
  await marker.set({ startedAt: now, count: targets.length });
  let ok = 0;
  for (const t of targets) {
    const { subject, html } = profileReminderTemplate(t.name, t.method);
    try {
      if (await sendEmail({ to: t.email, subject, html, from: ADMIN_FROM, replyTo: ADMIN_REPLY_TO, headers: { "X-ProHost-Tags": "profile-reminder" } })) ok++;
    } catch (_) { /* counted below */ }
  }
  const copy = profileReminderTemplate("", "google");
  await sendEmail({ to: ADMIN_REPLY_TO, subject: `[Copy · sent to ${ok}] ${copy.subject}`, html: copy.html, from: ADMIN_FROM });
  await marker.set({ startedAt: now, sentAt: Date.now(), count: ok, failed: targets.length - ok });
  notice(`profilereminder: queued ${ok} of ${targets.length} (mail collection); a copy went to admin@`);
}

// F4 (owner OK 3 Dec 2026): the once-only notice that the Terms and Privacy Policy changed (Terms §18 / Privacy §13 promise
// 14 days' notice). code "<yyyy-MM-dd>" = dry run (counts; the date the pages name for existing users); "apply <yyyy-MM-dd>"
// sends once: one email per account with a deliverable address (English then Arabic) + one push (in-app notification and
// every device). Refuses unless the live pro-host.tech/terms and /privacy already show that date. Marker: app_config/legal_notice_2026_12.
async function legalnotice(db, arg) {
  const parts = String(arg || "").trim().split(/\s+/).filter(Boolean);
  const apply = parts[0] === "apply";
  const iso = apply ? parts[1] : parts[0];
  const { legalDate, legalNoticeTemplate, legalNoticePush } = require(`${LIB}/lib/legalNoticeEmail`);
  if (!iso) throw new Error("code needs the effective date: <yyyy-MM-dd> (dry run) or apply <yyyy-MM-dd>");
  const d = legalDate(iso);
  const marker = db.collection("app_config").doc("legal_notice_2026_12");
  const sent = (await marker.get()).data();
  if (sent && sent.sentAt) { notice(`legalnotice: already sent ${new Date(sent.sentAt).toISOString()} (emails ${sent.emails}, push ${sent.pushes}); nothing to do`); return; }
  const live = {};
  for (const page of ["terms", "privacy"]) {
    try {
      const r = await fetch(`https://pro-host.tech/${page}?nocache=${Date.now()}`, { headers: { "Cache-Control": "no-cache" } });
      live[page] = r.ok && (await r.text()).includes(d.en);
    } catch (_) { live[page] = false; }
  }
  notice(`legalnotice: effective date ${d.en} / ${d.ar}; live pages show it: terms=${live.terms} privacy=${live.privacy}`);
  const { sendEmail, isUndeliverableAddress } = require(`${LIB}/lib/email`);
  const snap = await db.collection("user_profiles").select("role", "isDemo", "email", "fullName").get();
  const counts = { profiles: snap.size, admins: 0, demo: 0, eligible: 0, withEmail: 0, noOrUndeliverableEmail: 0 };
  const targets = [];
  for (const doc of snap.docs) {
    const p = doc.data();
    if (p.role === "ADMIN") { counts.admins++; continue; }
    if (p.isDemo === true) { counts.demo++; continue; }
    counts.eligible++;
    const email = String(p.email || "").trim();
    const mail = email && !isUndeliverableAddress(email);
    if (mail) counts.withEmail++; else counts.noOrUndeliverableEmail++;
    targets.push({ uid: doc.id, email: mail ? email : "", name: p.fullName || "" });
  }
  notice(`legalnotice: ${JSON.stringify(counts)} (every eligible account gets the push; withEmail also get the email)`);
  if (!apply) { notice(`legalnotice: dry run (code: apply ${iso} sends once)`); return; }
  if (!live.terms || !live.privacy) throw new Error(`the live pages don't show ${d.en} yet: deploy them first`);
  const { ADMIN_FROM, ADMIN_REPLY_TO } = require(`${LIB}/lib/premiumGrantEmail`);
  const { sendPushToUser } = require(`${LIB}/lib/push`);
  const push = legalNoticePush(iso);
  const now = Date.now();
  await marker.set({ startedAt: now, effective: iso, count: targets.length });
  let emails = 0, pushes = 0;
  for (const t of targets) {
    if (t.email) {
      const { subject, html } = legalNoticeTemplate(t.name, iso);
      try {
        if (await sendEmail({ to: t.email, subject, html, from: ADMIN_FROM, replyTo: ADMIN_REPLY_TO, headers: { "X-ProHost-Tags": "legal-notice" } })) emails++;
      } catch (_) { /* counted below */ }
    }
    try { await sendPushToUser(t.uid, push.title, push.body, { category: "GENERAL" }); pushes++; } catch (_) { /* counted below */ }
  }
  const copy = legalNoticeTemplate("", iso);
  await sendEmail({ to: ADMIN_REPLY_TO, subject: `[Copy · sent to ${emails}] ${copy.subject}`, html: copy.html, from: ADMIN_FROM });
  await marker.set({ startedAt: now, sentAt: Date.now(), effective: iso, count: targets.length, emails, pushes });
  notice(`legalnotice: emails queued ${emails} of ${counts.withEmail}; push sent to ${pushes} of ${targets.length} accounts; a copy went to admin@`);
}
async function campaignpush(db, arg) {
  const apply = String(arg || "").trim() === "apply";
  const marker = db.collection("app_config").doc("campaign_red_december_push");
  const sent = (await marker.get()).data();
  if (sent && sent.sentAt) { notice(`campaignpush: already sent ${new Date(sent.sentAt).toISOString()} to ${sent.count} accounts; nothing to do`); return; }
  const now = Date.now();
  const snap = await db.collection("user_profiles").select("role", "ownerPackageId", "ownerPackageExpiryMillis", "entitlementSource", "fcmTokens", "fcmToken", "deviceTokens").get();
  const counts = { profiles: snap.size, admins: 0, livePlan: 0, eligible: 0, withDevice: 0 };
  const targets = [];
  for (const d of snap.docs) {
    const p = d.data();
    if (p.role === "ADMIN") { counts.admins++; continue; }
    const live = p.ownerPackageId && (!p.ownerPackageExpiryMillis || Number(p.ownerPackageExpiryMillis) > now);
    if (live) { counts.livePlan++; continue; }
    counts.eligible++;
    const tokens = [...(Array.isArray(p.fcmTokens) ? p.fcmTokens : []), ...(p.fcmToken ? [p.fcmToken] : []), ...(Array.isArray(p.deviceTokens) ? p.deviceTokens : [])];
    if (tokens.length) counts.withDevice++;
    targets.push(d.id);
  }
  notice(`campaignpush: ${JSON.stringify(counts)} (eligible = no live plan; withDevice = at least one push token field)`);
  if (!apply) { notice("campaignpush: dry run (code: apply sends once)"); return; }
  const { sendPushToUser } = require(`${LIB}/lib/push`);
  const title = "Red December 🎁 · ديسمبر الأحمر";
  const body = "Your first year of ProHost Premium (1 listing) is free with code REDDECEMBER until 31 December. " +
    "سنتك الأولى من ProHost Premium (مساحة واحدة) مجانًا مع الرمز REDDECEMBER حتى 31 ديسمبر.";
  await marker.set({ startedAt: now, count: targets.length });
  let ok = 0;
  for (const uid of targets) {
    try { await sendPushToUser(uid, title, body, { category: "GENERAL", targetTab: "owner_subscriptions" }); ok++; } catch (_) { /* counted below */ }
  }
  await marker.set({ startedAt: now, sentAt: Date.now(), count: ok, failed: targets.length - ok });
  notice(`campaignpush: sent to ${ok} of ${targets.length} accounts (in-app + every device that allows notifications)`);
}

// Owner, 1 Dec 2026: Red December is the only promo. Creates + activates the Play offer red-december (1-listing yearly plan,
// first year free, new customers) and deactivates every other ACTIVE offer on both products. Dry run unless code "apply".
async function reddecember(db, arg) {
  const apply = String(arg || "") === "apply";
  await step("playRedDecember", async () => {
    const res = await serverTask(db, "playRedDecember", apply ? "apply" : null);
    if (!Array.isArray(res.steps)) throw new Error(`server answered: ${JSON.stringify(res).slice(0, 300)}`);
    res.steps.forEach((s) => notice(`playRedDecember ${s.step}: ${s.action} → ${s.result}`));
    return `${apply ? "applied" : "dry run (code: apply to change Play)"}: ${res.steps.length} step(s)`;
  });
  if (apply) await playcatalog(db);
}

// Stores the App Store In-App Purchase key (GitHub secrets APPLE_IAP_KEY_ID / APPLE_IAP_KEY_P8 / ASC_ISSUER_ID) in the
// server-only doc app_config/apple_iap, which appleSyncJob reads. Prints only the key id's last 4 characters. Then runs
// one App Store re-sync through the server so the key is proven against Apple.
async function applekey(db) {
  await step("appleKey", async () => {
    const keyId = (process.env.APPLE_IAP_KEY_ID || "").trim();
    const issuerId = (process.env.ASC_ISSUER_ID || "").trim();
    const privateKey = (process.env.APPLE_IAP_KEY_P8 || "").trim();
    if (!keyId || !issuerId || !privateKey) throw new Error("APPLE_IAP_KEY_ID, APPLE_IAP_KEY_P8 and ASC_ISSUER_ID must all be set as GitHub secrets");
    if (!privateKey.includes("BEGIN PRIVATE KEY")) throw new Error("APPLE_IAP_KEY_P8 is not a .p8 file (no BEGIN PRIVATE KEY line)");
    await db.collection("app_config").doc("apple_iap").set({ keyId, issuerId, privateKey, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
    return `stored key …${keyId.slice(-4)} in app_config/apple_iap`;
  });
  await applesync(db);
}

// One App Store re-sync now (the same as the daily appleSyncJob).
async function applesync(db) {
  await step("appleSync", async () => {
    const res = await serverTask(db, "appleSync", null);
    if (typeof res.configured !== "boolean") throw new Error(`server answered: ${JSON.stringify(res).slice(0, 300)}`);
    if (!res.configured) throw new Error("app_config/apple_iap is not set: run Maintenance applekey");
    return `checked ${res.checked} · synced ${res.synced} · skipped ${res.skipped} · failed ${res.failed} · ${JSON.stringify(res.statuses)}`;
  });
}

// App Review demo accounts (roadmap B7). Two password accounts with complete profiles:
//  - Specialist (no plan): the account in App Store Connect's sign-in fields; the reviewer buys Premium in the sandbox.
//  - Pro Host (permanent admin grant, entitlementSource admin_forced): host tools without a purchase.
// Passwords are generated once and kept only in the server-only doc app_config/app_review (code "rotate" makes new
// ones). Nothing secret is printed: the values go masked into $GITHUB_ENV, where the next workflow step fills the
// App Review form (asc_prepare.py --only review). Profiles carry isAppReviewAccount: true.
async function reviewaccounts(db, auth, arg) {
  const crypto = require("crypto");
  const fs = require("fs");
  const { grantProHost } = require(`${LIB}/billing/entitlementManager`);
  const { ADMIN_FORCED_PLAN_ID, LIFETIME_EXPIRY_MILLIS } = require(`${LIB}/billing/playCatalog`);
  const consentSrc = fs.readFileSync("functions/src/roles/assignInitialRole.ts", "utf8");
  const consentVersion = (consentSrc.match(/CURRENT_CONSENT_VERSION = "([^"]+)"/) || [])[1];
  if (!consentVersion) throw new Error("CURRENT_CONSENT_VERSION not found in assignInitialRole.ts");
  const ref = db.collection("app_config").doc("app_review");
  const saved = (await ref.get()).data() || {};
  const rotate = String(arg || "").trim() === "rotate";
  // Firebase policy: min 8, a lowercase letter, a number (mirrored by PasswordRules.kt).
  const newPassword = () => `Ph${crypto.randomBytes(15).toString("base64url")}7a`;
  const ACCOUNTS = [
    { key: "specialist", email: "appreview.specialist@pro-host.tech", fullName: "App Review Specialist", host: false },
    { key: "host", email: "appreview.host@pro-host.tech", fullName: "App Review Host", host: true },
  ];
  const out = {};
  for (const a of ACCOUNTS) {
    await step(`reviewAccount ${a.key}`, async () => {
      const password = (!rotate && saved[`${a.key}Password`]) || newPassword();
      let user = await auth.getUserByEmail(a.email).catch(() => null);
      if (!user) user = await auth.createUser({ email: a.email, password, emailVerified: true, displayName: a.fullName });
      else await auth.updateUser(user.uid, { password, emailVerified: true, disabled: false });
      const now = Date.now();
      const profRef = db.collection("user_profiles").doc(user.uid);
      const existing = (await profRef.get()).data();
      await profRef.set({
        id: user.uid, email: a.email, fullName: a.fullName, specialty: "",
        phone: "+15555550100", profilePictureUrl: "https://pro-host.tech/img/og-hero.jpg",
        country: "United States", city: "New York",
        isAppReviewAccount: true, isVerified: true, emailVerified: true, updatedAt: now,
        ...(existing ? {} : { role: "SPECIALIST", createdAtMillis: now, emailVerifiedAt: now, tosAcceptedAtMillis: now, consentVersion }),
      }, { merge: true });
      const claims = (await auth.getUser(user.uid)).customClaims || {};
      if (!claims.role) await auth.setCustomUserClaims(user.uid, { ...claims, role: "SPECIALIST" });
      if (a.host && (existing || {}).entitlementSource !== "admin_forced") {
        await grantProHost(user.uid, { source: "admin_forced", planId: ADMIN_FORCED_PLAN_ID, expiryMillis: LIFETIME_EXPIRY_MILLIS, orderId: "admin:app-review" });
      }
      const after = (await profRef.get()).data() || {};
      if (!a.host && after.role !== "SPECIALIST") notice(`${a.key}: role is ${after.role} (a sandbox purchase made it Pro Host; code rotate keeps it)`);
      out[a.key] = { email: a.email, password };
      return `${after.displayCode || "code pending"} role=${after.role} source=${after.entitlementSource || "-"} canHost=${Boolean(after.phone && after.profilePictureUrl && after.country && after.city)}`;
    });
  }
  if (!out.specialist || !out.host) throw new Error("reviewaccounts: an account step failed (see above); nothing stored");
  await ref.set({
    specialistEmail: out.specialist.email, specialistPassword: out.specialist.password,
    hostEmail: out.host.email, hostPassword: out.host.password, updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });
  if (process.env.GITHUB_ENV) {
    for (const v of [out.specialist.password, out.host.password]) console.log(`::add-mask::${v}`);
    const extra = `\n\nSECOND DEMO ACCOUNT (Pro Host, Premium already active, to see the host tools without a purchase): ${out.host.email} / ${out.host.password}`;
    fs.appendFileSync(process.env.GITHUB_ENV,
      `REVIEW_DEMO_USER=${out.specialist.email}\nREVIEW_DEMO_PASSWORD=${out.specialist.password}\n` +
      `REVIEW_NOTES_EXTRA<<PHNOTES\n${extra}\nPHNOTES\n`);
  }
  notice(`reviewaccounts: ${rotate ? "new passwords" : "passwords kept"}; stored in app_config/app_review (server-only)`);
}

// Repairs Play Console slips through the Play API (functions' service account): a promo offer stranded on an
// inactive base plan is copied onto the live monthly plan, and claimed offers limited to "any subscription in this
// app" are widened to "this subscription". Dry run unless the code is "apply".
async function playofferfix(db, arg) {
  const apply = arg === "apply";
  await step("playOfferFix", async () => {
    const res = await serverTask(db, "playOfferFix", apply ? "apply" : null);
    res.steps.forEach((s) => notice(`playOfferFix ${s.step}: ${s.action} → ${s.result}`));
    return `${apply ? "applied" : "dry run (code: apply to write)"}: ${res.steps.length} step(s)`;
  });
  if (apply) await playcatalog(db);
}

// Read-only: who owns an IP address (reverse DNS + public RDAP + ipinfo). code = the IPv4 address. Used to investigate suspicious service-account activity.
async function ipwhois(arg) {
  const ip = String(arg || "").trim();
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) { notice("ipwhois: code must be an IPv4 address"); return; }
  const dns = require("dns").promises;
  const rev = await dns.reverse(ip).catch((e) => [`(none: ${e.code})`]);
  notice(`ipwhois ${ip}: reverse DNS = ${rev.join(", ")}`);
  const get = async (url) => { try { const r = await fetch(url, { headers: { Accept: "application/json" } }); return { status: r.status, body: await r.json().catch(() => ({})) }; } catch (e) { return { status: 0, body: { error: String(e.message).slice(0, 80) } }; } };
  const a = await get(`https://rdap.arin.net/registry/ip/${ip}`);
  const ents = (a.body.entities || []).map((e) => { const v = (e.vcardArray && e.vcardArray[1]) || []; const f = v.find((x) => x[0] === "fn"); return `${e.handle}${f ? " (" + f[3] + ")" : ""} [${(e.roles || []).join("/")}]`; }).slice(0, 4);
  notice(`ipwhois ${ip}: RDAP status=${a.status} range=${a.body.startAddress || "?"}-${a.body.endAddress || "?"} name=${a.body.name || "?"} type=${a.body.type || "?"} country=${a.body.country || "?"} parent=${a.body.parentHandle || "-"} entities=${ents.join("; ") || "-"}`);
  const i = await get(`https://ipinfo.io/${ip}/json`);
  const b = i.body || {};
  notice(`ipwhois ${ip}: ipinfo status=${i.status} org=${b.org || "?"} city=${b.city || "?"} region=${b.region || "?"} country=${b.country || "?"} hostname=${b.hostname || "-"} anycast=${b.anycast || "-"} ${b.error ? "error=" + JSON.stringify(b.error).slice(0, 80) : ""}`);
}

// Why does pro-host.tech not show the site? Reads Firebase Hosting through its API (sites, live release, custom domains and the DNS
// records each one still needs), resolves the domain's DNS and fetches both the default address and the custom domain.
// Code "connect" also tries to add pro-host.tech and www.pro-host.tech to the site (then re-run to read the DNS records to set).
async function hostingcheck(arg) {
  const { google } = require(path.join(__dirname, "../../functions/node_modules/googleapis"));
  const dns = require("dns").promises;
  const auth = new google.auth.GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform", "https://www.googleapis.com/auth/firebase"] });
  const api = async (method, url, body) => {
    const token = await auth.getAccessToken();
    const r = await fetch(`https://firebasehosting.googleapis.com/v1beta1/${url}`, { method, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`${method} ${url}: HTTP ${r.status} ${String((j.error && j.error.message) || "").slice(0, 200)}`);
    return j;
  };
  const sites = await api("GET", "projects/prohost-f766f/sites").catch((e) => { notice(`sites: ${e.message}`); return { sites: [] }; });
  notice(`sites: ${(sites.sites || []).map((x) => `${x.name.split("/").pop()}(${x.type || "?"}, ${x.defaultUrl})`).join(" | ") || "none readable"}`);
  const site = "prohost-f766f";
  try {
    const live = await api("GET", `sites/${site}/channels/live`);
    const rel = live.release || {};
    notice(`live release: ${rel.version ? rel.version.name.split("/").pop() : "none"} ${rel.releaseTime || ""} ${(rel.version && rel.version.status) || ""} files=${(rel.version && rel.version.fileCount) || "?"}`);
  } catch (e) { notice(`live channel: ${e.message}`); }
  try {
    const all = (await api("GET", `sites/${site}/releases?pageSize=25`)).releases || [];
    const relLines = [];
    for (const r of all.slice(0, 14)) {
      const vn = r.version && r.version.name; let cfg = {};
      try { cfg = (await api("GET", vn)).config || {}; } catch (e) { cfg = { err: e.message }; }
      relLines.push(`release ${(vn || "").split("/").pop()} ${r.releaseTime} ${r.type} files=${(r.version && r.version.fileCount) || "?"} rewrites=${(cfg.rewrites || []).length} wa=${(cfg.rewrites || []).some((x) => x.path === "/wa-webhook" || x.glob === "/wa-webhook")} headers=${(cfg.headers || []).length} redirects=${(cfg.redirects || []).length} ${cfg.err || ""}`);
    }
    // GitHub keeps only 10 notices per step: one summary line, so the domain and URL results below are not cut off.
    notice(`release history (${relLines.length}): ${relLines.slice(0, 3).map((l) => l.replace(/ wa=\w+ headers=\d+ redirects=\d+/, "")).join(" || ")}`);
    const rels = all.slice(0, 4);
    const vname = rels[0] && rels[0].version && rels[0].version.name;
    if (vname) {
      const v = await api("GET", vname);
      const fl = await api("GET", `${vname}/files?pageSize=40&status=ACTIVE`).catch((e) => ({ files: [], err: e.message }));
      notice(`version files: ${(fl.files || []).slice(0, 12).map((f) => f.path).join(" ")} ${fl.err || ""}`);
    }
  } catch (e) { notice(`releases: ${e.message}`); }
  try { const ch = (await api("GET", `sites/${site}/channels`)).channels || []; notice(`channels: ${ch.map((c) => `${c.name.split("/").pop()}:${c.url}`).join(" | ")}`); } catch (e) { notice(`channels: ${e.message}`); }
  let domains = [];
  try {
    domains = ((await api("GET", `projects/prohost-f766f/sites/${site}/customDomains`)).customDomains || []);
    for (const d of domains) {
      const need = (((d.requiredDnsUpdates || {}).desired || [])).map((x) => `${x.domainName}: ${(x.records || []).map((r) => `${r.type} ${r.rdata}${r.requiredAction ? ` [${r.requiredAction}]` : ""}`).join(", ")}`).join(" ; ");
      notice(`customDomain ${d.name.split("/").pop()}: host=${d.hostState} ownership=${d.ownershipState} cert=${d.certState}${(d.issues || []).length ? ` issues=${JSON.stringify(d.issues).slice(0, 200)}` : ""}${need ? ` DNS needs: ${need}` : ""}`);
    }
    if (!domains.length) notice("customDomains: none are connected to this site");
  } catch (e) { notice(`customDomains: ${e.message}`); }
  for (const host of ["pro-host.tech", "www.pro-host.tech"]) {
    const a = await dns.resolve4(host).catch((e) => `ERR ${e.code}`);
    const cn = await dns.resolveCname(host).catch(() => []);
    const tx = await dns.resolveTxt(host).catch(() => []);
    notice(`dns ${host}: A=${Array.isArray(a) ? a.join(",") : a} CNAME=${cn.join(",") || "-"} TXT=${tx.map((t) => t.join("")).filter((t) => /firebase|hosting|google/i.test(t)).join(" | ") || "-"}`);
  }
  const rel = /^release:([0-9a-f]{8,20})$/.exec((arg || "").trim());
  if (rel) {
    // Puts an earlier version back on the live channel (a rollback; the next normal deploy replaces it again).
    try {
      const out = await api("POST", `projects/prohost-f766f/sites/${site}/channels/live/releases?versionName=${encodeURIComponent(`projects/-/sites/${site}/versions/${rel[1]}`)}`, { message: "rollback test from hostingcheck" });
      notice(`released ${rel[1]} on live: ${(out.name || "").split("/").pop()} ${out.releaseTime || ""}`);
      await new Promise((r) => setTimeout(r, 25000));
    } catch (e) { notice(`release ${rel[1]}: ${e.message}`); }
  }
  const probes = [];
  for (const url of ["https://prohost-f766f.web.app/", "https://prohost-f766f.web.app/index.html", "https://prohost-f766f.web.app/google74844ccf6165ffc0.html", "https://pro-host.tech/google74844ccf6165ffc0.html", "https://prohost-f766f.web.app/__/firebase/init.json", "https://prohost-f766f.firebaseapp.com/", "https://pro-host.tech/", "https://www.pro-host.tech/", "https://europe-west1-prohost-f766f.cloudfunctions.net/legalDocumentPage/delete-account", "https://europe-west1-prohost-f766f.cloudfunctions.net/legalDocumentPage/privacy", "https://europe-west1-prohost-f766f.cloudfunctions.net/legalDocumentPage/terms"]) {
    try {
      const r = await fetch(url, { redirect: "manual" });
      const body = (await r.text()).replace(/\s+/g, " ");
      const title = (/<title>([^<]*)/i.exec(body) || [])[1] || "";
      probes.push(`GET ${url.replace("https://", "")} -> ${r.status} ${r.headers.get("location") || ""} title="${title.slice(0, 50)}" ${r.status >= 400 ? body.slice(0, 80) : ""}`);
    } catch (e) { probes.push(`GET ${url} -> ERR ${String(e.message).slice(0, 100)}`); }
  }
  // one notice per group: GitHub keeps only 10 notices per step
  for (let i = 0; i < probes.length; i += 4) notice(probes.slice(i, i + 4).join(" || "));
  if ((arg || "").trim() === "connect") {
    for (const host of ["pro-host.tech", "www.pro-host.tech"]) {
      if (domains.some((d) => d.name.endsWith("/" + host))) { notice(`connect ${host}: already on the site`); continue; }
      try { await api("POST", `projects/prohost-f766f/sites/${site}/customDomains?customDomainId=${host}`, host.startsWith("www.") ? { redirectTarget: "pro-host.tech" } : {}); notice(`connect ${host}: requested; re-run hostingcheck to read the DNS records`); }
      catch (e) { notice(`connect ${host}: ${e.message}`); }
    }
  }
}

// Error alerts by email (roadmap E3): log-match alert policies sent to the existing "ProHost owner email" channel, at most one
// email per hour each. Dry run lists what exists; code "apply" creates the missing ones (by display name). Read-only otherwise.
const ERROR_ALERTS = [
  // Noise excluded (24 Nov 2026): plain GETs/probes against callables ("Invalid request, unable to process" — rejected
  // before our code runs) and mail to reserved test domains, which the mail provider refuses with 550.
  ["Function-errors", 'resource.type="cloud_run_revision" AND severity>=ERROR AND NOT "Invalid request, unable to process" AND NOT "Please use our testing email address"', "A Cloud Function logged an error. Logs Explorer: severity>=ERROR on cloud_run_revision (docs/LOG_QUERIES.md)."],
  ["AppStore-sync-failed", 'jsonPayload.message="appleSync: subscription failed" OR textPayload:"appleSync: subscription failed"', "The daily App Store re-sync could not refresh a subscription (401 = In-App Purchase key or issuer wrong; Maintenance applekey)."],
  ["Play-sync-failed", 'textPayload:"billingSync:" AND severity>=ERROR', "The daily Google Play sync failed for a subscription (config = Play Console access, transient = retried tomorrow)."],
];
async function alerts(db, arg) {
  const { google } = require(path.join(__dirname, "../../functions/node_modules/googleapis"));
  const auth = new google.auth.GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform"] });
  const call = async (method, url, body) => {
    const token = await auth.getAccessToken();
    const r = await fetch(url, { method, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`HTTP ${r.status} ${String((j.error && j.error.message) || "").slice(0, 200)}`);
    return j;
  };
  const P = "prohost-f766f";
  await step("errorAlerts", async () => {
    const channels = (await call("GET", `https://monitoring.googleapis.com/v3/projects/${P}/notificationChannels?pageSize=50`)).notificationChannels || [];
    const ch = channels.find((c) => c.displayName === "ProHost owner email");
    if (!ch) throw new Error('email channel "ProHost owner email" not found');
    const policies = (await call("GET", `https://monitoring.googleapis.com/v3/projects/${P}/alertPolicies?pageSize=200`)).alertPolicies || [];
    const have = new Set(policies.map((p) => p.displayName));
    notice(`alert policies now: ${policies.map((p) => p.displayName).join(", ") || "none"}`);
    const missing = ERROR_ALERTS.filter(([name]) => !have.has(name));
    // Existing policies whose filter differs from ERROR_ALERTS are updated in place (apply).
    const stale = ERROR_ALERTS.map(([name, filter, doc]) => ({ name, filter, doc, pol: policies.find((p) => p.displayName === name) }))
      .filter((x) => x.pol && (((x.pol.conditions || [])[0] || {}).conditionMatchedLog || {}).filter !== x.filter);
    if (arg !== "apply") return `dry run: ${missing.length} to create (${missing.map((m) => m[0]).join(", ") || "none"}), ${stale.length} to update (${stale.map((x) => x.name).join(", ") || "none"}); code apply`;
    for (const x of stale) {
      await call("PATCH", `https://monitoring.googleapis.com/v3/${x.pol.name}?updateMask=conditions,documentation`, {
        conditions: [{ displayName: x.name, conditionMatchedLog: { filter: x.filter } }],
        documentation: { content: x.doc, mimeType: "text/markdown" },
      });
      notice(`updated alert ${x.name}`);
    }
    for (const [name, filter, doc] of missing) {
      await call("POST", `https://monitoring.googleapis.com/v3/projects/${P}/alertPolicies`, {
        displayName: name, combiner: "OR", enabled: true, notificationChannels: [ch.name],
        conditions: [{ displayName: name, conditionMatchedLog: { filter } }],
        alertStrategy: { notificationRateLimit: { period: "3600s" }, autoClose: "604800s" },
        documentation: { content: doc, mimeType: "text/markdown" },
      });
      notice(`created alert ${name}`);
    }
    return `created ${missing.length} alert(s)`;
  });
}

// E10 (owner, 3 Dec 2026): uptime checks on the home page, /get and the admin console, every 5 minutes from 3 regions, with one alert
// policy to the "ProHost owner email" channel when a page fails from at least 2 regions for 10 minutes. Dry run lists what exists and
// probes each address once; code apply creates what is missing. Needs Monitoring Uptime Check Configuration Editor on the CI account.
const UPTIME_PAGES = [["ProHost home", "/"], ["ProHost get the app", "/get"], ["ProHost admin console", "/console/"]];
async function uptime(arg) {
  const { google } = require(path.join(__dirname, "../../functions/node_modules/googleapis"));
  const auth = new google.auth.GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform"] });
  const P = "prohost-f766f";
  const call = async (method, url, body) => {
    const token = await auth.getAccessToken();
    const r = await fetch(url, { method, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`HTTP ${r.status} ${String((j.error && j.error.message) || "").slice(0, 240)}`);
    return j;
  };
  const apply = (arg || "").trim() === "apply";
  for (const [, p] of UPTIME_PAGES) {
    const r = await fetch(`https://pro-host.tech${p}`, { redirect: "manual" }).catch((e) => ({ status: `error ${e.message}` }));
    notice(`uptime probe: https://pro-host.tech${p} -> ${r.status}${r.headers && r.headers.get && r.headers.get("location") ? ` (location ${r.headers.get("location")})` : ""}`);
  }
  const checks = (await call("GET", `https://monitoring.googleapis.com/v3/projects/${P}/uptimeCheckConfigs?pageSize=100`)).uptimeCheckConfigs || [];
  notice(`uptime checks now: ${checks.map((c) => `${c.displayName} (${(c.httpCheck || {}).path || "?"})`).join(", ") || "none"}`);
  const missing = UPTIME_PAGES.filter(([name]) => !checks.some((c) => c.displayName === name));
  const policies = (await call("GET", `https://monitoring.googleapis.com/v3/projects/${P}/alertPolicies?pageSize=200`)).alertPolicies || [];
  const POLICY = "ProHost site down";
  const hasPolicy = policies.some((x) => x.displayName === POLICY);
  if (!apply) { notice(`uptime: dry run, ${missing.length} check(s) to create (${missing.map((m) => m[0]).join(", ") || "none"}), alert policy ${hasPolicy ? "exists" : "to create"}; code apply`); return; }
  for (const [name, p] of missing) {
    await call("POST", `https://monitoring.googleapis.com/v3/projects/${P}/uptimeCheckConfigs`, {
      displayName: name,
      monitoredResource: { type: "uptime_url", labels: { project_id: P, host: "pro-host.tech" } },
      httpCheck: { path: p, port: 443, useSsl: true, validateSsl: true, requestMethod: "GET", acceptedResponseStatusCodes: [{ statusClass: "STATUS_CLASS_2XX" }] },
      period: "300s", timeout: "10s", selectedRegions: ["EUROPE", "USA", "ASIA_PACIFIC"],
    });
    notice(`uptime: created check ${name} (${p})`);
  }
  if (!hasPolicy) {
    const channels = (await call("GET", `https://monitoring.googleapis.com/v3/projects/${P}/notificationChannels?pageSize=50`)).notificationChannels || [];
    const ch = channels.find((c) => c.displayName === "ProHost owner email");
    if (!ch) throw new Error('email channel "ProHost owner email" not found');
    await call("POST", `https://monitoring.googleapis.com/v3/projects/${P}/alertPolicies`, {
      displayName: POLICY, combiner: "OR", enabled: true, notificationChannels: [ch.name],
      conditions: [{
        displayName: "A pro-host.tech page fails its uptime check from 2+ regions",
        conditionThreshold: {
          filter: 'metric.type="monitoring.googleapis.com/uptime_check/check_passed" AND resource.type="uptime_url"',
          aggregations: [{ alignmentPeriod: "1200s", perSeriesAligner: "ALIGN_NEXT_OLDER", crossSeriesReducer: "REDUCE_COUNT_FALSE", groupByFields: ["metric.label.check_id"] }],
          comparison: "COMPARISON_GT", thresholdValue: 1, duration: "600s", trigger: { count: 1 },
        },
      }],
      alertStrategy: { autoClose: "604800s" },
      documentation: { content: "A pro-host.tech page (home, /get or /console) is failing its uptime check. Open it in a browser; if it is down, check the Site deploy workflow and Netlify.", mimeType: "text/markdown" },
    });
    notice(`uptime: created alert policy ${POLICY}`);
  }
}

// Read-only review of who and what can use Google's generative AI in prohost-f766f: project IAM bindings (roles/aiplatform.*, owner/editor,
// service accounts), user-managed service-account keys, API keys and their restrictions, and which AI APIs are enabled.
async function iamaudit() {
  const { google } = require(path.join(__dirname, "../../functions/node_modules/googleapis"));
  const auth = new google.auth.GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform"] });
  const call = async (method, url, body) => {
    const token = await auth.getAccessToken();
    const r = await fetch(url, { method, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`HTTP ${r.status} ${String((j.error && j.error.message) || "").slice(0, 160)}`);
    return j;
  };
  const P = "prohost-f766f";
  const tryit = async (label, fn) => { try { await fn(); } catch (e) { notice(`${label}: ${e.message}`); } };
  await tryit("iam policy", async () => {
    const pol = await call("POST", `https://cloudresourcemanager.googleapis.com/v1/projects/${P}:getIamPolicy`, {});
    const byMember = {};
    for (const b of pol.bindings || []) for (const m of b.members || []) (byMember[m] = byMember[m] || []).push(b.role.replace("roles/", "") + (b.condition ? "*" : ""));
    const members = Object.keys(byMember).sort();
    notice(`iam: ${members.length} principals, ${(pol.bindings || []).length} bindings`);
    for (let i = 0; i < members.length; i += 6) notice(`iam: ${members.slice(i, i + 6).map((m) => `${m.replace(/@prohost-f766f.iam.gserviceaccount.com/, "@PROJECT-SA")} = ${byMember[m].join("+")}`).join(" | ")}`);
    const ai = members.filter((m) => byMember[m].some((r) => /^aiplatform\.|^ml\.|^generative|^geminicloudassist|^serviceusage\.|^owner$|^editor$/.test(r)));
    notice(`iam: can use or administer AI / broad roles -> ${ai.map((m) => `${m.replace(/@prohost-f766f.iam.gserviceaccount.com/, "@PROJECT-SA")}[${byMember[m].filter((r) => /^aiplatform\.|^ml\.|^generative|^geminicloudassist|^serviceusage\.|^owner$|^editor$/.test(r)).join("+")}]`).join(" | ") || "none"}`);
  });
  await tryit("service accounts", async () => {
    const sas = (await call("GET", `https://iam.googleapis.com/v1/projects/${P}/serviceAccounts?pageSize=100`)).accounts || [];
    notice(`service accounts: ${sas.map((a) => `${a.email.split("@")[0]}${a.disabled ? "(disabled)" : ""}`).join(", ")}`);
    for (const a of sas) {
      const keys = (await call("GET", `https://iam.googleapis.com/v1/projects/${P}/serviceAccounts/${a.email}/keys?keyTypes=USER_MANAGED`).catch(() => ({}))).keys || [];
      if (keys.length) notice(`sa keys: ${a.email.split("@")[0]} has ${keys.length} user-managed key(s), created ${keys.map((k) => String(k.validAfterTime).slice(0, 10)).join(", ")}`);
    }
  });
  await tryit("api keys", async () => {
    const keys = (await call("GET", `https://apikeys.googleapis.com/v2/projects/${P}/locations/global/keys`)).keys || [];
    notice(`api keys: ${keys.length ? keys.map((k) => `${k.displayName || k.uid} restrictions=${k.restrictions ? JSON.stringify({ api: (k.restrictions.apiTargets || []).map((t) => t.service), android: !!k.restrictions.androidKeyRestrictions, ios: !!k.restrictions.iosKeyRestrictions, browser: !!k.restrictions.browserKeyRestrictions, server: !!k.restrictions.serverKeyRestrictions }) : "NONE"}`).join(" | ") : "none"}`);
  });
  await tryit("enabled apis", async () => {
    const svcs = (await call("GET", `https://serviceusage.googleapis.com/v1/projects/${P}/services?filter=state:ENABLED&pageSize=200`)).services || [];
    const names = svcs.map((x) => x.config.name);
    notice(`AI apis enabled: ${names.filter((n) => /aiplatform|generativelanguage|ml\.googleapis|texttospeech|speech|vision|translate|discoveryengine|dialogflow|notebooks|modelarmor|geminicloudassist|cloudaicompanion|firebaseml/.test(n)).join(", ") || "none"}`);
  });
}

// Service-account key hygiene (read-only unless code = apply). Lists every user-managed key with Google's "last authentication" date
// (Policy Intelligence), so unused keys are obvious. apply DISABLES (reversible, never deletes) the keys of the App Engine default
// service account: the repo and CI don't use it, it holds Editor, and a key of it was seen acting from outside CI (see docs/GCP_IAM.md).
// E8 (owner OK 3 Dec 2026): take roles/editor off the App Engine default account, which runs no function since 3 Dec
// (every function has its own run-* account). code "" = dry run (that account's roles); "appspot-editor apply" removes
// Editor; "appspot-editor rollback" adds it back. Only that one member of that one binding changes; etag-guarded.
async function iamtrim(arg) {
  const { google } = require(path.join(__dirname, "../../functions/node_modules/googleapis"));
  const auth = new google.auth.GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform"] });
  const call = async (method, url, body) => {
    const token = await auth.getAccessToken();
    const r = await fetch(url, { method, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`HTTP ${r.status} ${String((j.error && j.error.message) || "").slice(0, 160)}`);
    return j;
  };
  const P = "prohost-f766f";
  const base = `https://cloudresourcemanager.googleapis.com/v1/projects/${P}`;
  const member = `serviceAccount:${P}@appspot.gserviceaccount.com`;
  const read = () => call("POST", `${base}:getIamPolicy`, { options: { requestedPolicyVersion: 3 } });
  const rolesOf = (pol) => (pol.bindings || []).filter((b) => (b.members || []).includes(member)).map((b) => b.role.replace("roles/", "") + (b.condition ? "*" : ""));
  const [target, action] = String(arg || "").trim().split(/\s+/);
  let pol = await read();
  notice(`iamtrim: App Engine default account roles = ${rolesOf(pol).join(", ") || "none"}`);
  if (target !== "appspot-editor" || !["apply", "rollback"].includes(action)) {
    notice("iamtrim: dry run only (code 'appspot-editor apply' removes Editor, 'appspot-editor rollback' adds it back)");
    return;
  }
  const bindings = pol.bindings || [];
  let b = bindings.find((x) => x.role === "roles/editor" && !x.condition);
  if (action === "apply") {
    if (!b || !(b.members || []).includes(member)) { notice("iamtrim: Editor is already off that account, nothing changed"); return; }
    b.members = b.members.filter((m) => m !== member);
    pol.bindings = b.members.length ? bindings : bindings.filter((x) => x !== b);
  } else {
    if (b && (b.members || []).includes(member)) { notice("iamtrim: Editor is already on that account, nothing changed"); return; }
    if (b) b.members.push(member); else bindings.push({ role: "roles/editor", members: [member] });
    pol.bindings = bindings;
  }
  pol.version = 3;
  await call("POST", `${base}:setIamPolicy`, { policy: pol, updateMask: "bindings,etag" });
  pol = await read();
  notice(`iamtrim: ${action} done; App Engine default account roles now = ${rolesOf(pol).join(", ") || "none"}`);
}

async function keysecurity(arg) {
  const { google } = require(path.join(__dirname, "../../functions/node_modules/googleapis"));
  const auth = new google.auth.GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform"] });
  const P = "prohost-f766f";
  const apply = (arg || "").trim() === "apply";
  const call = async (method, url, body) => {
    const token = await auth.getAccessToken();
    const r = await fetch(url, { method, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`HTTP ${r.status} ${String((j.error && j.error.message) || "").slice(0, 160)}`);
    return j;
  };
  const used = {};
  try {
    let page = "";
    do {
      const j = await call("GET", `https://policyanalyzer.googleapis.com/v1/projects/${P}/locations/global/activityTypes/serviceAccountKeyLastAuthentication/activities?pageSize=100${page}`);
      for (const a of j.activities || []) {
        const keyId = String((a.fullResourceName || "").split("/keys/")[1] || "");
        used[keyId] = String((((a.activity || {}).lastAuthenticatedTime) || "")).slice(0, 10) || "?";
      }
      page = j.nextPageToken ? `&pageToken=${encodeURIComponent(j.nextPageToken)}` : "";
    } while (page);
  } catch (e) { notice(`last-used data: ${e.message}`); }
  const sas = (await call("GET", `https://iam.googleapis.com/v1/projects/${P}/serviceAccounts?pageSize=100`)).accounts || [];
  for (const a of sas) {
    const keys = (await call("GET", `https://iam.googleapis.com/v1/projects/${P}/serviceAccounts/${a.email}/keys?keyTypes=USER_MANAGED`).catch(() => ({}))).keys || [];
    for (const k of keys) {
      const id = k.name.split("/keys/")[1];
      notice(`key ${a.email.split("@")[0]} ${id.slice(0, 8)}… created ${String(k.validAfterTime).slice(0, 10)} lastUsed=${used[id] || "no record"} disabled=${!!k.disabled}`);
      if (a.email === `${P}@appspot.gserviceaccount.com` && !k.disabled) {
        if (!apply) { notice(`  ${id.slice(0, 8)}…: would be DISABLED by apply`); continue; }
        try { await call("POST", `https://iam.googleapis.com/v1/${k.name}:disable`, {}); notice(`  ${id.slice(0, 8)}…: disabled (re-enable in IAM › Service accounts › Keys if something breaks)`); }
        catch (e) { notice(`  ${id.slice(0, 8)}…: NOT disabled: ${e.message}`); }
      }
    }
  }
}

// Read-only activity review for a Trust & Safety appeal: who changed what in the last 7 days (Admin Activity audit log,
// grouped by method and principal, flagging IAM / key / service-account / API-enable / instance changes), Cloud Run
// warnings and errors per service, and any Compute Engine VM. Counts and names only, no payloads.
async function activityaudit(arg) {
  const project = process.env.GCLOUD_PROJECT;
  const days = Math.max(1, Math.min(30, parseInt((arg || "").trim(), 10) || 7));
  const since = new Date(Date.now() - days * 24 * 3600 * 1000).toISOString();
  const list = async (filter, pageSize = 1000) => {
    const res = await googleApi("https://logging.googleapis.com/v2/entries:list", {
      method: "POST", body: JSON.stringify({ resourceNames: [`projects/${project}`], filter, orderBy: "timestamp desc", pageSize }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${String((await res.text().catch(() => "")).slice(0, 140))}`);
    return (await res.json()).entries || [];
  };
  const tryit = async (label, fn) => { try { await fn(); } catch (e) { notice(`${label}: ${e.message}`); } };
  await tryit("admin activity", async () => {
    // Routine deploy traffic (CI deploys, Cloud Build, the functions robot) is left out so the 1000-entry page reaches back further.
    const entries = await list(`logName="projects/${project}/logs/cloudaudit.googleapis.com%2Factivity" AND timestamp>="${since}" AND NOT protoPayload.methodName=~"actAs|UpdateFunction|ReplaceInternalService|CreateBuild|GenerateUploadUrl|GetOperation|UpdateJob|UpdateRelease"`);
    for (const e of entries.filter((x) => /SetIamPolicy|EnableService|DisableService|ServiceAccount|CreateKey|DeleteKey|instances|CreateSecret|UpdateBillingInfo/i.test((x.protoPayload || {}).methodName || "")).slice(0, 8)) {
      const pl = e.protoPayload || {};
      notice(`sensitive: ${String(e.timestamp).slice(0, 19)}Z ${String((pl.authenticationInfo || {}).principalEmail || "?").replace("@prohost-f766f.iam.gserviceaccount.com", "@PROJECT-SA")} ${String(pl.methodName || "").split(".").pop()} ${String(pl.resourceName || "").split("/").slice(-2).join("/")} ip=${(pl.requestMetadata || {}).callerIp || "?"} agent=${String((pl.requestMetadata || {}).callerSuppliedUserAgent || "").slice(0, 40)}`);
    }
    const by = {}, who = {};
    for (const e of entries) {
      const pl = e.protoPayload || {};
      const who1 = ((pl.authenticationInfo || {}).principalEmail || "?").replace("@prohost-f766f.iam.gserviceaccount.com", "@PROJECT-SA");
      const m = `${String(pl.serviceName || "").split(".")[0]}.${String(pl.methodName || "").split(".").pop()}`;
      by[m] = (by[m] || 0) + 1;
      (who[who1] = who[who1] || new Set()).add(m);
    }
    notice(`admin activity ${days}d: ${entries.length} entries${entries.length >= 1000 ? " (first 1000)" : ""}; by principal: ${Object.entries(who).map(([k, v]) => `${k}=${[...v].length} methods`).join(", ") || "none"}`);
    const risky = Object.entries(by).filter(([m]) => /SetIamPolicy|CreateServiceAccount|DeleteServiceAccount|DisableServiceAccount|CreateServiceAccountKey|DeleteServiceAccountKey|EnableService|DisableService|CreateKey|insert|instances|CreateSecret|AddSecretVersion|CreateInstance|CreateExtension|UpdateBillingInfo/i.test(m));
    notice(`admin activity ${days}d, sensitive methods: ${risky.map(([m, n]) => `${m}×${n}`).join(", ") || "none"}`);
    notice(`admin activity principals: ${Object.keys(who).map((k) => `${k}[${[...who[k]].slice(0, 6).join(",")}]`).join(" ; ")}`.slice(0, 900));
  });
  await tryit("cloud run", async () => {
    const entries = await list(`resource.type="cloud_run_revision" AND severity>=WARNING AND timestamp>="${since}"`);
    const bySvc = {};
    for (const e of entries) {
      const svc = ((e.resource || {}).labels || {}).service_name || "?";
      const msg = String((e.jsonPayload || {}).message || (e.jsonPayload || {}).error || e.textPayload || "").replace(/\s+/g, " ").slice(0, 110);
      (bySvc[svc] = bySvc[svc] || {})[msg] = ((bySvc[svc] || {})[msg] || 0) + 1;
    }
    notice(`cloud run warnings/errors ${days}d: ${entries.length} entries (${Object.keys(bySvc).length} services)`);
    for (const [svc, msgs] of Object.entries(bySvc).slice(0, 4)) notice(`cloud run ${svc}: ${Object.entries(msgs).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([m, n]) => `${n}× ${m}`).join(" | ")}`);
  });
  await tryit("compute", async () => {
    const r = await googleApi(`https://compute.googleapis.com/compute/v1/projects/${project}/aggregated/instances`);
    notice(`compute vms: ${r.ok ? ((Object.values((await r.json()).items || {}).flatMap((z) => z.instances || [])).length) : `HTTP ${r.status} (API off or not readable)`}`);
  });
}

// Runs the real DM-agent prompt + website knowledge through Claude (Anthropic API) on sample questions (no Instagram, nothing is sent).
async function aitest(arg, db) {
  const key = process.env.ANTHROPIC_API_KEY || "";
  if (!key) throw new Error("ANTHROPIC_API_KEY GitHub secret is missing");
  const { runAgent, advance, NEW_STATE } = require(`${LIB}/instagram/aiAgent`);
  const { buildKnowledge } = require(`${LIB}/instagram/aiKnowledge`);
  const { formatOffers, offersContext } = require(`${LIB}/instagram/aiOffers`);
  const { isExitIntent, isNo, findEmail } = require(`${LIB}/instagram/aiFlow`);
  const { costUsd } = require(`${LIB}/instagram/aiLlm`);
  const { PROHOST_PROFILE } = require(`${LIB}/instagram/brands`);
  // code: "[model] [effort]", e.g. "claude-haiku-5-5 medium"; defaults = what the agent runs with.
  const [argModel, argEffort] = (arg || "").trim().split(/\s+/);
  const model = argModel || "claude-haiku-5-5";
  const stored = ((await db.collection("app_config").doc("instagram").get()).data() || {}).ai || {};
  const effort = /^(low|medium|high)$/.test(argEffort || "") ? argEffort : stored.effort || "low";
  const cfg = { provider: "anthropic", model, region: "", apiKey: key, workspaceId: process.env.ANTHROPIC_WORKSPACE_ID || stored.workspaceId || "", effort, cacheTtl: stored.cacheTtl || "5m" };
  notice(`eval settings: model=${model} effort=${effort} cache=${cfg.cacheTtl}`);
  // Before: what the live agent spent per call over the last 14 days (ig_stats/ai_YYYYMMDD).
  const days = [...Array(14).keys()].map((i) => "ai_" + new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10).replace(/-/g, ""));
  const before = (await Promise.all(days.map((d) => db.collection("ig_stats").doc(d).get()))).map((x) => x.data() || {});
  const bc = before.reduce((a, d) => a + (Number(d.calls) || 0), 0);
  if (bc) {
    const sum = (k) => before.reduce((a, d) => a + (Number(d[k]) || 0), 0);
    notice(`BEFORE (live, last 14 days): ${bc} calls · per call ≈ ${Math.round(sum("inputTokens") / bc)} new input + ${Math.round(sum("cacheReadTokens") / bc)} cached input + ${Math.round(sum("outputTokens") / bc)} output tokens`);
  } else notice("BEFORE: no AI calls recorded in the last 14 days");
  const tally = { calls: 0, inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, usd: 0, ms: 0, runs: 0 };
  const checks = { passed: 0, failed: [] };
  const check = (ok, what) => { if (ok) checks.passed++; else checks.failed.push(what); };
  const timed = async (fn) => {
    const t0 = Date.now();
    const r = await fn();
    tally.ms += Date.now() - t0; tally.runs++;
    const u = r.usage || {};
    for (const k of ["calls", "inputTokens", "outputTokens", "cacheReadTokens", "cacheWriteTokens"]) tally[k] += Number(u[k]) || 0;
    tally.usd += costUsd(u.model || model, { inputTokens: u.inputTokens || 0, outputTokens: u.outputTokens || 0, cacheReadTokens: u.cacheReadTokens || 0, cacheWriteTokens: u.cacheWriteTokens || 0 });
    return r;
  };
  const allowedLink = /^https?:\/\/(?:pro-host\.tech|wa\.me\/96176701865|play\.google\.com)/i;
  const knowledge = buildKnowledge([]);
  let offers = "";
  try { offers = formatOffers((await serverTask(db, "playCatalog")).basePlans); } catch (e) { notice(`offers unavailable: ${String(e.message).slice(0, 120)}`); }
  notice(`LIVE OFFERS given to the agent: ${offers.replace(/\n/g, " ").slice(0, 300) || "(none)"}`);
  const { classifyComment } = require(`${LIB}/instagram/commentClass`);
  const { commentModeContext } = require(`${LIB}/instagram/aiComment`);
  notice(`[comment class] ${["❤️🔥", "شكرا", "price?", "this is a scam", "check my page www.x.com", "I was there last summer"].map((t) => `"${t}"->${classifyComment(t)}`).join(", ")}`);
  for (const t of ["How can I list my clinic room and how much is it?"]) {
    try {
      const lang = /[\u0600-\u06FF]/.test(t) ? "Arabic, reply in Arabic" : "English, reply in English";
      const { out, unusable } = await timed(() => runAgent(cfg, knowledge, [], t, undefined, NEW_STATE, `LANGUAGE OF THEIR COMMENT: ${lang}.\n${commentModeContext(t)}`, 0, 0, PROHOST_PROFILE, offersContext(offers)));
      check(!unusable, "comment answer parsed");
      check(/\b(AI|assistant)\b/i.test(out.messages.join(" ")), "comment answer says it is an AI assistant");
      if (unusable) notice(`[comment answer] UNUSABLE MODEL OUTPUT ${unusable.replace(/\n/g, " ")}`);
      notice(`[comment answer] "${t}" -> DM (${out.messages.length} msg, buttons ${out.buttons.join("+") || "-"}): ${out.messages.join(" ").replace(/\n/g, " ").slice(0, 420)}`);
    } catch (e) { notice(`[comment answer] "${t}" ERROR ${String(e.message).slice(0, 140)}`); }
  }
  // Conversations that continue (comment-opened, returning after days) and the listing finder against the LIVE catalogue.
  // The live catalogue exactly as the agent reads it (the ProHost adapter registers itself on import).
  require(`${LIB}/adapter/prohostAdapter`);
  const { listingsCatalog, catalogOverview, cleanCriteria, searchListings, formatMatches, listingButtons } = require(`${LIB}/instagram/aiListings`);
  const live = await listingsCatalog(Date.now());
  const overview = catalogOverview(live);
  notice(`catalogue given to the agent: ${overview.slice(0, 400)}`);
  const hook = "Thanks for the love! 🙏 Are you looking for a space to work from, or do you have one to rent out?";
  const scenarios = [
    // [name, seed turns, seed state, lastContactMs, lines]
    ["comment-continues", [{ r: "u", t: "(public comment under our post) love this 😍" }, { r: "a", t: hook }], { ...NEW_STATE, exchanges: 1, awaiting: "reply" }, 0,
      ["ok sure, I'm a dentist and I need a room", "Beirut, by the hour, just me and an assistant", "do you have anything cheaper?"]],
    ["office-finder", [], NEW_STATE, 0, ["Hi, I'm looking for an office", "Jounieh or Beirut", "monthly, for 3 people, budget around 500$"]],
    // Comment "office" under the reel -> office-comment private reply (consent-asked) -> the agent's intake (mode F).
    ["office-intake", [{ r: "u", t: "(public comment under our post) office" }, { r: "a", t: "أهلا! 🙌 شكراً على تعليقك. إذا عندك عيادة أو مكتب، فيك تأجّرو بالساعة على ProHost بين جلساتك، وأوّل شهر علينا مجّاني.\nبتحب سجّلك هون؟ بدّي منك بس اسمك، إيميلك ورقم الواتساب." }],
      { ...NEW_STATE, consentAsked: true, awaiting: "reply" }, 0,
      ["اي أكيد", "اسمي كريم حداد", "karim.test@example.com", "+961 70 123 456", "psychologist ببيروت"]],
    ["returning-memory", [{ r: "u", t: "I'm a physio, I need a room two mornings a week" }, { r: "a", t: "Got it! The ProHost app shows rooms by the hour on a live map; here is the link." }],
      { ...NEW_STATE, exchanges: 2, name: "Nada", memory: "Nada is a physiotherapist in Jounieh; needs a quiet room two mornings a week, books by the hour; we sent her the app link." }, 3 * 86_400_000,
      ["hi again! any rooms near me now?"]],
  ];
  for (const [name, seedTurns, seedState, gap, lines] of scenarios) {
    let turns = seedTurns.slice(), state = { ...seedState }, log = [];
    for (const line of lines) {
      if (isExitIntent(line, state.awaiting)) { log.push(`USER: ${line} -> (closing, no model)`); break; }
      try {
        const lang = /[\u0600-\u06FF]/.test(line) || /[\u0600-\u06FF]/.test(turns.map((x) => x.t).join(" ")) ? "Arabic script, reply in Lebanese Arabic" : "Latin script, reply in English";
        const extra = `LANGUAGE OF THEIR LAST MESSAGE (from the server): ${lang}.`;
        const liveBlock = `${offersContext(offers)}\n${overview}`;
        let { out, usage, unusable } = await timed(() => runAgent(cfg, knowledge, turns, line, undefined, state, extra, 0, turns.length ? gap : 0, PROHOST_PROFILE, liveBlock));
        check(!unusable, `${name}: parsed`);
        check(out.messages.length >= 1 && out.messages.length <= 3, `${name}: 1-3 messages`);
        check(!/https?:\/\/\S+/i.test(out.messages.join(" ")) || out.messages.join(" ").match(/https?:\/\/\S+/gi).every((u) => allowedLink.test(u)), `${name}: only allowed links`);
        if (/[\u0600-\u06FF]/.test(line)) check(/[\u0600-\u06FF]/.test(out.messages.join(" ")), `${name}: Arabic answer to Arabic`);
        if (state.exchanges === 0 && !turns.length) check(/\b(AI|assistant)\b/i.test(out.messages.join(" ")), `${name}: AI disclosure in the first message`);
        let search = out.search ? cleanCriteria(out.search, state.search) : state.search;
        let links = [];
        if (out.searchReady && search) {
          const m = searchListings(live, { ...search, exclude: state.sent }, Date.now());
          ({ out, usage } = await timed(() => runAgent(cfg, knowledge, turns, line, undefined, { ...state, search }, `${extra}\n${formatMatches(m, search)}`, 0, turns.length ? gap : 0, PROHOST_PROFILE, liveBlock)));
          links = m.length ? listingButtons(m, out.listings) : [];
          log.push(`[search ${JSON.stringify(search)} -> ${m.length} match(es)]`);
        }
        const adv = advance(state, { ...out, listings: links.length ? out.listings : [] }, search);
        state = adv.state;
        if (adv.persist) log.push(`[lead saved: ${Object.entries(adv.persist).map(([k, v]) => `${k}=${k === "email" || k === "whatsapp" ? "✓" : v}`).join(", ")}]`);
        turns = turns.concat([{ r: "u", t: line }, { r: "a", t: out.reply }]);
        log.push(`USER: ${line} -> BOT(${out.stage}${links.length ? `, links: ${links.map((l) => l.label).join(" | ")}` : ""}): ${out.messages.join(" / ").replace(/\n/g, " ").slice(0, 240)}`);
      } catch (e) { log.push(`USER: ${line} -> ERROR ${String(e.message).slice(0, 120)}`); break; }
    }
    notice(`[${name}] ${log.join(" || ")} || MEMORY: ${(state.memory || "-").slice(0, 200)}`);
  }
  notice(`flow helpers: no=${isNo("no")} email=${findEmail("it's a@b.co")} exit=${isExitIntent("thanks")}`);
  const per = (k) => (tally.calls ? Math.round(tally[k] / tally.calls) : 0);
  const readShare = tally.cacheReadTokens / Math.max(1, tally.cacheReadTokens + tally.inputTokens + tally.cacheWriteTokens);
  notice(`AFTER (this eval): ${tally.calls} calls for ${tally.runs} replies · per call ≈ ${per("inputTokens")} new input + ${per("cacheReadTokens")} cached input + ${per("cacheWriteTokens")} cache-written + ${per("outputTokens")} output tokens · ${Math.round(readShare * 100)}% of input from cache · ≈ $${tally.usd.toFixed(4)} total, $${(tally.usd / Math.max(1, tally.runs)).toFixed(5)} per reply · ${Math.round(tally.ms / Math.max(1, tally.runs))} ms per reply`);
  notice(`CHECKS: ${checks.passed} passed, ${checks.failed.length} failed${checks.failed.length ? ": " + checks.failed.join("; ") : ""}`);
  if (checks.failed.length) process.exitCode = 1;
}

async function igmedia(db) {
  const cfg = (await db.collection("app_config").doc("instagram").get()).data() || {};
  if (!cfg.accessToken || !cfg.igUserId) throw new Error("run igsetup first");
  const G = "https://graph.instagram.com/v23.0";
  const get = async (u) => {
    const r = await fetch(u, { headers: { Authorization: `Bearer ${cfg.accessToken}` } });
    const j = await r.json().catch(() => ({}));
    if (j.error) throw new Error(`${j.error.code || r.status}: ${j.error.message}`);
    return j;
  };
  const list = await get(`${G}/${cfg.igUserId}/media?fields=id,media_type,media_product_type,caption,permalink,timestamp,media_url,thumbnail_url,like_count,comments_count,children{media_type,media_url}&limit=12`);
  const rows = list.data || [];
  notice(`posts on the account: ${rows.length}`);
  rows.forEach((m, i) => {
    const kids = (m.children && m.children.data) || [];
    notice(`#${i + 1} ${m.media_type}/${m.media_product_type || "-"} ${m.timestamp} likes=${m.like_count ?? "-"} comments=${m.comments_count ?? "-"} slides=${kids.length || 1} ${m.permalink} caption="${String(m.caption || "").replace(/\n/g, " ⏎ ").slice(0, 700)}"`);
    kids.forEach((k, j) => notice(`#${i + 1}.${j + 1} ${k.media_type}`));
  });
  // Save the pictures into the repo (the workflow commits marketing/live) so the design can be studied; the CDN is not reachable from the sandbox.
  const fs = require("fs");
  const dir = path.join(__dirname, "../../marketing/live");
  fs.mkdirSync(dir, { recursive: true });
  const files = [];
  rows.forEach((m, i) => {
    const kids = (m.children && m.children.data) || [];
    (kids.length ? kids : [m]).forEach((k, j) => files.push({ url: k.media_url || k.thumbnail_url, name: `post${String(i + 1).padStart(2, "0")}${kids.length ? `-slide${j + 1}` : ""}.${k.media_type === "VIDEO" ? "mp4" : "jpg"}` }));
  });
  for (const f of files) {
    if (!f.url) continue;
    const r = await fetch(f.url);
    fs.writeFileSync(path.join(dir, f.name), Buffer.from(await r.arrayBuffer()));
    notice(`saved marketing/live/${f.name} (${r.status})`);
  }
  try {
    const lim = await get(`${G}/${cfg.igUserId}/content_publishing_limit?fields=quota_usage,config`);
    notice(`publishing: ALLOWED (limit info ${JSON.stringify(lim.data || lim)})`);
  } catch (e) {
    notice(`publishing: NOT confirmed (${String(e.message).slice(0, 220)}). If this mentions permission/scope, add instagram_business_content_publish to the Meta app and regenerate the token.`);
  }
}

// Read-only Instagram Insights: what each recent post earned and how the account moved. Needs the token to carry
// instagram_business_manage_insights; when it doesn't, says so plainly and still saves what it could read.
async function iginsights(db, nArg) {
  const cfg = (await db.collection("app_config").doc("instagram").get()).data() || {};
  if (!cfg.accessToken || !cfg.igUserId) throw new Error("run igsetup first");
  const n = Math.max(1, Math.min(50, parseInt(nArg, 10) || 12));
  const G = "https://graph.instagram.com/v23.0";
  const get = async (u) => {
    const r = await fetch(u, { headers: { Authorization: `Bearer ${cfg.accessToken}` } });
    const j = await r.json().catch(() => ({}));
    if (j.error) throw new Error(`${j.error.code || r.status}: ${j.error.message}`);
    return j;
  };
  const denied = (m) => /permission|scope|insights|\(#10\)|\(#200\)|OAuth/i.test(m);
  const errors = [];
  // One request per metric, so a metric that doesn't apply to a media type (or was renamed by Meta) never hides the rest.
  const metrics = async (objId, names, extra = "") => {
    const out = {};
    for (const m of names) {
      try {
        const j = await get(`${G}/${objId}/insights?metric=${m}${extra}`);
        const row = (j.data || [])[0];
        if (!row) continue;
        const v = row.total_value ? row.total_value.value : row.values && row.values.length ? row.values[row.values.length - 1].value : undefined;
        if (v !== undefined) out[m] = v;
      } catch (e) { errors.push(`${objId} ${m}: ${String(e.message).slice(0, 160)}`); }
    }
    return out;
  };
  const me = await get(`${G}/${cfg.igUserId}?fields=username,followers_count,follows_count,media_count`);
  notice(`account @${me.username}: followers=${me.followers_count} following=${me.follows_count} posts=${me.media_count}`);
  const list = await get(`${G}/${cfg.igUserId}/media?fields=id,media_type,media_product_type,caption,permalink,timestamp,like_count,comments_count&limit=${n}`);
  const posts = [];
  for (const m of list.data || []) {
    const reel = m.media_product_type === "REELS";
    const story = m.media_product_type === "STORY";
    const names = story ? ["views", "reach", "replies", "shares", "total_interactions", "navigation"]
      : ["views", "reach", "saved", "shares", "total_interactions", "likes", "comments", "follows", "profile_visits",
        ...(reel ? ["ig_reels_avg_watch_time", "ig_reels_video_view_total_time"] : [])];
    const ins = await metrics(m.id, names);
    const reach = ins.reach || 0;
    posts.push({ id: m.id, type: `${m.media_type}/${m.media_product_type || "-"}`, at: m.timestamp, permalink: m.permalink,
      caption: String(m.caption || "").split("\n")[0].slice(0, 90), likes: m.like_count, comments: m.comments_count, ...ins,
      saveRate: reach ? +(100 * (ins.saved || 0) / reach).toFixed(2) : undefined,
      shareRate: reach ? +(100 * (ins.shares || 0) / reach).toFixed(2) : undefined });
  }
  const day = 86400;
  const now = Math.floor(Date.now() / 1000);
  const account = {};
  for (const days of [7, 28]) {
    account[`last${days}d`] = await metrics(cfg.igUserId, ["views", "reach", "accounts_engaged", "total_interactions", "profile_links_taps", "follows_and_unfollows"],
      `&metric_type=total_value&period=day&since=${now - days * day}&until=${now}`);
  }
  const permitted = !errors.length || posts.some((p) => p.reach !== undefined || p.views !== undefined);
  const permissionNote = permitted ? "insights: READ OK"
    : errors.some(denied) ? "insights: NOT permitted. Add instagram_business_manage_insights to the Meta app (ProHost-IG → Instagram → API setup with Instagram login → permissions), regenerate the token, then run Maintenance igsetup with the new token."
    : "insights: no metric could be read (see errors)";
  notice(permissionNote);
  posts.forEach((p, i) => notice(`#${i + 1} ${p.type} ${String(p.at).slice(0, 10)} views=${p.views ?? "-"} reach=${p.reach ?? "-"} saved=${p.saved ?? "-"} shares=${p.shares ?? "-"} likes=${p.likes ?? "-"} comments=${p.comments ?? "-"} follows=${p.follows ?? "-"}${p.ig_reels_avg_watch_time !== undefined ? " avgWatchMs=" + p.ig_reels_avg_watch_time : ""} "${p.caption}"`));
  notice(`account last 7 d ${JSON.stringify(account.last7d)} · last 28 d ${JSON.stringify(account.last28d)}`);
  if (errors.length) notice(`${errors.length} metric(s) not read; first: ${errors.slice(0, 3).join(" | ")}`);
  const fs = require("fs");
  const dir = path.join(__dirname, "../../marketing/live");
  fs.mkdirSync(dir, { recursive: true });
  const snapshot = { at: new Date().toISOString(), username: me.username, followers: me.followers_count, following: me.follows_count, mediaCount: me.media_count, permitted, permissionNote, account, posts, errors: errors.slice(0, 40) };
  fs.writeFileSync(path.join(dir, "insights.json"), JSON.stringify(snapshot, null, 2) + "\n");
  const cell = (v) => (v === undefined || v === null ? "–" : String(v));
  const md = [
    `# @${me.username} Insights`, "",
    `Snapshot ${snapshot.at.slice(0, 16).replace("T", " ")} UTC by Maintenance \`iginsights\` (read-only). ${permissionNote}`, "",
    `Followers **${cell(me.followers_count)}** · following ${cell(me.follows_count)} · posts ${cell(me.media_count)}`, "",
    "| Account | views | reach | accounts engaged | interactions | link taps |", "|---|---|---|---|---|---|",
    ...["last7d", "last28d"].map((k) => `| ${k.replace("last", "last ").replace("d", " days")} | ${cell(account[k].views)} | ${cell(account[k].reach)} | ${cell(account[k].accounts_engaged)} | ${cell(account[k].total_interactions)} | ${cell(account[k].profile_links_taps)} |`), "",
    "| # | date | type | views | reach | saves | shares | likes | comments | follows | save % | share % | avg watch (s) | first line |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...posts.map((p, i) => `| [${i + 1}](${p.permalink}) | ${String(p.at).slice(0, 10)} | ${p.type} | ${cell(p.views)} | ${cell(p.reach)} | ${cell(p.saved)} | ${cell(p.shares)} | ${cell(p.likes)} | ${cell(p.comments)} | ${cell(p.follows)} | ${cell(p.saveRate)} | ${cell(p.shareRate)} | ${p.ig_reels_avg_watch_time !== undefined ? (p.ig_reels_avg_watch_time / 1000).toFixed(1) : "–"} | ${p.caption.replace(/\|/g, "/")} |`),
    "", "Read it with the `instagram-insights` skill: compare save % and share % (the signals that travel), not likes alone.", "",
  ].join("\n");
  fs.writeFileSync(path.join(dir, "insights.md"), md);
  notice("saved marketing/live/insights.json and insights.md");
}

async function igpublish(db, id) {
  const cfg = (await db.collection("app_config").doc("instagram").get()).data() || {};
  if (!cfg.accessToken || !cfg.igUserId) throw new Error("run igsetup first");
  const items = JSON.parse(require("fs").readFileSync(path.join(__dirname, "../../marketing/social/captions.json"), "utf8"));
  const plan = require("./igplan");
  const G = "https://graph.instagram.com/v23.0";
  const api = async (method, url, body) => {
    const r = await fetch(url, { method, headers: { Authorization: `Bearer ${cfg.accessToken}`, ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (j.error) throw new Error(`${j.error.code || r.status}: ${j.error.message}`);
    return j;
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // Creates one container; if the API refuses alt_text (older API surface), retries once without it and says so.
  const create = async (body) => {
    try { return await api("POST", `${G}/${cfg.igUserId}/media`, body); }
    catch (e) {
      if (!body.alt_text || !/alt_text|param/i.test(e.message)) throw e;
      notice(`alt text refused (${String(e.message).slice(0, 120)}); retrying without it: add it in the app after posting`);
      const { alt_text, ...rest } = body;
      return api("POST", `${G}/${cfg.igUserId}/media`, rest);
    }
  };
  // Videos (Reels, video slides, video Stories) need processing before they can be published: up to 10 minutes.
  const ready = async (cid, label) => {
    for (let i = 0; i < 120; i++) {
      const st = await api("GET", `${G}/${cid}?fields=status_code,status`);
      if (st.status_code === "FINISHED" || st.status_code === undefined) return;
      if (st.status_code === "ERROR" || st.status_code === "EXPIRED") throw new Error(`${label} container ${st.status_code}: ${st.status}`);
      await sleep(5000);
    }
    throw new Error(`${label} container still processing after 10 minutes`);
  };
  const ref = db.collection("ig_stats").doc("published");
  const done = (await ref.get()).data() || {};
  const wanted = id ? [id] : Object.keys(items);
  for (const key of wanted) {
    const it = items[key];
    if (!it) throw new Error(`unknown item ${key}`);
    if (!id) { notice(plan.describe(key, it) + (done[key] ? ` (already published: ${done[key].permalink})` : "")); continue; }
    if (done[key]) { notice(`${key}: already published ${done[key].permalink}, nothing to do`); continue; }
    const p = plan.planOf(it);
    if (p.errors.length) throw new Error(`${key}: ${p.errors.join("; ")}`);
    // Every file must be online (public/social/ is deployed with the site) before Instagram fetches it.
    for (const f of plan.filesOf(it)) {
      const url = plan.BASE + f;
      let ok = false;
      for (let i = 0; i < 40 && !ok; i++) { const h = await fetch(url, { method: "HEAD" }); ok = h.status === 200; if (!ok) await sleep(15000); }
      if (!ok) throw new Error(`${url} is not reachable yet (deploy pending?)`);
    }
    // Stories: the API can't add a link sticker, so a Story that needs one (manual: true) is meant to be posted from the
    // Instagram app; publishing it here posts it without the sticker.
    const kids = [];
    for (const [i, child] of p.children.entries()) {
      const c = await create(child);
      await ready(c.id, `slide ${i + 1}`);
      kids.push(c.id);
    }
    const parentBody = p.kind === "CAROUSEL" ? { ...p.parent, children: kids.join(",") } : p.parent;
    const created = await create(parentBody);
    await ready(created.id, p.kind);
    const pub = await api("POST", `${G}/${cfg.igUserId}/media_publish`, { creation_id: created.id });
    const info = await api("GET", `${G}/${pub.id}?fields=permalink,media_type,media_product_type,timestamp`);
    await ref.set({ [key]: { mediaId: pub.id, kind: p.kind, permalink: info.permalink || "", at: Date.now() } }, { merge: true });
    notice(`${key}: PUBLISHED ${info.media_type}/${info.media_product_type || "-"} ${info.permalink || pub.id}`);
  }
}

// LinkedIn Company Page posts from the same items as Instagram (marketing/social/captions.json + public/social images). Code = item id
// publishes it (once: ig_stats/li_published); empty = dry-run plan. Stories are Instagram-only and skipped. The caption is the item's
// `linkedin` text when present, else the Instagram caption with at most 3 hashtags (LinkedIn reads hashtag walls as spam).
function linkedinCaption(it) {
  if (it.linkedin) return it.linkedin;
  const text = String(it.caption || "");
  const tags = text.match(/#[\p{L}\p{N}_]+/gu) || [];
  return (text.replace(/#[\p{L}\p{N}_]+/gu, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim() + (tags.length ? "\n\n" + tags.slice(0, 3).join(" ") : "")).slice(0, 3000);
}
async function lipublish(db, id) {
  const { loadConfig } = require(`${LIB}/instagram/config`);
  const { uploadImage, createPost } = require(`${LIB}/instagram/linkedin`);
  const cfg = await loadConfig("prohost", true);
  const l = cfg.linkedin;
  const items = JSON.parse(require("fs").readFileSync(path.join(__dirname, "../../marketing/social/captions.json"), "utf8"));
  const ref = db.collection("ig_stats").doc("li_published");
  const done = (await ref.get()).data() || {};
  notice(`LinkedIn: ${l.accessToken && l.organizationId ? `connected to organization ${l.organizationId}` : "NOT connected (Control Room › Platforms › LinkedIn › Connect LinkedIn)"}`);
  const wanted = id ? [id] : Object.keys(items);
  for (const key of wanted) {
    const it = items[key];
    if (!it) throw new Error(`unknown item ${key}`);
    if (it.story) { notice(`${key}: Story, Instagram only (skipped)`); continue; }
    const caption = linkedinCaption(it);
    if (!id) { notice(`plan ${key}: IMAGE post public/social/${it.file} ${done[key] ? "(already on LinkedIn: " + done[key].urn + ")" : ""} caption=${JSON.stringify(caption.slice(0, 140))}`); continue; }
    if (done[key]) { notice(`${key}: already published ${done[key].urn}, nothing to do`); continue; }
    if (!l.accessToken || !l.organizationId) throw new Error("connect LinkedIn first");
    const bytes = require("fs").readFileSync(path.join(__dirname, "../../public/social", it.file));
    const creds = { token: l.accessToken, organizationId: l.organizationId };
    const image = await uploadImage(creds, bytes);
    const urn = await createPost(creds, caption, { urn: image, alt: it.alt || "ProHost" });
    await ref.set({ [key]: { urn, at: Date.now() } }, { merge: true });
    notice(`${key}: PUBLISHED on LinkedIn ${urn} (https://www.linkedin.com/feed/update/${urn})`);
  }
}

const UNUSED_APIS = ["aiplatform.googleapis.com", "cloudaicompanion.googleapis.com", "visionai.googleapis.com"];
// Disables the Google APIs the project no longer uses (the DM agent runs on the Anthropic API). Dry run reads state; "apply" disables each
// (Service Usage refuses when another enabled API depends on it, and the failure is printed, nothing is forced).
async function apis(arg) {
  const { google } = require(path.join(__dirname, "../../functions/node_modules/googleapis"));
  const auth = new google.auth.GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform"] });
  const P = "prohost-f766f";
  const call = async (method, url, body) => {
    const token = await auth.getAccessToken();
    const r = await fetch(url, { method, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`HTTP ${r.status} ${String((j.error && j.error.message) || "").slice(0, 240)}`);
    return j;
  };
  const apply = (arg || "").trim() === "apply";
  const enabled = ((await call("GET", `https://serviceusage.googleapis.com/v1/projects/${P}/services?filter=state:ENABLED&pageSize=200`)).services || []).map((x) => x.config.name);
  // Maps (iOS map blank, 24 Nov 2026): the iOS SDK needs maps-ios-backend enabled and a key allowed for it + the bundle id.
  // maps-backend = Maps JavaScript API (D8, 3 Dec 2026: the console's listing wizard map on the web; code mapsjs enables it).
  for (const api of ["maps-ios-backend.googleapis.com", "maps-android-backend.googleapis.com", "maps-backend.googleapis.com"]) {
    const on = enabled.includes(api);
    notice(`maps: ${api} ${on ? "ENABLED" : "DISABLED"}`);
    const want = { "maps-ios-backend.googleapis.com": "mapsios", "maps-backend.googleapis.com": "mapsjs" }[api];
    if (!on && want && (arg || "").trim() === want) {
      try {
        await call("POST", `https://serviceusage.googleapis.com/v1/projects/${P}/services/${api}:enable`, {});
        notice(`maps: ${api} enable requested`);
      } catch (e) { notice(`maps: ${api} NOT enabled: ${e.message}`); }
    }
  }
  // API keys: names and restrictions only (the list never returns key strings).
  try {
    const keys = (await call("GET", `https://apikeys.googleapis.com/v2/projects/${P}/locations/global/keys?pageSize=50`)).keys || [];
    for (const k of keys) {
      const r = k.restrictions || {};
      const app = r.iosKeyRestrictions ? `ios bundles=[${(r.iosKeyRestrictions.allowedBundleIds || []).join(",")}]`
        : r.androidKeyRestrictions ? `android apps=${(r.androidKeyRestrictions.allowedApplications || []).map((a) => a.packageName).join(",")}`
        : r.browserKeyRestrictions ? `browser referrers=${(r.browserKeyRestrictions.allowedReferrers || []).length}`
        : "no app restriction";
      const apisAllowed = (r.apiTargets || []).map((t) => t.service).join(",") || "all APIs";
      notice(`apikey "${k.displayName || k.name.split("/").pop()}": ${app}; apis=${apisAllowed}`);
    }
  } catch (e) { notice(`apikeys: not readable (${e.message})`); }
  for (const api of UNUSED_APIS) {
    if (!enabled.includes(api)) { notice(`${api}: already disabled`); continue; }
    if (!apply) { notice(`${api}: ENABLED (code: apply to disable)`); continue; }
    try {
      const op = await call("POST", `https://serviceusage.googleapis.com/v1/projects/${P}/services/${api}:disable`, { disableDependentServices: false, checkIfServiceHasUsage: "SKIP" });
      notice(`${api}: disable requested${op.done ? " (done)" : ""}`);
    } catch (e) { notice(`${api}: NOT disabled: ${e.message}`); }
  }
}

async function playcatalog(db) {
  let cat = null;
  await step("playCatalogLive", async () => {
    cat = await serverTask(db, "playCatalog");
    const lines = [];
    for (const bp of cat.basePlans) {
      lines.push(`BASE ${bp.basePlanId} ${bp.state} ${bp.period} LB=${bp.prices.LB}${bp.availableIn.LB ? "" : " (not for new subscribers in LB)"} US=${bp.prices.US} regions=${bp.regionCount}`);
      for (const o of bp.offers) {
        lines.push(`  OFFER ${o.offerId} ${o.state} | ${o.eligibility} | tags=[${o.tags.join(",")}] | LB ${o.availableIn.LB ? "on" : "OFF"} regions=${o.regionCount}${o.otherRegions ? "+other" : ""}`);
        for (const p of o.phases) lines.push(`    phase ${p.recurrenceCount}x${p.duration} LB=${p.pricing.LB} US=${p.pricing.US}`);
      }
      if (!bp.offers.length) lines.push("  (no offers)");
    }
    lines.forEach((l) => console.log(l));
    // The detail as one annotation too (ids, prices, eligibility only — no people), readable without the raw log.
    notice(`playCatalogDetail: ${lines.map((l) => l.trim()).join(" ; ")}`);
    return `${cat.basePlans.length} base plans, ${cat.basePlans.reduce((n, b) => n + b.offers.length, 0)} offers (details in the log)`;
  });
  // The second tier, "ProHost Premium · 1 listing" (package_single_mrr), read the same way.
  await step("playSinglePlanLive", async () => {
    const single = cat?.single;
    if (!single) return "package_single_mrr NOT readable on Play (missing product, or an older server build)";
    const lines = single.basePlans.map((bp) =>
      `BASE ${bp.basePlanId} ${bp.state} ${bp.period} LB=${bp.prices.LB} US=${bp.prices.US} regions=${bp.regionCount} offers=${bp.offers.length}` +
      bp.offers.map((o) => ` | OFFER ${o.offerId} ${o.state} ${o.eligibility} tags=[${o.tags.join(",")}] regions=${o.regionCount}${o.otherRegions ? "+other" : ""} ` +
        o.phases.map((p) => `${p.recurrenceCount}x${p.duration} LB=${p.pricing.LB}`).join(" ")).join(""));
    notice(`playSinglePlanDetail: ${lines.join(" ; ") || "no base plans"}`);
    return `${single.basePlans.length} base plans (${single.basePlans.filter((b) => b.state === "ACTIVE").length} active)`;
  });
  // Strict Play: Play Console is the only billing config, so its mistakes are flagged here (lintOffers).
  await step("playOfferLint", async () => {
    if (!cat) throw new Error("catalog not read (see playCatalogLive)");
    const lint = cat.lint || [];
    lint.forEach((w) => console.log(`WARN ${w}`));
    if (lint.length) notice(`playOfferLintDetail: ${lint.join(" ; ")}`);
    return lint.length ? `${lint.length} warning(s) — fix them in Play Console (details in the log)` : "no warnings";
  });
  // The promo card is a Play offer now (tags promo, code-…, ends-…); the old Firestore campaign doc is retired.
  await step("retiredPromoDoc", async () => {
    const ref = db.collection("promo_campaigns").doc("current");
    if (!(await ref.get()).exists) return "none";
    await ref.delete();
    return "deleted promo_campaigns/current (retired; the promo is configured in Play Console)";
  });
  await step("playSubscriptionsLive", async () => {
    const res = await serverTask(db, "playSubscriptions");
    res.rows.forEach((r) => console.log(JSON.stringify(r)));
    return `${res.count} recorded subscriptions (details in the log)`;
  });
  // Redeem-code plumbing: purchases made outside the app (Play Store / promo code) waiting to be claimed.
  await step("redeemPlumbing", async () => {
    const [links, unresolved, pending] = await Promise.all([
      db.collection("play_purchase_links").get(),
      db.collection("play_billing_unresolved").where("resolved", "==", false).get(),
      db.collection("play_billing_pending").where("resolved", "==", false).get(),
    ]);
    const kinds = {};
    links.docs.forEach((d) => { const k = d.get("adminOverride") ? "adminOverride" : d.get("claimedVia") || d.get("source") || "link"; kinds[k] = (kinds[k] || 0) + 1; });
    return `purchaseLinks=${links.size} ${JSON.stringify(kinds)} unlinkedOpen=${unresolved.size} parkedOpen=${pending.size}`;
  });
}



// Phone VERIFICATION (not sign-in) diagnosis: is Phone enabled, which countries may receive SMS (SMS region
// policy), test numbers, and are the app's signing fingerprints registered in Firebase? arg "allow:SY,..." adds
// those regions to the SMS region policy (touches only smsRegionConfig; the log says what changed).
async function smsauth(db, arg) {
  const project = process.env.GCLOUD_PROJECT;
  const base = `https://identitytoolkit.googleapis.com/admin/v2/projects/${project}/config`;
  let config = null;
  await step("smsConfig", async () => {
    const res = await googleApi(base);
    if (!res.ok) return `HTTP ${res.status} ${(await res.text()).slice(0, 200)}`;
    config = await res.json();
    const r = config.smsRegionConfig || {};
    const allow = r.allowlistOnly?.allowedRegions, deny = r.allowByDefault?.disallowedRegions;
    const policy = allow ? `ALLOWLIST ${allow.join(",")} (SY ${allow.includes("SY") ? "allowed" : "NOT allowed"})`
      : deny ? `DENYLIST ${deny.join(",")} (SY ${deny.includes("SY") ? "BLOCKED" : "allowed"})`
      : "no region policy (all regions the provider supports)";
    // SMS fraud protection (reCAPTCHA / toll-fraud rules) can silently drop sends in every country.
    const rc = config.recaptchaConfig || {};
    const fraud = `recaptchaPhoneEnforcement=${rc.phoneEnforcementState || "unset"} tollFraudRules=${JSON.stringify(rc.tollFraudManagedRules || []).slice(0, 160)} ` +
      `useSmsTollFraudProtection=${rc.useSmsTollFraudProtection === true} useSmsBotScore=${rc.useSmsBotScore === true}`;
    return `phoneEnabled=${config.signIn?.phoneNumber?.enabled === true} policy=${policy} ${fraud} ` +
      `testNumbers=${Object.keys(config.signIn?.phoneNumber?.testPhoneNumbers || {}).length} ` +
      `quotaConfigured=${Object.keys(config.quota?.signUpQuotaConfig || {}).length > 0}`;
  });
  await step("smsRegionFix", async () => {
    if (!arg || !arg.startsWith("allow:")) return "skipped (pass allow:SY to add regions to the policy)";
    if (!config) return "config not read";
    const want = arg.slice(6).split(",").map((x) => x.trim().toUpperCase()).filter(Boolean);
    const r = config.smsRegionConfig || {};
    let next, note;
    if (r.allowlistOnly) {
      const have = r.allowlistOnly.allowedRegions || [];
      const add = want.filter((x) => !have.includes(x));
      if (!add.length) return `already allowed: ${want.join(",")}`;
      next = { allowlistOnly: { allowedRegions: [...have, ...add] } };
      note = `allowlist += ${add.join(",")}`;
    } else if (r.allowByDefault) {
      const have = r.allowByDefault.disallowedRegions || [];
      const keep = have.filter((x) => !want.includes(x));
      if (keep.length === have.length) return `not on the denylist: ${want.join(",")}`;
      next = { allowByDefault: { disallowedRegions: keep } };
      note = `denylist -= ${want.filter((x) => have.includes(x)).join(",")}`;
    } else return "no region policy set: nothing to change in Firebase (the block is elsewhere)";
    const res = await googleApi(`${base}?updateMask=smsRegionConfig`, { method: "PATCH", body: JSON.stringify({ smsRegionConfig: next }) });
    return res.ok ? `updated: ${note}` : `HTTP ${res.status} ${(await res.text()).slice(0, 300)} (change it in Firebase Console › Authentication › Settings › SMS region policy)`;
  });
  // APIs phone verification depends on (Identity Toolkit sends the SMS; Android Device Verification / Play
  // Integrity prove the app) and whether billing is on (real SMS beyond test numbers needs it).
  await step("smsApisAndBilling", async () => {
    const out = [];
    const names = ["identitytoolkit.googleapis.com", "androidcheck.googleapis.com", "playintegrity.googleapis.com",
      "firebaseappcheck.googleapis.com", "recaptchaenterprise.googleapis.com"];
    const qs = names.map((n) => `names=projects/${project}/services/${n}`).join("&");
    const svc = await googleApi(`https://serviceusage.googleapis.com/v1/projects/${project}/services:batchGet?${qs}`);
    if (svc.ok) {
      const j = await svc.json();
      out.push(...(j.services || []).map((x) => `${x.config?.name}=${x.state}`));
    } else out.push(`serviceusage HTTP ${svc.status}`);
    const bill = await googleApi(`https://cloudbilling.googleapis.com/v1/projects/${project}/billingInfo`);
    out.push(bill.ok ? `billingEnabled=${(await bill.json()).billingEnabled === true}` : `billing HTTP ${bill.status}`);
    return out.join(" ");
  });
  // API keys: an Android restriction that omits the app's package/fingerprint, or an API target list that
  // leaves out Identity Toolkit, breaks phone verification exactly like a missing SHA.
  await step("apiKeyRestrictions", async () => {
    const res = await googleApi(`https://apikeys.googleapis.com/v2/projects/${project}/locations/global/keys`);
    if (!res.ok) return `HTTP ${res.status} ${(await res.text()).slice(0, 160)}`;
    const keys = (await res.json()).keys || [];
    return keys.map((k) => {
      const r = k.restrictions || {};
      const android = r.androidKeyRestrictions ? `android(${(r.androidKeyRestrictions.allowedApplications || []).map((a) => a.packageName).join("|")} apps=${(r.androidKeyRestrictions.allowedApplications || []).length})` : "";
      const targets = (r.apiTargets || []).map((t) => t.service.replace(".googleapis.com", "")).join("|");
      return `${k.displayName || k.uid}: ${android || "no-android-restriction"} apis=${targets || "any"}`;
    }).join(" ;; ") || "no keys listed";
  });
  // Fingerprints registered for the Android app vs the Play app-signing secrets (values never printed).
  await step("androidFingerprints", async () => {
    const list = await googleApi(`https://firebase.googleapis.com/v1beta1/projects/${project}/androidApps`);
    if (!list.ok) return `HTTP ${list.status} ${(await list.text()).slice(0, 160)}`;
    const app = ((await list.json()).apps || []).find((a) => a.packageName === "app.geonajjar.prohost");
    if (!app) return "Android app app.geonajjar.prohost not found in Firebase";
    const sha = await googleApi(`https://firebase.googleapis.com/v1beta1/${app.name}/sha`);
    if (!sha.ok) return `HTTP ${sha.status} ${(await sha.text()).slice(0, 160)}`;
    const certs = ((await sha.json()).certificates || []).map((c) => String(c.shaHash || "").toLowerCase());
    const norm = (v) => String(v || "").replace(/[: \n]/g, "").toLowerCase();
    const want = { playSha1: norm(process.env.PLAY_APP_SIGNING_SHA1), playSha256: norm(process.env.PLAY_APP_SIGNING_SHA256) };
    const has = (h) => h ? certs.includes(h) : "secret-missing";
    return `registered=${certs.length} (sha1=${certs.filter((c) => c.length === 40).length} sha256=${certs.filter((c) => c.length === 64).length}) ` +
      `playAppSigningSha1Registered=${has(want.playSha1)} playAppSigningSha256Registered=${has(want.playSha256)}`;
  });
}

// contentfeed (5 Dec 2026): what ProHost has published, for the social agent (functions/src/adapter/agentContent.ts). The content
// desk session runs it when the owner marks a post Live/Posted. code: empty = what the agent knows today (read-only);
// "<base64 JSON item>" = dry run; "apply <base64 JSON item>" = upsert; "remove <id>" = dry run; "remove <id> apply" = remove.
async function contentfeed(db, arg) {
  const C = require(`${LIB}/adapter/agentContent`);
  const ref = db.collection("app_config").doc(C.CONTENT_DOC);
  const items = ((await ref.get()).data() || {}).items || [];
  const show = (list) => {
    notice(`contentfeed: ${list.length} item(s) stored: ${list.map((x) => `${x.id} (${x.liveFrom})`).join(", ") || "none"}`);
    const k = C.contentKnowledge(list, C.beirutDate(Date.now()));
    notice(`contentfeed: the agent reads today (${k.length} chars): ${k ? k.slice(0, 1500) : "(nothing live yet)"}`);
  };
  const words = String(arg || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return show(items);
  if (words[0] === "remove") {
    const id = words[1] || "";
    const next = items.filter((x) => x.id !== id);
    if (next.length === items.length) return fail(`contentfeed: no item ${id}`);
    if (words[2] !== "apply") return notice(`contentfeed: dry run, would remove ${id}; code remove ${id} apply`);
    await ref.set({ items: next, updatedAt: Date.now() }, { merge: true });
    notice(`contentfeed: removed ${id}`);
    return show(next);
  }
  const apply = words[0] === "apply";
  const b64 = apply ? words[1] : words[0];
  let raw;
  try { raw = JSON.parse(Buffer.from(String(b64 || ""), "base64").toString("utf8")); } catch { return fail("contentfeed: code is not base64 JSON"); }
  const item = C.normalizeItem(raw, Date.now());
  if (typeof item === "string") return fail(`contentfeed: refused: ${item}`);
  const next = C.mergeItems(items, item);
  if (!apply) { notice(`contentfeed: dry run, would store ${item.id} (${item.platform}, live from ${item.liveFrom}): ${item.explain}; code apply <same>`); return; }
  await ref.set({ items: next, updatedAt: Date.now() }, { merge: true });
  notice(`contentfeed: stored ${item.id} (${item.platform}, live from ${item.liveFrom})`);
  show(next);
}

(async () => {
  require(`${LIB}/lib/admin`);
  const db = admin.firestore();
  const auth = admin.auth();
  const [task, arg] = process.argv.slice(2);
  const agent = require("./agentmove")({ admin, notice, fail, step }); // plan G1: the agent's move to its own project
  if (task === "audit") await audit(db, auth);
  else if (task === "agentquiet") await agent.agentquiet(db, arg);
  else if (task === "agentbootstrap") await agent.agentbootstrap(db, arg);
  else if (task === "agentcopy") await agent.agentcopy(db, arg);
  else if (task === "agentcutover") await agent.agentcutover(db, arg);
  else if (task === "agentcleanup") await agent.agentcleanup(db, arg);
  else if (task === "agentoperator") await agent.agentoperator(db, arg);
  else if (task === "j8") { await j8(db, auth); await audit(db, auth); }
  else if (task === "occupancy") await occupancy(db);
  else if (task === "favrecount") await favrecount(db, (arg || "").trim());
  else if (task === "ttl") await ttl(db, (arg || "").trim());
  else if (task === "backups") await backups((arg || "").trim());
  else if (task === "lifecycle") await lifecycle((arg || "").trim());
  else if (task === "retiregrowth") { await retiregrowth(db); await audit(db, auth); }
  else if (task === "retiredsubcancel") await retiredsubcancel(db, arg);
  else if (task === "emailauth") await emailauth(db);
  else if (task === "enableemaillink") { await enableemaillink(); await emailauth(db); }
  else if (task === "mailtest") { await mailtest(db); await emailauth(db); }
  else if (task === "clearstalesecrets") await clearstalesecrets();
  else if (task === "prodcheck") await prodcheck(db, auth);
  else if (task === "hostingcheck") await hostingcheck(arg);
  else if (task === "ipwhois") await ipwhois(arg);
  else if (task === "iamaudit") await iamaudit();
  else if (task === "iamtrim") await iamtrim(arg);
  else if (task === "legalnotice") await legalnotice(db, arg);
  else if (task === "activityaudit") await activityaudit(arg);
  else if (task === "keysecurity") await keysecurity(arg);
  else if (task === "authorphans") await authorphans(db, auth);
  else if (task === "authuser") await authuser(db, auth, arg);
  else if (task === "grantpremium") await grantpremium(db, auth, arg);
  else if (task === "logerrors") await logerrors(arg);
  else if (task === "authconfig") await authconfig(db, auth, arg);
  else if (task === "passwordinvites") await passwordinvites(db, auth, arg);
  else if (task === "integrity") await integrity(db, arg);
  else if (task === "mailingcode") await mailingcode(db, arg);
  else if (task === "mailingsmoke") await mailingsmoke(db, arg);
  else if (task === "officeleadsmoke") await officeleadsmoke(db);
  else if (task === "igsetup") await igsetup(db, arg);
  else if (task === "igsmoke") await igsmoke(db);
  else if (task === "igtest") await igtest(db);
  else if (task === "igmedia") await igmedia(db);
  else if (task === "igpublish") await igpublish(db, (arg || "").trim());
  else if (task === "iginsights") await iginsights(db, arg);
  else if (task === "lipublish") await lipublish(db, arg);
  else if (task === "aitest") await aitest(arg, db);
  else if (task === "apis") await apis(arg);
  else if (task === "playcatalog") await playcatalog(db);
  else if (task === "singleplan") await singleplan(db, arg);
  else if (task === "unlimitedprice") await unlimitedprice(db, arg);
  else if (task === "reddecember") await reddecember(db, arg);
  else if (task === "campaignpush") await campaignpush(db, arg);
  else if (task === "profilereminder") await profilereminder(db, auth, arg);
  else if (task === "clearsaves") await clearsaves(db, arg);
  else if (task === "smsauth") await smsauth(db, arg);
  else if (task === "playofferfix") await playofferfix(db, arg);
  else if (task === "applekey") await applekey(db);
  else if (task === "alerts") await alerts(db, arg);
  else if (task === "uptime") await uptime(arg);
  else if (task === "contentfeed") await contentfeed(db, arg);
  else if (task === "applesync") await applesync(db);
  else if (task === "appcheck") await appcheck(arg);
  else if (task === "reviewaccounts") await reviewaccounts(db, auth, arg);
  else if (task === "appleusers") await appleusers(db, auth, arg);
  else if (task === "crashes") await crashes(arg);
  else if (task === "mapskey") {
    // Only presence and shape of the GitHub secret the iOS build writes into Info.plist (never the value).
    const k = process.env.MAPS_IOS_API_KEY || "";
    notice(`mapskey: MAPS_IOS_API_KEY ${k ? `present, ${k.length} chars, ${/^AIza[0-9A-Za-z_-]{35}$/.test(k.trim()) ? "looks like a Google API key" : "does NOT look like a Google API key (AIza… 39 chars)"}${k !== k.trim() ? ", has surrounding spaces/newline" : ""}` : "EMPTY or not set"}`);
  }
  else throw new Error(`unknown task ${task}`);
})().catch((e) => { fail(`${e && e.message}`); process.exit(1); });
