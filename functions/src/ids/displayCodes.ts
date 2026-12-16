import { onDocumentCreated, onDocumentWritten } from "firebase-functions/v2/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { logger } from "firebase-functions/v2";
import { getFirestore, DocumentReference } from "firebase-admin/firestore";
import { onCall } from "../lib/callable";
import { claimDisplayCode, isCodeOwnedBy, mintDisplayCode, reservedDisplayCode, DisplayCodeKind } from "../lib/displayCode";
import "../lib/admin";
import { runAs } from "../lib/runtimeIdentity";

type Data = Record<string, unknown>;

/**
 * Gives a top-level doc a code unless it already has a registered one. A user code reserved before the profile existed (an account
 * a sales agent invited, `reserveDisplayCode`) is used instead of a new one, so the code the agent was given stays the person's.
 */
async function ensureDocCode(ref: DocumentReference, data: Data, kind: DisplayCodeKind): Promise<boolean> {
  if (await isCodeOwnedBy(data.displayCode, ref.path)) return false;
  const code = (kind === "U" ? await reservedDisplayCode(kind, ref.path) : null) ?? await mintDisplayCode(kind, ref.path);
  await ref.set({ displayCode: code }, { merge: true });
  return true;
}

/**
 * The D- code to write for a room, or null to leave it: a freshly minted code replaces the stored one when that is empty or is
 * still the code found not to belong to this room (a duplicated room carries its source's code). Before 28 Nov 2026 only empty
 * codes were filled, so a wrong code stayed and a new one was minted on every save. Pure (unit-tested).
 */
export function nextSubdivisionCode(current: unknown, checked: unknown, minted: string | undefined): string | null {
  if (!minted) return null;
  if (!current) return minted;
  return current === checked ? minted : null;
}

/**
 * Listing + every division in one write. The subdivisions array is replaced whole
 * by client saves, so division codes are re-checked on every write; a write that
 * changes nothing is skipped, which is what stops this trigger re-firing forever.
 */
async function ensureListingCodes(ref: DocumentReference, data: Data): Promise<boolean> {
  // Mint outside the transaction (minting reserves the code in its own transaction).
  const listingCode = (await isCodeOwnedBy(data.displayCode, ref.path)) || (await claimDisplayCode(data.displayCode, ref.path))
    ? null
    : await mintDisplayCode("L", ref.path);
  const subs = Array.isArray(data.subdivisions) ? (data.subdivisions as Data[]) : [];
  const subCodes: Record<string, string> = {};
  for (const sub of subs) {
    const id = String(sub.id ?? "");
    // Owned, or unregistered and now claimed: kept. Only a code registered to ANOTHER room (a duplicated room) is replaced.
    if (id && !(await isCodeOwnedBy(sub.displayCode, `${ref.path}#${id}`)) && !(await claimDisplayCode(sub.displayCode, `${ref.path}#${id}`))) {
      subCodes[id] = await mintDisplayCode("D", `${ref.path}#${id}`);
    }
  }
  if (!listingCode && Object.keys(subCodes).length === 0) return false;

  // The host may have saved a newer version while the codes were being minted, and the
  // subdivisions array is rewritten whole — so re-read it here and fill in only the
  // codes that are still missing, by room id, instead of writing back a stale copy.
  return getFirestore().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return false;
    const current = snap.data() ?? {};
    const update: Data = {};
    if (listingCode && !current.displayCode) update.displayCode = listingCode;
    const currentSubs = Array.isArray(current.subdivisions) ? (current.subdivisions as Data[]) : [];
    let subsChanged = false;
    const checked = Object.fromEntries(subs.map((s) => [String(s.id ?? ""), s.displayCode]));
    const nextSubs = currentSubs.map((sub) => {
      const id = String(sub.id ?? "");
      const code = nextSubdivisionCode(sub.displayCode, checked[id], subCodes[id]);
      if (id && code) {
        subsChanged = true;
        return { ...sub, displayCode: code };
      }
      return sub;
    });
    if (subsChanged) update.subdivisions = nextSubs;
    if (Object.keys(update).length === 0) return false;
    tx.set(ref, update, { merge: true });
    return true;
  });
}

export const onUserProfileCreatedAssignCode = onDocumentCreated({ document: "user_profiles/{uid}", ...runAs("triggers") }, async (event) => {
  const snap = event.data;
  if (!snap) return;
  await ensureDocCode(snap.ref, snap.data(), "U");
});

export const onBookingCreatedAssignCode = onDocumentCreated({ document: "booking_requests/{bookingId}", ...runAs("triggers") }, async (event) => {
  const snap = event.data;
  if (!snap) return;
  await ensureDocCode(snap.ref, snap.data(), "B");
});

export const onListingWrittenAssignCodes = onDocumentWritten({ document: "workspace_listings/{spaceId}", ...runAs("triggers") }, async (event) => {
  const after = event.data?.after;
  if (!after?.exists) return;
  await ensureListingCodes(after.ref, after.data() ?? {});
});

/**
 * Admin-only one-off: assigns codes to every document created before codes
 * existed. Safe to run repeatedly — documents that already have a registered
 * code are left alone.
 */
export const backfillDisplayCodes = onCall({ ...runAs("admin"), timeoutSeconds: 540, memory: "512MiB" }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in required.");
  if (request.auth.token.role !== "ADMIN") {
    throw new HttpsError("permission-denied", "Only an Admin can run the display-code backfill.");
  }
  const db = getFirestore();
  const counts = { users: 0, listings: 0, bookings: 0 };

  for (const doc of (await db.collection("user_profiles").get()).docs) {
    if (await ensureDocCode(doc.ref, doc.data(), "U")) counts.users++;
  }
  for (const doc of (await db.collection("workspace_listings").get()).docs) {
    if (await ensureListingCodes(doc.ref, doc.data())) counts.listings++;
  }
  for (const doc of (await db.collection("booking_requests").get()).docs) {
    if (await ensureDocCode(doc.ref, doc.data(), "B")) counts.bookings++;
  }
  logger.info("backfillDisplayCodes done", counts);
  return counts;
});
