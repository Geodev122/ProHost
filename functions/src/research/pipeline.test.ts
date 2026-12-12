import { test } from "node:test";
import assert from "node:assert/strict";
import { Budget } from "./budget";
import { DEFAULT_CAPS, parseConfig, sourceOn } from "./config";
import { buildDigest } from "./digest";
import { EMPTY_STATS, Stats, buildPlan, feedbackWeights, fillTemplate, isRetired, pickHashtags, recordYield, splitSlots } from "./plan";
import { Prospect, identityKeys, keysFromSheetRow, mergeProspect, notesFor, safeCell, sheetRow } from "./prospect";
import { indexRows } from "./sheetWriter";
import { SEGMENTS, SHEET_SEGMENTS } from "./signals";
import { acceptProposals } from "./strategist";

const DAY = "2026-12-12";
const seeded = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const stats = (): Stats => JSON.parse(JSON.stringify(EMPTY_STATS));

const P = (o: Partial<Prospect> = {}): Prospect => ({
  id: "x", keys: [], name: "Hamra Dental Clinic", contactName: "", segment: 1, intent: "offering", fit: "High", city: "Beirut (Hamra)",
  phones: ["+9613123456"], emails: ["info@hamradental.com"], website: "https://hamradental.com", instagram: "hamradental", facebook: "",
  sourceLink: "https://www.instagram.com/hamradental/", postUrl: "https://www.instagram.com/p/ABC/", postedAt: "2026-12-10T10:00:00+0000",
  excerpt: "Dental clinic for rent per day", source: "Instagram", contactOrigin: "Instagram", reasons: [], judged: false, foundDay: DAY, foundAt: 0,
  queryKey: "tag|clinicforrent", sheet: "pending", sheetNote: "", ...o,
});

test("config: defaults are safe (off, dry run, the Premium Leads sheet)", () => {
  const c = parseConfig(undefined);
  assert.equal(c.enabled, false);
  assert.equal(c.mode, "dry-run");
  assert.equal(c.sheetId, "1v4yR7f1SqMJo9sC94V12feQoRmnT9nHwQDb0yR63CqE");
  assert.deepEqual(c.caps, DEFAULT_CAPS);
  assert.equal(sourceOn(c, "hashtags"), false);
  assert.equal(sourceOn({ ...c, probe: { hashtags: true } }, "hashtags"), true);
  assert.equal(sourceOn({ ...c, sources: { ...c.sources, pages: "off" }, probe: { pages: true } }, "pages"), false);
  assert.deepEqual(parseConfig({ digestTo: ["a@b.co", "not-an-email"] }).digestTo, ["a@b.co"]);
});

test("budget: caps and the dollar stop", () => {
  const b = new Budget({ ...DEFAULT_CAPS, webSearches: 2, dollars: 0.05 });
  assert.ok(b.can("webSearches"));
  b.take("webSearches", 2);
  assert.ok(!b.can("webSearches"));
  b.spend({ inputTokens: 0, outputTokens: 0, webSearches: 0, usd: 0.06 });
  assert.ok(!b.can("judgeItems"));
  assert.ok(b.can("discovery"), "free Meta calls don't stop on dollars");
  assert.match(b.summary(), /web 2\/2/);
});

test("plan: 85/15 split, caps respected, sources gated by the probe", () => {
  assert.deepEqual(splitSlots(20, true), { target: 17, low: 3 });
  assert.deepEqual(splitSlots(20, false), { target: 20, low: 0 });
  const cfg = parseConfig({ enabled: true });
  const plan = buildPlan(cfg, stats(), DAY, seeded());
  assert.equal(plan.filter((t) => t.kind === "web").length, 20);
  assert.equal(plan.filter((t) => t.kind === "hashtag" || t.kind === "pages").length, 0);
  const low = new Set(SEGMENTS.filter((s) => s.priority === "low").map((s) => s.id));
  assert.equal(plan.filter((t) => low.has(t.segment)).length, 3);
  assert.equal(new Set(plan.map((t) => t.key)).size, plan.length, "no duplicate queries");
  for (const t of plan) assert.ok(!/\{city/.test(t.query), t.query);
  assert.ok(!plan.some((t) => /linkedin/i.test(t.query)), "LinkedIn stays off until enabled");

  const on = parseConfig({ enabled: true, probe: { hashtags: true, pages: true } });
  const full = buildPlan(on, stats(), DAY, seeded(7));
  assert.equal(full.filter((t) => t.kind === "hashtag").length, 4);
  assert.equal(full.filter((t) => t.kind === "pages").length, 60);
  assert.equal(full[0].kind, "hashtag", "sources are interleaved");
});

test("plan: switched-off segments and retired queries are skipped; yields steer picks", () => {
  const cfg = parseConfig({ enabled: true, segments: { "1": { enabled: false } } });
  assert.ok(!buildPlan(cfg, stats(), DAY, seeded()).some((t) => t.segment === 1));
  const s = stats();
  for (let i = 0; i < 5; i++) recordYield(s, "web|x", 0, "2026-12-01");
  assert.ok(isRetired(s.queries["web|x"]));
  recordYield(s, "web|y", 3, DAY);
  assert.deepEqual(s.queries["web|y"], { tries: 1, found: 3, lastDay: DAY });
  assert.equal(fillTemplate(`"عيادة للإيجار" {city_ar} {city}`, { en: "Saida", ar: "صيدا" }), `"عيادة للإيجار" صيدا Saida`);
});

test("plan: hashtags never exceed Meta's 30-per-7-days window", () => {
  const s = stats();
  const all = SEGMENTS.flatMap((x) => x.hashtags);
  all.slice(0, 27).forEach((t) => { s.hashtags[t] = "2026-12-10"; });
  s.hashtags.oldtag = "2026-11-01";
  const picked = pickHashtags(parseConfig({}), s, DAY, 4, seeded(3));
  const newOnes = picked.filter((p) => !all.slice(0, 27).includes(p.tag));
  assert.ok(newOnes.length <= 1, `only one new tag fits: ${picked.map((p) => p.tag)}`);
  assert.equal(picked.length, 4);
});

test("plan: owner feedback weights segments", () => {
  const rows = [
    ...Array(4).fill({ segmentLabel: "[Coworking or business center] x", status: "Replied" }),
    ...Array(3).fill({ segmentLabel: "[Hotel with meeting rooms] y", status: "Declined" }),
    { segmentLabel: "[Private clinic] z", status: "Premium" },
  ];
  const w = feedbackWeights(rows);
  assert.equal(w["6"], 2);
  assert.equal(w["8"], 0.5);
  assert.equal(w["1"], undefined, "fewer than 3 answers: no change");
});

test("prospect: keys, merge and dedupe against sheet rows", () => {
  const p = P();
  const keys = identityKeys(p);
  assert.ok(keys.includes("ig:hamradental") && keys.includes("ph:+9613123456") && keys.includes("em:info@hamradental.com") && keys.includes("dom:hamradental.com"));
  const sheetKeys = keysFromSheetRow(["12", "Hamra Dental", "Clinics and Medical Centers", "Lebanon", "Beirut", "High", "Sent", "", "", "INFO@hamradental.com", "03 123 456", "www.hamradental.com", "https://instagram.com/hamradental", "[Private clinic] Instagram @hamradental"]);
  for (const k of ["em:info@hamradental.com", "ph:+9613123456", "dom:hamradental.com", "ig:hamradental"]) assert.ok(sheetKeys.includes(k), k);
  const idx = indexRows([["", "X", "", "", "", "", "Replied", "", "", "", "", "", "", "[Private clinic] …"]]);
  assert.deepEqual(idx.feedback, [{ segmentLabel: "[Private clinic] …", status: "Replied" }]);

  const low = P({ fit: "Low", phones: [], emails: [], sheet: "low", keys: ["ig:hamradental"] });
  const m = mergeProspect(low, P({ fit: "High", phones: ["+96171123456"] }));
  assert.equal(m.fit, "High");
  assert.deepEqual(m.phones, ["+96171123456"]);
  assert.ok(m.keys.includes("ph:+96171123456"));
});

test("prospect: sheet row matches the Leads columns and dropdowns", () => {
  const row = sheetRow(P({ phones: ["+9613123456", "+96171123456"] }));
  assert.equal(row.length, 15);
  assert.equal(row[0], "", "ID left to the Premium Management page");
  assert.ok((SHEET_SEGMENTS as readonly string[]).includes(row[2]));
  assert.equal(row[3], "Lebanon");
  assert.ok(["High", "Medium", "Low"].includes(row[5]));
  assert.equal(row[6], "New");
  assert.equal(row[9], "info@hamradental.com");
  assert.equal(row[10], "+9613123456");
  assert.match(row[13], /^\[Private clinic\] Instagram @hamradental · "Dental clinic for rent per day" \(2026-12-10\) · post https/);
  assert.match(row[13], /also \+96171123456/);
  assert.equal(row[14], "ProHost Research Agent · Instagram");
  assert.equal(sheetRow(P({ source: "Web", contactOrigin: "Web (unverified)" }))[14], "ProHost Research Agent · Web · contacts: Web (unverified)");
  assert.equal(safeCell("=HYPERLINK(\"x\")"), "HYPERLINK(\"x\")");
  assert.match(notesFor(P({ intent: "owner", excerpt: "" })), /runs such a place/);
});

test("digest: escapes web text and reports dry runs", () => {
  const d = buildDigest({
    day: DAY, mode: "dry-run", prospects: [P({ name: "<script>x</script>" }), P({ id: "2", fit: "Low", name: "Maybe" })],
    demand: [{ text: "Looking for a clinic in Hamra", link: "https://instagram.com/p/x", city: "Beirut (Hamra)", at: "" }],
    counts: { src_Instagram: 1 }, budgetLine: "web 3/20", health: ["Meta auth: expired"], sheetUrl: "https://docs.google.com/spreadsheets/d/x/edit",
  });
  assert.equal(d.subject, `[ProHost Research] 1 new prospect — ${DAY} (dry run)`);
  assert.ok(!d.html.includes("<script>x"));
  assert.ok(d.html.includes("&lt;script&gt;"));
  assert.ok(d.html.includes("Low fit"));
  assert.ok(d.html.includes("Demand seen"));
  assert.ok(d.html.includes("Meta auth: expired"));
  assert.ok(d.text.includes("+9613123456"));
});

test("strategist: proposals are validated and capped", () => {
  const s = stats();
  const out = acceptProposals(s, {
    hashtags: ["#ClinicSharingBeirut", "clinicforrent", "bad tag!", "عيادة_مشتركة", "a", "x1", "x2"],
    queries: [{ segment: 3, query: `"therapy room" {city} Lebanon hourly` }, { segment: 99, query: "x" }, { segment: 1, query: "see https://x.com" }],
  });
  assert.deepEqual(out.hashtags, ["clinicsharingbeirut", "عيادة_مشتركة"]);
  assert.equal(out.queries.length, 1);
  assert.equal(s.learned.webQueries.length, 1);
});
