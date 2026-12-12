import * as logger from "firebase-functions/logger";
import Anthropic from "@anthropic-ai/sdk";
import { Observation, Classification, classify, fitFor } from "./classify";
import { Budget } from "./budget";
import { ResearchConfig, ResearchSecrets, loadConfig, loadSecrets, workspaceIdFor } from "./config";
import { extractContacts, isLinkInBio, ownWebsite } from "./extract";
import { judge } from "./judge";
import { makeClient } from "./llm";
import { IgMedia, MetaCtx, MetaError, businessDiscovery, fbUrl, hashtagId, hashtagMedia, igUrl, pagesSearch } from "./metaFb";
import { buildPlan, feedbackWeights, recordYield, Stats } from "./plan";
import { Prospect, SourceName, identityKeys, mergeProspect, prospectId, sheetRow } from "./prospect";
import { SheetIndex, appendRows, readSheetIndex } from "./sheetWriter";
import { siteContacts } from "./siteContacts";
import * as store from "./store";
import { excerpt } from "./text";
import { webSearch } from "./webSearch";
import { createHash } from "crypto";

/**
 * One research run: plan (if today has none) → planned searches (web, hashtags, Facebook Pages) → follow-ups (Instagram
 * Business Discovery for usernames found, websites for contacts) → judge the unclear items → save prospects → append the
 * new High/Medium ones to the sheet (live mode). Bounded by `maxMs` and the daily budget; safe to run every hour.
 */

export const TIME_ZONE = "Asia/Beirut";

export function beirutDay(ms = Date.now()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
}

const sha = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 32);

export interface RunOptions { maxMs: number; dryRun?: boolean; force?: boolean; onlyPlan?: boolean }

export interface RunReport {
  day: string;
  status: "ok" | "disabled" | "busy";
  tasks: number;
  newProspects: number;
  sheetWorthy: number;
  written: number;
  pending: number;
  budget: string;
  errors: string[];
  sample: string[][];
}

interface Meta { source: SourceName; sourceLink: string; postUrl: string; contactOrigin: Prospect["contactOrigin"]; queryKey: string; excerptText: string }
interface Pending { obs: Observation; meta: Meta; cls: Classification; key: string }

class Run {
  readonly started = Date.now();
  readonly judgeBuf: Pending[] = [];
  newCount = 0;
  worthyCount = 0;
  client: Anthropic | null = null;
  meta: MetaCtx | null = null;
  sheet: SheetIndex = { keys: new Set(), feedback: [], rows: 0 };
  metaBroken = false;

  constructor(readonly cfg: ResearchConfig, readonly secrets: ResearchSecrets, readonly run: store.RunDoc, readonly stats: Stats,
    readonly budget: Budget, readonly opts: RunOptions) {}

  get day() { return this.run.day; }
  timeLeft(): number { return this.opts.maxMs - (Date.now() - this.started); }
  hasTime(reserveMs = 45_000): boolean { return this.timeLeft() > reserveMs; }
  count(k: string, n = 1) { this.run.counts[k] = (this.run.counts[k] ?? 0) + n; }
  error(e: string) { if (!this.run.errors.includes(e)) this.run.errors.push(e); logger.warn("research_error", { error: e }); }

  metaFailed(e: unknown, where: string): boolean {
    if (!(e instanceof MetaError)) { this.error(`${where}: ${String((e as Error)?.message ?? e).slice(0, 120)}`); return false; }
    if (e.kind === "auth" || e.kind === "permission") { this.error(`Meta ${e.kind} (${where}): ${e.message.slice(0, 120)}`); this.metaBroken = e.kind === "auth"; return true; }
    if (e.kind === "rate") { this.error(`Meta rate limit (${where})`); return true; }
    return false;
  }

  // ---- classification → prospect ---------------------------------------------------------------------------------

  async observe(obs: Observation, meta: Meta): Promise<void> {
    const cls = classify(obs);
    if (cls.needsJudge && this.client && this.budget.can("judgeItems")) {
      this.judgeBuf.push({ obs, meta, cls, key: `i${this.judgeBuf.length}` });
      if (this.judgeBuf.length >= 20) await this.flushJudge();
      return;
    }
    await this.finalize(obs, meta, cls);
  }

  async flushJudge(): Promise<void> {
    const batch = this.judgeBuf.splice(0, this.judgeBuf.length);
    if (!batch.length) return;
    let verdicts = new Map<string, Awaited<ReturnType<typeof judge>>["verdicts"][number]>();
    if (this.client && this.budget.can("judgeItems", batch.length)) {
      const text = (p: Pending) => [p.obs.name && `Name: ${p.obs.name}`, p.obs.username && `Instagram: @${p.obs.username}`, p.obs.category && `Category: ${p.obs.category}`,
        p.obs.bio && `Bio: ${p.obs.bio}`, p.obs.caption && `Text: ${p.obs.caption}`, p.obs.city && `City: ${p.obs.city}`].filter(Boolean).join("\n");
      const r = await judge(this.client, this.cfg.model, batch.map((p) => ({ key: p.key, text: text(p) })));
      this.budget.take("judgeItems", batch.length);
      this.budget.spend(r.spend);
      if (r.error) this.error(`judge: ${r.error}`);
      verdicts = new Map(r.verdicts.map((v) => [v.key, v]));
    }
    for (const p of batch) {
      const v = verdicts.get(p.key);
      if (v) {
        const direct = p.cls.phones.length > 0 || p.cls.emails.length > 0;
        const reachable = direct || Boolean(p.obs.profileUrl || p.obs.username);
        p.cls.intent = v.intent;
        p.cls.segment = v.segment ?? (v.intent === "offering" || v.intent === "owner" ? p.cls.segment : null);
        p.cls.lebanon = v.lebanon ?? p.cls.lebanon;
        p.cls.city = p.cls.city || v.city;
        p.cls.fit = fitFor({ intent: p.cls.intent, segment: p.cls.segment, lebanon: p.cls.lebanon, fresh: p.cls.fresh, direct, reachable });
        p.cls.reasons.push(`judge: ${v.reason}`);
        if (v.contactName) (p.obs as Observation & { contactName?: string }).contactName = v.contactName;
      }
      await this.finalize(p.obs, p.meta, p.cls, Boolean(v));
    }
  }

  async finalize(obs: Observation, meta: Meta, cls: Classification, judged = false): Promise<void> {
    if (cls.intent === "seeking") {
      if (cls.lebanon !== false && this.run.demand.length < 40) {
        this.run.demand.push({ text: excerpt(meta.excerptText || obs.caption || obs.bio || "", 160), link: meta.postUrl || meta.sourceLink, city: cls.city, at: obs.postedAt ?? "" });
        this.count("demand");
      }
      return;
    }
    if (!cls.fit || cls.segment === null) return;
    const p: Prospect = {
      id: "", keys: [], name: obs.name || (obs.username ? `@${obs.username}` : ""), contactName: (obs as Observation & { contactName?: string }).contactName ?? "",
      segment: cls.segment, intent: cls.intent, fit: cls.fit, city: cls.city, phones: cls.phones, emails: cls.emails,
      website: cls.website && !isLinkInBio(cls.website) ? cls.website : "", instagram: obs.username ?? "",
      facebook: obs.source === "fb_page" ? meta.sourceLink : "", sourceLink: meta.sourceLink, postUrl: meta.postUrl,
      postedAt: obs.postedAt ?? "", excerpt: excerpt(meta.excerptText || obs.caption || obs.bio || "", 200), source: meta.source,
      contactOrigin: cls.phones.length || cls.emails.length ? meta.contactOrigin : "", reasons: cls.reasons, judged,
      foundDay: this.day, foundAt: Date.now(), queryKey: meta.queryKey, sheet: "low", sheetNote: "",
    };
    if (!p.name) p.name = p.website ? new URL(p.website).hostname.replace(/^www\./, "") : "(unnamed)";
    p.keys = identityKeys(p);
    if (!p.keys.length) p.keys = [`url:${sha(p.sourceLink || p.postUrl)}`];
    const worthy = p.fit === "High" || p.fit === "Medium";

    const prev = await store.findExisting(p.keys);
    if (prev) {
      const merged = mergeProspect(prev, p);
      const nowWorthy = merged.fit === "High" || merged.fit === "Medium";
      if (prev.sheet === "low" && nowWorthy) merged.sheet = "pending";
      await store.saveProspect(merged);
      this.count("src_seen_again");
      return;
    }
    p.id = prospectId(p.keys);
    if (p.keys.some((k) => this.sheet.keys.has(k))) { p.sheet = "skipped"; p.sheetNote = "already in the sheet"; this.count("already_in_sheet"); }
    else if (worthy) {
      const blocked = await store.suppressedEmails(p.emails);
      if (blocked.size) { p.emails = p.emails.filter((e) => !blocked.has(e)); p.sheetNote = "unsubscribed address removed"; }
      p.sheet = p.emails.length || p.phones.length || p.fit === "Medium" ? "pending" : "low";
    }
    await store.saveProspect(p);
    if (p.sheet === "skipped") return;
    this.newCount++;
    if (p.sheet === "pending") {
      this.worthyCount++;
      this.count(`src_${p.source}`);
    } else this.count("low");
  }

  // ---- sources --------------------------------------------------------------------------------------------------

  async webTask(t: store.TaskState): Promise<void> {
    if (!this.client) { t.status = "skipped"; t.note = "no Anthropic key"; return; }
    if (!this.budget.can("webSearches")) { t.status = "skipped"; t.note = "daily cap"; return; }
    const r = await webSearch(this.client, this.cfg.model, t.query, { city: t.city });
    this.budget.take("webSearches", Math.max(1, r.spend.webSearches));
    this.budget.spend(r.spend);
    this.count("web_queries");
    if (r.error) { this.error(`web search: ${r.error}`); t.status = "failed"; t.note = r.error.slice(0, 80); return; }
    const seen = await store.seenRecently(r.hits.map((h) => `url_${sha(h.url + h.name)}`), 30);
    for (const h of r.hits) {
      if (seen.has(`url_${sha(h.url + h.name)}`)) continue;
      const fromIg = /instagram\.com\//i.test(h.url);
      const fromFb = /facebook\.com\//i.test(h.url);
      const obs: Observation = {
        source: "web", name: h.name, caption: `${h.title}\n${h.snippet}`, website: h.website || (!fromIg && !fromFb ? ownWebsite([h.url]) : ""),
        postedAt: h.postedAt || undefined, city: h.city || undefined, username: h.instagram || undefined,
        profileUrl: h.instagram ? igUrl(h.instagram) : fromFb ? h.url : undefined,
      };
      await this.observe(obs, {
        source: fromIg || h.instagram ? "Instagram" : fromFb ? "Facebook" : "Web", sourceLink: h.instagram ? igUrl(h.instagram) : h.url, postUrl: h.url,
        contactOrigin: "Web (unverified)", queryKey: t.key, excerptText: h.snippet,
      });
      if (h.instagram) await store.enqueue("discovery", h.instagram, 3, this.day);
      for (const m of extractContacts(h.snippet).mentions.slice(0, 3)) await store.enqueue("discovery", m, 2, this.day);
      if (obs.website) await store.enqueue("site", obs.website, 2, this.day);
    }
    await store.markSeen(r.hits.map((h) => `url_${sha(h.url + h.name)}`));
    t.status = "done";
  }

  async hashtagTask(t: store.TaskState): Promise<void> {
    if (!this.meta || this.metaBroken) { t.status = "skipped"; t.note = "Meta not connected"; return; }
    if (!this.budget.can("hashtags")) { t.status = "skipped"; t.note = "daily cap"; return; }
    let media: IgMedia[] = [];
    try {
      const id = await hashtagId(this.meta, t.query);
      this.stats.hashtags[t.query] = this.day;
      this.budget.take("hashtags");
      const [recent, top] = await Promise.all([hashtagMedia(this.meta, id, "recent_media"), hashtagMedia(this.meta, id, "top_media")]);
      media = [...new Map([...recent, ...top].map((m) => [m.id, m])).values()];
    } catch (e) {
      this.metaFailed(e, `hashtag #${t.query}`);
      t.status = "failed"; t.note = String((e as Error).message).slice(0, 80); return;
    }
    this.count("hashtag_posts", media.length);
    const seen = await store.seenRecently(media.map((m) => `media_${m.id}`), 120);
    for (const m of media) {
      if (seen.has(`media_${m.id}`) || !m.caption) continue;
      const obs: Observation = { source: "ig_post", caption: m.caption, postedAt: m.timestamp, profileUrl: m.permalink };
      await this.observe(obs, { source: "Instagram", sourceLink: m.permalink ?? "", postUrl: m.permalink ?? "", contactOrigin: "Instagram", queryKey: t.key, excerptText: m.caption });
      const offering = classify(obs).intent === "offering";
      for (const u of extractContacts(m.caption).mentions.slice(0, 3)) await store.enqueue("discovery", u, offering ? 5 : 1, this.day);
    }
    await store.markSeen(media.map((m) => `media_${m.id}`));
    t.status = "done";
  }

  async pagesTask(t: store.TaskState): Promise<void> {
    if (!this.meta || this.metaBroken) { t.status = "skipped"; t.note = "Meta not connected"; return; }
    if (!this.budget.can("pageSearches")) { t.status = "skipped"; t.note = "daily cap"; return; }
    let pages;
    try {
      pages = await pagesSearch(this.meta, t.query);
      this.budget.take("pageSearches");
    } catch (e) {
      this.metaFailed(e, `pages "${t.query}"`);
      t.status = "failed"; t.note = String((e as Error).message).slice(0, 80); return;
    }
    const seen = await store.seenRecently(pages.map((p) => `page_${p.id}`), 90);
    for (const pg of pages) {
      if (seen.has(`page_${pg.id}`)) continue;
      const link = fbUrl(pg);
      await this.observe({
        source: "fb_page", name: pg.name, category: pg.category, bio: [pg.about, pg.description, pg.address].filter(Boolean).join("\n"),
        phones: pg.phone ? [pg.phone] : [], emails: pg.emails ?? [], website: pg.website, city: pg.city, country: pg.country, profileUrl: link,
      }, { source: "Facebook", sourceLink: link, postUrl: link, contactOrigin: "Facebook", queryKey: t.key, excerptText: pg.about ?? pg.description ?? "" });
      if (pg.website && !(pg.emails ?? []).length) await store.enqueue("site", pg.website, 2, this.day);
    }
    await store.markSeen(pages.map((p) => `page_${p.id}`));
    t.status = "done";
  }

  /** Instagram lookups for usernames found in posts, search results and seeds. */
  async discoveryStage(): Promise<void> {
    if (!this.meta || this.metaBroken || !this.cfg.sources.discovery) return;
    const n = Math.max(0, this.cfg.caps.discovery - this.budget.used.discovery);
    for (const f of await store.pendingFollowUps("discovery", Math.min(n, 60))) {
      if (!this.hasTime() || !this.budget.can("discovery") || this.metaBroken) break;
      this.budget.take("discovery");
      try {
        const prof = await businessDiscovery(this.meta, f.target);
        this.count("ig_profiles");
        const base: Observation = { source: "ig_profile", name: prof.name || prof.username, username: prof.username, bio: prof.biography, website: prof.website, profileUrl: igUrl(prof.username) };
        // The account's most telling recent post: a fresh offer beats an old one beats none.
        let best: IgMedia | undefined;
        let bestScore = -1;
        for (const m of prof.media) {
          if (!m.caption) continue;
          const c = classify({ ...base, caption: m.caption, postedAt: m.timestamp });
          const score = (c.intent === "offering" ? 2 : 0) + (c.fresh ? 1 : 0);
          if (score > bestScore) { best = m; bestScore = score; }
        }
        const obs: Observation = best && bestScore >= 2 ? { ...base, caption: best.caption, postedAt: best.timestamp } : base;
        const link = igUrl(prof.username);
        await this.observe(obs, {
          source: "Instagram", sourceLink: link, postUrl: obs.caption ? best?.permalink ?? link : link, contactOrigin: "Instagram",
          queryKey: `disc|${f.prio}`, excerptText: obs.caption ?? prof.biography ?? "",
        });
        const site = prof.website ?? "";
        const bioContacts = extractContacts(`${prof.biography ?? ""}\n${site}`);
        if (site && (isLinkInBio(site) || !bioContacts.emails.length)) await store.enqueue("site", site, 3, this.day);
        await store.finishFollowUp(f.id, "done");
      } catch (e) {
        const stop = this.metaFailed(e, `Instagram @${f.target}`);
        await store.finishFollowUp(f.id, "failed", e instanceof MetaError ? e.kind : "error");
        if (stop) break;
      }
    }
  }

  /** Website / link-in-bio reads for contacts; updates the prospect that pointed to the site. */
  async siteStage(): Promise<void> {
    if (!this.cfg.sources.sites) return;
    for (const f of await store.pendingFollowUps("site", 40)) {
      if (!this.hasTime() || !this.budget.can("siteFetches", 3)) break;
      const c = await siteContacts(f.target, 3);
      this.budget.take("siteFetches", c.pagesRead);
      this.count("site_reads");
      await store.finishFollowUp(f.id, c.blocked ? "failed" : "done", c.blocked ?? "");
      if (c.blocked || (!c.phones.length && !c.emails.length)) continue;
      const prev = await store.findExisting(identityKeys({ instagram: "", facebook: "", website: f.target, phones: [], emails: [], name: "" }));
      if (!prev) continue;
      const before = prev.fit;
      const merged = mergeProspect(prev, { ...prev, phones: c.phones.slice(0, 3), emails: c.emails.slice(0, 3) });
      if (!prev.phones.length && !prev.emails.length) merged.contactOrigin = "Website";
      const fit = fitFor({ intent: merged.intent, segment: merged.segment, lebanon: true, fresh: null, direct: true, reachable: true });
      if (fit && (fit === "High" || (fit === "Medium" && merged.fit === "Low"))) merged.fit = fit;
      if (merged.sheet === "low" && merged.fit !== "Low") merged.sheet = "pending";
      await store.saveProspect(merged);
      if (before === "Low" && merged.fit !== "Low") this.count("upgraded_by_website");
    }
  }

  async writeSheet(): Promise<{ written: number; pending: number; sample: string[][] }> {
    const pending = await store.pendingSheetProspects();
    const rows = pending.map(sheetRow);
    if (this.cfg.mode !== "live" || this.opts.dryRun || !rows.length) return { written: 0, pending: rows.length, sample: rows.slice(0, 5) };
    try {
      await appendRows(this.cfg.sheetId, this.cfg.sheetTab, rows);
      await store.markSheet(pending.map((p) => p.id), "written");
      this.count("written", rows.length);
      return { written: rows.length, pending: 0, sample: rows.slice(0, 5) };
    } catch (e) {
      this.error(`sheet write: ${String((e as Error)?.message ?? e).slice(0, 160)}`);
      return { written: 0, pending: rows.length, sample: rows.slice(0, 5) };
    }
  }
}

export async function runResearch(opts: RunOptions): Promise<RunReport> {
  const cfg = await loadConfig();
  const day = beirutDay();
  const empty = (status: RunReport["status"]): RunReport => ({ day, status, tasks: 0, newProspects: 0, sheetWorthy: 0, written: 0, pending: 0, budget: "", errors: [], sample: [] });
  if (!cfg.enabled && !opts.force) return empty("disabled");
  if (!(await store.acquireLock(day, opts.maxMs + 60_000))) return empty("busy");
  try {
    const [secrets, stats, existing] = await Promise.all([loadSecrets(), store.loadStats(), store.loadRun(day)]);
    const run: store.RunDoc = existing ?? { day, tasks: [], used: {}, counts: {}, demand: [], errors: [] };
    const budget = new Budget(cfg.caps, run.used);
    const r = new Run(cfg, secrets, run, stats, budget, opts);

    try { r.sheet = await readSheetIndex(cfg.sheetId, cfg.sheetTab); }
    catch (e) { r.error(`sheet read: ${String((e as Error)?.message ?? e).slice(0, 160)}`); }

    if (!run.plannedAt) {
      if (r.sheet.feedback.length) stats.segmentWeights = feedbackWeights(r.sheet.feedback);
      run.tasks = buildPlan(cfg, stats, day).map((t) => ({ ...t, status: "pending" as const }));
      run.plannedAt = Date.now();
      for (const s of cfg.seeds) await store.enqueue("discovery", s, 4, day);
    }
    if (opts.onlyPlan) { await store.saveRun(run); await store.saveStats(stats); return { ...empty("ok"), tasks: run.tasks.length }; }

    if (secrets.anthropicKey) r.client = makeClient(secrets.anthropicKey, await workspaceIdFor(cfg));
    if (secrets.metaToken && secrets.igUserId) r.meta = { token: secrets.metaToken, igUserId: secrets.igUserId };

    let tasksRun = 0;
    for (const t of run.tasks) {
      if (t.status !== "pending") continue;
      if (!r.hasTime(90_000)) break;
      const before = r.worthyCount;
      if (t.kind === "web") await r.webTask(t);
      else if (t.kind === "hashtag") await r.hashtagTask(t);
      else await r.pagesTask(t);
      if ((t.status as store.TaskState["status"]) === "done") { t.found = r.worthyCount - before; recordYield(stats, t.key, t.found, day); }
      tasksRun++;
      await store.saveRun({ ...run, used: budget.used });
    }
    await r.flushJudge();
    if (r.hasTime()) await r.discoveryStage();
    await r.flushJudge();
    if (r.hasTime()) await r.siteStage();
    const sheetOut = await r.writeSheet();

    run.used = budget.used;
    await store.saveRun(run);
    await store.saveStats(stats);
    logger.info("research_run", { day, tasks: tasksRun, new: r.newCount, worthy: r.worthyCount, written: sheetOut.written, budget: budget.summary() });
    return {
      day, status: "ok", tasks: tasksRun, newProspects: r.newCount, sheetWorthy: r.worthyCount, written: sheetOut.written, pending: sheetOut.pending,
      budget: budget.summary(), errors: run.errors.slice(-10), sample: sheetOut.sample,
    };
  } finally {
    await store.releaseLock(day);
  }
}

export async function planToday(): Promise<RunReport> {
  return runResearch({ maxMs: 60_000, onlyPlan: true });
}
