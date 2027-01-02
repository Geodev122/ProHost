/**
 * All outbound email templates for ProHost.
 * Each function returns { subject, html } ready to pass to sendEmail().
 * Templates are role- and tier-aware: a UserContext enriches every render.
 */

import { arabicDays } from "./push";

export interface UserContext {
  fullName: string;
  email: string;
  role: "SPECIALIST" | "PRO_HOST" | "ADMIN";
  activeListingCount?: number;
  packageName?: string;        // e.g. "Growth", "Pro", "Enterprise"
  joinedDays?: number;         // days since createdAtMillis
  /** The app's language of the person who reads it (`emailLanguage`); unknown = the email says it in both languages. */
  lang?: EmailLanguage;
}

/**
 * The language of an email (owner, 2 Jan 2027: both languages, following the app's): the app saves `user_profiles/{uid}.appLanguage`.
 * Without it (an older app, or nobody signed in yet) the email is written in English and then in Arabic.
 */
export type EmailLanguage = "en" | "ar";
export function emailLanguage(profile: { appLanguage?: unknown } | null | undefined): EmailLanguage | undefined {
  return profile?.appLanguage === "ar" || profile?.appLanguage === "en" ? profile.appLanguage : undefined;
}

interface Written { subject: string; body: string; preheader: string }

/** One email from its English and its Arabic text: the reader's language alone, or both when it isn't known. */
function write(lang: EmailLanguage | undefined, en: Written, ar: Written): { subject: string; html: string } {
  if (lang === "ar") return { subject: ar.subject, html: layout(ar.subject, ar.body, ar.preheader, undefined, "ar") };
  if (lang === "en") return { subject: en.subject, html: layout(en.subject, en.body, en.preheader) };
  const subject = `${en.subject} · ${ar.subject}`;
  return { subject, html: layout(subject, en.body + rtl(ar.body), en.preheader) };
}

/** Dates and amounts keep their order inside an Arabic line. */
const ltr = (text: string): string => `<span dir="ltr">${text}</span>`;

// ─── Base layout ────────────────────────────────────────────────────────────

// ProHost logo — served from Firebase Hosting, already live at pro-host.tech/logo.png
const LOGO_URL = "https://pro-host.tech/logo.png";

/** HTML-escapes user-supplied text (names, titles, reasons) before it goes into an email body. */
export function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/**
 * @param title    <title> tag and fallback subject label
 * @param body     Inner HTML for the main content area
 * @param preheader Optional preview text shown in email-client inbox lists
 *                 before the email is opened (50–90 chars ideal).
 * @param why       The footer's line on why this person gets it.
 */
export function layout(title: string, body: string, preheader = "", why?: string, lang: EmailLanguage = "en"): string {
  const ar = lang === "ar";
  const reason = why ?? (ar ? "تصلك هذه الرسالة لأن لديك حسابًا على ProHost." : "You're receiving this because you have a ProHost account.");
  // Pad preheader with zero-width non-breaking spaces so email clients
  // don't pull in the next visible text into the preview snippet.
  const preheaderHtml = preheader
    ? `<span style="display:none;max-height:0;overflow:hidden;mso-hide:all">${preheader
        }&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;</span>`
    : "";

  return `<!DOCTYPE html>
<html lang="${lang}"${ar ? ' dir="rtl"' : ""}>
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <meta name="color-scheme" content="light"/>
  <meta name="supported-color-schemes" content="light"/>
  <title>${esc(title)}</title>
  <style>
    /* ── Reset ── */
    *, *::before, *::after { box-sizing: border-box; }
    body { margin:0; padding:0; background:#EDE8E3; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','Helvetica Neue',Arial,sans-serif; color:#1A1A1A; -webkit-font-smoothing:antialiased; }

    /* ── Outer shell ── */
    .outer { background:#EDE8E3; padding:40px 16px 56px; }
    .wrap  { max-width:580px; margin:0 auto; background:#FFFFFF; border-radius:18px; overflow:hidden; box-shadow:0 6px 28px rgba(0,0,0,.09); }

    /* ── Header ── */
    .hd { padding:28px 36px 24px; background:linear-gradient(145deg,#FF6635 0%,#E84C00 100%); }
    .hd-wordmark { margin:0; color:#FFF; font-size:22px; font-weight:800; letter-spacing:-0.5px; line-height:1; display:block; }
    .hd-sub { margin:5px 0 0; color:rgba(255,255,255,.7); font-size:11.5px; font-weight:500; letter-spacing:0.7px; text-transform:uppercase; }

    /* ── Body ── */
    .bd { padding:36px 36px 28px; }
    .bd h2 { margin:0 0 14px; font-size:21px; font-weight:700; color:#111; line-height:1.3; }
    .bd p  { margin:0 0 16px; font-size:14.5px; line-height:1.7; color:#4C4C4C; }
    .bd p:last-child { margin-bottom:0; }

    /* ── CTA button ── */
    .cta { margin:26px 0 22px; text-align:center; }
    .btn { display:inline-block; padding:15px 40px; background:linear-gradient(135deg,#FF6635,#E84C00); color:#FFFFFF !important; border-radius:11px; text-decoration:none; font-size:15.5px; font-weight:700; letter-spacing:0.1px; line-height:1; box-shadow:0 4px 16px rgba(235,80,10,.40); }

    /* ── Info card (booking/subscription details) ── */
    .card { background:#FFF8F4; border:1px solid #FFCFB5; border-radius:11px; padding:18px 22px; margin:20px 0; }
    .card p { margin:6px 0; font-size:13.5px; color:#555; line-height:1.55; }
    .card strong { color:#C94008; }

    /* ── Security / notice block (auth emails) ── */
    .notice { background:#FFF5F0; border-left:3px solid #FF6635; border-radius:0 9px 9px 0; padding:13px 16px; margin:20px 0; }
    .notice p { margin:0; font-size:13px; color:#7A3A18; line-height:1.6; }

    /* ── Muted fine print ── */
    .fine { font-size:12.5px !important; color:#A0A0A0 !important; line-height:1.6 !important; margin-top:20px !important; }

    /* ── Divider ── */
    .div { border:none; border-top:1px solid #EDE8E3; margin:0; }

    /* ── Footer ── */
    .ft { background:#FAF7F5; padding:22px 36px 26px; text-align:center; }
    .ft p { margin:0 0 4px; font-size:12px; color:#B0A59E; line-height:1.7; }
    .ft a { color:#FF6635; text-decoration:none; }

${ar ? `    /* ── Arabic ── */
    .bd, .card, .notice { direction:rtl; text-align:right; }
    .notice { border-left:none; border-right:3px solid #FF6635; border-radius:9px 0 0 9px; }
` : ""}    /* ── Mobile ── */
    @media only screen and (max-width:600px) {
      .outer { padding:0 0 32px; }
      .wrap  { border-radius:0; box-shadow:none; }
      .hd    { padding:22px 20px 18px; }
      .bd    { padding:26px 20px 22px; }
      .ft    { padding:18px 20px 22px; }
      .btn   { display:block; width:100%; text-align:center; }
    }
  </style>
</head>
<body>
  <div class="outer">
    ${preheaderHtml}
    <div class="wrap">

      <div class="hd">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td style="vertical-align:middle;padding-${ar ? "left" : "right"}:13px">
              <img src="${LOGO_URL}" alt="ProHost" width="44" height="44"
                   style="display:block;border:0;border-radius:10px"/>
            </td>
            <td style="vertical-align:middle">
              <span class="hd-wordmark">ProHost</span>
              <div class="hd-sub">${ar ? "منصة لتأجير مساحات العمل" : "Workspace Hosting Platform"}</div>
            </td>
          </tr>
        </table>
      </div>

      <div class="bd"${ar ? ' dir="rtl" style="text-align:right"' : ""}>${body}</div>

      <hr class="div"/>
      <div class="ft">
        <p>&copy; ${new Date().getFullYear()} ProHost &nbsp;&middot;&nbsp; <a href="https://pro-host.tech">pro-host.tech</a> &nbsp;&middot;&nbsp; <a href="mailto:admin@pro-host.tech">${ar ? "الدعم" : "Support"}</a></p>
        <p>${reason}</p>
      </div>

    </div>
  </div>
</body>
</html>`;
}

// ─── OTP sign-in (legacy 6-digit code flow) ──────────────────────────────────

export function otpSignInTemplate(email: string, code: string, clickUrl: string) {
  const digits = `<div style="text-align:center;margin:28px 0">
      <span dir="ltr" style="display:inline-block;font-size:36px;font-weight:800;letter-spacing:10px;color:#111;background:#F5F0EC;padding:16px 28px;border-radius:12px">${code}</span>
    </div>`;
  return write(undefined, {
    subject: "Your ProHost sign-in code",
    preheader: `Your ProHost sign-in code is ${code}`,
    body: `
    <h2>Your sign-in code</h2>
    <p>Use the code below to sign in as <strong style="color:#1A1A1A">${esc(email)}</strong>.
       It expires in <strong style="color:#1A1A1A">10 minutes</strong>.</p>
    ${digits}
    <div class="cta">
      <a class="btn" href="${clickUrl}">Sign in automatically</a>
    </div>
    <div class="notice">
      <p><strong>Security:</strong> Never share this code. ProHost will never ask for it.</p>
    </div>
    <p class="fine">If you didn't request this, ignore this email. Your account is secure.</p>
  `,
  }, {
    subject: "رمز تسجيل الدخول إلى ProHost",
    preheader: `رمز تسجيل الدخول إلى ProHost هو ${code}`,
    body: `
    <h2>رمز تسجيل الدخول</h2>
    <p>استخدم الرمز أعلاه لتسجيل الدخول بالحساب <strong>${esc(email)}</strong>. تنتهي صلاحيته خلال 10 دقائق.
       لا تشارك هذا الرمز مع أحد؛ لن يطلبه منك ProHost أبدًا.</p>
    <p class="fine">إذا لم تطلب ذلك فتجاهل هذه الرسالة؛ حسابك بأمان.</p>
  `,
  });
}

// ─── Sign-in link (magic link) ────────────────────────────────────────────────

export function signInLinkTemplate(email: string, link: string) {
  return write(undefined, {
    subject: "Sign in to ProHost",
    preheader: "Your ProHost sign-in link — tap to open the app",
    body: `
    <h2>Your sign-in link</h2>
    <p>Tap the button below to sign in as <strong style="color:#1A1A1A">${esc(email)}</strong>.
       This link expires in <strong style="color:#1A1A1A">60 minutes</strong> and works only once.</p>
    <div class="cta">
      <a class="btn" href="${link}">Sign in to ProHost</a>
    </div>
    <div class="notice">
      <p><strong>Security:</strong> Never share this link — it grants direct access to your account.
         ProHost will never ask you to forward it.</p>
    </div>
    <p class="fine">If you didn't request this, ignore this email. Your account hasn't been touched.</p>
  `,
  }, {
    subject: "تسجيل الدخول إلى ProHost",
    preheader: "رابط تسجيل الدخول إلى ProHost",
    body: `
    <h2>رابط تسجيل الدخول</h2>
    <p>اضغط الزر لتسجيل الدخول بالحساب <strong>${esc(email)}</strong>. يعمل الرابط مرة واحدة وتنتهي صلاحيته خلال 60 دقيقة.
       لا تشاركه مع أحد: فهو يفتح حسابك مباشرة.</p>
    <div class="cta"><a class="btn" href="${link}">سجّل الدخول إلى ProHost</a></div>
    <p class="fine">إذا لم تطلب ذلك فتجاهل هذه الرسالة؛ لم يتغير شيء في حسابك.</p>
  `,
  });
}

// ─── Password reset / first password (email + password sign-in) ───────────────
// Bilingual (English, then Arabic): the address book has no language preference.

export function rtl(html: string): string {
  return `<div dir="rtl" lang="ar" style="text-align:right;border-top:1px solid #EEE;margin-top:24px;padding-top:16px">${html}</div>`;
}

export function passwordResetTemplate(email: string, link: string) {
  const subject = "Reset your ProHost password · إعادة تعيين كلمة مرور ProHost";
  const html = layout(subject, `
    <h2>Reset your password</h2>
    <p>Someone asked to reset the password for <strong style="color:#1A1A1A">${esc(email)}</strong>.
       Tap the button to choose a new one. The link works once and expires in <strong style="color:#1A1A1A">1 hour</strong>.</p>
    <div class="cta"><a class="btn" href="${esc(link)}">Choose a new password</a></div>
    <p class="fine">If you didn't ask for this, ignore this email — your password stays the same.</p>
    ${rtl(`
      <h2>إعادة تعيين كلمة المرور</h2>
      <p>طُلبت إعادة تعيين كلمة المرور للحساب <strong>${esc(email)}</strong>. اضغط الزر لاختيار كلمة مرور جديدة.
         يعمل الرابط مرة واحدة وتنتهي صلاحيته خلال ساعة.</p>
      <div class="cta"><a class="btn" href="${esc(link)}">اختر كلمة مرور جديدة</a></div>
      <p class="fine">إذا لم تطلب ذلك فتجاهل هذه الرسالة؛ كلمة مرورك لن تتغير.</p>
    `)}
  `, "Choose a new password for ProHost");
  return { subject, html };
}

export function passwordSetupInviteTemplate(email: string, link: string) {
  const subject = "Set a password for ProHost · عيّن كلمة مرور لـ ProHost";
  const html = layout(subject, `
    <h2>ProHost now signs in with a password</h2>
    <p>You've been signing in to ProHost as <strong style="color:#1A1A1A">${esc(email)}</strong> with an emailed code or link.
       Those are being replaced by a password you choose — your account, listings and bookings stay exactly as they are.</p>
    <div class="cta"><a class="btn" href="${esc(link)}">Set my password</a></div>
    <p>Then update ProHost from Google Play and sign in with your email and new password.
       This button works for 30 days; after that, tap <strong style="color:#1A1A1A">Forgot password</strong> on the sign-in screen.</p>
    <p class="fine">Using Google to sign in? Nothing changes for you. Didn't expect this email? You can ignore it.</p>
    ${rtl(`
      <h2>تسجيل الدخول إلى ProHost أصبح بكلمة مرور</h2>
      <p>كنت تسجّل الدخول إلى ProHost بالحساب <strong>${esc(email)}</strong> برمز أو رابط يصلك بالبريد.
         سيُستبدل ذلك بكلمة مرور تختارها، ويبقى حسابك وإعلاناتك وحجوزاتك كما هي.</p>
      <div class="cta"><a class="btn" href="${esc(link)}">عيّن كلمة المرور</a></div>
      <p>بعد ذلك حدّث ProHost من Google Play وسجّل الدخول ببريدك وكلمة المرور الجديدة.
         يعمل هذا الزر لمدة 30 يومًا؛ بعدها اضغط <strong>نسيت كلمة المرور</strong> في شاشة تسجيل الدخول.</p>
      <p class="fine">تسجّل الدخول بحساب Google؟ لا شيء يتغير بالنسبة لك.</p>
    `)}
  `, "Choose a password to keep signing in to ProHost");
  return { subject, html };
}

/**
 * Sales agent invite (salesAdapter inviteAccount, 14 Dec 2026): a ProHost sales agent set up an account for this person. The button
 * opens passwordSetupLink (confirm on GET, act on POST) and lasts 24 hours.
 */
export function salesInviteTemplate(name: string, email: string, link: string) {
  const subject = "Your ProHost account is ready · حسابك على ProHost جاهز";
  const html = layout(subject, `
    <h2>Welcome to ProHost${name ? `, ${esc(name)}` : ""}</h2>
    <p>As agreed with your ProHost sales agent, we set up an account for <strong style="color:#1A1A1A">${esc(email)}</strong>.
       Choose a password to start using it.</p>
    <div class="cta"><a class="btn" href="${esc(link)}">Choose my password</a></div>
    <p>Then open ProHost (Google Play or the App Store) and sign in with this email and your password.
       This button works for 24 hours; after that, ask your agent for a new one or tap <strong style="color:#1A1A1A">Forgot password</strong> on the sign-in screen.</p>
    <p class="fine">Didn't expect this email? You can ignore it: nothing is published and nothing is charged without you.</p>
    ${rtl(`
      <h2>أهلًا بك في ProHost${name ? `، ${esc(name)}` : ""}</h2>
      <p>كما اتفقت مع مندوب المبيعات في ProHost، أنشأنا حسابًا للبريد <strong>${esc(email)}</strong>. اختر كلمة مرور لتبدأ باستخدامه.</p>
      <div class="cta"><a class="btn" href="${esc(link)}">اختر كلمة المرور</a></div>
      <p>بعد ذلك افتح ProHost (Google Play أو App Store) وسجّل الدخول بهذا البريد وكلمة المرور.
         يعمل هذا الزر لمدة 24 ساعة؛ بعدها اطلب رابطًا جديدًا من المندوب أو اضغط <strong>نسيت كلمة المرور</strong> في شاشة تسجيل الدخول.</p>
      <p class="fine">لم تتوقع هذه الرسالة؟ يمكنك تجاهلها: لا يُنشر شيء ولا يُدفع شيء من دونك.</p>
    `)}
  `, "Choose a password to start using ProHost");
  return { subject, html };
}

// ─── Email Verification ──────────────────────────────────────────────────────

export function emailVerificationTemplate(ctx: UserContext, verifyUrl: string) {
  const named = ctx.fullName && ctx.fullName !== "there" && ctx.fullName !== "Member";
  return write(ctx.lang, {
    subject: "Verify your ProHost email address",
    preheader: "Confirm your email to activate your ProHost account",
    body: `
    <h2>Welcome to ProHost, ${esc(ctx.fullName)}!</h2>
    <p>You're almost set. Please confirm your email address to activate your account and start discovering workspaces.</p>
    <div class="cta">
      <a class="btn" href="${verifyUrl}">Verify Email Address</a>
    </div>
    <p class="fine">This link expires in 24 hours. If you didn't create a ProHost account, you can safely ignore this email.</p>
  `,
  }, {
    subject: "أكّد بريدك الإلكتروني في ProHost",
    preheader: "أكّد بريدك لتفعيل حسابك على ProHost",
    body: `
    <h2>أهلًا بك في ProHost${named ? `، ${esc(ctx.fullName)}` : ""}!</h2>
    <p>بقيت خطوة واحدة: أكّد بريدك الإلكتروني لتفعيل حسابك والبدء باستكشاف المساحات.</p>
    <div class="cta"><a class="btn" href="${verifyUrl}">أكّد البريد الإلكتروني</a></div>
    <p class="fine">تنتهي صلاحية هذا الرابط خلال 24 ساعة. إذا لم تنشئ حسابًا على ProHost فتجاهل هذه الرسالة.</p>
  `,
  });
}

export function emailVerificationResendTemplate(ctx: UserContext, verifyUrl: string) {
  return write(ctx.lang, {
    subject: "New verification link — ProHost",
    preheader: "New verification link for your ProHost account",
    body: `
    <h2>Here's your new verification link</h2>
    <p>Hi ${esc(ctx.fullName)}, your previous link has been invalidated. Use the button below to verify your email address.</p>
    <div class="cta">
      <a class="btn" href="${verifyUrl}">Verify Email Address</a>
    </div>
    <p class="fine">This link expires in 24 hours.</p>
  `,
  }, {
    subject: "رابط تأكيد جديد من ProHost",
    preheader: "رابط جديد لتأكيد بريدك على ProHost",
    body: `
    <h2>رابط التأكيد الجديد</h2>
    <p>لم يعد الرابط السابق صالحًا. اضغط الزر لتأكيد بريدك الإلكتروني.</p>
    <div class="cta"><a class="btn" href="${verifyUrl}">أكّد البريد الإلكتروني</a></div>
    <p class="fine">تنتهي صلاحية هذا الرابط خلال 24 ساعة.</p>
  `,
  });
}

// ─── Booking Events ──────────────────────────────────────────────────────────

export interface BookingContext {
  bookingId: string;
  listingTitle: string;
  specialistName: string;
  ownerName: string;
  dateRange: string;        // e.g. "Sep 22 – Sep 24, 2026"
  totalUsd: number;
  /** "20 attendees × $8/person (Standard)" for per-attendee bookings. */
  attendeeSummary?: string | null;
  /** The same in Arabic ("20 مشاركًا × $8 للشخص (Standard)"). */
  attendeeSummaryAr?: string | null;
  rejectionReason?: string | null;
  /** The reason as an Arabic reader gets it: a system sentence translated, a person's own words as written. */
  rejectionReasonAr?: string | null;
}

/** The booking's own lines: place, dates, attendees, amount and, for the host, who asked. */
function bookingCard(b: BookingContext, lang: EmailLanguage, amount: string, from?: string): string {
  const ar = lang === "ar";
  const attendees = ar ? b.attendeeSummaryAr ?? b.attendeeSummary : b.attendeeSummary;
  const line = (label: string, value: string) => `<p><strong>${label}:</strong> ${value}</p>`;
  return `<div class="card">
      ${line(ar ? "المكان" : "Listing", esc(b.listingTitle))}
      ${line(ar ? "المواعيد" : "Dates", ar ? ltr(esc(b.dateRange)) : esc(b.dateRange))}
      ${attendees ? line(ar ? "المشاركون" : "Attendees", esc(attendees)) : ""}
      ${line(amount, ar ? ltr(`$${b.totalUsd.toFixed(2)}`) : `$${b.totalUsd.toFixed(2)}`)}
      ${from ? line(ar ? "من" : "From", esc(from)) : ""}
    </div>`;
}

export function newBookingRequestTemplate(owner: UserContext, booking: BookingContext) {
  return write(owner.lang, {
    subject: `New booking request — ${booking.listingTitle}`,
    preheader: `${esc(booking.specialistName)} wants to book ${esc(booking.listingTitle)}`,
    body: `
    <h2>New booking request</h2>
    <p><strong>${esc(booking.specialistName)}</strong> has requested to book your space. Review the details and respond in the app.</p>
    ${bookingCard(booking, "en", "Quoted amount", booking.specialistName)}
    <div class="cta">
      <a class="btn" href="prohost://owner_hub">Review Request</a>
    </div>
  `,
  }, {
    subject: `طلب حجز جديد: ${booking.listingTitle}`,
    preheader: `طلب حجز جديد من ${esc(booking.specialistName)} لمكان ${esc(booking.listingTitle)}`,
    body: `
    <h2>طلب حجز جديد</h2>
    <p>وصلك طلب حجز من <strong>${esc(booking.specialistName)}</strong>. راجع التفاصيل وأجب من التطبيق.</p>
    ${bookingCard(booking, "ar", "المبلغ المعروض", booking.specialistName)}
    <div class="cta"><a class="btn" href="prohost://owner_hub">راجع الطلب</a></div>
  `,
  });
}

export function bookingAcceptedTemplate(specialist: UserContext, booking: BookingContext) {
  return write(specialist.lang, {
    subject: `Booking confirmed — ${booking.listingTitle}`,
    preheader: `Your booking at ${esc(booking.listingTitle)} is confirmed`,
    body: `
    <h2>Your booking is confirmed!</h2>
    <p><strong>${esc(booking.ownerName)}</strong> has accepted your request. See you there.</p>
    ${bookingCard(booking, "en", "Total")}
    <p>Payment is settled directly with the space owner on arrival.</p>
    <div class="cta">
      <a class="btn" href="prohost://my_bookings">View Booking</a>
    </div>
  `,
  }, {
    subject: `تأكّد حجزك: ${booking.listingTitle}`,
    preheader: `تأكّد حجزك في ${esc(booking.listingTitle)}`,
    body: `
    <h2>تأكّد حجزك!</h2>
    <p>وافق <strong>${esc(booking.ownerName)}</strong> على طلبك. نراك هناك.</p>
    ${bookingCard(booking, "ar", "المجموع")}
    <p>يُدفع المبلغ مباشرة لصاحب المكان عند الوصول.</p>
    <div class="cta"><a class="btn" href="prohost://my_bookings">اعرض الحجز</a></div>
  `,
  });
}

export function bookingRejectedTemplate(specialist: UserContext, booking: BookingContext) {
  const reasonAr = booking.rejectionReasonAr ?? booking.rejectionReason;
  return write(specialist.lang, {
    subject: `Booking not available — ${booking.listingTitle}`,
    preheader: `Your booking request for ${esc(booking.listingTitle)} wasn't accepted`,
    body: `
    <h2>Hi ${esc(specialist.fullName)},</h2>
    <p>Unfortunately your booking request for <strong>${esc(booking.listingTitle)}</strong> (${esc(booking.dateRange)}) wasn't accepted this time.</p>
    ${booking.rejectionReason ? `<p><strong>Reason:</strong> ${esc(booking.rejectionReason)}</p>` : ""}
    <p>Don't worry — there are many other great workspaces on ProHost.</p>
    <div class="cta">
      <a class="btn" href="prohost://discovery">Browse More Spaces</a>
    </div>
  `,
  }, {
    subject: `لم يُقبل طلب الحجز: ${booking.listingTitle}`,
    preheader: `لم يُقبل طلب حجزك في ${esc(booking.listingTitle)}`,
    body: `
    <h2>مرحبًا ${esc(specialist.fullName)}،</h2>
    <p>نأسف، لم يُقبل هذه المرة طلب حجزك في <strong>${esc(booking.listingTitle)}</strong> (${ltr(esc(booking.dateRange))}).</p>
    ${reasonAr ? `<p><strong>السبب:</strong> ${esc(reasonAr)}</p>` : ""}
    <p>في ProHost أماكن أخرى كثيرة قد تناسبك.</p>
    <div class="cta"><a class="btn" href="prohost://discovery">تصفّح أماكن أخرى</a></div>
  `,
  });
}

export function bookingCancelledTemplate(recipient: UserContext, booking: BookingContext, cancelledByRole: string) {
  const byOwner = cancelledByRole === "owner";
  return write(recipient.lang, {
    subject: `Booking cancelled — ${booking.listingTitle}`,
    preheader: `Your ProHost booking for ${esc(booking.listingTitle)} has been cancelled`,
    body: `
    <h2>Booking cancelled</h2>
    <p>Your booking for <strong>${esc(booking.listingTitle)}</strong> (${esc(booking.dateRange)}) has been cancelled by ${byOwner ? "the host" : "the specialist"}.</p>
    <div class="cta">
      <a class="btn" href="prohost://my_bookings">View My Bookings</a>
    </div>
  `,
  }, {
    subject: `أُلغي الحجز: ${booking.listingTitle}`,
    preheader: `أُلغي حجزك في ${esc(booking.listingTitle)}`,
    body: `
    <h2>أُلغي الحجز</h2>
    <p>ألغى ${byOwner ? "المضيف" : "الأخصائي"} الحجز في <strong>${esc(booking.listingTitle)}</strong> (${ltr(esc(booking.dateRange))}).</p>
    <div class="cta"><a class="btn" href="prohost://my_bookings">اعرض حجوزاتي</a></div>
  `,
  });
}

// ─── Subscription Events ─────────────────────────────────────────────────────

/** The plan's name (`planLabel`) for an Arabic reader: "Pro Host Yearly (1 listing)" reads "الخطة السنوية (إعلان واحد)". */
export function planNameAr(planName: string): string {
  const one = /1 listing/.test(planName) ? " (إعلان واحد)" : "";
  if (/Monthly/.test(planName)) return `الخطة الشهرية${one}`;
  if (/Yearly/.test(planName)) return `الخطة السنوية${one}`;
  return `خطة المضيف${one}`;
}

/** "إعلان واحد", "إعلانان", "3 إعلانات", "12 إعلانًا". */
function arabicListings(n: number): string {
  if (n === 1) return "إعلان واحد ظاهر";
  if (n === 2) return "إعلانان ظاهران";
  return n <= 10 ? `${n} إعلانات ظاهرة` : `${n} إعلانًا ظاهرًا`;
}

export function subscriptionActivatedTemplate(ctx: UserContext, planName: string) {
  const live = (ctx.activeListingCount ?? 0) > 0;
  return write(ctx.lang, {
    subject: `Welcome to Pro Host — ${planName} plan activated!`,
    preheader: `Your ProHost ${esc(planName)} plan is now active`,
    body: `
    <h2>You're a Pro Host now, ${esc(ctx.fullName)}!</h2>
    <p>Your <strong>${esc(planName)}</strong> subscription is active. ${live ? "Your listings are live: head to your Owner Hub to manage them." : "Head to your Owner Hub to publish your first listing."}</p>
    <div class="card">
      <p>As a Pro Host you can create workspace listings, manage bookings, and build your hosting profile.</p>
    </div>
    <div class="cta">
      <a class="btn" href="prohost://owner_hub">Go to Owner Hub</a>
    </div>
  `,
  }, {
    subject: "أهلًا بك مضيفًا محترفًا، خطتك فعّالة!",
    preheader: `${esc(planNameAr(planName))} فعّالة الآن على ProHost`,
    body: `
    <h2>أصبحت مضيفًا محترفًا، ${esc(ctx.fullName)}!</h2>
    <p>اشتراكك في <strong>${esc(planNameAr(planName))}</strong> فعّال. ${live ? "إعلاناتك ظاهرة: افتح صفحة المضيف لإدارتها." : "افتح صفحة المضيف وانشر إعلانك الأول."}</p>
    <div class="card"><p>كمضيف محترف يمكنك إنشاء الإعلانات وإدارة الحجوزات وبناء ملفك.</p></div>
    <div class="cta"><a class="btn" href="prohost://owner_hub">افتح صفحة المضيف</a></div>
  `,
  });
}

export function subscriptionRenewedTemplate(ctx: UserContext, planName: string, expiry: { en: string; ar: string }) {
  return write(ctx.lang, {
    subject: `Subscription renewed — ${planName}`,
    preheader: `Your ProHost ${esc(planName)} plan has been renewed`,
    body: `
    <h2>Renewed and ready, ${esc(ctx.fullName)}</h2>
    <p>Your <strong>${esc(planName)}</strong> subscription has automatically renewed. Your Pro Host access continues through <strong>${expiry.en}</strong>.</p>
  `,
  }, {
    subject: `تجدّد اشتراكك: ${planNameAr(planName)}`,
    preheader: `تجدّد اشتراكك في ProHost`,
    body: `
    <h2>تجدّد اشتراكك، ${esc(ctx.fullName)}</h2>
    <p>تجدّد اشتراكك في <strong>${esc(planNameAr(planName))}</strong> تلقائيًا. تستمر صلاحياتك كمضيف محترف حتى <strong>${expiry.ar}</strong>.</p>
  `,
  });
}

export function subscriptionExpiringTemplate(ctx: UserContext, planName: string, daysLeft: number, expiry: { en: string; ar: string }) {
  const days = `${daysLeft} day${daysLeft !== 1 ? "s" : ""}`;
  const daysAr = arabicDays(daysLeft);
  const n = ctx.activeListingCount ?? 0;
  return write(ctx.lang, {
    subject: `Your Pro Host subscription expires in ${days}`,
    preheader: `Your ProHost ${esc(planName)} plan expires in ${days}`,
    body: `
    <h2>Subscription expiring soon</h2>
    <p>Hi ${esc(ctx.fullName)}, your <strong>${esc(planName)}</strong> plan expires on <strong>${expiry.en}</strong> — ${days} from now.</p>
    <p>Renew now to keep your listings live and avoid interrupting active bookings.</p>
    <div class="cta">
      <a class="btn" href="prohost://owner_subscriptions">Renew Subscription</a>
    </div>
    ${n > 0 ? `<p class="fine">You have ${n} active listing${n !== 1 ? "s" : ""}. They'll be hidden if your subscription lapses.</p>` : ""}
  `,
  }, {
    subject: `ينتهي اشتراكك كمضيف محترف خلال ${daysAr}`,
    preheader: `ينتهي اشتراكك في ProHost خلال ${daysAr}`,
    body: `
    <h2>اشتراكك ينتهي قريبًا</h2>
    <p>مرحبًا ${esc(ctx.fullName)}، ينتهي اشتراكك في <strong>${esc(planNameAr(planName))}</strong> في <strong>${expiry.ar}</strong>، أي خلال ${daysAr}.</p>
    <p>جدّد الآن لتبقى إعلاناتك ظاهرة ولا تتوقف حجوزاتك.</p>
    <div class="cta"><a class="btn" href="prohost://owner_subscriptions">جدّد الاشتراك</a></div>
    ${n > 0 ? `<p class="fine">لديك ${arabicListings(n)}. تُخفى إعلاناتك إذا انتهى الاشتراك.</p>` : ""}
  `,
  });
}

export function subscriptionExpiredTemplate(ctx: UserContext) {
  return write(ctx.lang, {
    subject: "Your Pro Host subscription has ended",
    preheader: "Renew your ProHost subscription to restore your listings",
    body: `
    <h2>Subscription ended</h2>
    <p>Hi ${esc(ctx.fullName)}, your Pro Host subscription has expired. Your listings are now hidden from Discovery.</p>
    <p>Renew at any time to restore your listings and Pro Host access instantly.</p>
    <div class="cta">
      <a class="btn" href="prohost://owner_subscriptions">Renew Now</a>
    </div>
  `,
  }, {
    subject: "انتهى اشتراكك كمضيف محترف",
    preheader: "جدّد اشتراكك في ProHost لتعود إعلاناتك",
    body: `
    <h2>انتهى الاشتراك</h2>
    <p>مرحبًا ${esc(ctx.fullName)}، انتهى اشتراكك كمضيف محترف، ولم تعد إعلاناتك ظاهرة في البحث.</p>
    <p>جدّد متى شئت لتعود إعلاناتك وصلاحياتك فورًا.</p>
    <div class="cta"><a class="btn" href="prohost://owner_subscriptions">جدّد الآن</a></div>
  `,
  });
}

// ─── Inquiry ─────────────────────────────────────────────────────────────────

export function inAppInquiryTemplate(sender: UserContext, recipientName: string, subject: string, message: string) {
  const emailSubject = `ProHost inquiry from ${sender.fullName}: ${subject}`;
  const roleLabel = sender.role === "PRO_HOST" ? "Pro Host" : "Specialist";
  const html = layout(emailSubject, `
    <h2>New inquiry from ${esc(sender.fullName)}</h2>
    <div class="card">
      <p><strong>From:</strong> ${esc(sender.fullName)} (${roleLabel})</p>
      <p><strong>Email:</strong> ${esc(sender.email)}</p>
      <p><strong>Subject:</strong> ${esc(subject)}</p>
    </div>
    <p><strong>Message:</strong></p>
    <p>${esc(message).replace(/\n/g, "<br/>")}</p>
    <p class="fine">Reply directly to this email to respond to ${esc(sender.fullName)}.</p>
  `, `Inquiry from ${esc(sender.fullName)} on ProHost`);
  return { subject: emailSubject, html };
}
