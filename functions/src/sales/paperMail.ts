/**
 * The two emails of the sales console's online signing (docs/SALES_API.md, "Agent papers"): the link to read and sign, and, once both
 * papers are signed, the link to choose a password. The console says only who, which email and the link; the words are here, and the
 * link must be one of the console's own two pages. No password and no figure from the papers is ever in an email.
 */
import { createHash } from "crypto";
import { getFirestore } from "firebase-admin/firestore";
import "../lib/admin";
import { sendEmail } from "../lib/email";
import { isPlausibleEmail } from "../lib/emailRateLimit";
import { esc, layout, rtl } from "../lib/emailTemplates";

export type PaperMailKind = "sign" | "account";
export interface PaperMailRequest { kind: PaperMailKind; to: string; name: string; url: string; expiresAt: number }

/** The sender is noreply@; the signing email asks the agent to reply when something is wrong, so a reply must reach Georges. */
export const PAPER_REPLY_TO = "admin@pro-host.tech";
const CONSOLE = "https://social-agent-999.web.app";
const URL_OF: Record<PaperMailKind, RegExp> = {
  sign: /^https:\/\/social-agent-999\.web\.app\/papers#[A-Za-z0-9_-]{43}$/,
  account: /^https:\/\/social-agent-999\.web\.app\/welcome#[A-Za-z0-9_-]{43}$/,
};
/** Emails one address may get in a day, and all of them together in an hour. */
export const PAPER_MAILS_PER_ADDRESS = 8;
export const PAPER_MAILS_PER_HOUR = 40;

/** Validates the console's arguments (pure; unit-tested). Throws a message for the API's 400. */
export function paperMailOf(args: Record<string, unknown>, now: number): PaperMailRequest {
  const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const kind = args.kind === "sign" || args.kind === "account" ? args.kind : null;
  if (!kind) throw new Error("kind: sign or account");
  const to = s(args.to).toLowerCase(), name = s(args.name).replace(/\s+/g, " "), url = s(args.url), expiresAt = Date.parse(s(args.expires_at));
  if (!isPlausibleEmail(to)) throw new Error("to is not a valid email");
  if (name.length < 2 || name.length > 100) throw new Error("name: 2-100 characters");
  if (!URL_OF[kind].test(url)) throw new Error("url is not one of the console's own pages");
  if (!Number.isFinite(expiresAt) || expiresAt <= now || expiresAt > now + 31 * 86_400_000) throw new Error("expires_at: a time in the next 31 days");
  return { kind, to, name, url, expiresAt };
}

const MONTHS_AR = ["كانون الثاني", "شباط", "آذار", "نيسان", "أيار", "حزيران", "تموز", "آب", "أيلول", "تشرين الأول", "تشرين الثاني", "كانون الأول"];

/** "4 January 2027" / "4 كانون الثاني 2027", Beirut's day. */
export function paperDay(t: number): { en: string; ar: string } {
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Beirut", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t)).split("-").map(Number);
  return { en: new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Beirut", day: "numeric", month: "long", year: "numeric" }).format(new Date(t)), ar: `${d} ${MONTHS_AR[m - 1]} ${y}` };
}

const B = (s: string) => `<strong style="color:#1A1A1A">${s}</strong>`;
/** Arabic first: the papers are in Arabic. */
const ar = (html: string) => rtl(html).replace("border-top:1px solid #EEE;margin-top:24px;padding-top:16px", "");
const en = (html: string) => `<div dir="ltr" lang="en" style="border-top:1px solid #EEE;margin-top:24px;padding-top:20px">${html}</div>`;
const button = (url: string, text: string) => `<div class="cta"><a class="btn" href="${esc(url)}">${text}</a></div>`;
const WHY = "You're receiving this because ProHost sent you an agreement to sign.";

export function paperMailTemplate(r: PaperMailRequest): { subject: string; html: string } {
  const day = paperDay(r.expiresAt), name = esc(r.name);
  if (r.kind === "sign") {
    const subject = "مذكرة التفاهم مع ProHost جاهزة لتوقيعك · Your ProHost MOU is ready to sign";
    return { subject, html: layout(subject, `
      ${ar(`
        <h2>مرحبًا ${name}</h2>
        <p>أرسل إليك جورج النجار، مالك ProHost، وثيقتين لتقرأهما وتوقّعهما أونلاين:</p>
        <p>1. ${B("مذكرة التفاهم")} بينك وبين ProHost، كطرفين مستقلين.<br/>2. ${B("برنامج الحوافز")}: كيف تُحسب حوافزك، ومتى تُدفع.</p>
        <p>جورج وقّع الوثيقتين، وبقي توقيعك. جهّز رقم هويتك وعنوانك.</p>
        ${button(r.url, "اقرأ ووقّع")}
        <p>بعد أن توقّع الاثنتين، يُفتح حسابك على ProHost Agents تلقائيًا على هذا البريد، وتصلك رسالة لتختار كلمة المرور.</p>
        <p>يعمل الرابط حتى ${B(day.ar)}، وهو لك وحدك، فلا ترسله إلى أحد. إذا كان اسمك أو أي شيء آخر غير صحيح، فلا توقّع، وردّ على هذه الرسالة.</p>
        <p class="fine">لم تتوقع هذه الرسالة؟ يمكنك تجاهلها: لا شيء يتم من دون توقيعك.</p>`)}
      ${en(`
        <h2>Hello ${name}</h2>
        <p>Georges El Najjar, the owner of ProHost, sent you two papers to read and sign online:</p>
        <p>1. ${B("The memorandum of understanding (MOU)")} between you and ProHost, as two independent parties.<br/>2. ${B("The incentive program")}: how your incentives are counted, and when they are paid.</p>
        <p>Georges has signed both, and your signature is what's left. Have your ID number and address ready.</p>
        ${button(r.url, "Read and sign")}
        <p>Once you've signed both, your ProHost Agents account opens by itself on this email, and you get a message to choose your password.</p>
        <p>The link works until ${B(day.en)}. It's only for you, so don't send it to anyone. If your name or anything else is wrong, don't sign: reply to this email.</p>
        <p class="fine">Didn't expect this email? You can ignore it: nothing happens without your signature.</p>`)}
    `, "وثيقتان لتقرأهما وتوقّعهما · Two papers to read and sign", WHY) };
  }
  const subject = "حسابك على ProHost Agents جاهز · Your ProHost Agents account is ready";
  const address = `<span dir="ltr">${CONSOLE.replace("https://", "")}</span>`;
  return { subject, html: layout(subject, `
    ${ar(`
      <h2>شكرًا ${name}، وصل توقيعك</h2>
      <p>الوثيقتان موقّعتان، وفُتح حسابك على ProHost Agents على هذا البريد: ${B(`<span dir="ltr">${esc(r.to)}</span>`)}</p>
      <p>بقيت خطوة واحدة: اختر كلمة المرور.</p>
      ${button(r.url, "اختر كلمة المرور")}
      <p>بعدها تسجّل الدخول دائمًا من ${B(address)} بهذا البريد وبكلمة المرور التي اخترتها. وتجد نسختيك الموقّعتين في حسابك، في "More" ثم "My papers".</p>
      <p>يعمل الزر حتى ${B(day.ar)}. بعد ذلك، اضغط "Forgot your password?" في صفحة الدخول.</p>
      <p class="fine">لن يطلب منك ProHost كلمة مرورك أبدًا، فلا تعطها لأحد.</p>`)}
    ${en(`
      <h2>Thank you ${name}, we have your signature</h2>
      <p>Both papers are signed, and your ProHost Agents account is open on this email: ${B(esc(r.to))}</p>
      <p>One step is left: choose your password.</p>
      ${button(r.url, "Choose my password")}
      <p>After that, always sign in at ${B(address)} with this email and the password you chose. Your signed copies are in your account, under More, then My papers.</p>
      <p>The button works until ${B(day.en)}. After that, press "Forgot your password?" on the sign-in page.</p>
      <p class="fine">ProHost will never ask for your password, so don't give it to anyone.</p>`)}
  `, "اختر كلمة المرور لتبدأ · Choose your password to start", WHY) };
}

/** Counts the email; false when this address, or all of them together, had enough. */
export async function takePaperMailSlot(to: string, now: number): Promise<boolean> {
  const db = getFirestore(), col = db.collection("sales_rate");
  const one = col.doc(`paper_${createHash("sha256").update(to).digest("hex").slice(0, 32)}_${Math.floor(now / 86_400_000)}`), all = col.doc(`papers_${Math.floor(now / 3_600_000)}`);
  return db.runTransaction(async (tx) => {
    const [a, b] = [await tx.get(one), await tx.get(all)];
    const n = Number(a.get("n") ?? 0), m = Number(b.get("n") ?? 0);
    if (n >= PAPER_MAILS_PER_ADDRESS || m >= PAPER_MAILS_PER_HOUR) return false;
    tx.set(one, { n: n + 1, expiresAt: now + 2 * 86_400_000 });
    tx.set(all, { n: m + 1, expiresAt: now + 2 * 3_600_000 });
    return true;
  });
}

export const paperPayload = (r: PaperMailRequest) => ({ to: r.to, replyTo: PAPER_REPLY_TO, ...paperMailTemplate(r), headers: { "X-ProHost-Form": "agent-papers" } });
export const mailPaper = (r: PaperMailRequest): Promise<boolean> => sendEmail(paperPayload(r));
