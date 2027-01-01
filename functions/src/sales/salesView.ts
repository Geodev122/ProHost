/**
 * What the sales console may see of a ProHost account (Part B: B1 lookupUser, B2 getStatus). Pure and unit-tested: the
 * adapter reads the documents, these functions decide every field that leaves ProHost.
 */
import { BillingStatus, grantsAccess, planInterval, tierOf } from "../billing/playCatalog";
import type { PaymentEvent } from "./paymentsLedger";
import { beirutMonth } from "./paymentsLedger";

/** A ProHost account code as people see it ("U-7K3Q9P"); upper-cased, or null when it isn't one. */
export function userCodeOf(v: unknown): string | null {
  const s = typeof v === "string" ? v.trim().toUpperCase() : "";
  return /^U-[0-9A-Z]{6}$/.test(s) ? s : null;
}

/** "a***@example.com" (the domain stays: it tells the agent which address without giving it away). */
export function emailHint(email: unknown): string | null {
  if (typeof email !== "string" || !email.includes("@")) return null;
  const at = email.indexOf("@");
  return at <= 0 ? "***" : `${email[0]}***${email.slice(at)}`;
}

/** "•••123": the last 3 digits only. */
export function phoneHint(phone: unknown): string | null {
  const digits = typeof phone === "string" ? phone.replace(/\D/g, "") : "";
  return digits.length >= 6 ? `•••${digits.slice(-3)}` : null;
}

export interface AccountFacts {
  code: string;
  profile: Record<string, unknown> | null;
  /** From Firebase Auth. */
  disabled: boolean;
  email: string | null;
  authName: string | null;
}

/**
 * B1: the minimal, masked view an agent sees before linking an account. The name only when [named]: the account used this agent's own
 * code, or an admin asks. Anyone else's stays hidden, so a code typed at random tells nobody whose it is.
 */
export function lookupView(a: AccountFacts, alreadyTagged: boolean, named: boolean) {
  const p = a.profile ?? {};
  const name = typeof p.fullName === "string" && p.fullName.trim() ? p.fullName.trim() : (a.authName ?? "").trim();
  return {
    user_id: a.code,
    exists: true,
    display_name: (named && name) || null,
    name_hidden: !named,
    phone_hint: phoneHint(p.phone),
    email_hint: emailHint(a.email ?? p.email),
    already_tagged: alreadyTagged,
  };
}

const iso = (ms: number | null | undefined) => (typeof ms === "number" && ms > 0 ? new Date(ms).toISOString() : null);
/** Micros as a decimal amount (2 decimals; 0 decimals currencies still read correctly as whole units). */
export const amountOf = (micros: number | null) => (micros === null ? null : Math.round(micros / 10_000) / 100);

export interface ListingCounts { draft: number; published: number; paused: number }

/** Registered, as getStatus reports it (`profile_complete`): an admin, or a profile with a name. */
export function profileCompleteOf(p: Record<string, unknown> | null | undefined): boolean {
  return !!p && (p.role === "ADMIN" || (typeof p.fullName === "string" && p.fullName.trim().length > 0));
}

/** B2: one linked account's status. [payments] are all of the account's ledger rows. */
export function statusView(a: AccountFacts, listings: ListingCounts, payments: PaymentEvent[], now: number) {
  const p = a.profile ?? {};
  const suspended = p.isSuspended === true;
  const profileComplete = profileCompleteOf(p);
  const source = typeof p.entitlementSource === "string" ? p.entitlementSource : null;
  const store = source === "google_play" || source === "app_store" ? source : null;
  const status = (typeof p.billingStatus === "string" ? p.billingStatus : "EXPIRED") as BillingStatus;
  const expiry = typeof p.subscriptionExpiry === "number" ? p.subscriptionExpiry : typeof p.ownerPackageExpiryMillis === "number" ? p.ownerPackageExpiryMillis : 0;
  // Paying = a live store subscription. A free admin grant is not paying.
  const paying = !!store && grantsAccess(status, expiry, now) && (status === "GRACE_PERIOD" || expiry > now);
  const planId = typeof p.ownerPackageId === "string" ? p.ownerPackageId : null;
  const month = beirutMonth(now);
  const live = payments.filter((e) => !e.test);
  const refunded = new Set(live.filter((e) => e.type === "refund").map((e) => `${e.store}:${e.ref}`));
  return {
    user_id: a.code,
    status: "ok" as const,
    account_active: !a.disabled && !suspended && profileComplete,
    profile_complete: profileComplete,
    suspended,
    listings,
    paying,
    store,
    plan: store && planId ? { tier: tierOf(planId) === "SINGLE" ? "single" : "unlimited", interval: planInterval(planId), billing_status: status } : null,
    plan_expires_at: store ? iso(expiry) : null,
    payments_this_month: live
      .filter((e) => e.month === month && (e.type === "purchase" || e.type === "renewal" || e.type === "refund"))
      .sort((x, y) => x.at - y.at)
      .map((e) => ({
        event_id: e.eventId,
        type: e.type,
        store: e.store,
        amount: amountOf(e.amountMicros),
        currency: e.currency,
        date: iso(e.at),
        refunded: e.type === "refund" ? true : refunded.has(`${e.store}:${e.ref}`),
        plan: { tier: e.tier, interval: e.interval },
      })),
  };
}
