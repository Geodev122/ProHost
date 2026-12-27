/**
 * The emails of the sales console's online signing (docs/SALES_API.md, "Agent papers"), in the order a marketer gets them: the link to read
 * and sign; a code, only when they give another email than the one written to; as soon as they signed, the link to the course; after they
 * pass, the certificate, the whole course as a PDF and a temporary password; and once Georges has signed too (before or after the pass), the
 * link to the contract signed by both. The console says who, which
 * and the links; the words are here, and every link must be one of the console's own pages. No ID number, address, phone or figure from
 * the papers is ever in an email.
 */
import { createHash } from "crypto";
import { getFirestore } from "firebase-admin/firestore";
import "../lib/admin";
import { EmailPayload, sendEmail, sendSecretEmail } from "../lib/email";
import { isPlausibleEmail } from "../lib/emailRateLimit";
import { esc, layout, rtl } from "../lib/emailTemplates";

/** `number` is the contract's own ("MOU-RANA21"), in the emails about it. */
interface Common { to: string; name: string; expiresAt: number; number?: string }
export type PaperMailRequest = Common & (
  | { kind: "sign"; url: string }
  | { kind: "code"; code: string }
  | { kind: "course"; url: string }
  | { kind: "copy"; url: string }
  | { kind: "account"; url: string; password: string; certificate: string; certificateName: string });
export type PaperMailKind = PaperMailRequest["kind"];

/** The sender is noreply@; the signing email asks the agent to reply when something is wrong, so a reply must reach Georges. */
export const PAPER_REPLY_TO = "admin@pro-host.tech";
const CONSOLE = "https://social-agent-999.web.app";
const page = (path: string) => new RegExp(`^https://social-agent-999\\.web\\.app/${path}#[A-Za-z0-9_-]{43}$`);
const PAPERS = page("papers"), COURSE = page("course"), APP = `${CONSOLE}/sign-in`;
/** The whole course as one file, beside the console: a new version of it replaces the file there and nothing here. */
export const COURSE_PDF = `${CONSOLE}/academy/ProHost-Agent-Course.pdf`;
/** Emails one address may get in a day, and all of them together in an hour. */
export const PAPER_MAILS_PER_ADDRESS = 12;
export const PAPER_MAILS_PER_HOUR = 40;

/** Validates the console's arguments (pure; unit-tested). Throws a message for the API's 400. */
export function paperMailOf(args: Record<string, unknown>, now: number): PaperMailRequest {
  const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const to = s(args.to).toLowerCase(), name = s(args.name).replace(/\s+/g, " "), url = s(args.url), expiresAt = Date.parse(s(args.expires_at));
  if (!isPlausibleEmail(to)) throw new Error("to is not a valid email");
  if (name.length < 2 || name.length > 100) throw new Error("name: 2-100 characters");
  if (!Number.isFinite(expiresAt) || expiresAt <= now || expiresAt > now + 92 * 86_400_000) throw new Error("expires_at: a time in the next 92 days");
  const number = s(args.number);
  if (number && !/^MOU-[A-Z]{2,10}[0-9]{2,5}(-[0-9]{1,3})?$/.test(number)) throw new Error("number: a contract number like MOU-MAYA27");
  const common = { to, name, expiresAt, ...(number ? { number } : {}) }, own = (u: string, re: RegExp) => { if (!re.test(u)) throw new Error("url is not one of the console's own pages"); return u; };
  switch (args.kind) {
    case "sign": return { ...common, kind: "sign", url: own(url, PAPERS) };
    case "code": {
      if (!/^\d{6}$/.test(s(args.code))) throw new Error("code: 6 figures");
      return { ...common, kind: "code", code: s(args.code) };
    }
    case "course": return { ...common, kind: "course", url: own(url, COURSE) };
    case "copy": return { ...common, kind: "copy", url: own(url, PAPERS) };
    case "account": {
      const password = s(args.password), certificate = s(args.certificate), certificateName = s(args.certificate_name);
      if (url !== APP) throw new Error("url is not one of the console's own pages");
      if (!/^[A-Za-z0-9-]{12,40}$/.test(password)) throw new Error("password: 12-40 letters, figures or hyphens");
      if (!/^JVBERi[A-Za-z0-9+/=]+$/.test(certificate) || certificate.length > 500_000) throw new Error("certificate: a PDF in base64, up to 500,000 characters");
      if (!/^[A-Za-z0-9-]{1,90}\.pdf$/.test(certificateName)) throw new Error("certificate_name: a PDF's file name");
      return { ...common, kind: "account", url, password, certificate, certificateName };
    }
    default: throw new Error("kind: sign, code, course, copy or account");
  }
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
const ltr = (s: string) => `<span dir="ltr">${esc(s)}</span>`;
/** A code or a password: large, one width, easy to copy. */
const secret = (s: string) => `<p style="text-align:center;margin:20px 0"><span dir="ltr" style="display:inline-block;background:#F4F1EE;border-radius:10px;padding:14px 20px;font-family:Menlo,Consolas,monospace;font-size:22px;letter-spacing:1px;color:#1A1A1A">${esc(s)}</span></p>`;
const WHY = "You're receiving this because ProHost sent you an agreement to sign.";

export function paperMailTemplate(r: PaperMailRequest): { subject: string; html: string } {
  const day = paperDay(r.expiresAt), name = esc(r.name);
  const numberAr = r.number ? `<p>رقم الوثيقة: ${B(ltr(r.number))}</p>` : "", numberEn = r.number ? `<p>Document number: ${B(ltr(r.number))}</p>` : "";
  const mail = (subject: string, arabic: string, english: string, preview: string) => ({ subject, html: layout(subject, ar(arabic) + en(english), preview, WHY) });
  switch (r.kind) {
    case "sign": return mail("مذكرة التفاهم مع ProHost جاهزة لتوقيعك · Your ProHost MOU is ready to sign", `
      <h2>مرحبًا ${name}</h2>
      <p>أرسل إليك جورج النجار، مالك ProHost، وثيقتين لتقرأهما وتوقّعهما أونلاين:</p>
      <p>1. ${B("مذكرة التفاهم")} بينك وبين ProHost، كطرفين مستقلين.<br/>2. ${B("برنامج الحوافز")}: كيف تُحسب حوافزك، ومتى تُدفع.</p>
      <p>تكتب أولًا معلوماتك كما هي على هويتك: اسمك القانوني الكامل، ورقم الهوية، والعنوان، وبريدك الإلكتروني، ورقم واتساب. ثم تقرأ الوثيقتين وتوقّعهما.</p>
      ${numberAr}
      ${button(r.url, "اقرأ ووقّع")}
      <p>فور توقيعك، يصلك رابط دورة ProHost للمسوّقين المستقلين. وحين تنجح في الدورة، يُفتح حسابك على ProHost Agents.</p>
      <p>أنت توقّع أولًا، ثم يوقّع جورج، وتصلك عندها النسخة الموقّعة من الطرفين. لا يصبح الاتفاق ملزمًا لأحد قبل توقيعه.</p>
      <p>يعمل الرابط حتى ${B(day.ar)}، وهو لك وحدك، فلا ترسله إلى أحد. إذا كان أي شيء غير صحيح، فلا توقّع، وردّ على هذه الرسالة.</p>
      <p class="fine">لم تتوقع هذه الرسالة؟ يمكنك تجاهلها: لا شيء يتم من دون توقيعك.</p>`, `
      <h2>Hello ${name}</h2>
      <p>Georges El Najjar, the owner of ProHost, sent you two papers to read and sign online:</p>
      <p>1. ${B("The memorandum of understanding (MOU)")} between you and ProHost, as two independent parties.<br/>2. ${B("The incentive program")}: how your incentives are counted, and when they are paid.</p>
      <p>First you write your details as they are on your ID: your full legal name, ID number, address, email and WhatsApp number. Then you read both papers and sign them.</p>
      ${numberEn}
      ${button(r.url, "Read and sign")}
      <p>As soon as you sign, you get a link to ProHost's course for independent marketers. When you pass it, your ProHost Agents account opens.</p>
      <p>You sign first, then Georges signs, and you get the copy signed by both. Nothing binds anyone before he has signed.</p>
      <p>The link works until ${B(day.en)}. It's only for you, so don't send it to anyone. If anything is wrong, don't sign: reply to this email.</p>
      <p class="fine">Didn't expect this email? You can ignore it: nothing happens without your signature.</p>`, "وثيقتان لتقرأهما وتوقّعهما · Two papers to read and sign");
    case "code": return mail("رمز تأكيد بريدك في ProHost · Your ProHost email code", `
      <h2>أكّد بريدك</h2>
      <p>كتبتَ هذا البريد في مذكرة التفاهم مع ProHost. لتأكيده، اكتب هذا الرمز في صفحة التوقيع:</p>
      ${secret(r.code)}
      <p>يعمل الرمز نصف ساعة.</p>
      <p class="fine">لم تطلب هذا الرمز؟ تجاهل الرسالة ولا تعطه لأحد: ربما أخطأ شخص في كتابة بريده.</p>`, `
      <h2>Confirm your email</h2>
      <p>You wrote this email in your memorandum of understanding with ProHost. To confirm it, type this code on the signing page:</p>
      ${secret(r.code)}
      <p>The code works for half an hour.</p>
      <p class="fine">Didn't ask for it? Ignore this email and give the code to nobody: someone may have mistyped their own address.</p>`, "اكتب الرمز في صفحة التوقيع · Type the code on the signing page");
    case "course": return mail("وصل توقيعك: ابدأ الدورة · You signed: start your course", `
      <h2>أهلًا بك ${name}</h2>
      <p>وصل توقيعك على مذكرة التفاهم وبرنامج الحوافز. الخطوة التالية دورة ProHost للمسوّقين المستقلين. تفتح في المتصفّح، بلا تطبيق وبلا حساب. الدروس بالإنكليزية مع ترجمة عربية.</p>
      ${numberAr}
      ${button(r.url, "ابدأ الدورة")}
      <p>في أول شاشة تأكّد من اسمك وبريدك: الاسم يُكتب على شهادتك كما هو. يمكنك أن تتوقف وتكمل متى شئت من الرابط نفسه.</p>
      <p>حين تنجح في الاختبار الأخير، تصلك رسالة فيها شهادتك، والدورة كاملة بصيغة PDF، وكلمة مرور مؤقتة لحسابك.</p>
      <p>وحين يوقّع جورج النجار أيضًا، تصلك النسخة الموقّعة من الطرفين. تبدأ مدة السنة من تاريخ توقيعه.</p>
      <p>يعمل رابط الدورة حتى ${B(day.ar)}، وهو لك وحدك، فلا ترسله إلى أحد.</p>`, `
      <h2>Welcome, ${name}</h2>
      <p>Your signature on the memorandum of understanding and the incentive program is in. The next step is ProHost's course for independent marketers. It opens in your browser, with no app and no account. The lessons are in English with Arabic subtitles.</p>
      ${numberEn}
      ${button(r.url, "Start the course")}
      <p>On the first screen, check your name and email: your certificate will say the name exactly as it is there. You can stop and go on whenever you like, from the same link.</p>
      <p>When you pass the final check, you get an email with your certificate, the whole course as a PDF and a temporary password for your account.</p>
      <p>When Georges El Najjar has signed too, you get the copy signed by both. The year starts on the date of his signature.</p>
      <p>The course link works until ${B(day.en)}. It's only for you, so don't send it to anyone.</p>`, "رابط دورتك · Your course link");
    case "copy": return mail("العقد الموقّع من الطرفين · Your contract, signed by both", `
      <h2>اكتمل التوقيع</h2>
      <p>مرحبًا ${name}. وقّع جورج النجار أيضًا، فاكتملت مذكرة التفاهم وبرنامج الحوافز. تبدأ مدة السنة من تاريخ توقيعه، وهو مكتوب في نسختك.</p>
      ${numberAr}
      ${button(r.url, "نزّل نسختك الموقّعة")}
      <p>احفظ الملف عندك. يعمل هذا الرابط حتى ${B(day.ar)}، وهو لك وحدك. وتجد النسخة نفسها في ملفّاتك على ProHost Agents متى فُتح حسابك.</p>`, `
      <h2>Both have signed</h2>
      <p>Hello ${name}. Georges El Najjar has signed too, so your memorandum of understanding and the incentive program are complete. The year starts on the date of his signature, which is written in your copy.</p>
      ${numberEn}
      ${button(r.url, "Download your signed copy")}
      <p>Keep the file. This link works until ${B(day.en)} and it's only for you. The same copy is in your files on ProHost Agents once your account is open.</p>`, "نسختك الموقّعة · Your signed copy");
    case "account": return mail("مبروك، نجحت: شهادتك وحسابك على ProHost Agents · You passed: your certificate and your account", `
      <h2>مبروك ${name}!</h2>
      <p>أكملت دورة ProHost للمسوّقين المستقلين ونجحت. مع هذه الرسالة ملفّان: ${B("شهادتك")}، و${B("الدورة كاملة")} لترجع إليها متى احتجت.</p>
      <p>وفُتح حسابك على ProHost Agents.</p>
      <p>البريد: ${B(ltr(r.to))}<br/>كلمة المرور المؤقتة:</p>
      ${secret(r.password)}
      ${button(r.url, "افتح ProHost Agents")}
      <p>1. ادخل بهذا البريد وبكلمة المرور المؤقتة.<br/>2. يطلب منك التطبيق فورًا كلمة مرور جديدة: اختر واحدة تخصّك وحدك.<br/>3. ضع التطبيق على هاتفك: على أندرويد، من قائمة Chrome اختر "${ltr("Install app")}" أو "${ltr("Add to Home screen")}". على آيفون، افتح الرابط في Safari، ثم زر المشاركة، ثم "${ltr("Add to Home Screen")}".</p>
      <p>تعمل كلمة المرور المؤقتة حتى ${B(day.ar)}. بعد ذلك، اضغط "${ltr("Forgot your password?")}" في صفحة الدخول.</p>
      <p class="fine">لا ترسل هذه الرسالة إلى أحد. ولن يطلب منك ProHost كلمة مرورك أبدًا.</p>`, `
      <h2>Congratulations, ${name}!</h2>
      <p>You finished ProHost's course for independent marketers and passed. Two files come with this email: ${B("your certificate")}, and ${B("the whole course")} to go back to whenever you need it.</p>
      <p>Your ProHost Agents account is open too.</p>
      <p>Email: ${B(ltr(r.to))}<br/>Temporary password:</p>
      ${secret(r.password)}
      ${button(r.url, "Open ProHost Agents")}
      <p>1. Sign in with this email and the temporary password.<br/>2. The app asks for a new password right away: choose one that only you know.<br/>3. Put the app on your phone. On Android, open the Chrome menu and choose "Install app" or "Add to Home screen". On an iPhone, open the link in Safari, press Share, then "Add to Home Screen".</p>
      <p>The temporary password works until ${B(day.en)}. After that, press "Forgot your password?" on the sign-in page.</p>
      <p class="fine">Don't forward this email to anyone. ProHost will never ask you for your password.</p>`, "شهادتك، والدورة، وكلمة مرور مؤقتة · Your certificate, the course and a temporary password");
  }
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

export const paperPayload = (r: PaperMailRequest): EmailPayload => ({
  to: r.to, replyTo: PAPER_REPLY_TO, ...paperMailTemplate(r), headers: { "X-ProHost-Form": "agent-papers" },
  ...(r.kind === "account" ? { attachments: [
    { filename: r.certificateName, contentType: "application/pdf", content: r.certificate, encoding: "base64" as const },
    { filename: COURSE_PDF.split("/").pop()!, contentType: "application/pdf", path: COURSE_PDF },
  ] } : {}),
});

/** Whether the course's file is there: the site answers a missing file with its own page, so the type is looked at too. */
export async function coursePdfReady(get: typeof fetch = fetch): Promise<boolean> {
  try {
    const r = await get(COURSE_PDF, { method: "HEAD", signal: AbortSignal.timeout(5000) });
    return r.ok && (r.headers.get("content-type") ?? "").startsWith("application/pdf");
  } catch { return false; }
}

/** The email with the password waits until the course's file is there, and its document is deleted once it was delivered. */
export async function mailPaper(r: PaperMailRequest): Promise<boolean> {
  if (r.kind !== "account") return sendEmail(paperPayload(r));
  return (await coursePdfReady()) && sendSecretEmail(paperPayload(r), 12_000);
}
