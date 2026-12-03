/**
 * One-time notice to existing users that the Terms of Use and Privacy Policy changed (tracker F4, owner OK 3 Dec 2026).
 * Terms §18 and Privacy §13 promise at least 14 days' notice by email or in-app notification; the pages name the date the
 * new versions apply to existing users. Sent once by Maintenance `legalnotice`. English then Arabic (profiles hold no
 * language), from admin@pro-host.tech. Pure (unit-tested in legalNoticeEmail.test.ts). Never quotes a price.
 */
import { esc, layout, rtl } from "./emailTemplates";
import { firstName } from "./premiumGrantEmail";

const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
  "November", "December"];
const MONTHS_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر",
  "ديسمبر"];

/** "2026-12-17" -> { en: "17 December 2026", ar: "17 ديسمبر 2026" }; throws on anything that is not a real yyyy-MM-dd date. */
export function legalDate(iso: string): { en: string; ar: string } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) throw new Error(`not a yyyy-MM-dd date: ${iso}`);
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) throw new Error(`no such date: ${iso}`);
  return { en: `${d} ${MONTHS_EN[mo - 1]} ${y}`, ar: `${d} ${MONTHS_AR[mo - 1]} ${y}` };
}

export const LEGAL_LINKS = {
  terms: "https://pro-host.tech/terms",
  privacy: "https://pro-host.tech/privacy",
  deleteAccount: "https://pro-host.tech/delete-account",
};

/** The push sent with the email (one bilingual text: profiles hold no language). */
export function legalNoticePush(effectiveIso: string): { title: string; body: string } {
  const d = legalDate(effectiveIso);
  return {
    title: "We've updated our Terms and Privacy Policy · حدّثنا الشروط وسياسة الخصوصية",
    body: `They apply from ${d.en}. Tap to read what changed. · تسري اعتباراً من ${d.ar}.`,
  };
}

export function legalNoticeTemplate(displayName: string | null | undefined, effectiveIso: string): { subject: string; html: string } {
  const d = legalDate(effectiveIso);
  const name = firstName(displayName);
  const L = LEGAL_LINKS;
  const subject = "We've updated ProHost's Terms and Privacy Policy · حدّثنا شروط الاستخدام وسياسة الخصوصية في ProHost";
  const html = layout(subject, `
    <h2>Hello${name ? ` ${esc(name)}` : ""},</h2>
    <p>We've rewritten ProHost's Terms of Use and Privacy Policy now that ProHost is on both Google Play and the App Store. The main changes:</p>
    <ul>
      <li><strong>Sign-in:</strong> email and password, Google or Sign in with Apple (no more SMS codes).</li>
      <li><strong>Subscriptions:</strong> ProHost Premium can be bought through Google Play or the App Store; each store's own terms
        apply to billing, renewals and refunds.</li>
      <li><strong>Our services:</strong> we name the providers we use (for example Google Firebase, Google Maps, and an AI assistant
        that answers messages on our social accounts), and how long we keep data: notifications 48 hours, copies of emails 30 days,
        verification documents and rental agreements 1 year.</li>
      <li><strong>Your rights:</strong> how to download your data (Profile › More › Download my data, in the latest app version),
        delete your account, report content or block someone, and contact us.</li>
    </ul>
    <div class="notice"><p>The new versions apply to you from <strong>${d.en}</strong>.</p></div>
    <p>Terms: <a href="${L.terms}">${L.terms}</a><br/>Privacy: <a href="${L.privacy}">${L.privacy}</a></p>
    <p>If you don't agree, you can delete your account before that date in Profile › More › Delete account, or at
      <a href="${L.deleteAccount}">${L.deleteAccount}</a>. Questions? Just reply to this email.</p>
    <p>The ProHost team</p>
    ${rtl(`
      <h2>مرحباً${name ? ` ${esc(name)}` : ""}،</h2>
      <p>أعدنا كتابة شروط الاستخدام وسياسة الخصوصية في ProHost بعد أن أصبح التطبيق متوفراً على Google Play وApp Store. أهم التغييرات:</p>
      <ul>
        <li><strong>تسجيل الدخول:</strong> بالبريد الإلكتروني وكلمة المرور، أو Google، أو Sign in with Apple (لا رموز SMS بعد الآن).</li>
        <li><strong>الاشتراكات:</strong> يمكن شراء ProHost Premium عبر Google Play أو App Store، وتطبَّق شروط كل متجر على الدفع والتجديد
          والاسترداد.</li>
        <li><strong>خدماتنا:</strong> نذكر مزوّدي الخدمة الذين نعتمد عليهم (مثل Google Firebase وGoogle Maps ومساعد ذكاء اصطناعي يجيب عن
          الرسائل على حساباتنا في وسائل التواصل)، ومدة حفظ البيانات: الإشعارات 48 ساعة، نسخ الرسائل الإلكترونية 30 يوماً، مستندات التحقق
          وعقود الإيجار سنة واحدة.</li>
        <li><strong>حقوقك:</strong> كيف تنزّل بياناتك (الملف الشخصي › المزيد › تنزيل بياناتي، في أحدث إصدار من التطبيق)، وتحذف حسابك،
          وتبلّغ عن محتوى أو تحظر شخصاً، وتتواصل معنا.</li>
      </ul>
      <div class="notice"><p>تسري النسخ الجديدة عليك اعتباراً من <strong>${d.ar}</strong>.</p></div>
      <p>الشروط: <a href="${L.terms}">${L.terms}</a><br/>الخصوصية: <a href="${L.privacy}">${L.privacy}</a></p>
      <p>إذا لم توافق، يمكنك حذف حسابك قبل هذا التاريخ من الملف الشخصي › المزيد › حذف الحساب، أو من
        <a href="${L.deleteAccount}">${L.deleteAccount}</a>. لأي سؤال، ردّ على هذه الرسالة.</p>
      <p>فريق ProHost</p>
    `)}
  `, `Our updated Terms and Privacy Policy apply from ${d.en}`);
  return { subject, html };
}
