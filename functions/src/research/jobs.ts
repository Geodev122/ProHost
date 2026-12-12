import * as admin from "firebase-admin";
import * as logger from "firebase-functions/logger";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { google } from "googleapis";
import "../lib/admin";
import { sendEmail } from "../lib/email";
import { ONE_INSTANCE } from "../lib/eventAge";
import { runAs } from "../lib/runtimeIdentity";
import { Budget } from "./budget";
import { configRef, loadConfig, loadSecrets, workspaceIdFor } from "./config";
import { buildDigest } from "./digest";
import { makeClient } from "./llm";
import { MetaError, businessDiscovery, hashtagId, hashtagMedia, pagesSearch } from "./metaFb";
import { checkHeader, readSheetIndex } from "./sheetWriter";
import * as store from "./store";
import { strategize } from "./strategist";
import { TIME_ZONE, beirutDay, planToday, runResearch } from "./worker";
import { webSearch } from "./webSearch";

/**
 * Cloud Functions of the research agent (docs/RESEARCH_AGENT.md). All idle until `app_config/research.enabled` is true
 * (Maintenance `researchsetup on`). Times are Beirut time.
 *   researchPlan    05:30  build today's plan
 *   researchWork    hourly 06:00–14:00  run the plan and its follow-ups (540 s each)
 *   researchDigest  19:00  email the day's prospects (+ the weekly strategist on Sundays)
 *   onResearchRequest      Maintenance requests: probe, run, plan, digest
 */

export const ADMIN_INBOX = "admin@pro-host.tech";

/** Configured recipients, else the admin inbox + every ADMIN account's email. */
export async function digestRecipients(configured: string[]): Promise<string[]> {
  if (configured.length) return configured;
  const snap = await admin.firestore().collection("user_profiles").where("role", "==", "ADMIN").limit(10).get();
  const emails = snap.docs.map((d) => String(d.get("email") ?? "").trim().toLowerCase()).filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e));
  return [...new Set([ADMIN_INBOX, ...emails])];
}

export async function sendDigest(day = beirutDay(), opts: { to?: string[]; force?: boolean } = {}): Promise<{ sent: number; subject: string; prospects: number }> {
  const cfg = await loadConfig();
  const run = await store.loadRun(day);
  if (run?.digestSentAt && !opts.force) return { sent: 0, subject: "already sent", prospects: 0 };
  const prospects = (await store.prospectsFoundOn(day)).filter((p) => p.sheet !== "skipped");
  const budget = new Budget(cfg.caps, run?.used);
  const health = [...new Set(run?.errors ?? [])].slice(-5);
  if (!cfg.enabled) health.unshift("agent is switched off");
  const d = buildDigest({
    day, mode: cfg.mode, prospects, demand: run?.demand ?? [], counts: run?.counts ?? {}, budgetLine: budget.summary(), health,
    sheetUrl: `https://docs.google.com/spreadsheets/d/${cfg.sheetId}/edit`,
  });
  const to = opts.to?.length ? opts.to : await digestRecipients(cfg.digestTo);
  let sent = 0;
  for (const addr of to) {
    if (await sendEmail({ to: addr, subject: d.subject, html: d.html, text: d.text, headers: { "X-ProHost-Tags": "research-digest" } })) sent++;
  }
  await store.runRef(day).set({ day, digestSentAt: Date.now() }, { merge: true });
  return { sent, subject: d.subject, prospects: prospects.length };
}

/** Sundays: the strategist proposes new hashtags/queries from the week's High-fit finds. */
async function weeklyStrategist(day: string): Promise<string> {
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, weekday: "short" }).format(new Date());
  if (weekday !== "Sun") return "";
  const [cfg, secrets, stats] = await Promise.all([loadConfig(), loadSecrets(), store.loadStats()]);
  if (!secrets.anthropicKey) return "no Anthropic key";
  const since = Date.now() - 7 * 86_400_000;
  const snap = await admin.firestore().collection(store.PROSPECTS).where("fit", "==", "High").limit(200).get();
  const best = snap.docs.map((d) => d.data() as import("./prospect").Prospect).filter((p) => p.foundAt >= since);
  const r = await strategize(makeClient(secrets.anthropicKey, await workspaceIdFor(cfg)), cfg.model, best, stats);
  await store.saveStats(stats);
  const run = await store.loadRun(day);
  if (run) { const b = new Budget(cfg.caps, run.used); b.spend(r.spend); await store.runRef(day).set({ used: b.used }, { merge: true }); }
  return r.error ? `strategist: ${r.error}` : `strategist added: ${r.added.join(" | ") || "nothing"}`;
}

/** What works right now: Meta (Business Discovery, hashtags, Pages), Claude web search, the sheet. Saves `probe`. */
export async function probe(): Promise<Record<string, unknown>> {
  const cfg = await loadConfig();
  const secrets = await loadSecrets();
  const out: Record<string, unknown> = {};
  const notes: string[] = [];
  const meta = secrets.metaToken && secrets.igUserId ? { token: secrets.metaToken, igUserId: secrets.igUserId } : null;
  const why = (e: unknown) => (e instanceof MetaError ? `${e.kind} (${e.code}/${e.subcode}): ${e.message.slice(0, 140)}` : String((e as Error)?.message ?? e).slice(0, 160));
  if (!meta) { notes.push("Meta: no System User token stored (Maintenance researchsetup)"); out.discovery = out.hashtags = out.pages = false; }
  else {
    try { const p = await businessDiscovery(meta, "instagram", 1); out.discovery = Boolean(p.id); notes.push(`Business Discovery OK (@${p.username})`); }
    catch (e) { out.discovery = false; notes.push(`Business Discovery: ${why(e)}`); }
    try {
      const id = await hashtagId(meta, "clinicforrent");
      const m = await hashtagMedia(meta, id, "top_media", 5);
      const stats = await store.loadStats();
      stats.hashtags.clinicforrent = beirutDay();
      await store.saveStats(stats);
      out.hashtags = true; notes.push(`Hashtag search OK (#clinicforrent: ${m.length} posts)`);
    } catch (e) { out.hashtags = false; notes.push(`Hashtag search: ${why(e)} — needs Meta App Review "Instagram Public Content Access"`); }
    try { const p = await pagesSearch(meta, "coworking Beirut", 3); out.pages = true; notes.push(`Pages search OK (${p.length} pages)`); }
    catch (e) { out.pages = false; notes.push(`Pages search: ${why(e)} — needs Meta App Review "Page Public Metadata Access"`); }
  }
  try {
    const h = await checkHeader(cfg.sheetId, cfg.sheetTab);
    const idx = await readSheetIndex(cfg.sheetId, cfg.sheetTab);
    let canEdit: boolean | null = null;
    try {
      const drive = google.drive({ version: "v3", auth: new google.auth.GoogleAuth({ scopes: ["https://www.googleapis.com/auth/drive.metadata.readonly"] }) });
      canEdit = Boolean((await drive.files.get({ fileId: cfg.sheetId, fields: "capabilities(canEdit)", supportsAllDrives: true })).data.capabilities?.canEdit);
    } catch { canEdit = null; }
    out.sheet = h.ok && canEdit !== false;
    notes.push(`Sheet: ${idx.rows} rows, header ${h.ok ? "OK" : `CHANGED (${h.found.slice(0, 15).join(" | ")})`}, ${canEdit === null ? "edit access unknown" : canEdit ? "can edit" : "READ-ONLY: share it with the functions service account as Editor"}`);
  } catch (e) { out.sheet = false; notes.push(`Sheet: ${String((e as Error)?.message ?? e).slice(0, 160)} — share it with the functions service account as Editor`); }
  if (!secrets.anthropicKey) { out.web = false; notes.push("Web search: no Anthropic API key"); }
  else {
    const r = await webSearch(makeClient(secrets.anthropicKey, await workspaceIdFor(cfg)), cfg.model, `"clinic for rent" Beirut`, { maxUses: 1 });
    out.web = !r.error;
    notes.push(r.error ? `Web search: ${r.error}` : `Web search OK (${r.hits.length} results, $${r.spend.usd.toFixed(4)})`);
  }
  await configRef().set({ probe: { ...out, checkedAt: Date.now(), notes } }, { merge: true });
  return { ...out, notes };
}

export const researchPlan = onSchedule({ ...runAs("triggers"), ...ONE_INSTANCE, schedule: "30 5 * * *", timeZone: TIME_ZONE, timeoutSeconds: 300, memory: "256MiB" }, async () => {
  const r = await planToday();
  if (r.status === "ok") logger.info("research_plan", { day: r.day, tasks: r.tasks });
  try {
    const pruned = await store.prune();
    if (Object.values(pruned).some((n) => n > 0)) logger.info("research_prune", pruned);
  } catch (e) {
    logger.warn("research_prune_failed", { error: String((e as Error)?.message ?? e).slice(0, 200) });
  }
});

export const researchWork = onSchedule({ ...runAs("triggers"), ...ONE_INSTANCE, schedule: "0 6-14 * * *", timeZone: TIME_ZONE, timeoutSeconds: 540, memory: "512MiB" }, async () => {
  try {
    const r = await runResearch({ maxMs: 480_000 });
    if (r.status !== "ok" && r.status !== "disabled") logger.info("research_work_skipped", { status: r.status });
  } catch (e) {
    logger.error("research_work_failed", { error: String((e as Error)?.message ?? e).slice(0, 300) });
  }
});

export const researchDigest = onSchedule({ ...runAs("triggers"), ...ONE_INSTANCE, schedule: "0 19 * * *", timeZone: TIME_ZONE, timeoutSeconds: 300, memory: "256MiB" }, async () => {
  const cfg = await loadConfig();
  if (!cfg.enabled) return;
  const day = beirutDay();
  try {
    const note = await weeklyStrategist(day);
    if (note) logger.info("research_strategist", { note });
  } catch (e) { logger.warn("research_strategist_failed", { error: String((e as Error)?.message ?? e).slice(0, 200) }); }
  const r = await sendDigest(day);
  logger.info("research_digest", { day, sent: r.sent, prospects: r.prospects });
});

/** Maintenance → `research_requests/{id}` { action: probe | run | plan | digest, arg }. Result written back to the doc. */
export const onResearchRequest = onDocumentCreated({ ...runAs("triggers"), document: `${store.REQUESTS}/{id}`, timeoutSeconds: 540, memory: "512MiB", maxInstances: 2 }, async (event) => {
  const ref = event.data?.ref;
  if (!ref) return;
  const action = String(event.data?.get("action") ?? "");
  const arg = String(event.data?.get("arg") ?? "");
  try {
    let result: unknown;
    if (action === "probe") result = await probe();
    else if (action === "run") {
      const minutes = Math.min(8, Math.max(1, Number(arg.match(/\d+/)?.[0] ?? 7)));
      result = await runResearch({ maxMs: minutes * 60_000, dryRun: !/\blive\b/.test(arg), force: true });
    } else if (action === "plan") result = await runResearch({ maxMs: 60_000, onlyPlan: true, force: true });
    else if (action === "digest") {
      const to = (arg.match(/to=([^\s]+)/)?.[1] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
      const day = arg.match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? beirutDay();
      result = await sendDigest(day, { to, force: true });
    } else result = { error: `unknown action ${action}` };
    await ref.update({ status: "done", result: JSON.stringify(result), finishedAt: Date.now() });
  } catch (e) {
    logger.warn("research_request_failed", { action, error: String((e as Error)?.message ?? e).slice(0, 200) });
    await ref.update({ status: "error", result: JSON.stringify({ message: String((e as Error)?.message ?? e).slice(0, 300) }), finishedAt: Date.now() });
  }
});
