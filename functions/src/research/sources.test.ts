import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyMetaError, businessDiscovery, MetaError, pagesSearch } from "./metaFb";
import { contactLinks, isPrivateAddress, isSafeUrl, pageText, robotsDisallows } from "./siteContacts";
import { sanitizeHits } from "./webSearch";
import { parseVerdicts } from "./judge";
import { costOf, parseJsonObject } from "./llm";

const fakeFetch = (status: number, body: unknown, seen?: { url?: string; auth?: string }): typeof fetch =>
  (async (url: string, init?: RequestInit) => {
    if (seen) { seen.url = String(url); seen.auth = String((init?.headers as Record<string, string>)?.Authorization ?? ""); }
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  }) as unknown as typeof fetch;

test("meta: error classes", () => {
  assert.equal(classifyMetaError(400, 190, 0), "auth");
  assert.equal(classifyMetaError(400, 4, 0), "rate");
  assert.equal(classifyMetaError(400, 24, 2207042), "rate");
  assert.equal(classifyMetaError(403, 10, 0), "permission");
  assert.equal(classifyMetaError(400, 110, 2207013), "notfound");
  assert.equal(classifyMetaError(500, 1, 0), "other");
});

test("meta: business discovery sends the token only in the header and maps the profile", async () => {
  const seen: { url?: string; auth?: string } = {};
  const p = await businessDiscovery({ token: "SECRET", igUserId: "178", fetchImpl: fakeFetch(200, {
    business_discovery: { id: "9", username: "thehub.beirut", name: "The Hub", biography: "Coworking · Hamra · 03 123 456", website: "https://thehub.co",
      followers_count: 900, media: { data: [{ id: "m1", caption: "Meeting room by the hour", permalink: "https://www.instagram.com/p/x/", timestamp: "2026-12-01T10:00:00+0000" }] } },
  }, seen) }, "@TheHub.Beirut");
  assert.equal(p.username, "thehub.beirut");
  assert.equal(p.media.length, 1);
  assert.ok(!seen.url?.includes("SECRET"));
  assert.equal(seen.auth, "Bearer SECRET");
  assert.ok(decodeURIComponent(seen.url ?? "").includes("business_discovery.username(thehub.beirut)"));
});

test("meta: errors carry a kind and never the token", async () => {
  await assert.rejects(
    businessDiscovery({ token: "SECRET", igUserId: "178", fetchImpl: fakeFetch(400, { error: { message: "Invalid OAuth access token access_token=SECRET", code: 190 } }) }, "x"),
    (e: unknown) => e instanceof MetaError && e.kind === "auth" && !e.message.includes("SECRET"),
  );
  await assert.rejects(businessDiscovery({ token: "t", igUserId: "1", fetchImpl: fakeFetch(200, {}) }, "bad name!"), (e: unknown) => e instanceof MetaError && e.kind === "notfound");
});

test("meta: pages search falls back to minimal fields when Meta refuses one", async () => {
  let calls = 0;
  const f = (async (url: string) => {
    calls++;
    if (String(url).includes("phone")) return new Response(JSON.stringify({ error: { message: "nonexisting field", code: 100 } }), { status: 400 });
    return new Response(JSON.stringify({ data: [{ id: "1", name: "Saida Medical Center", link: "https://facebook.com/smc", location: { city: "Saida", country: "Lebanon" } }] }), { status: 200 });
  }) as unknown as typeof fetch;
  const pages = await pagesSearch({ token: "t", igUserId: "1", fetchImpl: f }, "medical center Saida");
  assert.equal(calls, 2);
  assert.equal(pages[0].city, "Saida");
});

test("site: private and metadata addresses are refused", async () => {
  for (const ip of ["10.0.0.1", "127.0.0.1", "169.254.169.254", "172.20.1.1", "192.168.1.1", "100.64.0.1", "::1", "fd00::1", "::ffff:10.0.0.1"]) assert.ok(isPrivateAddress(ip), ip);
  assert.ok(!isPrivateAddress("8.8.8.8"));
  const pub = async () => ["93.184.216.34"];
  const priv = async () => ["10.1.2.3"];
  assert.equal(await isSafeUrl("https://clinic.com.lb/contact", pub), true);
  assert.equal(await isSafeUrl("https://rebind.example/", priv), false);
  assert.equal(await isSafeUrl("http://169.254.169.254/computeMetadata/v1/", pub), false);
  assert.equal(await isSafeUrl("http://metadata.google.internal/", pub), false);
  assert.equal(await isSafeUrl("https://clinic.com:8443/", pub), false);
  assert.equal(await isSafeUrl("file:///etc/passwd", pub), false);
  assert.equal(await isSafeUrl("https://user:pw@clinic.com/", pub), false);
});

test("site: robots.txt, page text and contact links", () => {
  const robots = "User-agent: Googlebot\nDisallow: /\n\nUser-agent: *\nDisallow: /private\n";
  assert.equal(robotsDisallows(robots, "/"), false);
  assert.equal(robotsDisallows(robots, "/private/x"), true);
  assert.equal(robotsDisallows("User-agent: *\nDisallow: /", "/contact"), true);
  assert.equal(robotsDisallows("", "/"), false);
  const html = `<html><script>var a="x@y.png"</script><body><p>Call us</p><a href="tel:+9613123456">Call</a>
    <a href="mailto:info&#64;clinic.com.lb">Mail</a><a href="/contact-us">Contact</a><a href="https://other.com/contact">Partner</a></body></html>`;
  const t = pageText(html);
  assert.ok(t.includes("tel:+9613123456"));
  assert.ok(t.includes("mailto:info@clinic.com.lb"));
  assert.ok(!t.includes("var a"));
  assert.deepEqual(contactLinks(html, "https://clinic.com.lb/"), ["https://clinic.com.lb/contact-us"]);
});

test("web: hits keep only handles and sites shown in the result, from result sites", () => {
  const raw = { results: [
    { name: "Hamra Clinic", url: "https://www.instagram.com/hamraclinic/", snippet: "Clinic for rent per day @hamraclinic 03 123 456", instagram: "hamraclinic", website: "hamraclinic.com", date: "2026-11-30" },
    { name: "Invented", url: "https://made-up.example/", snippet: "x" },
    { name: "No IG shown", url: "https://www.facebook.com/x", snippet: "Office for rent", instagram: "guessed.handle" },
  ] };
  const hits = sanitizeHits(raw, new Set(["https://www.instagram.com/hamraclinic/", "https://www.facebook.com/x"]));
  assert.equal(hits.length, 2);
  assert.equal(hits[0].instagram, "hamraclinic");
  assert.equal(hits[0].website, "");
  assert.equal(hits[0].postedAt, "2026-11-30");
  assert.equal(hits[1].instagram, "");
});

test("judge: verdicts are validated against the batch and the segment list", () => {
  const v = parseVerdicts({ verdicts: [
    { key: "a", intent: "offering", segment: 3, lebanon: true, city: "Hamra", contactName: "Lara", reason: "therapy room hourly" },
    { key: "b", intent: "seeking", segment: 1, lebanon: true, city: "", contactName: "", reason: "" },
    { key: "zzz", intent: "offering", segment: 1, lebanon: true, city: "", contactName: "", reason: "" },
    { key: "c", intent: "maybe", segment: 1, lebanon: true, city: "", contactName: "", reason: "" },
    { key: "d", intent: "owner", segment: 99, lebanon: null, city: "", contactName: "", reason: "" },
  ] }, new Set(["a", "b", "c", "d"]));
  assert.deepEqual(v.map((x) => [x.key, x.intent, x.segment]), [["a", "offering", 3], ["b", "seeking", null], ["d", "owner", null]]);
});

test("llm: lenient JSON and cost", () => {
  assert.deepEqual(parseJsonObject('Here:\n```json\n{"results":[]}\n```'), { results: [] });
  assert.deepEqual(parseJsonObject('{"a":1} trailing'), { a: 1 });
  assert.equal(parseJsonObject("no json"), null);
  assert.equal(Math.round(costOf("claude-haiku-5-5", 1_000_000, 100_000, 10) * 1000) / 1000, 0.25);
});
