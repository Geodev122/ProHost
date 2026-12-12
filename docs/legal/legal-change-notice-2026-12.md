# Notice to existing users about the legal change (tracker F4) — SENT 3 Dec 2026

Status: sent 3 Dec 2026 by Maintenance `legalnotice` (73 emails, 76 pushes); effective for existing users 17 December 2026. Template: `functions/src/lib/legalNoticeEmail.ts`.

## Why this is needed
- Terms §18 and Privacy §13 promise registered users **at least 14 days' notice** of material changes "via in-app notification or
  email", and both pages say: "The changes dated 8 November 2026 take effect for existing users on 22 November 2026."
- No notice is recorded as sent (no mail campaign, no push). So the 22 Nov date was never backed by the promised notice.
- Privacy §6 also gained the retention sentences on 22 Nov (notifications 48 h, email copies 30 days, verification documents and
  agreements 1 year) while the page still says "Last updated: 8 November 2026".

## Recommendation (default if you just say "OK")
1. Send the notice below now (email to every account with an email address + one push to every device), once.
2. Move the effective date for existing users to **14 days after sending** (e.g. sent 4 Dec → **18 December 2026**) in Terms §18
   and Privacy §13; set Privacy "Last updated" to **22 November 2026**. The website pages are the single source, and
   `scripts/legal/sync_legal_content.py` regenerates the in-app text (no new consent screen: the consent version stays).
3. Record it in OPS_LOG and on tracker F4.

Sending would use a once-only Maintenance task (dry run with counts first, then `apply`, marker so it can't send twice), the same
way as the Red December push; emails go through `sendEmail()` (branded template, reply-to admin@pro-host.tech).

## Email — English
Subject: We've updated ProHost's Terms and Privacy Policy

Hello {first name},

We've rewritten ProHost's Terms of Use and Privacy Policy now that ProHost is on both Google Play and the App Store. The main changes:

- Sign-in: email and password, Google or Sign in with Apple (no more SMS codes).
- Subscriptions: ProHost Premium can be bought through Google Play or the App Store; each store's own terms apply to billing,
  renewals and refunds.
- Our services: we name the providers we use (for example Google Firebase, Google Maps, and an AI assistant that answers
  messages on our social accounts), and how long we keep data: notifications 48 hours, copies of emails 30 days, verification
  documents and rental agreements 1 year.
- Your rights: how to download your data (Profile › More › Download my data), delete your account, report content or block
  someone, and contact us.

The new versions apply to you from {effective date}. You can read them here:
Terms: https://pro-host.tech/terms
Privacy: https://pro-host.tech/privacy

If you don't agree, you can delete your account before that date in Profile › More › Delete account, or at
https://pro-host.tech/delete-account. Questions? Just reply to this email.

The ProHost team

## Email — Arabic
الموضوع: حدّثنا شروط الاستخدام وسياسة الخصوصية في ProHost

مرحبًا {first name}،

أعدنا كتابة شروط الاستخدام وسياسة الخصوصية في ProHost بعد أن أصبح التطبيق متوفرًا على Google Play وApp Store. أهم التغييرات:

- تسجيل الدخول: بالبريد الإلكتروني وكلمة المرور، أو Google، أو Sign in with Apple (لا رموز SMS بعد الآن).
- الاشتراكات: يمكن شراء ProHost Premium عبر Google Play أو App Store، وتطبَّق شروط كل متجر على الدفع والتجديد والاسترداد.
- خدماتنا: نذكر مزوّدي الخدمة الذين نعتمد عليهم (مثل Google Firebase وGoogle Maps ومساعد ذكاء اصطناعي يجيب عن الرسائل على
  حساباتنا في وسائل التواصل)، ومدة حفظ البيانات: الإشعارات 48 ساعة، نسخ الرسائل الإلكترونية 30 يومًا، مستندات التحقق
  وعقود الإيجار سنة واحدة.
- حقوقك: كيف تنزّل بياناتك (الملف الشخصي › المزيد › تنزيل بياناتي)، وتحذف حسابك، وتبلّغ عن محتوى أو تحظر شخصًا، وتتواصل معنا.

تسري النسخ الجديدة عليك اعتبارًا من {effective date}. يمكنك قراءتها هنا:
الشروط: https://pro-host.tech/terms
الخصوصية: https://pro-host.tech/privacy

إذا لم توافق، يمكنك حذف حسابك قبل هذا التاريخ من الملف الشخصي › المزيد › حذف الحساب، أو من
https://pro-host.tech/delete-account. لأي سؤال، ردّ على هذه الرسالة.

فريق ProHost

## Push (one, opens Profile › Legal)
- EN: "We've updated our Terms and Privacy Policy" — "They apply from {effective date}. Tap to read what changed."
- AR: "حدّثنا الشروط وسياسة الخصوصية" — "تسري اعتبارًا من {effective date}. اضغط لقراءة التغييرات."

## Open points for the owner / lawyer
- Is the summary above accurate and complete enough for "material changes"? (The lawyer review F3 may add items.)
- Accounts whose address is an Apple private relay still receive it (Apple forwards it); any account without an email gets
  only the push. The dry run prints the counts before anything is sent.
- Confirm the new effective date (default: 14 days after sending).
