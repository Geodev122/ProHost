/**
 * claimJoinLink: the app hands over a sales agent's WhatsApp join link (https://pro-host.tech/join/<token>, B3 by phone) once the
 * person who opened it is signed in and registered. The account is then linked to that agent and lead (`sales_attributions`,
 * via "join"), unless it already has an agent. The token is checked against its stored hash and is valid 24 h, once.
 * docs/SALES_API.md.
 */
import * as logger from "firebase-functions/logger";
import { HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";
import "../lib/admin";
import { onCall } from "../lib/callable";
import { runAs } from "../lib/runtimeIdentity";
import { ClaimOutcome, claimDecision, isJoinToken, joinTokenHash, SALES_INVITES } from "./salesInvites";

export async function claimJoinToken(uid: string, token: string, now: number): Promise<ClaimOutcome> {
  const db = getFirestore();
  const profile = await db.collection("user_profiles").doc(uid).get();
  if (!profile.exists) throw new HttpsError("failed-precondition", "Finish registering first.");
  const userCode = typeof profile.get("displayCode") === "string" ? (profile.get("displayCode") as string) : null;
  const query = db.collection(SALES_INVITES).where("tokenHash", "==", joinTokenHash(token)).limit(1);
  const attrRef = db.collection("sales_attributions").doc(uid);
  const { outcome, inviteId, agentId } = await db.runTransaction(async (tx) => {
    const [found, attr] = [await tx.get(query), await tx.get(attrRef)];
    const doc = found.docs[0];
    const row = doc?.data() as { channel?: string; uid?: string | null; expiresAt?: number; agentId?: string; leadId?: string } | undefined;
    const decided = claimDecision(row ? { channel: String(row.channel), uid: row.uid ?? null, expiresAt: Number(row.expiresAt ?? 0) } : null, uid, attr.exists, now);
    if (decided === "linked" && doc && row) {
      tx.create(attrRef, { agentId: row.agentId, leadId: row.leadId, userCode, via: "join", at: now });
      tx.update(doc.ref, { uid, userCode, joinedAt: now });
    }
    return { outcome: decided, inviteId: doc?.id ?? null, agentId: row?.agentId ?? null };
  });
  logger.info("sales_join_claim", { outcome, invite: inviteId, agent: agentId, code: userCode });
  return outcome;
}

export const claimJoinLink = onCall({ ...runAs("auth") }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in first.");
  const token = (request.data as { token?: unknown } | undefined)?.token;
  if (!isJoinToken(token)) throw new HttpsError("invalid-argument", "This link is not valid.");
  return { outcome: await claimJoinToken(uid, token, Date.now()) };
});
