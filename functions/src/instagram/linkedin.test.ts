import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  LI_SCOPES, LI_VERSION, adminOrganizations, authorizeUrl, challengeResponse, exchangeToken, freshLiComments, liCommentEvent, parseComment,
  postBody, postOfComment, replyBody, replyToComment, sendLinkedIn, verifyLiSignature,
} from "./linkedin";
import { CHANNELS, PLATFORM_INFO, channelOfPerson, supportsStep } from "./platforms";
import { connectValid } from "./linkedinFunctions";
import { linkedinStatus, checkSecret } from "./registrySync";
import { BLANK_LINKEDIN, canSend, parseConfig } from "./config";
import { routeEntries } from "./routing";

const POST = "urn:li:activity:7300000000000000001";
const json = (status: number, body: unknown, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

test("every platform has every capability field; LinkedIn has no DMs or private replies by default", () => {
  for (const c of CHANNELS) {
    const caps = PLATFORM_INFO[c].caps;
    for (const k of ["dm", "comments", "privateReply", "maxText", "buttons", "replyWindowMs"]) assert.ok(k in caps, `${c}.${k}`);
  }
  assert.equal(channelOfPerson("li:abc"), "linkedin"); assert.equal(channelOfPerson("wa:961"), "whatsapp"); assert.equal(channelOfPerson("1789"), "instagram");
  assert.equal(supportsStep("linkedin", { type: "comment_reply" }), true);
  assert.equal(supportsStep("linkedin", { type: "private_reply" }), false);
  assert.equal(supportsStep("linkedin", { type: "dm" }), false);
  assert.equal(supportsStep("linkedin", { type: "dm" }, true), true, "on once LinkedIn grants messaging");
  assert.equal(supportsStep("whatsapp", { type: "comment_reply" }), false);
});

test("comments parse across field spellings; own comments and old ones are skipped; events keyed li:<member>", () => {
  const a = parseComment({ id: "11", actor: "urn:li:person:AbC", message: { text: " How much per hour? " }, created: { time: 200 } }, POST);
  assert.deepEqual(a, { urn: `urn:li:comment:(${POST},11)`, id: "11", postUrn: POST, actor: "urn:li:person:AbC", text: "How much per hour?", created: 200 });
  const b = parseComment({ commentUrn: `urn:li:comment:(${POST},12)`, actor: "urn:li:organization:999", message: { text: "Thanks!" }, created: { time: 300 } }, POST);
  assert.equal(parseComment({ id: "13", actor: "urn:li:person:x", message: { text: "" } }, POST), null);
  const fresh = freshLiComments([b!, a!], 100, "999");
  assert.deepEqual(fresh.map((c) => c.id), ["11"]);
  const ev = liCommentEvent(a!);
  assert.deepEqual([ev.channel, ev.kind, ev.senderId, ev.commentId, ev.id.startsWith("li_")], ["linkedin", "comment", "li:AbC", a!.urn, true]);
});

test("replies are posted as the Page under the comment's thread; post bodies carry the image", async () => {
  assert.equal(postOfComment(`urn:li:comment:(${POST},11)`), POST);
  assert.deepEqual(replyBody("999", { urn: `urn:li:comment:(${POST},11)`, postUrn: POST }, "Thanks!"), { actor: "urn:li:organization:999", object: POST, parentComment: `urn:li:comment:(${POST},11)`, message: { text: "Thanks!" } });
  const seen: Array<{ url: string; headers: Headers; body: Record<string, unknown> }> = [];
  const f = (async (url: string, init: RequestInit) => { seen.push({ url: String(url), headers: new Headers(init.headers), body: JSON.parse(String(init.body)) }); return json(201, {}, { "x-restli-id": "urn:li:comment:new" }); }) as unknown as typeof fetch;
  assert.equal(await replyToComment({ token: "T", organizationId: "999" }, `urn:li:comment:(${POST},11)`, "x".repeat(2000), f), "urn:li:comment:new");
  assert.equal(seen[0].url, `https://api.linkedin.com/rest/socialActions/${encodeURIComponent(POST)}/comments`);
  assert.equal(seen[0].headers.get("linkedin-version"), LI_VERSION);
  assert.equal(seen[0].headers.get("x-restli-protocol-version"), "2.0.0");
  assert.equal((seen[0].body.message as { text: string }).text.length, 1250);
  const p = postBody("999", "Hello", { urn: "urn:li:image:1", alt: "ProHost" });
  assert.deepEqual([p.author, p.visibility, (p.content as { media: { id: string } }).media.id], ["urn:li:organization:999", "PUBLIC", "urn:li:image:1"]);
});

test("LinkedIn refuses private replies and DMs until messaging access exists", async () => {
  const f = (async () => json(201, {})) as unknown as typeof fetch;
  await assert.rejects(() => sendLinkedIn({ token: "T", organizationId: "1" }, { type: "dm", recipientId: "li:x", text: "hi" }, undefined, f), /comment replies only/);
  await assert.rejects(() => sendLinkedIn({ token: "T", organizationId: "1" }, { type: "private_reply", commentId: "c", text: "hi" }, undefined, f), /comment replies only/);
});

test("webhook: challenge answer and signature check (with or without the hmacsha256= prefix)", () => {
  assert.equal(challengeResponse("abc", "secret"), createHmac("sha256", "secret").update("abc").digest("hex"));
  const body = '{"type":"ORGANIZATION_SOCIAL_ACTION_NOTIFICATIONS"}';
  const sig = createHmac("sha256", "secret").update(body).digest("hex");
  assert.ok(verifyLiSignature(body, sig, "secret"));
  assert.ok(verifyLiSignature(body, `hmacsha256=${sig}`, "secret"));
  assert.ok(!verifyLiSignature(body, sig, "other"));
  assert.ok(!verifyLiSignature(body, undefined, "secret"));
});

test("OAuth: authorize link asks the Page scopes; token exchange keeps refresh tokens when LinkedIn gives them", async () => {
  const u = new URL(authorizeUrl("CID", "https://pro-host.tech/li-oauth/callback", "prohost.n0nce"));
  assert.deepEqual([u.searchParams.get("client_id"), u.searchParams.get("state"), u.searchParams.get("scope")], ["CID", "prohost.n0nce", LI_SCOPES.join(" ")]);
  const f = (async () => json(200, { access_token: "AT", expires_in: 5_184_000, refresh_token: "RT", refresh_token_expires_in: 31_536_000 })) as unknown as typeof fetch;
  const t = await exchangeToken({ grant_type: "authorization_code", code: "c" }, 1000, f);
  assert.deepEqual([t.accessToken, t.expiresAt, t.refreshToken], ["AT", 1000 + 5_184_000_000, "RT"]);
  const bad = (async () => json(400, { error: "invalid_request", error_description: "bad code" })) as unknown as typeof fetch;
  await assert.rejects(() => exchangeToken({}, 0, bad), /bad code/);
});

test("connect links are one-time codes valid for 30 minutes", () => {
  const code = "A1b2C3d4E5f6G7h8I9j0K";
  assert.ok(connectValid({ nonce: code, at: 1000 }, code, 1000 + 60_000));
  assert.ok(!connectValid({ nonce: code, at: 1000 }, code, 1000 + 31 * 60_000));
  assert.ok(!connectValid({ nonce: code, at: 1000 }, "wrong", 2000));
  assert.ok(!connectValid(undefined, code, 2000));
});

test("pasted LinkedIn token: must administer the Page on the Platforms row", async () => {
  const f = (async () => json(200, { elements: [{ organization: "urn:li:organization:999", role: "ADMINISTRATOR", state: "APPROVED" }] })) as unknown as typeof fetch;
  assert.deepEqual(await adminOrganizations("T", f), ["999"]);
  const deps = { whoAmI: async () => ({ id: "", username: "" }), subscribeApp: async () => true, fetch: f } as never;
  const ok = await checkSecret({ brandId: "prohost", platform: "linkedin", key: "access_token", value: "T".repeat(20), row: 2 }, "999", deps);
  assert.equal(ok.ok, true);
  const wrong = await checkSecret({ brandId: "prohost", platform: "linkedin", key: "access_token", value: "T".repeat(20), row: 2 }, "123", deps);
  assert.equal(wrong.ok, false);
});

test("config: LinkedIn connected only with org + token + switched on; status line names what is missing", () => {
  const c = parseConfig({ mode: "live" }, undefined, {}, { ...BLANK_LINKEDIN, organizationId: "999", accessToken: "T", enabled: true });
  assert.equal(canSend(c, "linkedin"), true);
  assert.equal(canSend(parseConfig({ mode: "live" }, undefined, {}, { organizationId: "999", accessToken: "T" }), "linkedin"), false, "switched off");
  assert.match(linkedinStatus({ linkedin: BLANK_LINKEDIN }), /missing: account_id .*client_secret/);
  assert.match(linkedinStatus({ linkedin: { ...BLANK_LINKEDIN, organizationId: "9", clientId: "c", clientSecret: "s", accessToken: "t", tokenExpiresAt: 10 * 86_400_000, enabled: true } }, 0), /connected 9 · token 10 days left/);
});

test("routing by organization id with that brand's LinkedIn client secret", () => {
  const a = parseConfig({}, undefined, {}, { organizationId: "999", clientSecret: "s1", enabled: true });
  const r = routeEntries([a], [{ id: "999" }, { id: "111" }], "body", "sig", "linkedin", (e) => String(e.id), (_b, _s, secret) => secret === "s1");
  assert.deepEqual([r.work.length, r.unowned], [1, ["111"]]);
});
