import { savedListingOf } from "../users/savedKeys";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { logger } from "firebase-functions/v2";
import { DISPLAY_CODES_COLLECTION } from "./displayCode";
import "./admin";

/**
 * Removes everything an account owns except the booking ledger: its listings (and their
 * files), pending booking requests (withdrawn), favorites on other listings, per-user
 * auth/rate-limit records, profile picture and profile. Shared by deleteOwnAccount
 * (in-app deletion) and onAuthUserDeleted (an account deleted in the Firebase console),
 * so a deletion outside the app never leaves the profile and its PII behind.
 * Every step is delete-if-exists, so it is safe to run twice.
 */
export async function cleanUpAccountData(uid: string, email: string): Promise<{ listings: number }> {
  const db = getFirestore();
  const bucket = getStorage().bucket();

  const deleteStoragePrefix = async (prefix: string) => {
    try {
      await bucket.deleteFiles({ prefix, force: true });
    } catch (err) {
      // Best-effort — nothing was necessarily ever uploaded under this
      // prefix, and cleanup must not get stuck on a no-op failure.
      logger.warn(`account cleanup: storage cleanup failed for prefix ${prefix}`, err);
    }
  };

  // 1. Remove every listing this account owns. Deleting each Firestore doc
  // fires onWorkspaceListingDeleted (listingCountTracker.ts), which already
  // keeps activeListingCount in sync — that bookkeeping isn't duplicated here.
  const ownedListings = await db.collection("workspace_listings").where("ownerId", "==", uid).get();
  await Promise.all(ownedListings.docs.flatMap((doc) => [
    deleteStoragePrefix(`listings/${doc.id}/`),
    deleteStoragePrefix(`listing_verification_docs/${doc.id}/`),
  ]));
  if (!ownedListings.empty) {
    const bulkWriter = db.bulkWriter();
    ownedListings.docs.forEach((doc) => bulkWriter.delete(doc.ref));
    await bulkWriter.close();
  }

  // Secondary cleanup is best-effort: none of it may stand between the user and
  // the deletion they asked for, which is required to always work.
  const bestEffort = async (label: string, step: () => Promise<unknown>) => {
    try {
      await step();
    } catch (err) {
      logger.warn(`account cleanup: ${label} cleanup failed`, err);
    }
  };

  const profileSnap = await db.collection("user_profiles").doc(uid).get();
  const profile = profileSnap.data() ?? {};
  email = (email || (profile.email as string | undefined) || "").toLowerCase();

  // 2. Withdraw this user's pending requests AND end their accepted bookings, so hosts aren't
  // left answering requests — or holding slots locked — for an account that no longer exists.
  await bestEffort("open bookings", async () => {
    const open = await db.collection("booking_requests")
      .where("practitionerId", "==", uid)
      .where("status", "in", ["PENDING", "ACCEPTED"])
      .get();
    if (open.empty) return;
    const batch = db.batch();
    open.docs.forEach((doc) => batch.update(doc.ref, {
      status: "CANCELLED",
      cancellationReasonCode: "OTHER",
      cancellationNote: "Account deleted",
      cancelledByRole: "SPECIALIST",
      updatedAt: Date.now(),
    }));
    await batch.commit();
  });

  // 3. Undo this user's favorites on other listings (favoritesSync only reacts to
  // profile updates, not deletes).
  await bestEffort("favorites", async () => {
    const saved = (profile.savedSpaceIds as string[] | undefined) ?? [];
    const ownedIds = new Set(ownedListings.docs.map((d) => d.id));
    // A save is per room ("<listing>#<room>", savedKeys.ts); the listing's counter counts each, as favoritesSync does.
    const targets = new Map<string, number>();
    for (const id of new Set(saved.filter((k) => typeof k === "string" && k))) {
      const listing = savedListingOf(id);
      if (listing && !ownedIds.has(listing)) targets.set(listing, (targets.get(listing) ?? 0) + 1);
    }
    if (targets.size === 0) return;
    // update() so a deleted listing is skipped instead of being recreated as a ghost doc.
    await Promise.all([...targets].map(([id, hearts]) =>
      db.collection("workspace_listings").doc(id)
        .update({ favoriteCount: FieldValue.increment(-hearts) })
        .catch((err: { code?: number | string }) => {
          if (err?.code !== 5 && err?.code !== "not-found") throw err;
        })
    ));
  });

  // 4. Remove per-user auth/rate-limit records and the profile picture.
  await bestEffort("rate limits", () => db.collection("inquiry_rate_limits").doc(uid).delete());
  await bestEffort("incentive program request", () => db.collection("incentive_requests").doc(uid).delete());
  await bestEffort("incentive program passes", async () => { for (const d of (await db.collection("incentive_passes").where("uid", "==", uid).get()).docs) await d.ref.delete(); });
  await bestEffort("notices sent", async () => {
    const sent = await db.collection("notice_log").where("uid", "==", uid).get();
    await Promise.all(sent.docs.map((d) => d.ref.delete()));
  });
  if (email) {
    const otpKey = email.replace(/[^a-z0-9@._-]/g, "_").slice(0, 200);
    await bestEffort("email otp", () => db.collection("email_otps").doc(otpKey).delete());
  }
  await deleteStoragePrefix(`profile_pictures/${uid}/`);

  // 5. Free the person's display code, then remove the Firestore profile.
  if (typeof profile.displayCode === "string" && profile.displayCode) {
    await bestEffort("display code", () => db.collection(DISPLAY_CODES_COLLECTION).doc(profile.displayCode).delete());
  }
  // recursiveDelete: the profile and its subcollections (the in-app notifications).
  await db.recursiveDelete(db.collection("user_profiles").doc(uid));
  return { listings: ownedListings.size };
}

