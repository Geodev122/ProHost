/**
 * iPhone side of the agent codes: whether this account may take the App Store introductory offer of a plan, signed for StoreKit
 * (`introductoryOfferEligibility(compactJWS:)`). Apple would otherwise give the offer to every new customer, code or not, so the app
 * asks for this before every purchase of a plan that has an introductory offer: true only for an account with an agent code that never
 * subscribed. Signed with the In-App Purchase key in server-only `app_config/apple_iap` (appleServerApi.ts); never logged.
 */
import { HttpsError } from "firebase-functions/v2/https";
import { IntroductoryOfferEligibilitySignatureCreator } from "@apple/app-store-server-library";
import { onCall } from "../lib/callable";
import { runAs } from "../lib/runtimeIdentity";
import { readCodeState } from "../sales/agentCodes";
import { APPLE_BUNDLE_ID, isAppleProduct } from "./appleCatalog";
import { AppleKey, appleKey } from "./appleServerApi";

/** The compact JWS StoreKit checks. [transactionId]: the customer's App Store app transaction id. */
export function signIntroEligibility(key: AppleKey, productId: string, allow: boolean, transactionId: string): string {
  return new IntroductoryOfferEligibilitySignatureCreator(key.privateKey, key.keyId, key.issuerId, APPLE_BUNDLE_ID)
    .createSignature(productId, allow, transactionId);
}

/** Apple's transaction ids are digits; anything else is refused before it is signed. */
export const isAppleTransactionId = (v: unknown): v is string => typeof v === "string" && /^[0-9]{5,30}$/.test(v);

export const appleOfferEligibility = onCall(runAs("billing"), async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in first.");
  const { productId, transactionId } = (request.data ?? {}) as { productId?: unknown; transactionId?: unknown };
  if (typeof productId !== "string" || !isAppleProduct(productId)) throw new HttpsError("invalid-argument", "Unknown plan.");
  if (!isAppleTransactionId(transactionId)) throw new HttpsError("invalid-argument", "transactionId is required.");
  const key = await appleKey();
  if (!key) throw new HttpsError("failed-precondition", "App Store offers are not set up yet.");
  const eligible = (await readCodeState(uid)).eligible;
  return { eligible, jws: signIntroEligibility(key, productId, eligible, transactionId) };
});
