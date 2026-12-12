import * as admin from "firebase-admin";
import { Priority, SEGMENTS } from "./signals";

/**
 * Research agent settings: `app_config/research` (switches, caps, recipients, learned state) and
 * `app_config/research_secrets` (Meta System User token, Anthropic key). Both are server-only (firestore.rules).
 * Written by Maintenance `researchsetup`; never by a client.
 */

export type SourceSwitch = "auto" | "on" | "off";

export interface Caps {
  /** Claude web searches per day (≈ $0.01 each). */
  webSearches: number;
  /** Unclear items sent to the Haiku judge per day. */
  judgeItems: number;
  /** New Instagram hashtags per day (Meta allows 30 unique per rolling 7 days). */
  hashtags: number;
  /** Instagram Business Discovery lookups per day. */
  discovery: number;
  /** Facebook Pages searches per day. */
  pageSearches: number;
  /** Website / link-in-bio page fetches per day. */
  siteFetches: number;
  /** Hard stop for paid calls (Claude tokens + web searches), in US dollars per day. */
  dollars: number;
}

export const DEFAULT_CAPS: Caps = { webSearches: 20, judgeItems: 60, hashtags: 4, discovery: 150, pageSearches: 60, siteFetches: 200, dollars: 0.5 };

export interface ResearchConfig {
  enabled: boolean;
  /** dry-run: everything runs and the digest is sent, but nothing is written to the sheet. */
  mode: "dry-run" | "live";
  sheetId: string;
  sheetTab: string;
  digestTo: string[];
  model: string;
  workspaceId: string;
  caps: Caps;
  /** Per-segment overrides: { "11": { priority: "target" }, "16": { enabled: false } }. */
  segments: Record<string, { priority?: Priority; enabled?: boolean }>;
  sources: { discovery: boolean; hashtags: SourceSwitch; pages: SourceSwitch; web: boolean; sites: boolean; linkedin: boolean };
  /** Instagram usernames the owner wants examined (plus everything the agent discovers). */
  seeds: string[];
  /** What Maintenance `researchprobe` found working (drives the "auto" sources). */
  probe: { discovery?: boolean; hashtags?: boolean; pages?: boolean; sheet?: boolean; web?: boolean; checkedAt?: number; notes?: string[] };
}

export interface ResearchSecrets {
  metaToken: string;
  igUserId: string;
  pageId: string;
  anthropicKey: string;
}

/** ProHost Premium Leads (the sheet behind the ProHost Premium Management page). */
export const DEFAULT_SHEET_ID = "1v4yR7f1SqMJo9sC94V12feQoRmnT9nHwQDb0yR63CqE";
export const DEFAULT_MODEL = "claude-haiku-5-5";

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : d);
const sw = (v: unknown): SourceSwitch => (v === "on" || v === "off" ? v : "auto");

export function parseConfig(d: Record<string, unknown> | undefined): ResearchConfig {
  const x = d ?? {};
  const caps = (x.caps ?? {}) as Record<string, unknown>;
  const src = (x.sources ?? {}) as Record<string, unknown>;
  return {
    enabled: x.enabled === true,
    mode: x.mode === "live" ? "live" : "dry-run",
    sheetId: str(x.sheetId) || DEFAULT_SHEET_ID,
    sheetTab: str(x.sheetTab) || "Leads",
    digestTo: Array.isArray(x.digestTo) ? x.digestTo.map(str).filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) : [],
    model: str(x.model) || DEFAULT_MODEL,
    workspaceId: str(x.workspaceId),
    caps: Object.fromEntries(Object.entries(DEFAULT_CAPS).map(([k, v]) => [k, num(caps[k], v)])) as unknown as Caps,
    segments: (x.segments && typeof x.segments === "object" ? x.segments : {}) as ResearchConfig["segments"],
    sources: {
      discovery: src.discovery !== false, hashtags: sw(src.hashtags), pages: sw(src.pages),
      web: src.web !== false, sites: src.sites !== false, linkedin: src.linkedin === true,
    },
    seeds: Array.isArray(x.seeds) ? x.seeds.map((s) => str(s).replace(/^@/, "").toLowerCase()).filter(Boolean) : [],
    probe: (x.probe ?? {}) as ResearchConfig["probe"],
  };
}

/** A source set to "auto" runs only after the probe proved it works (hashtags and Pages need Meta App Review). */
export function sourceOn(cfg: ResearchConfig, s: "hashtags" | "pages"): boolean {
  const v = cfg.sources[s];
  return v === "on" || (v === "auto" && cfg.probe[s] === true);
}

/** Segment priority after the owner's overrides; null = switched off. */
export function segmentPriority(cfg: ResearchConfig, id: number): Priority | null {
  const o = cfg.segments[String(id)] ?? {};
  if (o.enabled === false) return null;
  return o.priority ?? SEGMENTS.find((s) => s.id === id)?.priority ?? null;
}

export const configRef = () => admin.firestore().collection("app_config").doc("research");
export const secretsRef = () => admin.firestore().collection("app_config").doc("research_secrets");

export async function loadConfig(): Promise<ResearchConfig> {
  return parseConfig((await configRef().get()).data());
}

/** Secrets; the Anthropic key falls back to the one the Instagram agent already has. */
export async function loadSecrets(): Promise<ResearchSecrets> {
  const [s, ig] = await Promise.all([secretsRef().get(), admin.firestore().collection("app_config").doc("instagram").get()]);
  const d = s.data() ?? {};
  const i = ig.data() ?? {};
  return {
    metaToken: str(d.metaToken),
    igUserId: str(d.igUserId),
    pageId: str(d.pageId),
    anthropicKey: str(d.anthropicKey) || str(i.anthropicKey),
  };
}

/** Workspace id for keys not tied to one workspace (the Instagram agent's setting is reused). */
export async function workspaceIdFor(cfg: ResearchConfig): Promise<string> {
  if (cfg.workspaceId) return cfg.workspaceId;
  const ig = (await admin.firestore().collection("app_config").doc("instagram").get()).data() ?? {};
  return str((ig.ai as Record<string, unknown> | undefined)?.workspaceId);
}
