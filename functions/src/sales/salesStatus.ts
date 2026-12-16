/**
 * B6 status events' triggers (rules in salesStatusEvents.ts, queue and sending in salesPush.ts; docs/SALES_API.md, "Status events").
 *  - salesInvitedToConsole: an invite the console made (B3) → invited.
 *  - salesActivatedToConsole: a linked account becomes registered and in good standing → activated.
 *  - salesListingToConsole: a listing of a linked account goes live with its L- code → listing_published, sent after
 *    LISTING_SETTLE_MS and only if it is still live then (the retry job sends it).
 * What an account already is when it gets linked is sent by salesLinkBackfill (salesPush.ts). Only linked accounts are reported.
 */
import * as logger from "firebase-functions/logger";
import { onDocumentCreated, onDocumentWritten } from "firebase-functions/v2/firestore";
import { getFirestore } from "firebase-admin/firestore";
import "../lib/admin";
import { runAs } from "../lib/runtimeIdentity";
import { isTooOldToRetry } from "../lib/eventAge";
import { linkOf, queueStatus } from "./salesPush";
import { SALES_INVITES } from "./salesInvites";
import { authDisabled, becameActive, becamePublished, LISTING_SETTLE_MS, listingCodeOf } from "./salesStatusEvents";

const ATTRIBUTIONS = "sales_attributions";
const TRIGGER_MAX_AGE_MS = 24 * 3600_000;

export const salesInvitedToConsole = onDocumentCreated(
  { document: `${SALES_INVITES}/{inviteId}`, ...runAs("triggers"), retry: true },
  async (event) => {
    if (isTooOldToRetry(event.time, TRIGGER_MAX_AGE_MS)) return;
    const d = event.data?.data();
    const link = linkOf(d);
    if (!d || !link) return;
    const channel = d.channel === "phone" ? "phone" : "email";
    const uid = typeof d.uid === "string" ? d.uid : "";
    const at = typeof d.createdAt === "number" ? d.createdAt : Date.now();
    const queued = await queueStatus({ status: "invited", key: event.params.inviteId, at, inviteId: event.params.inviteId, channel }, uid, link);
    logger.info("sales_status", { status: "invited", channel, queued });
  }
);

export const salesActivatedToConsole = onDocumentWritten(
  { document: "user_profiles/{uid}", ...runAs("triggers"), retry: true },
  async (event) => {
    if (isTooOldToRetry(event.time, TRIGGER_MAX_AGE_MS)) return;
    if (!becameActive(event.data?.before?.data(), event.data?.after?.data())) return;
    const uid = event.params.uid;
    const link = linkOf((await getFirestore().collection(ATTRIBUTIONS).doc(uid).get()).data());
    if (!link || (await authDisabled(uid))) return;
    const queued = await queueStatus({ status: "activated", key: uid, at: Date.now() }, uid, link);
    logger.info("sales_status", { status: "activated", queued });
  }
);

export const salesListingToConsole = onDocumentWritten(
  { document: "workspace_listings/{spaceId}", ...runAs("triggers"), retry: true },
  async (event) => {
    if (isTooOldToRetry(event.time, TRIGGER_MAX_AGE_MS)) return;
    const after = event.data?.after?.data();
    if (!becamePublished(event.data?.before?.data(), after)) return;
    const ownerId = typeof after?.ownerId === "string" ? after.ownerId : "";
    if (!ownerId) return;
    const link = linkOf((await getFirestore().collection(ATTRIBUTIONS).doc(ownerId).get()).data());
    if (!link) return;
    const spaceId = event.params.spaceId;
    const queued = await queueStatus(
      { status: "listing_published", key: spaceId, at: Date.now(), listingId: spaceId, listingCode: listingCodeOf(after?.displayCode) },
      ownerId, link, { delayMs: LISTING_SETTLE_MS },
    );
    logger.info("sales_status", { status: "listing_published", queued });
  }
);
