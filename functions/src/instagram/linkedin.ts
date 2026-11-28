/**
 * LinkedIn Company Page client (Community Management API, versioned REST). Everything takes an injectable `fetch` for tests.
 * Endpoints: posts (list the Page's latest, create with an image), socialActions comments (list, reply as the Page), images
 * (initializeUpload + PUT), organizationAcls (is the token's member an admin of the Page), OAuth token exchange / refresh.
 * Webhook signing (X-LI-Signature) and the validation challenge are HMAC-SHA256 with the app's client secret.
 * Member messaging is NOT here: LinkedIn opens it only to approved partners (see LinkedInMessaging below).
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { IgEvent, Step } from "./types";

export const LI_API = "https://api.linkedin.com/rest";
export const LI_OAUTH = "https://www.linkedin.com/oauth/v2";
/** LinkedIn versions its API monthly and sunsets each version after about a year: bump this when LinkedIn announces a sunset. */
export const LI_VERSION = "202511";
export const LI_SCOPES = ["r_organization_social", "w_organization_social", "rw_organization_admin"];

export class LiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

type Fetch = typeof fetch;
export interface LiCreds { token: string; organizationId: string }

const orgUrn = (id: string) => `urn:li:organization:${id}`;
const enc = encodeURIComponent;

async function call<T>(f: Fetch, token: string, method: string, path: string, body?: unknown): Promise<{ json: T; headers: Headers; status: number }> {
  const res = await f(`${LI_API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "LinkedIn-Version": LI_VERSION, "X-Restli-Protocol-Version": "2.0.0", ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text().catch(() => "");
  let json: unknown = {};
  try { json = text ? JSON.parse(text) : {}; } catch { json = {}; }
  if (!res.ok) {
    const m = (json as { message?: string }).message ?? text.slice(0, 200);
    throw new LiError(res.status, `LinkedIn ${res.status}: ${String(m).slice(0, 240)}`);
  }
  return { json: json as T, headers: res.headers, status: res.status };
}

/** Organizations the token's member administers (ids). Used to validate a pasted / connected token. */
export async function adminOrganizations(token: string, f: Fetch = fetch): Promise<string[]> {
  const { json } = await call<{ elements?: Array<{ organization?: string; organizationTarget?: string; state?: string }> }>(f, token, "GET", "/organizationAcls?q=roleAssignee&role=ADMINISTRATOR&state=APPROVED");
  return (json.elements ?? []).map((e) => String(e.organization ?? e.organizationTarget ?? "").replace("urn:li:organization:", "")).filter(Boolean);
}

/** The Page's latest posts (URNs), newest first. */
export async function recentPosts(c: LiCreds, count = 5, f: Fetch = fetch): Promise<string[]> {
  const { json } = await call<{ elements?: Array<{ id?: string }> }>(f, c.token, "GET", `/posts?author=${enc(orgUrn(c.organizationId))}&q=author&count=${count}&sortBy=LAST_MODIFIED`);
  return (json.elements ?? []).map((e) => String(e.id ?? "")).filter(Boolean);
}

export interface LiComment { urn: string; id: string; postUrn: string; actor: string; text: string; created: number; parent?: string }

/** Raw comment element → our shape (several field spellings exist across API versions). Pure; unit-tested. */
export function parseComment(e: Record<string, unknown>, postUrn: string): LiComment | null {
  const id = String(e.id ?? "");
  const urn = String(e.commentUrn ?? e["$URN"] ?? (id ? `urn:li:comment:(${postUrn},${id})` : ""));
  const actor = String(e.actor ?? "");
  const text = String((e.message as { text?: unknown } | undefined)?.text ?? "").trim();
  const created = Number((e.created as { time?: unknown } | undefined)?.time ?? 0);
  if (!urn || !actor || !text) return null;
  const parent = typeof e.parentComment === "string" ? e.parentComment : undefined;
  return { urn, id: id || urn, postUrn, actor, text, created, ...(parent ? { parent } : {}) };
}

export async function listComments(c: LiCreds, postUrn: string, f: Fetch = fetch): Promise<LiComment[]> {
  const { json } = await call<{ elements?: Array<Record<string, unknown>> }>(f, c.token, "GET", `/socialActions/${enc(postUrn)}/comments?count=50`);
  return (json.elements ?? []).map((e) => parseComment(e, postUrn)).filter((x): x is LiComment => !!x);
}

/** Comments not yet handled: newer than `since`, top-level or replies, never the Page's own. Pure; unit-tested. */
export function freshLiComments(comments: LiComment[], since: number, organizationId: string): LiComment[] {
  return comments.filter((c) => c.created > since && c.actor !== orgUrn(organizationId)).sort((a, b) => a.created - b.created);
}

/** A LinkedIn comment as the engine's event (person keyed `li:<member id>`). */
export function liCommentEvent(c: LiComment): IgEvent {
  const member = c.actor.replace(/^urn:li:(person|member):/, "");
  return { id: `li_${c.urn}`, kind: "comment", channel: "linkedin", senderId: `li:${member}`, text: c.text, mediaId: c.postUrn, commentId: c.urn, timestamp: c.created || Date.now() };
}

/** The reply body (pure; unit-tested). LinkedIn nests replies under the top-level comment, so a reply to a reply uses its parent. */
export function replyBody(organizationId: string, comment: { urn: string; postUrn: string; parent?: string }, text: string): Record<string, unknown> {
  return { actor: orgUrn(organizationId), object: comment.postUrn, parentComment: comment.parent ?? comment.urn, message: { text: text.slice(0, 1250) } };
}

/** The post URN a comment URN belongs to: urn:li:comment:(urn:li:activity:1,2) → urn:li:activity:1. */
export function postOfComment(commentUrn: string): string {
  const m = /^urn:li:comment:\((urn:li:[a-zA-Z]+:[^,]+),/.exec(commentUrn);
  return m ? m[1] : "";
}

export async function replyToComment(c: LiCreds, commentUrn: string, text: string, f: Fetch = fetch): Promise<string> {
  const postUrn = postOfComment(commentUrn);
  if (!postUrn) throw new LiError(400, "not a LinkedIn comment urn");
  const { headers } = await call(f, c.token, "POST", `/socialActions/${enc(postUrn)}/comments`, replyBody(c.organizationId, { urn: commentUrn, postUrn }, text));
  return headers.get("x-restli-id") ?? "ok";
}

/** Uploads an image for the Page and returns its urn:li:image (Images API: initializeUpload, then PUT the bytes). */
export async function uploadImage(c: LiCreds, bytes: Uint8Array, f: Fetch = fetch): Promise<string> {
  const { json } = await call<{ value?: { uploadUrl?: string; image?: string } }>(f, c.token, "POST", "/images?action=initializeUpload", { initializeUploadRequest: { owner: orgUrn(c.organizationId) } });
  const url = json.value?.uploadUrl, image = json.value?.image;
  if (!url || !image) throw new LiError(502, "LinkedIn returned no upload URL");
  const put = await f(url, { method: "PUT", headers: { Authorization: `Bearer ${c.token}` }, body: Buffer.from(bytes) });
  if (!put.ok) throw new LiError(put.status, `LinkedIn image upload ${put.status}`);
  return image;
}

/** A Page post with optional image (pure body; unit-tested). */
export function postBody(organizationId: string, text: string, image?: { urn: string; alt: string }): Record<string, unknown> {
  return {
    author: orgUrn(organizationId), commentary: text.slice(0, 3000), visibility: "PUBLIC",
    distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] },
    ...(image ? { content: { media: { id: image.urn, altText: image.alt.slice(0, 300) } } } : {}),
    lifecycleState: "PUBLISHED", isReshareDisabledByAuthor: false,
  };
}

export async function createPost(c: LiCreds, text: string, image?: { urn: string; alt: string }, f: Fetch = fetch): Promise<string> {
  const { headers } = await call(f, c.token, "POST", "/posts", postBody(c.organizationId, text, image));
  return headers.get("x-restli-id") ?? "";
}

/** Delivers one engine step on LinkedIn: public comment replies only (no private replies, no DMs without partner access). */
export async function sendLinkedIn(c: LiCreds, step: Step, messaging?: LinkedInMessaging, f: Fetch = fetch): Promise<string> {
  if (step.type === "comment_reply") return replyToComment(c, step.commentId, step.text, f);
  if (step.type === "dm" && messaging) return messaging.send(step.recipientId, step.text);
  throw new LiError(400, `LinkedIn cannot send a ${step.type} (comment replies only until messaging access is granted)`);
}

/**
 * Member messaging, prepared for the day LinkedIn grants access (approved partners only). The inbound side (messaging events →
 * the DM agent) is already routed; this transport refuses until `dmEnabled` is on AND a real implementation is filled in here.
 */
export interface LinkedInMessaging { send(recipientId: string, text: string): Promise<string> }
export const NO_MESSAGING: LinkedInMessaging = {
  send: async () => { throw new LiError(403, "LinkedIn messaging is not enabled for this app (LinkedIn partner access needed)"); },
};

// ---- webhook signing ----

/** The validation challenge answer: hex HMAC-SHA256 of the challenge code with the client secret. */
export const challengeResponse = (challengeCode: string, clientSecret: string): string => createHmac("sha256", clientSecret).update(challengeCode).digest("hex");

/** Checks X-LI-Signature (hex HMAC-SHA256 of the raw body with the client secret; an optional "hmacsha256=" prefix is accepted). */
export function verifyLiSignature(raw: Buffer | string | undefined, header: string | undefined, clientSecret: string): boolean {
  if (!raw || !header || !clientSecret) return false;
  const got = header.trim().replace(/^hmacsha256=/i, "").toLowerCase();
  const want = createHmac("sha256", clientSecret).update(raw).digest("hex");
  if (got.length !== want.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

// ---- OAuth (Connect LinkedIn) ----

export function authorizeUrl(clientId: string, redirectUri: string, state: string): string {
  return `${LI_OAUTH}/authorization?response_type=code&client_id=${enc(clientId)}&redirect_uri=${enc(redirectUri)}&state=${enc(state)}&scope=${enc(LI_SCOPES.join(" "))}`;
}

export interface LiTokens { accessToken: string; expiresAt: number; refreshToken: string; refreshExpiresAt: number }

export async function exchangeToken(params: Record<string, string>, now: number, f: Fetch = fetch): Promise<LiTokens> {
  const res = await f(`${LI_OAUTH}/accessToken`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(params).toString() });
  const j = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; refresh_token?: string; refresh_token_expires_in?: number; error_description?: string };
  if (!res.ok || !j.access_token) throw new LiError(res.status || 400, `LinkedIn token: ${j.error_description ?? res.status}`);
  return {
    accessToken: j.access_token, expiresAt: now + (Number(j.expires_in) || 0) * 1000,
    refreshToken: j.refresh_token ?? "", refreshExpiresAt: j.refresh_token ? now + (Number(j.refresh_token_expires_in) || 0) * 1000 : 0,
  };
}
