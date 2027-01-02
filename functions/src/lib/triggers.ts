/**
 * The background triggers (Firestore, schedules, Pub/Sub) with what goes wrong in them noted in App health (`health/serverFailures.ts`). Import
 * them from here, never from `firebase-functions/v2/…`; otherwise they are the same: an error is thrown on, so retries work as before.
 */
import * as firestore from "firebase-functions/v2/firestore";
import * as pubsub from "firebase-functions/v2/pubsub";
import * as scheduler from "firebase-functions/v2/scheduler";
import { watched } from "../health/serverFailures";

/* eslint-disable @typescript-eslint/no-explicit-any */
function noting<F extends (...args: any[]) => any>(make: F): F {
  return ((options: unknown, handler: (...args: unknown[]) => unknown) => make(options, watched(handler))) as unknown as F;
}

export const onDocumentCreated = noting(firestore.onDocumentCreated);
export const onDocumentDeleted = noting(firestore.onDocumentDeleted);
export const onDocumentUpdated = noting(firestore.onDocumentUpdated);
export const onDocumentWritten = noting(firestore.onDocumentWritten);
export const onMessagePublished = noting(pubsub.onMessagePublished);
export const onSchedule = noting(scheduler.onSchedule);
