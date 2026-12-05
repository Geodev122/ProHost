// Plan G1 (30 Nov 2026): the AI social agent moves from prohost-f766f to its own project ("social-agent"). These tasks run from the
// Maintenance workflow with ProHost's CI account, which the owner made a temporary Owner of the new project. They print counts, states
// and resource names only: never a secret, token or personal data. The data copy is server to server.
//
//   agentquiet [days]                      read-only: agent events per Beirut hour (default 30 days), the quietest hour
//   agentbootstrap <project>               APIs, Firebase, Firestore (europe-west1), run-agent + deploy accounts and roles, GitHub
//                                          Workload Identity for geodev122/social-agent, agent paused there, ProHost adapter settings
//   agentcopy <project>                    copies every agent document (ig_*, ig_brands/**, app_config/instagram*) to the project
//   agentcutover <project> status|pause|resume|rollback
//   agentcleanup <project>                 removes the CI account's temporary access to the project (last step)
//   agentoperator <project> add|remove <email> | list   who may sign in to the console app (emails printed masked)
"use strict";

// Exactly as GitHub writes it in its OIDC token (the owner login is "Geodev122"): Workload Identity compares it case-sensitively.
const REPO = "Geodev122/social-agent";
const REGION = "europe-west1";
const PROHOST = "prohost-f766f";
const CI_ACCOUNT = `firebase-adminsdk-fbsvc@${PROHOST}.iam.gserviceaccount.com`;
const AGENT_COLLECTIONS = ["ig_rules", "ig_events", "ig_contacts", "ig_stats", "ig_threads", "ig_learn", "ig_leads", "ig_brands"];
const AGENT_CONFIG_DOCS = ["instagram", "instagram_knowledge", "instagram_offers"];
const RUNTIME_DOC = "instagram_runtime";
const APIS = [
  "firebase.googleapis.com", "firestore.googleapis.com", "cloudfunctions.googleapis.com", "run.googleapis.com", "cloudbuild.googleapis.com",
  "artifactregistry.googleapis.com", "eventarc.googleapis.com", "pubsub.googleapis.com", "cloudscheduler.googleapis.com", "iam.googleapis.com",
  "iamcredentials.googleapis.com", "sts.googleapis.com", "serviceusage.googleapis.com", "cloudresourcemanager.googleapis.com",
  "logging.googleapis.com", "sheets.googleapis.com", "drive.googleapis.com", "firebaserules.googleapis.com", "cloudbilling.googleapis.com",
  "storage.googleapis.com",
  // firebase-tools checks extensions on every functions deploy, and secrets when a function binds one (first deploy, 30 Nov 2026).
  "firebaseextensions.googleapis.com", "secretmanager.googleapis.com",
  // The console app (owner, 30 Nov 2026): Firebase Auth and Hosting.
  "identitytoolkit.googleapis.com", "firebasehosting.googleapis.com",
  // The console's voice operator speaks with Google Cloud Text-to-Speech (owner, 30 Nov 2026); both accounts already consume services.
  "texttospeech.googleapis.com",
  // The practice calendar (owner, 4 Dec 2026): free/busy and events on calendars the owner shares with run-agent@ (no IAM role needed).
  "calendar-json.googleapis.com",
  // WhatsApp voice notes (owner, 4 Dec 2026): Speech-to-Text v2 (Chirp 3) transcribes them; replies are spoken with Text-to-Speech.
  "speech.googleapis.com",
];
const RUNTIME_ROLES = ["roles/logging.logWriter", "roles/monitoring.metricWriter", "roles/cloudtrace.agent", "roles/datastore.user",
  "roles/serviceusage.serviceUsageConsumer", "roles/run.invoker", "roles/eventarc.eventReceiver",
  // Voice notes: Speech-to-Text v2 needs speech.recognizers.recognize (the role grants only speech use, no admin).
  "roles/speech.client"];
const DEPLOY_ROLES = ["roles/cloudfunctions.admin", "roles/run.admin", "roles/iam.serviceAccountUser", "roles/artifactregistry.admin",
  "roles/cloudbuild.builds.editor", "roles/cloudscheduler.admin", "roles/pubsub.admin", "roles/eventarc.admin", "roles/firebaserules.admin",
  "roles/datastore.owner", "roles/firebase.viewer", "roles/serviceusage.serviceUsageConsumer", "roles/storage.admin", "roles/logging.viewer",
  "roles/firebaseextensions.viewer", "roles/firebasehosting.admin",
  // The social-agent Maintenance check `voicetest wa` transcribes test clips as deploy@.
  "roles/speech.client"];
// New projects give the default compute account Editor; it only builds the functions here (they run as run-agent).
const BUILD_ROLES = ["roles/cloudbuild.builds.builder", "roles/logging.logWriter", "roles/artifactregistry.writer", "roles/storage.objectUser"];

module.exports = function agentMove({ admin, notice, fail, step }) {
  async function token() { return (await admin.app().options.credential.getAccessToken()).access_token; }
  // Quota and billing of these management calls go to ProHost, where the APIs are on: a new project has them off until the
  // bootstrap enables them, and using it as the quota project fails with "Caller does not have required permission to use project"
  // (first run, 30 Nov 2026). Permissions are still checked on the project named in the URL.
  async function gapi(url, { method = "GET", body } = {}) {
    const res = await fetch(url, {
      method, body: body === undefined ? undefined : JSON.stringify(body),
      headers: { Authorization: `Bearer ${await token()}`, "x-goog-user-project": PROHOST, "Content-Type": "application/json" },
    });
    const text = await res.text();
    let json = {};
    try { json = text ? JSON.parse(text) : {}; } catch { json = { raw: text.slice(0, 200) }; }
    return { ok: res.ok, status: res.status, json, short: `HTTP ${res.status} ${String(json.error?.message ?? json.raw ?? "").slice(0, 200)}` };
  }
  async function waitOp(base, op, project, label) {
    if (!op || op.done || !op.name) return op;
    for (let i = 0; i < 60; i++) {
      await new Promise((r) => setTimeout(r, 5000));
      const r = await gapi(`${base}/${op.name}`, { project });
      if (r.ok && r.json.done) {
        if (r.json.error) throw new Error(`${label}: ${r.json.error.message}`);
        return r.json;
      }
    }
    throw new Error(`${label}: still running after 5 minutes`);
  }
  const needProject = (arg) => {
    const id = String(arg || "").trim().split(/\s+/)[0];
    if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(id) || id === PROHOST) throw new Error("code must start with the new project id (e.g. social-agent-123456)");
    return id;
  };
  const targets = new Map();
  const targetDb = (project) => {
    if (!targets.has(project)) targets.set(project, admin.initializeApp({ credential: admin.app().options.credential, projectId: project }, `agent-${project}`).firestore());
    return targets.get(project);
  };
  const sa = (project, id) => `${id}@${project}.iam.gserviceaccount.com`;
  async function serviceUrl(project, service) {
    const r = await gapi(`https://run.googleapis.com/v2/projects/${project}/locations/${REGION}/services/${service}`, { project });
    return r.ok ? String(r.json.uri || "") : "";
  }

  async function agentquiet(db, arg) {
    const days = Math.min(90, Math.max(7, Number(String(arg || "").trim()) || 30));
    const since = Date.now() - days * 86_400_000;
    const byHour = Array(24).fill(0);
    const bySlot = {};
    const hourFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Beirut", hour: "2-digit", hourCycle: "h23", weekday: "short" });
    let n = 0;
    let last;
    for (;;) {
      let q = db.collection("ig_events").where("createdAt", ">=", since).orderBy("createdAt").select("createdAt").limit(1000);
      if (last) q = q.startAfter(last);
      const snap = await q.get();
      for (const d of snap.docs) {
        const parts = Object.fromEntries(hourFmt.formatToParts(new Date(Number(d.get("createdAt")))).map((p) => [p.type, p.value]));
        const h = Number(parts.hour) % 24;
        byHour[h]++;
        const slot = `${parts.weekday} ${String(h).padStart(2, "0")}:00`;
        bySlot[slot] = (bySlot[slot] || 0) + 1;
        n++;
      }
      if (snap.size < 1000) break;
      last = snap.docs[snap.docs.length - 1];
    }
    notice(`agentquiet: ${n} agent events in the last ${days} days`);
    notice(`agentquiet: per Beirut hour ${byHour.map((c, h) => `${String(h).padStart(2, "0")}h=${c}`).join(" ")}`);
    const quiet = byHour.map((c, h) => [c + byHour[(h + 1) % 24], h]).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0];
    notice(`agentquiet: quietest 2-hour window starts ${String(quiet[1]).padStart(2, "0")}:00 Beirut (${quiet[0]} events in ${days} days)`);
    const slots = [];
    for (const wd of ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]) for (let h = 0; h < 24; h++) slots.push([bySlot[`${wd} ${String(h).padStart(2, "0")}:00`] || 0, `${wd} ${String(h).padStart(2, "0")}:00`]);
    notice(`agentquiet: quietest weekday hours (Beirut): ${slots.sort((a, b) => a[0] - b[0]).slice(0, 6).map(([c, s]) => `${s}=${c}`).join(", ")}`);
  }

  async function addBindings(project, members) {
    const get = await gapi(`https://cloudresourcemanager.googleapis.com/v1/projects/${project}:getIamPolicy`, { method: "POST", body: { options: { requestedPolicyVersion: 3 } }, project });
    if (!get.ok) throw new Error(`getIamPolicy ${get.short}`);
    const policy = get.json;
    policy.bindings = policy.bindings || [];
    let added = 0;
    for (const [role, member] of members) {
      let b = policy.bindings.find((x) => x.role === role && !x.condition);
      if (!b) { b = { role, members: [] }; policy.bindings.push(b); }
      if (!b.members.includes(member)) { b.members.push(member); added++; }
    }
    if (!added) return 0;
    const set = await gapi(`https://cloudresourcemanager.googleapis.com/v1/projects/${project}:setIamPolicy`, { method: "POST", body: { policy }, project });
    if (!set.ok) throw new Error(`setIamPolicy ${set.short}`);
    return added;
  }

  async function agentbootstrap(db, arg) {
    const project = needProject(arg);
    const info = await step("project", async () => {
      const r = await gapi(`https://cloudresourcemanager.googleapis.com/v1/projects/${project}`, { project });
      if (!r.ok) throw new Error(`${r.short} (is the CI account an Owner of ${project}?)`);
      const bill = await gapi(`https://cloudbilling.googleapis.com/v1/projects/${project}/billingInfo`, { project });
      if (!bill.ok || !bill.json.billingEnabled) throw new Error(`billing not linked yet (${bill.short})`);
      return { number: String(r.json.projectNumber), state: r.json.lifecycleState, billing: "linked" };
    });
    if (!info) return;
    const number = info.number;
    await step("apis", async () => {
      for (let i = 0; i < APIS.length; i += 20) { // batchEnable takes at most 20 services
        const r = await gapi(`https://serviceusage.googleapis.com/v1/projects/${number}/services:batchEnable`, { method: "POST", body: { serviceIds: APIS.slice(i, i + 20) }, project });
        if (!r.ok) throw new Error(r.short);
        await waitOp("https://serviceusage.googleapis.com/v1", r.json, project, "enable APIs");
      }
      return `${APIS.length} enabled`;
    });
    await step("firebase", async () => {
      const g = await gapi(`https://firebase.googleapis.com/v1beta1/projects/${project}`, { project });
      if (g.ok && g.json.projectId) return "already a Firebase project";
      const r = await gapi(`https://firebase.googleapis.com/v1beta1/projects/${project}:addFirebase`, { method: "POST", body: {}, project });
      if (!r.ok) throw new Error(r.short);
      await waitOp("https://firebase.googleapis.com/v1beta1", r.json, project, "add Firebase");
      return "added";
    });
    await step("firestore", async () => {
      const g = await gapi(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)`, { project });
      if (g.ok) return `exists (${g.json.locationId})`;
      const r = await gapi(`https://firestore.googleapis.com/v1/projects/${project}/databases?databaseId=(default)`, { method: "POST", body: { type: "FIRESTORE_NATIVE", locationId: REGION }, project });
      if (!r.ok) throw new Error(r.short);
      await waitOp("https://firestore.googleapis.com/v1", r.json, project, "create Firestore");
      return `created in ${REGION}`;
    });
    await step("accounts", async () => {
      const out = [];
      for (const [id, name] of [["run-agent", "Agent runtime"], ["deploy", "GitHub Actions deploy"]]) {
        const r = await gapi(`https://iam.googleapis.com/v1/projects/${project}/serviceAccounts`, { method: "POST", body: { accountId: id, serviceAccount: { displayName: name } }, project });
        out.push(`${id}: ${r.ok ? "created" : r.status === 409 ? "exists" : r.short}`);
      }
      await new Promise((r) => setTimeout(r, 10_000)); // new accounts take a moment before IAM accepts them
      return out.join(", ");
    });
    await step("roles", async () => {
      const compute = `serviceAccount:${number}-compute@developer.gserviceaccount.com`;
      // Google's own service agents exist only once asked for; firebase-tools then wants the bindings below on every functions
      // deploy (deploy/functions/checkIam.js) and fails if it has to add them itself (the deploy account can't set project IAM).
      for (const api of ["pubsub.googleapis.com", "eventarc.googleapis.com", "cloudscheduler.googleapis.com"]) {
        const r = await gapi(`https://serviceusage.googleapis.com/v1beta1/projects/${number}/services/${api}:generateServiceIdentity`, { method: "POST", body: {} });
        if (!r.ok) throw new Error(`service identity ${api} ${r.short}`);
        await waitOp("https://serviceusage.googleapis.com/v1beta1", r.json, project, `service identity ${api}`);
      }
      const added = await addBindings(project, [
        ...RUNTIME_ROLES.map((r) => [r, `serviceAccount:${sa(project, "run-agent")}`]),
        ...DEPLOY_ROLES.map((r) => [r, `serviceAccount:${sa(project, "deploy")}`]),
        ...BUILD_ROLES.map((r) => [r, compute]),
        ["roles/run.invoker", compute], ["roles/eventarc.eventReceiver", compute],
        ["roles/iam.serviceAccountTokenCreator", `serviceAccount:service-${number}@gcp-sa-pubsub.iam.gserviceaccount.com`],
        // Normally granted when the API is switched on; explicit so a Firestore trigger never waits on it (first deploy, 30 Nov 2026).
        ["roles/eventarc.serviceAgent", `serviceAccount:service-${number}@gcp-sa-eventarc.iam.gserviceaccount.com`],
        ["roles/cloudscheduler.serviceAgent", `serviceAccount:service-${number}@gcp-sa-cloudscheduler.iam.gserviceaccount.com`],
      ]);
      return `${added} bindings added`;
    });
    await step("compute account without Editor", async () => {
      const get = await gapi(`https://cloudresourcemanager.googleapis.com/v1/projects/${project}:getIamPolicy`, { method: "POST", body: { options: { requestedPolicyVersion: 3 } }, project });
      if (!get.ok) throw new Error(get.short);
      const compute = `serviceAccount:${number}-compute@developer.gserviceaccount.com`;
      const ed = (get.json.bindings || []).find((b) => b.role === "roles/editor");
      if (!ed || !ed.members.includes(compute)) return "no Editor";
      ed.members = ed.members.filter((m) => m !== compute);
      get.json.bindings = get.json.bindings.filter((b) => b.members.length);
      const set = await gapi(`https://cloudresourcemanager.googleapis.com/v1/projects/${project}:setIamPolicy`, { method: "POST", body: { policy: get.json }, project });
      if (!set.ok) throw new Error(set.short);
      return "Editor removed (build roles kept)";
    });
    const provider = `projects/${number}/locations/global/workloadIdentityPools/github/providers/social-agent`;
    await step("github workload identity", async () => {
      const base = `https://iam.googleapis.com/v1/projects/${project}/locations/global/workloadIdentityPools`;
      const pool = await gapi(`${base}?workloadIdentityPoolId=github`, { method: "POST", body: { displayName: "GitHub Actions" }, project });
      if (!pool.ok && pool.status !== 409) throw new Error(`pool ${pool.short}`);
      await new Promise((r) => setTimeout(r, 5000));
      const prov = await gapi(`${base}/github/providers?workloadIdentityPoolProviderId=social-agent`, { method: "POST", project, body: {
        displayName: "Geodev122/social-agent",
        attributeMapping: { "google.subject": "assertion.sub", "attribute.repository": "assertion.repository" },
        attributeCondition: `assertion.repository == '${REPO}'`,
        oidc: { issuerUri: "https://token.actions.githubusercontent.com" },
      } });
      if (!prov.ok && prov.status !== 409) throw new Error(`provider ${prov.short}`);
      if (prov.status === 409) {
        // Already there: keep its condition and mapping current (a rerun after a fix must not leave the old rule in place).
        const upd = await gapi(`${base}/github/providers/social-agent?updateMask=attributeCondition,attributeMapping`, { method: "PATCH", body: {
          attributeMapping: { "google.subject": "assertion.sub", "attribute.repository": "assertion.repository" },
          attributeCondition: `assertion.repository == '${REPO}'`,
        } });
        if (!upd.ok) throw new Error(`provider update ${upd.short}`);
      }
      const member = `principalSet://iam.googleapis.com/projects/${number}/locations/global/workloadIdentityPools/github/attribute.repository/${REPO}`;
      const saUrl = `https://iam.googleapis.com/v1/projects/${project}/serviceAccounts/${sa(project, "deploy")}`;
      const pol = await gapi(`${saUrl}:getIamPolicy`, { method: "POST", body: {}, project });
      const policy = pol.ok ? pol.json : {};
      // workloadIdentityUser: deploy as this account; openIdTokenCreator: its maintenance runs ask for an ID token to call ProHost's adapter.
      const roles = ["roles/iam.workloadIdentityUser", "roles/iam.serviceAccountOpenIdTokenCreator"];
      policy.bindings = (policy.bindings || []).filter((b) => !roles.includes(b.role)).concat(roles.map((role) => ({ role, members: [member] })));
      const set = await gapi(`${saUrl}:setIamPolicy`, { method: "POST", body: { policy }, project });
      if (!set.ok) throw new Error(`deploy account binding ${set.short}`);
      return `provider ${provider}, deploy account ${sa(project, "deploy")}`;
    });
    await step("console web app", async () => {
      // The console's Firebase web app; its config (apiKey, appId…) is public and goes into the app's code.
      const list = await gapi(`https://firebase.googleapis.com/v1beta1/projects/${project}/webApps`);
      if (!list.ok) throw new Error(list.short);
      let app = (list.json.apps || [])[0];
      if (!app) {
        const r = await gapi(`https://firebase.googleapis.com/v1beta1/projects/${project}/webApps`, { method: "POST", body: { displayName: "Agent console" } });
        if (!r.ok) throw new Error(r.short);
        const done = await waitOp("https://firebase.googleapis.com/v1beta1", r.json, project, "create web app");
        app = done && done.response;
      }
      const cfg = await gapi(`https://firebase.googleapis.com/v1beta1/${app.name}/config`);
      if (!cfg.ok) throw new Error(cfg.short);
      const c = cfg.json;
      return `appId=${c.appId} apiKey=${c.apiKey} authDomain=${c.authDomain} projectId=${c.projectId} messagingSenderId=${c.messagingSenderId} storageBucket=${c.storageBucket || ""}`;
    });
    await step("agent switch in the new project", async () => {
      const tdb = targetDb(project);
      // Only a NEW project starts paused. Never touch an existing switch: a re-run after the cutover (to enable an API) paused the live
      // agent for 11 minutes on 4 Dec 2026. Only agentcutover changes the switch.
      const sw = tdb.collection("app_config").doc(RUNTIME_DOC);
      const created = await tdb.runTransaction(async (t) => {
        if ((await t.get(sw)).exists) return false;
        t.set(sw, { active: false, changedAt: Date.now(), by: "agentbootstrap" });
        return true;
      });
      // Where the agent reaches ProHost (HttpAppAdapter) and who may hand it website leads (leadIntake).
      const audience = await serviceUrl(PROHOST, "agentadapter");
      await tdb.collection("app_config").doc("instagram_adapter").set({
        ...(audience ? { url: audience } : {}), leadCallers: [`run-auth@${PROHOST}.iam.gserviceaccount.com`], updatedAt: Date.now(),
      }, { merge: true });
      return `${created ? "new switch, paused" : "switch left as it is"}, adapter ${audience || "not deployed yet"}`;
    });
    await step("ProHost adapter settings", async () => {
      const audience = await serviceUrl(PROHOST, "agentadapter");
      await db.collection("app_config").doc("agent_adapter").set({
        // run-agent: the agent's functions; deploy: its Maintenance workflow (aitest, health).
        callers: [sa(project, "run-agent"), sa(project, "deploy")], ...(audience ? { audience } : {}), agentProject: project, updatedAt: Date.now(),
      }, { merge: true });
      return audience ? `audience ${audience}, callers run-agent + deploy` : "agentAdapter not deployed yet: run agentbootstrap again after the deploy";
    });
    notice(`agentbootstrap: done for ${project} (number ${number}). Workflow settings for ${REPO}: workload_identity_provider=${provider} service_account=${sa(project, "deploy")}`);
  }

  async function copyCollection(src, dst, ref, counts, top) {
    let last;
    for (;;) {
      let q = ref.orderBy(admin.firestore.FieldPath.documentId()).limit(400);
      if (last) q = q.startAfter(last);
      const snap = await q.get();
      for (const d of snap.docs) {
        dst.set(src.target.doc(d.ref.path), d.data());
        counts[top] = (counts[top] || 0) + 1;
        for (const sub of await d.ref.listCollections()) await copyCollection(src, dst, sub, counts, top);
      }
      if (snap.size < 400) break;
      last = snap.docs[snap.docs.length - 1];
    }
  }

  async function agentcopy(db, arg) {
    const project = needProject(arg);
    const target = targetDb(project);
    const started = Date.now();
    const writer = target.bulkWriter();
    let failed = 0;
    writer.onWriteError((e) => { if (e.failedAttempts < 4) return true; failed++; return false; });
    const counts = {};
    const ctx = { target };
    for (const c of AGENT_COLLECTIONS) await copyCollection(ctx, writer, db.collection(c), counts, c);
    for (const id of AGENT_CONFIG_DOCS) {
      const d = await db.collection("app_config").doc(id).get();
      if (d.exists) { writer.set(target.collection("app_config").doc(id), d.data()); counts[`app_config/${id}`] = 1; }
    }
    await writer.close();
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    notice(`agentcopy: ${total} documents to ${project} in ${Math.round((Date.now() - started) / 1000)} s, ${failed} failed · ${Object.entries(counts).map(([k, v]) => `${k}=${v}`).join(" ")}`);
    if (failed) fail(`agentcopy: ${failed} documents could not be written`);
  }

  async function flags(db, project) {
    const read = async (d) => { const x = (await d.collection("app_config").doc(RUNTIME_DOC).get()).data(); return x && typeof x.active === "boolean" ? x.active : "missing"; };
    const ad = (await db.collection("app_config").doc("agent_adapter").get()).data() || {};
    return `ProHost active=${await read(db)} (missing = active) · ${project} active=${await read(targetDb(project))} (missing = paused) · lead hand-over ${ad.leadIntakeUrl ? "on" : "off"}`;
  }

  async function agentcutover(db, arg) {
    const project = needProject(arg);
    const action = String(arg || "").trim().split(/\s+/)[1] || "status";
    const now = Date.now();
    const runtime = (d) => d.collection("app_config").doc(RUNTIME_DOC);
    if (action === "pause") await runtime(db).set({ active: false, changedAt: now, by: "agentcutover pause" }, { merge: true });
    else if (action === "resume") {
      const intake = await serviceUrl(project, "leadintake");
      if (!intake) throw new Error(`leadIntake is not deployed in ${project}`);
      await runtime(targetDb(project)).set({ active: true, changedAt: now, by: "agentcutover resume" }, { merge: true });
      await runtime(db).set({ active: false, changedAt: now, by: "agentcutover resume" }, { merge: true });
      await db.collection("app_config").doc("agent_adapter").set({ leadIntakeUrl: intake, updatedAt: now }, { merge: true });
    } else if (action === "rollback") {
      await runtime(targetDb(project)).set({ active: false, changedAt: now, by: "agentcutover rollback" }, { merge: true });
      await db.collection("app_config").doc("agent_adapter").set({ leadIntakeUrl: admin.firestore.FieldValue.delete(), updatedAt: now }, { merge: true });
      await runtime(db).set({ active: true, changedAt: now, by: "agentcutover rollback" }, { merge: true });
    } else if (action !== "status") throw new Error("action must be status, pause, resume or rollback");
    // Instances cache the switch for 15 s.
    notice(`agentcutover ${action}: ${await flags(db, project)}`);
    if (action === "status") {
      const urls = [];
      for (const svc of ["igwebhook", "wawebhook", "liwebhook", "lioauth", "leadintake"]) urls.push(`${svc}=${(await serviceUrl(project, svc)) || "missing"}`);
      notice(`agentcutover status: ${project} services ${urls.join(" ")}`);
    }
  }

  async function agentcleanup(db, arg) {
    const project = needProject(arg);
    const get = await gapi(`https://cloudresourcemanager.googleapis.com/v1/projects/${project}:getIamPolicy`, { method: "POST", body: { options: { requestedPolicyVersion: 3 } }, project });
    if (!get.ok) { notice(`agentcleanup: ${project} policy not readable (${get.short}): access already removed`); return; }
    const me = `serviceAccount:${CI_ACCOUNT}`;
    const roles = (get.json.bindings || []).filter((b) => b.members.includes(me)).map((b) => b.role);
    get.json.bindings = (get.json.bindings || []).map((b) => ({ ...b, members: b.members.filter((m) => m !== me) })).filter((b) => b.members.length);
    const set = await gapi(`https://cloudresourcemanager.googleapis.com/v1/projects/${project}:setIamPolicy`, { method: "POST", body: { policy: get.json }, project });
    if (!set.ok) throw new Error(`setIamPolicy ${set.short}`);
    await new Promise((r) => setTimeout(r, 60_000));
    const check = await gapi(`https://cloudresourcemanager.googleapis.com/v1/projects/${project}:getIamPolicy`, { method: "POST", body: {}, project });
    notice(`agentcleanup: removed ${roles.join(", ") || "no roles"} from the CI account on ${project}; re-check ${check.ok ? "STILL HAS ACCESS (IAM may take a few minutes)" : `refused (${check.status}) = access gone`}`);
  }

  /** Who may use the console: `agentoperator <project> add|remove <email>` (the email is printed masked only). */
  async function agentoperator(db, arg) {
    const project = needProject(arg);
    const [, action, email] = String(arg || "").trim().split(/\s+/);
    if (!["add", "remove", "list"].includes(action || "")) throw new Error("code: <project> add|remove <email> | <project> list");
    const ref = targetDb(project).collection("app_config").doc("instagram_console");
    const mask = (e) => e.replace(/^(.).*(@.*)$/, "$1***$2");
    if (action !== "list") {
      const e = String(email || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new Error("a valid email is needed");
      await ref.set({ operators: action === "add" ? admin.firestore.FieldValue.arrayUnion(e) : admin.firestore.FieldValue.arrayRemove(e), updatedAt: Date.now() }, { merge: true });
    }
    const ops = ((await ref.get()).data() || {}).operators || [];
    notice(`agentoperator: ${ops.length} operator(s): ${ops.map(mask).join(", ") || "none"}`);
  }

  return { agentquiet, agentbootstrap, agentcopy, agentcutover, agentcleanup, agentoperator };
};
