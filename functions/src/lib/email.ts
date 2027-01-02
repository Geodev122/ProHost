import { noteCaught } from "../health/serverFailures";
import * as logger from "firebase-functions/logger";
import { FieldValue, getFirestore, Timestamp } from "firebase-admin/firestore";
import "./admin";

/**
 * Outgoing email goes through the Firebase "Trigger Email" extension
 * (firebase/firestore-send-email, see firebase.json › extensions): a document in
 * `mail/{id}` is picked up and delivered by the extension with the provider configured
 * in its SMTP_CONNECTION_URI secret param. There is no SMTP client in these functions
 * any more (the Hostinger mailbox was retired). The extension writes the delivery
 * outcome back onto the same document (`delivery.state`, `delivery.error`).
 *
 * `mail` is server-only (firestore.rules deny), so only functions queue mail.
 */
export const MAIL_COLLECTION = "mail";

/** How long a queued mail document (recipient address, subject, body) is kept; a Firestore TTL policy on `mail.expireAt` deletes it afterwards. */
export const MAIL_RETENTION_DAYS = 30;

/** The `expireAt` of a mail document queued at `nowMs`. Pure, so the retention is testable. */
export function mailExpireAt(nowMs: number): Date {
  return new Date(nowMs + MAIL_RETENTION_DAYS * 24 * 60 * 60 * 1000);
}

export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  /** Sender ("Name <address@pro-host.tech>"); the extension's default (noreply) when absent. */
  from?: string;
  /** Extra mail headers (the Trigger Email extension's top-level `headers`), e.g. X-ProHost-Tags for inbox filters. */
  headers?: Record<string, string>;
  /** Files, as the extension's mailer takes them: the content itself (base64), or an address it fetches when it sends. */
  attachments?: { filename: string; contentType: string; content?: string; encoding?: "base64"; path?: string }[];
}

/** "a***@example.com" — never log full addresses. */
export function maskEmail(email: string | null | undefined): string {
  if (!email) return "";
  const at = email.indexOf("@");
  return at <= 0 ? "***" : `${email[0]}***${email.slice(at)}`;
}

/**
 * Queues an email for the Trigger Email extension. Returns true once queued, false if
 * the queue write failed. Never throws.
 */
/**
 * Reserved, never-deliverable domains (RFC 2606/6761: example.com/.net/.org, *.test, *.invalid, *.localhost, *.example).
 * The mail provider rejects them with 550 and the extension logs an ERROR (24 Nov 2026 alert); test accounts use them.
 */
export function isUndeliverableAddress(email: string | null | undefined): boolean {
  const domain = String(email || "").trim().toLowerCase().split("@")[1] || "";
  if (!domain) return true;
  return /^example\.(com|net|org)$/.test(domain) || /(^|\.)(test|invalid|localhost|example)$/.test(domain);
}

/** Whether production skips mail to this address (reserved test domains). The emulator e2e suite signs up @example.com users and
 * reads their queued mail, so only production skips them. */
export function skipsDelivery(to: string | null | undefined): boolean {
  return process.env.FUNCTIONS_EMULATOR !== "true" && !process.env.FIRESTORE_EMULATOR_HOST && isUndeliverableAddress(to);
}

export async function sendEmail(payload: EmailPayload): Promise<boolean> {
  return !!(await queueEmail(payload));
}

/** What an email's document says about its delivery: nothing yet, delivered, or refused (pure). */
export function deliveryOf(doc: Record<string, unknown> | undefined): "waiting" | "sent" | "failed" {
  const state = (doc?.delivery as { state?: unknown } | undefined)?.state;
  return state === "SUCCESS" ? "sent" : state === "ERROR" ? "failed" : "waiting";
}

/**
 * An email that holds a secret (a temporary password): its document is deleted as soon as it was delivered or refused, so the secret
 * stays in no database. When delivery takes longer than [waitMs], the document goes with the next such email, or by the collection's TTL
 * an hour later. True when delivered or still on its way.
 */
export async function sendSecretEmail(payload: EmailPayload, waitMs = 15_000): Promise<boolean> {
  const col = getFirestore().collection(MAIL_COLLECTION);
  const old = await col.where("secret", "==", true).limit(20).get().catch(() => null);
  for (const d of old?.docs ?? []) if (deliveryOf(d.data()) !== "waiting") await d.ref.delete().catch(() => undefined);
  const id = await queueEmail(payload, { secret: true, expireAt: Timestamp.fromMillis(Date.now() + 3_600_000) });
  if (!id) return false;
  for (const end = Date.now() + waitMs; Date.now() < end;) {
    await new Promise((r) => setTimeout(r, 1000));
    const now = deliveryOf((await col.doc(id).get()).data());
    if (now === "waiting") continue;
    await col.doc(id).delete();
    if (now === "failed") logger.error("email_secret_failed", { to: maskEmail(payload.to), subject: payload.subject });
    return now === "sent";
  }
  return true;
}

async function queueEmail(payload: EmailPayload, more: Record<string, unknown> = {}): Promise<string | null> {
  if (skipsDelivery(payload.to)) {
    logger.info("email_skipped_reserved_domain", { to: maskEmail(payload.to), subject: payload.subject });
    return null;
  }
  try {
    const ref = await getFirestore().collection(MAIL_COLLECTION).add({
      to: payload.to,
      ...(payload.from ? { from: payload.from } : {}),
      ...(payload.replyTo ? { replyTo: payload.replyTo } : {}),
      ...(payload.headers && Object.keys(payload.headers).length ? { headers: payload.headers } : {}),
      message: {
        subject: payload.subject,
        html: payload.html,
        text: payload.text ?? stripHtml(payload.html),
        ...(payload.attachments?.length ? { attachments: payload.attachments } : {}),
      },
      createdAt: FieldValue.serverTimestamp(),
      // Lets a Firestore TTL policy on `mail.expireAt` clear delivered mail (storage and recipient addresses are not kept for ever).
      expireAt: Timestamp.fromDate(mailExpireAt(Date.now())),
      ...more,
    });
    logger.info("email_queued", { to: maskEmail(payload.to), subject: payload.subject, id: ref.id });
    return ref.id;
  } catch (e) {
    logger.error("email_queue_failed", {
      to: maskEmail(payload.to),
      subject: payload.subject,
      error: e instanceof Error ? e.message : String(e),
    });
    await noteCaught("email_queue", e);
    return null;
  }
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s{2,}/g, " ").trim()
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}
