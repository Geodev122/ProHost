/**
 * Meta Graph API through Facebook Login (graph.facebook.com), with the System User token from `app_config/research_secrets`.
 * The Instagram agent's Instagram-Login client (instagram/graph.ts) can't do Business Discovery or hashtag search, hence
 * this separate, read-only client. The token travels only in the Authorization header and never in a URL, log or error.
 *
 * - Business Discovery: another professional account's public profile + recent posts, by username.
 * - Hashtag search: recent/top public posts for a hashtag (needs "Instagram Public Content Access"; 30 tags / 7 days).
 * - Pages search: public Facebook Pages by keyword (needs "Page Public Metadata Access").
 */

export const GRAPH = "https://graph.facebook.com/v23.0";

export type MetaErrorKind = "auth" | "permission" | "rate" | "notfound" | "other";

export class MetaError extends Error {
  constructor(public kind: MetaErrorKind, public code: number, public subcode: number, message: string) {
    super(message);
  }
}

export function classifyMetaError(status: number, code: number, subcode: number): MetaErrorKind {
  if (code === 190 || status === 401) return "auth";
  if ([4, 17, 32, 613, 80001, 80002].includes(code) || subcode === 2207042 || status === 429) return "rate";
  if (code === 10 || (code >= 200 && code < 300) || status === 403) return "permission";
  if (code === 110 || code === 803 || subcode === 2207013 || subcode === 33 || status === 404) return "notfound";
  return "other";
}

export interface MetaCtx { token: string; igUserId: string; fetchImpl?: typeof fetch }

async function get<T>(ctx: MetaCtx, path: string, params: Record<string, string>): Promise<T> {
  const qs = new URLSearchParams(params).toString();
  const res = await (ctx.fetchImpl ?? fetch)(`${GRAPH}/${path}${qs ? `?${qs}` : ""}`, {
    headers: { Authorization: `Bearer ${ctx.token}` },
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  let body: Record<string, unknown> = {};
  try { body = JSON.parse(text) as Record<string, unknown>; } catch { /* not JSON */ }
  const err = body.error as { message?: string; code?: number; error_subcode?: number } | undefined;
  if (!res.ok || err) {
    const code = Number(err?.code ?? 0);
    const sub = Number(err?.error_subcode ?? 0);
    const msg = String(err?.message ?? `HTTP ${res.status}`).replace(/access_token=[^&\s]+/g, "access_token=…").slice(0, 300);
    throw new MetaError(classifyMetaError(res.status, code, sub), code, sub, msg);
  }
  return body as T;
}

export interface IgMedia { id: string; caption?: string; permalink?: string; timestamp?: string; media_type?: string; like_count?: number; comments_count?: number }

export interface IgProfile {
  id: string;
  username: string;
  name?: string;
  biography?: string;
  website?: string;
  followers_count?: number;
  media_count?: number;
  media: IgMedia[];
}

const MEDIA_FIELDS = "id,caption,permalink,timestamp,media_type,like_count,comments_count";

/** Public profile + last `posts` captions of a professional Instagram account. Throws MetaError("notfound") for personal/missing accounts. */
export async function businessDiscovery(ctx: MetaCtx, username: string, posts = 12): Promise<IgProfile> {
  const u = username.replace(/^@/, "").trim().toLowerCase();
  if (!/^[a-z0-9._]{1,30}$/.test(u)) throw new MetaError("notfound", 0, 0, "invalid username");
  const fields = `business_discovery.username(${u}){id,username,name,biography,website,followers_count,media_count,media.limit(${posts}){${MEDIA_FIELDS}}}`;
  const r = await get<{ business_discovery?: Record<string, unknown> }>(ctx, ctx.igUserId, { fields });
  const bd = r.business_discovery;
  if (!bd) throw new MetaError("notfound", 0, 0, "no business_discovery in response");
  const media = ((bd.media as { data?: IgMedia[] } | undefined)?.data ?? []);
  return {
    id: String(bd.id ?? ""), username: String(bd.username ?? u), name: bd.name as string | undefined,
    biography: bd.biography as string | undefined, website: bd.website as string | undefined,
    followers_count: bd.followers_count as number | undefined, media_count: bd.media_count as number | undefined, media,
  };
}

/** Hashtag name → id (each new name counts against Meta's 30 unique hashtags per rolling 7 days). */
export async function hashtagId(ctx: MetaCtx, tag: string): Promise<string> {
  const r = await get<{ data?: Array<{ id: string }> }>(ctx, "ig_hashtag_search", { user_id: ctx.igUserId, q: tag.replace(/^#/, "") });
  const id = r.data?.[0]?.id;
  if (!id) throw new MetaError("notfound", 0, 0, `hashtag not found: ${tag}`);
  return id;
}

/** Recent (last 24 h) or top public posts for a hashtag id. Posts carry no username: contacts come from the caption. */
export async function hashtagMedia(ctx: MetaCtx, id: string, edge: "recent_media" | "top_media", limit = 50): Promise<IgMedia[]> {
  const r = await get<{ data?: IgMedia[] }>(ctx, `${id}/${edge}`, { user_id: ctx.igUserId, fields: "id,caption,permalink,timestamp,media_type,like_count,comments_count", limit: String(limit) });
  return r.data ?? [];
}

export interface FbPage {
  id: string;
  name: string;
  link?: string;
  category?: string;
  about?: string;
  description?: string;
  phone?: string;
  emails?: string[];
  website?: string;
  address?: string;
  city?: string;
  country?: string;
  fanCount?: number;
  instagram?: string;
}

const PAGE_FIELDS_FULL = "id,name,link,category,about,description,phone,emails,website,single_line_address,location,fan_count";
const PAGE_FIELDS_MIN = "id,name,link,location";

function toPage(p: Record<string, unknown>): FbPage {
  const loc = (p.location ?? {}) as Record<string, unknown>;
  return {
    id: String(p.id ?? ""), name: String(p.name ?? ""), link: p.link as string | undefined, category: p.category as string | undefined,
    about: p.about as string | undefined, description: p.description as string | undefined, phone: p.phone as string | undefined,
    emails: Array.isArray(p.emails) ? (p.emails as unknown[]).map(String) : undefined, website: p.website as string | undefined,
    address: p.single_line_address as string | undefined, city: loc.city as string | undefined, country: loc.country as string | undefined,
    fanCount: p.fan_count as number | undefined,
  };
}

/** Facebook Pages matching a query (Page Public Metadata Access). Falls back to the minimal field set if Meta refuses fields. */
export async function pagesSearch(ctx: MetaCtx, q: string, limit = 25): Promise<FbPage[]> {
  try {
    const r = await get<{ data?: Array<Record<string, unknown>> }>(ctx, "pages/search", { q, fields: PAGE_FIELDS_FULL, limit: String(limit) });
    return (r.data ?? []).map(toPage);
  } catch (e) {
    if (!(e instanceof MetaError) || e.code !== 100) throw e;
    const r = await get<{ data?: Array<Record<string, unknown>> }>(ctx, "pages/search", { q, fields: PAGE_FIELDS_MIN, limit: String(limit) });
    return (r.data ?? []).map(toPage);
  }
}

/** One public Page's details (phone, emails, website, about). */
export async function pageDetails(ctx: MetaCtx, id: string): Promise<FbPage> {
  try {
    return toPage(await get<Record<string, unknown>>(ctx, id, { fields: PAGE_FIELDS_FULL }));
  } catch (e) {
    if (!(e instanceof MetaError) || e.code !== 100) throw e;
    return toPage(await get<Record<string, unknown>>(ctx, id, { fields: PAGE_FIELDS_MIN }));
  }
}

/** The token's own identity and the Pages (with linked Instagram accounts) it manages — used by `researchsetup`. */
export async function resolveAccounts(ctx: Omit<MetaCtx, "igUserId">): Promise<{ me: { id: string; name: string }; pages: Array<{ id: string; name: string; igUserId: string; igUsername: string }> }> {
  const c = { ...ctx, igUserId: "" };
  const me = await get<{ id: string; name: string }>(c, "me", { fields: "id,name" });
  const r = await get<{ data?: Array<{ id: string; name: string; instagram_business_account?: { id: string; username?: string } }> }>(
    c, "me/accounts", { fields: "id,name,instagram_business_account{id,username}", limit: "50" });
  return {
    me,
    pages: (r.data ?? []).map((p) => ({ id: p.id, name: p.name, igUserId: p.instagram_business_account?.id ?? "", igUsername: p.instagram_business_account?.username ?? "" })),
  };
}

/** Public profile link for an Instagram username / a Facebook page. */
export const igUrl = (u: string) => `https://www.instagram.com/${u.replace(/^@/, "")}/`;
export const fbUrl = (p: FbPage) => p.link || `https://www.facebook.com/${p.id}`;
