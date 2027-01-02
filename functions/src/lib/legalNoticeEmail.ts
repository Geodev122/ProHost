/**
 * One-time notice to every user that the Privacy Policy and the Terms of Use changed, sent the day the update goes live (owner,
 * 2 Jan 2027: no 14 days before; the texts and the notice come at the same moment). Sent once by Maintenance `legalnotice`, on the
 * owner's yes. The email is English then Arabic; the push is in the app's language. Pure (unit-tested in legalNoticeEmail.test.ts).
 * Never quotes a price. December 2026's notice is in docs/legal/legal-change-notice-2026-12.md.
 */
import { esc, layout, rtl } from "./emailTemplates";
import { firstName } from "./premiumGrantEmail";
import { Localized, tr } from "./push";

const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
  "November", "December"];
const MONTHS_AR = ["كانون الثاني", "شباط", "آذار", "نيسان", "أيار", "حزيران", "تموز", "آب", "أيلول", "تشرين الأول", "تشرين الثاني",
  "كانون الأول"];

/** "2026-12-17" -> { en: "17 December 2026", ar: "17 كانون الأول 2026" }; throws on anything that is not a real yyyy-MM-dd date. */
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
  termsAr: "https://pro-host.tech/terms-ar",
  privacy: "https://pro-host.tech/privacy",
  privacyAr: "https://pro-host.tech/privacy-ar",
  deleteAccount: "https://pro-host.tech/delete-account",
};

/** The notice in the app and on the phone, in the person's app language. */
export function legalNoticePush(): { title: Localized; body: Localized } {
  return {
    title: tr("Our Privacy Policy and Terms have changed", "تغيّرت سياسة الخصوصية والشروط"),
    body: tr("What others see of you, the incentive program, ProHost news, and how we tell you about changes. Read them at pro-host.tech/privacy",
      "ما يراه الآخرون عنك، وبرنامج الحوافز، وأخبار ProHost، وكيف نبلغك بالتغييرات. اقرأها على pro-host.tech/privacy-ar"),
  };
}

const CHANGES_EN: Array<[string, string]> = [
  ["What others see", "exactly what other users see of you and your listing, and what a host receives with a booking request."],
  ["Incentive program", "new and optional. If you ask to join, we need a picture of your ID and your signature. If you use a member's code, that member can see that you joined, listed a place or paid."],
  ["ProHost news", "reminders and news in the app. You can turn the news off in Profile › Notifications › ProHost news."],
  ["Contacting businesses", "how we contact clinics and workspace owners, and how to say no."],
  ["Deleting your account", "what goes at once and what stays, such as bookings that are also the other person's record."],
  ["The services we use", "a fuller list, and where files are kept."],
  ["How we tell you about changes", "you get a notice when an important change is made, in place of 14 days before. This is the only change in the Terms of Use."],
];
const CHANGES_AR: Array<[string, string]> = [
  ["ما يراه الآخرون", "ما يراه المستخدمون الآخرون عنك وعن إعلانك بالضبط، وما يتلقاه المضيف مع طلب الحجز."],
  ["برنامج الحوافز", "جديد واختياري. إذا طلبت الانتساب، نحتاج إلى صورة هويتك وتوقيعك. وإذا استعملت رمز منتسب، يستطيع هذا المنتسب أن يرى أنك انضممت أو نشرت مكانًا أو دفعت."],
  ["أخبار ProHost", "تذكيرات وأخبار داخل التطبيق. يمكنك إيقاف الأخبار من الملف الشخصي › الإشعارات › أخبار ProHost."],
  ["التواصل مع المؤسسات", "كيف نتواصل مع العيادات وأصحاب مساحات العمل، وكيف ترفض ذلك."],
  ["حذف الحساب", "ما يُحذف فورًا وما يبقى، مثل الحجوزات التي هي أيضًا سجل الطرف الآخر."],
  ["الخدمات التي نعتمد عليها", "قائمة أكمل، ومكان حفظ الملفات."],
  ["كيف نبلغك بالتغييرات", "يصلك إشعار عند إجراء تغيير مهم، بدلًا من إشعار قبله بـ14 يومًا. هذا هو التغيير الوحيد في شروط الاستخدام."],
];
const list = (items: Array<[string, string]>) => `<ul>${items.map(([k, v]) => `<li><strong>${k}:</strong> ${v}</li>`).join("")}</ul>`;

export function legalNoticeTemplate(displayName: string | null | undefined, effectiveIso: string): { subject: string; html: string } {
  const d = legalDate(effectiveIso);
  const name = firstName(displayName);
  const L = LEGAL_LINKS;
  const subject = "ProHost's Privacy Policy and Terms have changed · تغيّرت سياسة الخصوصية والشروط في ProHost";
  const html = layout(subject, `
    <h2>Hello${name ? ` ${esc(name)}` : ""},</h2>
    <p>ProHost has an update, and our Privacy Policy and Terms of Use changed with it. What changed:</p>
    ${list(CHANGES_EN)}
    <div class="notice"><p>The new versions apply from <strong>${d.en}</strong>.</p></div>
    <p>Privacy Policy: <a href="${L.privacy}">${L.privacy}</a><br/>Terms of Use: <a href="${L.terms}">${L.terms}</a></p>
    <p>If you don't agree, you can delete your account in Profile › More › Delete account, or at
      <a href="${L.deleteAccount}">${L.deleteAccount}</a>. Questions? Just reply to this email.</p>
    <p>The ProHost team</p>
    ${rtl(`
      <h2>مرحبًا${name ? ` ${esc(name)}` : ""}،</h2>
      <p>في ProHost تحديث جديد، وتغيّرت معه سياسة الخصوصية وشروط الاستخدام. ما الذي تغيّر:</p>
      ${list(CHANGES_AR)}
      <div class="notice"><p>تسري النسختان الجديدتان ابتداءً من <strong>${d.ar}</strong>.</p></div>
      <p>سياسة الخصوصية: <a href="${L.privacyAr}">${L.privacyAr}</a><br/>شروط الاستخدام: <a href="${L.termsAr}">${L.termsAr}</a></p>
      <p>إذا لم توافق، يمكنك حذف حسابك من الملف الشخصي › المزيد › حذف الحساب، أو من
        <a href="${L.deleteAccount}">${L.deleteAccount}</a>. لأي سؤال، ردّ على هذه الرسالة.</p>
      <p>فريق ProHost</p>
    `)}
  `, `What changed in our Privacy Policy and Terms on ${d.en}`);
  return { subject, html };
}
