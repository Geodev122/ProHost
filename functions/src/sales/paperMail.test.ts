import { test } from "node:test";
import assert from "node:assert/strict";
import { paperDay, paperMailOf, paperMailTemplate, paperPayload } from "./paperMail";
import { runSalesOp, SalesDeps, SalesError } from "./salesAdapter";

const NOW = Date.UTC(2026, 11, 28, 9), T = "A".repeat(43);
const SIGN = { kind: "sign", to: " Rami@Example.org ", name: "Rami <b>Test", url: `https://social-agent-999.web.app/papers#${T}`, expires_at: "2027-01-04T09:00:00Z" };

test("the console names a person, an email and one of its own two pages; anything else is refused", () => {
  assert.equal(paperMailOf(SIGN, NOW).to, "rami@example.org");
  const bad: Record<string, unknown>[] = [{ kind: "x" }, { to: "nobody" }, { name: "" }, { url: "https://evil.example/papers#" + T }, { url: SIGN.url.replace("papers", "welcome") },
    { url: SIGN.url + "&x=1" }, { url: SIGN.url.replace("https", "http") }, { expires_at: "2020-01-01" }, { expires_at: "2028-01-01" }];
  for (const b of bad) assert.throws(() => paperMailOf({ ...SIGN, ...b }, NOW), JSON.stringify(b));
});

test("a reply reaches Georges, not the noreply sender", () => {
  const m = paperPayload(paperMailOf(SIGN, NOW));
  assert.equal(m.replyTo, "admin@pro-host.tech");
  assert.match(m.html, /reply to this email/);
});

test("the words: both languages, the link, the last day, names escaped, and neither a password nor a figure from the papers", () => {
  for (const kind of ["sign", "account"] as const) {
    const url = `https://social-agent-999.web.app/${kind === "sign" ? "papers" : "welcome"}#${T}`;
    const { subject, html } = paperMailTemplate(paperMailOf({ ...SIGN, kind, url }, NOW));
    assert.equal(html.split(`href="${url}"`).length - 1, 2);
    assert.ok(html.includes("4 January 2027") && html.includes("4 كانون الثاني 2027"));
    assert.ok(html.includes("Rami &lt;b&gt;Test") && !html.includes("<b>Test"));
    const text = html.replace(/<style[\s\S]*?<\/style>|<[^>]+>/g, " ") + subject;
    assert.doesNotMatch(text, /\d+ ?%|\$ ?\d|\d+ ?\$/);
    assert.doesNotMatch(text, /employ|hired|\bjob\b|salary|عقد عمل|موظف|راتب|توظيف/i);
    assert.ok(!html.includes("you have a ProHost account"));
  }
  assert.equal(paperDay(Date.UTC(2026, 11, 31, 22, 30)).en, "1 January 2027");
});

test("sendPaperMail: the admin's call only, counted, and a mail that wasn't queued is an error", async () => {
  const sent: string[] = [];
  const state = { slot: true, queued: true };
  const deps = { takePaperMailSlot: async () => state.slot, mailPaper: async (r: { to: string }) => { if (state.queued) sent.push(r.to); return state.queued; } } as unknown as SalesDeps;
  const args = { ...SIGN, agent_id: "papers", as_admin: true };
  assert.deepEqual((await runSalesOp("sendPaperMail", args, deps, NOW)).result, { queued: true });
  assert.deepEqual(sent, ["rami@example.org"]);
  const code = (c: string) => (e: SalesError) => e.code === c;
  await assert.rejects(runSalesOp("sendPaperMail", { ...args, as_admin: false }, deps, NOW), code("admin_only"));
  await assert.rejects(runSalesOp("sendPaperMail", { ...args, url: "https://x.example" }, deps, NOW), code("bad_request"));
  state.slot = false;
  await assert.rejects(runSalesOp("sendPaperMail", args, deps, NOW), code("rate_limited"));
  state.slot = true; state.queued = false;
  await assert.rejects(runSalesOp("sendPaperMail", args, deps, NOW), code("mail_not_queued"));
});
