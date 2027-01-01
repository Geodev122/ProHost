import { test } from "node:test";
import assert from "node:assert/strict";
import { deliveryOf } from "../lib/email";
import { COURSE_PDF, coursePdfReady, paperDay, paperMailOf, paperMailTemplate, paperPayload } from "./paperMail";
import { runSalesOp, SalesDeps, SalesError } from "./salesAdapter";

const NOW = Date.UTC(2026, 11, 28, 9), T = "A".repeat(43), SITE = "https://social-agent-999.web.app";
const BASE = { to: " Rami@Example.org ", name: "Rami <b>Test", expires_at: "2027-01-04T09:00:00Z" };
const SIGN = { ...BASE, kind: "sign", url: `${SITE}/papers#${T}` };
const CODE = { ...BASE, kind: "code", code: "048213" };
const COURSE = { ...BASE, kind: "course", url: `${SITE}/course#${T}`};
const COPY = { ...BASE, kind: "copy", url: `${SITE}/papers#${T}` };
const ACCOUNT = { ...BASE, kind: "account", url: `${SITE}/sign-in`, password: "abcd-EFGH-2345-wxyz", certificate: Buffer.from("%PDF-1.7 test").toString("base64"), certificate_name: "Certificate-Rami.pdf" };

const PAGE = "https://pro-host.tech/refer#" + T;
const JCODE = { ...BASE, kind: "join_code", code: "048213" }, RECEIVED = { ...BASE, kind: "join_received", number: "PH-1001", url: PAGE }, DECLINED = { ...RECEIVED, kind: "join_declined" };
const ACCEPTED = { ...BASE, kind: "join_accepted", number: "PH-1001", url: COURSE.url, request_url: PAGE }, WITH_CODE = { ...ACCOUNT, code: "RANA21", code_url: "https://pro-host.tech/c/RANA21" };

test("requests to join: only the website's own page, the request's number, and a code with its own link", () => {
  for (const m of [JCODE, RECEIVED, DECLINED, ACCEPTED, WITH_CODE]) assert.equal(paperMailOf(m, NOW).kind, m.kind);
  for (const b of [{ ...RECEIVED, number: "" }, { ...RECEIVED, number: "MOU-RANA21" }, { ...RECEIVED, url: PAGE.replace("refer", "c") }, { ...RECEIVED, url: COURSE.url }, { ...ACCEPTED, url: PAGE }, { ...ACCEPTED, request_url: "https://x.example/refer#" + T },
    { ...JCODE, code: "1" }, { ...WITH_CODE, code_url: "https://pro-host.tech/c/OTHER22" }, { ...WITH_CODE, code: "" }]) assert.throws(() => paperMailOf(b, NOW), JSON.stringify(b));
  const html = (m: Record<string, unknown>) => paperMailTemplate(paperMailOf(m, NOW)).html;
  assert.equal(html(ACCEPTED).split(`href="${PAGE}"`).length - 1, 2);
  assert.equal(html(WITH_CODE).split('href="https://pro-host.tech/c/RANA21"').length - 1, 2);
  assert.ok(!html(ACCOUNT).includes("pro-host.tech/c/"));
  assert.match(html(RECEIVED), /entered in a request to join/);
});

test("the console names a person, an email and its own pages; anything else is refused", () => {
  for (const m of [SIGN, CODE, COURSE, ACCOUNT, COPY]) assert.equal(paperMailOf(m, NOW).to, "rami@example.org");
  const bad: Record<string, unknown>[] = [{ kind: "x" }, { to: "nobody" }, { name: "" }, { url: "https://evil.example/papers#" + T }, { url: SIGN.url.replace("papers", "course") },
    { url: SIGN.url + "&x=1" }, { url: SIGN.url.replace("https", "http") }, { expires_at: "2020-01-01" }, { expires_at: "2028-01-01" }];
  for (const b of bad) assert.throws(() => paperMailOf({ ...SIGN, ...b }, NOW), JSON.stringify(b));
  assert.throws(() => paperMailOf({ ...CODE, code: "12345" }, NOW));
  assert.throws(() => paperMailOf({ ...COPY, url: COURSE.url }, NOW));
  for (const b of [{ url: `${SITE}/sign-in?x` }, { password: "short" }, { password: "<b>abcdefghijk</b>" }, { certificate: "aGVsbG8=" }, { certificate_name: "../x.pdf" }]) {
    assert.throws(() => paperMailOf({ ...ACCOUNT, ...b }, NOW), JSON.stringify(b));
  }
});

test("the last email carries the certificate itself and the course's one file, and waits until that file is there", async () => {
  const a = paperPayload(paperMailOf(ACCOUNT, NOW)).attachments!;
  assert.deepEqual(a.map((x) => [x.filename, !!x.content, x.path]), [["Certificate-Rami.pdf", true, undefined], ["ProHost-Agent-Course.pdf", false, COURSE_PDF]]);
  assert.equal(paperPayload(paperMailOf(SIGN, NOW)).attachments, undefined);
  const site = (status: number, type: string) => (async () => new Response(null, { status, headers: { "content-type": type } })) as unknown as typeof fetch;
  assert.equal(await coursePdfReady(site(200, "application/pdf")), true);
  assert.equal(await coursePdfReady(site(200, "text/html")), false, "a missing file is answered with the console's page");
  assert.equal(await coursePdfReady((async () => { throw new Error("down"); }) as unknown as typeof fetch), false);
});

test("an email with a secret is over when it was delivered or refused", () => {
  assert.deepEqual([undefined, {}, { delivery: { state: "PROCESSING" } }, { delivery: { state: "SUCCESS" } }, { delivery: { state: "ERROR" } }].map(deliveryOf),
    ["waiting", "waiting", "waiting", "sent", "failed"]);
});

test("a reply reaches Georges, not the noreply sender", () => {
  const m = paperPayload(paperMailOf(SIGN, NOW));
  assert.equal(m.replyTo, "admin@pro-host.tech");
  assert.match(m.html, /reply to this email/);
});

test("the words: both languages, the links, the last day, names escaped, and no job words nor a figure from the papers", () => {
  for (const m of [SIGN, CODE, COURSE, ACCOUNT, COPY, JCODE, RECEIVED, DECLINED, ACCEPTED, WITH_CODE] as { kind: string; url?: string; code?: string; password?: string }[]) {
    const { subject, html } = paperMailTemplate(paperMailOf({ ...m }, NOW));
    if (m.url) assert.equal(html.split(`href="${m.url}"`).length - 1, 2);
    assert.ok(html.includes(`&copy; ${new Date().getFullYear()} ProHost`)); // the foot carries the year it is sent in
    if (m.kind !== "code" && m.kind !== "join_code") {
      assert.ok(html.includes("4 January 2027") && html.includes("4 كانون الثاني 2027"));
      assert.ok(html.includes("Rami &lt;b&gt;Test") && !html.includes("<b>Test"));
    }
    const text = html.replace(/<style[\s\S]*?<\/style>|<[^>]+>/g, " ") + subject;
    assert.doesNotMatch(text, /\d+ ?%|\$ ?\d|\d+ ?\$/);
    assert.doesNotMatch(text, /employ|hired|\bjob\b|salary|عقد عمل|موظف|راتب|توظيف|وكيل/i);
    assert.ok(!html.includes("you have a ProHost account"));
    // The secret is in the body, twice (each language), never in the subject or the preview a locked phone shows.
    for (const s of [m.kind === "account" ? "" : m.code, m.password].filter((x): x is string => !!x)) {
      assert.equal(html.split(s).length - 1, 2);
      assert.ok(!subject.includes(s));
    }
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

test("the contract's number is in the emails about it, in both languages, and only a real one is taken", () => {
  for (const m of [SIGN, COURSE, COPY]) assert.equal(paperMailTemplate(paperMailOf({ ...m, number: "MOU-RANA21-2" }, NOW)).html.split("MOU-RANA21-2").length - 1, 2, m.kind);
  assert.ok(!paperMailTemplate(paperMailOf(SIGN, NOW)).html.includes("Document number"));
  assert.throws(() => paperMailOf({ ...SIGN, number: "<b>MOU</b>" }, NOW));
});
