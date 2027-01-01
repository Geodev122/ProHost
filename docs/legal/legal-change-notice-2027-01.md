# Privacy policy of January 2027: the change, the notice and the release (DRAFT, nothing sent, nothing live)

Texts: `public/privacy.html` (English), `public/privacy-ar.html` (Arabic, new), `docs/legal/privacy-for-the-app.html` (both, for the app).
They carry `{{...}}` marks for two dates until `scripts/legal/privacy_release.py dates <published> <effective>` writes them;
`site-deploy.yml` refuses to publish while a mark is left.

## Order on the day, each on the owner's yes
1. `python3 scripts/legal/privacy_release.py dates <published> <effective>` (14 days apart, because
   the policy published today still promises that; when joining opens is the owner's open decision), then the website goes out.
2. The same hour: upload `docs/legal/privacy-for-the-app.html` in Admin console > Security > Legal documents > Privacy Policy. The
   app shows that upload, not `LegalContent.kt`.
3. The notice below to every registered user, by email and push. Maintenance `legalnotice` sent December's once and can't be
   reused as it is: it needs this text and its own marker, and must check the privacy pages only (the Terms don't change).
4. From `<effective>`: the joining page and the announcements may open. The app update itself doesn't wait, with both closed.

## Email, English
Subject: We've updated ProHost's Privacy Policy

Hello {first name},

We've updated ProHost's Privacy Policy. The main changes:

- It now says exactly what other people see: signed-in users see a host's name, photo and WhatsApp number on an active listing, and a
  host receives a specialist's name, profession, WhatsApp number, email and notes with a booking request.
- It explains what stays after you delete your account, such as booking records that are also the other person's.
- It covers our new, optional incentive program: requests to join, ID pictures and signing, and what a member can see if you use
  their code.
- It explains how we contact clinics and workspace owners ourselves, and how to say no.
- It names more of the services we use. It also has an Arabic version.
- From now on we tell you when an important change is made, in place of 14 days before. A change that needs your consent waits for it.

The new version applies to you from {effective date}. Read it here: https://pro-host.tech/privacy
In Arabic: https://pro-host.tech/privacy-ar

If you don't agree, you can delete your account before that date in Profile › More › Delete account, or at
https://pro-host.tech/delete-account. Questions? Just reply to this email.

The ProHost team

## Email, Arabic
الموضوع: حدّثنا سياسة الخصوصية في ProHost

مرحبًا {first name}،

حدّثنا سياسة الخصوصية في ProHost. أهم التغييرات:

- تقول الآن بدقة ما يراه الآخرون: يرى المستخدمون المسجّلون اسم المضيف وصورته ورقم الواتساب على الإعلان الفعّال، ويتلقى المضيف مع طلب
  الحجز اسم الأخصائي ومهنته ورقم الواتساب وبريده وملاحظاته.
- تشرح ما يبقى بعد حذف حسابك، مثل سجلات الحجز التي هي أيضًا سجل الطرف الآخر.
- تشمل برنامج الحوافز الجديد والاختياري: طلبات الانتساب، وصور الهوية والتوقيع، وما يستطيع المنتسب رؤيته إذا استعملت رمزه.
- تشرح كيف نتواصل بمبادرة منا مع العيادات وأصحاب مساحات العمل، وكيف ترفض ذلك.
- تسمّي عددًا أكبر من الخدمات التي نعتمد عليها، وصارت لها نسخة عربية.
- من الآن فصاعدًا نبلغك عند إجراء تغيير مهم، بدلًا من إبلاغك قبله بـ14 يومًا. والتغيير الذي يحتاج إلى موافقتك ينتظرها.

تسري النسخة الجديدة عليك ابتداءً من {effective date}. اقرأها هنا: https://pro-host.tech/privacy-ar
وبالإنكليزية: https://pro-host.tech/privacy

إذا لم توافق، يمكنك حذف حسابك قبل هذا التاريخ من الملف الشخصي › المزيد › حذف الحساب، أو من https://pro-host.tech/delete-account. لأي سؤال،
ردّ على هذه الرسالة.

فريق ProHost

## Push
- EN: "We've updated our Privacy Policy": "It applies from {effective date}. Tap to read what changed."
- AR: "حدّثنا سياسة الخصوصية": "تسري ابتداءً من {effective date}. اضغط لقراءة التغييرات."
