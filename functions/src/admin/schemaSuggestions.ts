/**
 * Host suggestions for the listing taxonomy (owner debug round, 28 Nov 2026). A host's own amenity / facility / room type in the
 * listing wizard used to be written straight to `schema_architecture/main`, which only admins may write, so every suggestion was
 * silently dropped. Hosts now call `suggestSchemaItem`; the suggestion waits in `schema_suggestions` (server-only) and admins
 * approve (appended to the schema as an enabled, non-default item) or dismiss it in the web console (Schema › Suggestions).
 * The host's listing keeps the name it typed either way.
 */
import { HttpsError } from "firebase-functions/v2/https";
import { getFirestore } from "firebase-admin/firestore";
import { onCall } from "../lib/callable";
import { recordAuditLog } from "../lib/auditLog";
import { sendPushToAdmins } from "../lib/push";
import "../lib/admin";
import { runAs } from "../lib/runtimeIdentity";

/** Schema category → the array field of `schema_architecture/main` that holds it. */
export const SUGGESTION_FIELDS: Record<string, string> = {
  SPACE_TYPE: "spaceTypes",
  DIVISION_TYPE: "divisionTypes",
  FACILITY: "facilities",
  AMENITY: "amenities",
};
export const DAILY_SUGGESTION_LIMIT = 20;

export interface CleanSuggestion { category: string; name: string; scopedToIds: string[]; amenityGroup: string }

/** Validates a suggestion; throws HttpsError on bad input. Pure (unit-tested). */
export function cleanSuggestion(data: unknown): CleanSuggestion {
  const d = (data ?? {}) as Record<string, unknown>;
  const category = String(d.category ?? "").trim().toUpperCase();
  if (!SUGGESTION_FIELDS[category]) throw new HttpsError("invalid-argument", "Unknown category.");
  const name = String(d.name ?? "").replace(/\s+/g, " ").trim();
  if (name.length < 2 || name.length > 40) throw new HttpsError("invalid-argument", "Use 2 to 40 characters.");
  const scopedToIds = Array.isArray(d.scopedToIds) ? d.scopedToIds.map(String).filter((s) => s.length > 0 && s.length <= 80).slice(0, 20) : [];
  const amenityGroup = String(d.amenityGroup ?? "").trim().slice(0, 40);
  return { category, name, scopedToIds, amenityGroup };
}

/** Whether [name] is already in the schema array (case-insensitive). Pure. */
export function alreadyInSchema(items: unknown, name: string): boolean {
  const n = name.toLowerCase();
  return Array.isArray(items) && items.some((i) => String((i as { name?: unknown })?.name ?? "").trim().toLowerCase() === n);
}

const dayKey = (now: number) => new Date(now).toISOString().slice(0, 10);
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "item";

export const suggestSchemaItem = onCall<Record<string, unknown>>({ ...runAs("admin") }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in required.");
  const s = cleanSuggestion(request.data);
  const db = getFirestore();
  const schema = (await db.doc("schema_architecture/main").get()).data() ?? {};
  if (alreadyInSchema(schema[SUGGESTION_FIELDS[s.category]], s.name)) return { ok: true, status: "exists" };

  const now = Date.now();
  const id = `${s.category}_${slug(s.name)}`;
  const outcome = await db.runTransaction(async (tx) => {
    const limitRef = db.doc(`schema_suggestion_limits/${uid}`);
    const ref = db.doc(`schema_suggestions/${id}`);
    const [limit, existing] = await Promise.all([tx.get(limitRef), tx.get(ref)]);
    if (existing.exists && existing.data()?.status === "OPEN") {
      const by: string[] = existing.data()?.suggestedBy ?? [];
      if (!by.includes(uid)) tx.update(ref, { suggestedBy: [...by, uid].slice(0, 50), updatedAtMillis: now });
      return "joined";
    }
    const l = limit.data() ?? {};
    const count = l.day === dayKey(now) ? Number(l.count ?? 0) : 0;
    if (count >= DAILY_SUGGESTION_LIMIT) return "limited";
    tx.set(limitRef, { day: dayKey(now), count: count + 1 });
    tx.set(ref, { ...s, status: "OPEN", suggestedBy: [uid], createdAtMillis: now, updatedAtMillis: now });
    return "created";
  });
  if (outcome === "limited") throw new HttpsError("resource-exhausted", "That's a lot of suggestions today. Try again tomorrow.");
  if (outcome === "created") {
    await sendPushToAdmins("New schema suggestion", `A host suggested a new ${s.category.toLowerCase().replace("_", " ")}. Review it in Schema › Suggestions.`, {
      category: "ADMIN_SUGGESTION",
      targetTab: "admin_console",
    });
  }
  return { ok: true, status: outcome };
});

function requireAdmin(request: { auth?: { uid: string; token: Record<string, unknown> } }) {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in required.");
  if (request.auth.token.role !== "ADMIN") throw new HttpsError("permission-denied", "Admins only.");
  return request.auth;
}

/** Open suggestions, oldest first (Admin › Schema › Suggestions). */
export const adminSchemaSuggestions = onCall({ ...runAs("admin") }, async (request) => {
  requireAdmin(request);
  const snap = await getFirestore().collection("schema_suggestions").where("status", "==", "OPEN").limit(200).get();
  const rows = snap.docs.map((d) => {
    const v = d.data();
    return { id: d.id, category: v.category, name: v.name, amenityGroup: v.amenityGroup ?? "", scopedToIds: v.scopedToIds ?? [],
      hosts: (v.suggestedBy ?? []).length, createdAtMillis: v.createdAtMillis ?? 0 };
  }).sort((a, b) => a.createdAtMillis - b.createdAtMillis);
  return { rows };
});

/** Approve (append to the schema) or dismiss one suggestion. */
export const resolveSchemaSuggestion = onCall<{ id?: string; approve?: boolean }>({ ...runAs("admin") }, async (request) => {
  const auth = requireAdmin(request);
  const id = String(request.data?.id ?? "");
  if (!id) throw new HttpsError("invalid-argument", "id is required.");
  const approve = request.data?.approve === true;
  const db = getFirestore();
  const result = await db.runTransaction(async (tx) => {
    const ref = db.doc(`schema_suggestions/${id}`);
    const schemaRef = db.doc("schema_architecture/main");
    const [snap, schemaSnap] = await Promise.all([tx.get(ref), tx.get(schemaRef)]);
    if (!snap.exists || snap.data()?.status !== "OPEN") return "gone";
    const s = snap.data() as CleanSuggestion;
    if (approve) {
      // The app merges its built-in defaults into a missing doc; writing a lone array would hide them.
      if (!schemaSnap.exists) return "no-schema";
      const field = SUGGESTION_FIELDS[s.category];
      const items = (schemaSnap.data()?.[field] as unknown[] | undefined) ?? [];
      if (!alreadyInSchema(items, s.name)) {
        tx.update(schemaRef, { [field]: [...items, {
          id: `USR-${s.category.slice(0, 3)}-${Date.now().toString().slice(-6)}`, name: s.name, description: "", category: s.category,
          iconName: "Category", isEnabled: true, isSystemDefault: false, maxSubdivisions: null, scopedToIds: s.scopedToIds ?? [],
          amenityGroup: s.amenityGroup ?? "", supportsAttendeeMode: false, markerColor: null,
        }] });
      }
    }
    tx.update(ref, { status: approve ? "APPROVED" : "DISMISSED", resolvedBy: auth.uid, resolvedAtMillis: Date.now() });
    return approve ? "approved" : "dismissed";
  });
  if (result === "gone") throw new HttpsError("not-found", "This suggestion was already handled.");
  if (result === "no-schema") throw new HttpsError("failed-precondition", "Save the schema once in Admin › Schema first.");
  await recordAuditLog({
    actionType: "SCHEMA_SUGGESTION_RESOLVED",
    details: `Schema suggestion ${id} ${result} by ${auth.token.email ?? auth.uid}.`,
    actorEmail: String(auth.token.email ?? "system@prohost.app"),
    severity: "INFO",
  });
  return { ok: true, status: result };
});
