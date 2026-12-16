/**
 * B6 status events (docs/SALES_API.md, "Status events"): what ProHost tells the sales console about a linked account besides its
 * payments. Three kinds, each read from ProHost's own server-side state, never from what the app reports:
 *  - invited: the console's invite (B3) was created (`sales_invites`, written only by salesAdapter);
 *  - activated: the linked account is registered and in good standing (getStatus `account_active`);
 *  - listing_published: a listing of the linked account is live (status ACTIVE, with its L- code).
 * The rules here are pure and unit-tested; salesPush.ts queues and sends, salesStatus.ts holds the triggers.
 */
import { createHash } from "crypto";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import "../lib/admin";
import { profileCompleteOf } from "./salesView";

export type StatusKind = "invited" | "activated" | "listing_published";

/** One thing that happened to a linked account (or to an invite), before it is queued for the console. */
export interface StatusFact {
  status: StatusKind;
  /** invited: the invite id; activated: the account's UID; listing_published: the listing's document id. Never sent. */
  key: string;
  at: number;
  inviteId?: string | null;
  channel?: "email" | "phone" | null;
  listingId?: string | null;
  listingCode?: string | null;
}

/** A published listing's event waits this long and is sent only if the listing is still live (publish validation can demote it). */
export const LISTING_SETTLE_MS = 5 * 60_000;

type Doc = Record<string, unknown> | null | undefined;

const short = (v: string) => createHash("sha256").update(v).digest("hex").slice(0, 20);

/**
 * The event's id (pure): stable, so a retry or a second trigger never makes a second event, and different per lead, so an account
 * moved to another agent is reported to that agent too. Hashed: no UID or listing id leaves ProHost.
 */
export function statusEventId(fact: Pick<StatusFact, "status" | "key">, link: { agentId: string; leadId: string }): string {
  if (fact.status === "invited") return `st:invited:${fact.key}`;
  const tag = fact.status === "activated" ? "activated" : "listing";
  return `st:${tag}:${short(`${fact.key}|${link.agentId}|${link.leadId}`)}`;
}

/** Registered and not suspended (Firebase Auth's own disabled flag is checked separately). */
export function isActiveProfile(p: Doc): boolean {
  return !!p && p.isSuspended !== true && profileCompleteOf(p);
}

/** The profile write that made the account active (pure). */
export function becameActive(before: Doc, after: Doc): boolean {
  return isActiveProfile(after) && !isActiveProfile(before);
}

/** A listing's L- code, or null. */
export function listingCodeOf(v: unknown): string | null {
  const s = typeof v === "string" ? v.trim().toUpperCase() : "";
  return /^L-[0-9A-Z]{6}$/.test(s) ? s : null;
}

/** Live: ACTIVE, or no status at all (the listing's own default, as in publishValidation.ts and listingCountTracker.ts). */
export function isPublishedListing(d: Doc): boolean {
  return !!d && (d.status === undefined || d.status === "ACTIVE");
}

/** The listing write that made it live with its code (pure). The code can arrive in a later write than the status. */
export function becamePublished(before: Doc, after: Doc): boolean {
  const live = (d: Doc) => isPublishedListing(d) && listingCodeOf(d?.displayCode) !== null;
  return live(after) && !live(before);
}

/** What a newly linked account already is: active, and its live listings (at most 50). The time is the link's. */
export async function statusFactsAtLink(uid: string, now: number): Promise<StatusFact[]> {
  const db = getFirestore();
  const facts: StatusFact[] = [];
  const profile = await db.collection("user_profiles").doc(uid).get();
  if (isActiveProfile(profile.data()) && !(await authDisabled(uid))) facts.push({ status: "activated", key: uid, at: now });
  const listings = await db.collection("workspace_listings").where("ownerId", "==", uid).limit(50).get();
  for (const d of listings.docs) {
    const code = listingCodeOf(d.get("displayCode"));
    if (code && isPublishedListing(d.data())) facts.push({ status: "listing_published", key: d.id, at: now, listingId: d.id, listingCode: code });
  }
  return facts;
}

/** Firebase Auth's disabled flag; an account Auth doesn't know counts as disabled. */
export async function authDisabled(uid: string): Promise<boolean> {
  return getAuth().getUser(uid).then((u) => u.disabled === true, () => true);
}
