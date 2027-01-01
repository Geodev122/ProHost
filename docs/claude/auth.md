# Sign-in, accounts and verification

<!-- Moved verbatim from CLAUDE.md on 29 Nov 2026 (tracker H1). CLAUDE.md keeps the hard rules and points here. -->

- One completeness rule: `AppUser.isProfileComplete()` (blank `fullName` ⇒ registration form,
  ADMIN exempt). Use it for cold start and every sign-in path; never re-introduce a
  `phone.isBlank()` gate — email/Google users have no phone until KYC.
- Sign-in is a staged, intent-first path (1.0.45): Welcome ("Create an account" / "I already have an account") → providers
  (Google, Apple slot behind `AuthProviders.APPLE_ENABLED`, email) → email → password, one `AuthStepScaffold` per step
  (`ui/screens/auth/AuthSteps.kt`, coordinator `LoginAuthScreen`); registration is one screen (owner, 10 Dec 2026): full name
  (`RegistrationRules.isValidFullName`, 2..100 like the server) + WhatsApp, Finish with "By tapping Finish you agree…" under it.
  The name is sent as `RegistrationRules.trimLikeServer`. A late `CountryLookup.device()` never replaces a country already set
  (a picked SIM number, the requirements menu or "Use my current location"); "Start over" clears the name and number; the SIM
  picker opens only where `phoneNumberHintAvailable` (Android). A blank profile country stays blank until the member picks one
  (Profile details never saves the menu's first entry). iOS `CountryLookup.device` = the Settings region (no SIM country on iOS).
  Photo, country and city are asked when first needed (`RequirementsSheet`: photo before a first booking, country and city with
  "Use my current location" before hosting); never put them back into sign-up. A step saved as `REG_PLACE`/`REG_WHATSAPP` resumes
  on `REG_PROFILE` (`authStepFromSaved`). Adding a provider = an `AuthProvider` entry + its gateway call.
- Sign-in is **email + password or Google** (1.0.44). Email enumeration protection stays on: wrong email and wrong
  password read the same (`AuthError.INVALID_CREDENTIALS`), and Forgot password always answers "if an account exists…".
  `AuthViewModel` (`signIn`, `createAccount`, `requestPasswordReset`, `startGoogleSignIn`) runs over `AuthGateway`
  (`FirebaseAuthService`) and `SessionFinisher` (integrity token → `assignInitialRole`), both faked in
  `AuthViewModelTest`. Firebase error codes map through `AuthError` (`data/auth/AuthErrors.kt`) — never show Firebase's
  English text or a raw `e.message`; callable errors go through `Throwable.toUserMessage()`. The password policy is
  enforced by Firebase (Identity Platform `passwordPolicyConfig`: min 8, a lowercase letter, a number — Maintenance
  `authconfig apply`) and mirrored by `util/PasswordRules.kt` for the sign-up checklist; keep both identical.
  Credential Manager offers a saved password / authorized Google account once on the sign-in step and saves the password
  after success. Decide registration from the stored profile (`isProfileComplete`), not `isNewUser`.
- Forgot password: `sendPasswordResetLink` callable (`auth/passwordReset.ts`, `takeEmailSendSlot("pwreset")`, Admin
  `generatePasswordResetLink` → branded EN+AR mail) with Firebase's own `sendPasswordResetEmail` as the client fallback
  when the callable is unreachable. Links open Firebase's hosted action handler and continue to `pro-host.tech/get`
  (`lib/authLinks.ts`). People who used the retired email code / magic link set a first password through the same reset
  (it works for provider-less accounts); Maintenance `passwordinvites` (dry run · `send` · `resend`) mails them a 30-day
  `passwordSetupLink` (token hash in server-only `auth_password_invites/{uid}`, GET confirm page, POST → fresh reset link,
  because mail scanners open links; selection = `needsPasswordSetup`, unit-tested).
  The callable looks the account up (`getUserByEmail`) before asking for a link: with enumeration protection on, Firebase gives
  no link for an unknown address and the Admin SDK throws "INTERNAL ASSERT FAILED: Unable to create the email action link"
  (`isNoAccountError`); that is "no_account" and `{ ok: true }`, never an unhandled error (alert mail, 10 Dec 2026).
- Legacy email sign-in (6-digit code `sendEmailOtp`/`verifyEmailOtp`/`clickEmailOtpLink`, magic link `sendSignInEmailLink`)
  stays only for 1.0.43 apps and is switched off by `app_config/auth.legacyEmailSignIn = false` (Maintenance
  `authconfig retire`, which also sets Identity Toolkit `passwordRequired`): the callables then throw
  `failed-precondition` "Email codes were replaced by passwords. Update ProHost…" (`lib/authConfig.ts`). The app has no
  email-link or `emailotp` deep link any more; never bring the code or link sign-in back.
- Email verification never blocks (email is not a requirement): `assignInitialRole` mails the verification link to
  password accounts; the app re-checks on resume (`ProHostViewModel.refreshEmailVerification`) and Profile shows
  "Verify your email · Resend" (`needsEmailVerification`).
- Registration rules live in `functions/src/roles/registrationDraft.ts` (name 2..100, email, explicit terms; consent stamped
  once; one verification mail with the first consent) and BOTH `assignInitialRole` branches use them. Lesson (10 Dec 2026): a
  resumed sign-up (role assigned at an earlier sign-in, profile never finished) took the existing-role branch, which recorded no
  consent and sent no mail; `auth.test.js` "a resumed sign-up…" guards it.
- Google sign-in hardening (1.0.47): every Credential Manager request carries a per-attempt nonce (`GoogleNonce`, 3 call sites in `LoginAuthScreen`)
  and the ID token's `nonce` claim is checked locally before Firebase sees it; sign-out also calls `GoogleCredentialState.clearInBackground()`.
  Backups are off (`allowBackup=false`, every domain excluded in both XML files; with any `<include>` only that is backed up, which once leaked the
  Firestore cache) and `network_security_config.xml` allows system CAs only; `BackupRulesTest` guards both. Never add an `<include>` back.
- Session lock (biometric/PIN) was removed on purpose; `MainActivity` is a `ComponentActivity`.
  Screenshots/screen recording are allowed on purpose (owner, Oct 2026): never re-add `FLAG_SECURE`.
- Email verification is server-mirrored: `assignInitialRole` sets `emailVerified` on every sign-in when
  `emailVerifiedByToken` (email_verified claim or Google provider, `auth/emailVerifiedRule.ts`); the email
  code path marks the Auth user verified; `backfillEmailVerified` (admin) fixes existing profiles.
- `FirebaseAuthService` has no phone methods. Legacy
  phone-auth accounts keep their Firebase `phone_number` claim (rules still tie `isVerified` to it); maintenance `smsauth`
  remains only as a diagnostic. No account signs in by phone any more (checked 10 Dec 2026, 121 accounts) and the owner wants
  none (10 Dec: delete old phone-only accounts). The Firebase phone provider is **off since 19 Dec 2026** (owner's OK; Maintenance
  `authconfig retirephone`, run 50509567028, no account used phone; `authconfig` dry run shows `phoneProvider=off`); never turn
  it back on.
- Diagnose auth mail delivery with the Maintenance task `emailauth` (Auth config, mail queue states, send limits) and the
  password setup with `authconfig` (dry run prints the policy, authorized domains, email sign-in settings).
- Auth steps draw `BrandBackdrop()` (`ui/theme/BrandBackdrop.kt`: blurred `auth_background.webp` from
  `scripts/marketing/blur_background.py` + surface scrim) inside `AuthStepScaffold`; the loading screen draws it too and the iOS
  launch screen shows a baked copy (owner, 21 Dec 2026: the same photo from launch to sign-in; a flat colour was tried and
  rejected). Don't put `proHostScreenBackground()` back there.
- Sales agent invites (14 Dec 2026, `sales/salesInvites.ts`): `inviteAccount` creates an email account with **no password** and a
  `auth_password_invites/{uid}` doc of category `sales_invite` that lasts **24 h**; the mail's button is the same `passwordSetupLink`
  (confirm on GET, act on POST, then Firebase's own reset page). Maintenance `passwordinvites` skips those accounts (they never get the
  old migration mail). The account's `U-` code is reserved at invite time (`reserveDisplayCode`, `display_codes/{code}.reserved`) and
  `onUserProfileCreatedAssignCode` uses it when the person registers. No SMS, no phone sign-in: phone invites are a join link.
- Phone invites (14 Dec 2026): `https://pro-host.tech/join/{token}` (24 h, only the hash in `sales_invites`) creates no account. The
  app keeps the token (`PendingJoinLink`, routed by `DeepLinkRouter`, vectors in `tests/vectors/deep-links.json`) and hands it to the
  `claimJoinLink` callable (`sales/joinLink.ts`, run-auth) once the person is signed in with a complete profile; the claim writes
  `sales_attributions` (via `join`) in a transaction, never over an existing agent, and a used link is invalid for anyone else.
- Sign-in facts (1 Jan 2027): `login()` sets `currentUser` only for a finished profile, else the name and WhatsApp form opens. A profile
  read that fails is an error, never "not registered" (Finish would have emptied the profile; it now fills only missing fields). Opening
  without internet enters with the phone's own copy and asks again every 30 s; signing out waits 4 s at most for the push address.
