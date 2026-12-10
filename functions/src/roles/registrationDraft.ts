import { HttpsError } from "firebase-functions/v2/https";

/**
 * The registration payload `completeVerifiedRegistration` (client) sends to assignInitialRole, and the pure rules for it.
 * Pure (no Firestore, no Auth) so both branches of assignInitialRole use the same rules and they are unit-tested:
 * a brand-new account (no role yet) and a resumed sign-up (the role was assigned at an earlier sign-in, the profile was
 * never finished). Before 10 Dec 2026 the resumed path skipped the consent stamp and the verification mail.
 */
export interface RegistrationDraft {
  fullName?: unknown;
  email?: unknown;
  tosAccepted?: unknown;
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Mirrors LegalContent.EFFECTIVE_DATE (Kotlin) — Cloud Functions can't import the Kotlin object, so this is a small,
// manually-kept-in-sync literal, same reasoning as lib/roles.ts's AppRole mirroring UserRole. Bump it alongside
// EFFECTIVE_DATE on any material legal document change so newly recorded acceptances reflect the version shown.
export const CURRENT_CONSENT_VERSION = "November 8, 2026";

/** Cheap format checks only (uniqueness needs Auth and stays in the caller). Throws `invalid-argument`. */
export function checkRegistrationDraftFormat(draft: RegistrationDraft): { fullName: string; email: string } {
  const fullName = typeof draft.fullName === "string" ? draft.fullName.trim() : "";
  if (fullName.length < 2 || fullName.length > 100) {
    throw new HttpsError("invalid-argument", "Full name must be between 2 and 100 characters.");
  }
  const email = typeof draft.email === "string" ? draft.email.trim() : "";
  if (!EMAIL_RE.test(email) || email.length > 200) {
    throw new HttpsError("invalid-argument", "A valid email address is required.");
  }
  // A real explicit `true`, not merely "not false" (a missing field fails closed).
  // iOS build 22 sends Kotlin booleans as the number 1 (fixed in the iOS bridge); accept that exact form too.
  if (draft.tosAccepted !== true && (draft.tosAccepted as unknown) !== 1) {
    throw new HttpsError("invalid-argument", "You must accept the Terms of Use and Privacy Policy to register.");
  }
  return { fullName, email };
}

/**
 * The consent stamp for a registration call: only the first one records it, a retry (or a later call) never overwrites
 * a recorded acceptance. Empty when there is no registration in the call.
 */
export function consentFields(
  hasRegistration: boolean,
  profile: { tosAcceptedAtMillis?: unknown } | undefined,
  now: number,
): { tosAcceptedAtMillis?: number; consentVersion?: string } {
  if (!hasRegistration || profile?.tosAcceptedAtMillis) return {};
  return { tosAcceptedAtMillis: now, consentVersion: CURRENT_CONSENT_VERSION };
}

/**
 * Email + password sign-ups get one verification link, sent with the first consent (never on a retry). It never blocks
 * the app. Google/Apple accounts arrive verified; legacy email-link sign-ins proved the address already.
 */
export function shouldMailVerification(opts: {
  firstConsent: boolean;
  emailVerified: boolean;
  signInProvider: string;
}): boolean {
  return opts.firstConsent && !opts.emailVerified && opts.signInProvider !== "emailLink";
}
