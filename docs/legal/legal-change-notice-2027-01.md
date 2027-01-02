# Privacy Policy and Terms of January 2027: the change, the notice and the release (nothing sent, nothing live)

Texts: `public/privacy.html` (English), `public/privacy-ar.html` (Arabic, new), `public/terms.html` (only Section 18 and the date changed),
`public/terms-ar.html` (Arabic, new; the English governs; still needs a lawyer's read),
and for the app `docs/legal/privacy-for-the-app.html` and `docs/legal/terms-for-the-app.html`. They carry `{{...}}` marks for the day until
`scripts/legal/privacy_release.py date <yyyy-MM-dd>` writes it; `site-deploy.yml` refuses to publish while a mark is left.

Owner's decision (1 and 2 Jan 2027): a notice when a change is made, with no 14 days before. The policy, the terms, joining and the full
update go live at the same moment, for everyone, and the notice goes out then.

## Order on the day, all on the owner's one yes
1. `python3 scripts/legal/privacy_release.py date <day>`, then the website goes out with the one update.
2. At once: upload both app files in Admin console > Security > Legal documents (Privacy Policy, Terms of Use). The app shows those uploads,
   not `LegalContent.kt`.
3. Joining opens with the update.
4. Maintenance `legalnotice`, code `<day>` (dry run: counts), then `apply <day>`: one email and one notification to every registered user. It
   refuses while the live pages don't show the day, and sends once.

The words of the notice, in both languages, are in `functions/src/lib/legalNoticeEmail.ts`.
