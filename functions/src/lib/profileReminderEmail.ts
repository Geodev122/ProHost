/**
 * One-time reminder for people who signed in but never finished signing up (an Auth account with no profile):
 * Maintenance `profilereminder` (owner-approved, Dec 2026). English then Arabic, from admin@pro-host.tech.
 * Pure (unit-tested in profileReminderEmail.test.ts). Never quotes a price; the only offer named is the live campaign
 * from offerClaims.ts, and only until its last day.
 */
import { esc, layout, rtl } from "./emailTemplates";
import { firstName } from "./premiumGrantEmail";
import { RED_DECEMBER } from "../billing/offerClaims";

export type SignInMethod = "google" | "apple" | "password" | "other";

const GET_APP_URL = "https://pro-host.tech/get?utm_source=email&utm_medium=reminder&utm_campaign=finish_signup";

/** The sign-in method to name in the email, from Firebase Auth provider ids (Google first, then Apple, then password). */
export function signInMethodOf(providerIds: readonly string[]): SignInMethod {
  if (providerIds.includes("google.com")) return "google";
  if (providerIds.includes("apple.com")) return "apple";
  if (providerIds.includes("password")) return "password";
  return "other";
}

/** yyyyMMdd of [now] in UTC, compared with the campaign's last day. */
function campaignLive(now: Date): boolean {
  return now.toISOString().slice(0, 10).replace(/-/g, "") <= RED_DECEMBER.ends;
}

export function profileReminderTemplate(displayName: string | null | undefined, method: SignInMethod, now: Date = new Date()):
  { subject: string; html: string } {
  const name = firstName(displayName);
  const how = {
    google: ["with <strong>Google</strong>, using the same account as before", "بحساب <strong>Google</strong> نفسه الذي استخدمته من قبل"],
    apple: ["with <strong>Apple</strong>, as before", "بحساب <strong>Apple</strong> كما فعلت من قبل"],
    password: ["with your <strong>email and password</strong> (forgot it? tap <strong>Forgot password</strong>)",
      "ببريدك الإلكتروني وكلمة المرور (نسيتها؟ اضغط <strong>نسيت كلمة المرور</strong>)"],
    other: ["the same way as before", "بالطريقة نفسها التي استخدمتها من قبل"],
  }[method];
  const promo = campaignLive(now);
  const subject = "Finish setting up your ProHost account · أكمل إعداد حسابك في ProHost";
  const html = layout(subject, `
    <h2>Hi${name ? ` ${esc(name)}` : " there"}, you're almost in</h2>
    <p>You started signing up for ProHost but didn't finish. It takes about two minutes:</p>
    <p><strong>1.</strong> Open ProHost on your phone (Google Play or the App Store).<br/>
       <strong>2.</strong> Sign in ${how[0]}.<br/>
       <strong>3.</strong> Complete the short sign-up steps.</p>
    <div class="card">
      <p><strong>Need a space?</strong> Find and book offices, clinics and workspaces by the hour, shift, day or month.</p>
      <p><strong>Have a space?</strong> List it and get booking requests from professionals.</p>
    </div>
    ${promo ? `<div class="notice"><p><strong>${RED_DECEMBER.name}:</strong> hosting a space? Your first year of ProHost Premium
       (1 listing) is free with code <strong>${RED_DECEMBER.code}</strong> until 31 December.
       <a href="${RED_DECEMBER.link}">How to redeem</a></p></div>` : ""}
    <div class="cta"><a class="btn" href="${GET_APP_URL}">Open ProHost</a></div>
    <p class="fine">Questions? Just reply to this email. Changed your mind? Ignore it; this is the only reminder we send.</p>
    ${rtl(`
      <h2>أهلاً${name ? ` ${esc(name)}` : ""}، بقيت خطوة صغيرة</h2>
      <p>بدأت التسجيل في ProHost ولم تُكمله. يستغرق ذلك دقيقتين تقريباً:</p>
      <p><strong>1.</strong> افتح ProHost على هاتفك (Google Play أو App Store).<br/>
         <strong>2.</strong> سجّل الدخول ${how[1]}.<br/>
         <strong>3.</strong> أكمل خطوات التسجيل القصيرة.</p>
      <div class="card">
        <p><strong>تبحث عن مساحة؟</strong> اعثر على مكاتب وعيادات ومساحات عمل واحجزها بالساعة أو الفترة أو اليوم أو الشهر.</p>
        <p><strong>لديك مساحة؟</strong> اعرضها واستقبل طلبات الحجز من المحترفين.</p>
      </div>
      ${promo ? `<div class="notice"><p><strong>ديسمبر الأحمر:</strong> تستضيف مساحة؟ سنتك الأولى من ProHost Premium (إعلان واحد)
         مجاناً مع الرمز <strong>${RED_DECEMBER.code}</strong> حتى 31 ديسمبر. <a href="${RED_DECEMBER.link}">طريقة الاستخدام</a></p></div>` : ""}
      <div class="cta"><a class="btn" href="${GET_APP_URL}">افتح ProHost</a></div>
      <p class="fine">لديك سؤال؟ ردّ على هذه الرسالة. غيّرت رأيك؟ تجاهلها؛ هذا التذكير الوحيد الذي نرسله.</p>
    `)}
  `, "Two minutes to finish signing up for ProHost");
  return { subject, html };
}
