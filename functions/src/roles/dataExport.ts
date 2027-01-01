/**
 * "Download my data" (tracker E13, GDPR right of access; Apple and Google expect it next to account deletion).
 * Pure helpers (unit-tested in dataExport.test.ts): what goes into a person's copy of their own data.
 *
 * Included: the profile (minus push tokens and anything secret-like), in-app notifications, the listings they own, and
 * the booking records they are part of. In a booking, the other party's contact details and private notes are left out
 * (they are that person's data): a specialist's copy has no host phone/name, a host's copy no specialist email, phone,
 * name, specialty or notes. Firestore timestamps become ISO strings, geo points {latitude, longitude}.
 */

export const DATA_EXPORT_SCHEMA = 1;

/** Keys never exported anywhere: device push tokens and secret-like values. */
const TECHNICAL_KEY = /^(fcmToken|fcmTokens|deviceTokens|apnsToken|pushTokens)$|secret|password|token$/i;

/** The other party's fields, by the caller's role in the booking. */
const HOST_FIELDS_HIDDEN_FROM_SPECIALIST = ["ownerName", "ownerPhone", "agreementUrl"];
const SPECIALIST_FIELDS_HIDDEN_FROM_HOST = [
  "practitionerName", "practitionerEmail", "practitionerPhone", "practitionerSpecialty", "clinicalNotes", "agreementUrl",
];

/** Converts Firestore values to plain JSON (Timestamp → ISO string, GeoPoint → {latitude, longitude}), recursively. */
export function plain(value: unknown): unknown {
  if (value === null || value === undefined) return value ?? null;
  if (Array.isArray(value)) return value.map(plain);
  if (typeof value === "object") {
    const v = value as Record<string, unknown> & { toDate?: () => Date; latitude?: number; longitude?: number };
    if (typeof v.toDate === "function") return v.toDate().toISOString();
    if (typeof v.latitude === "number" && typeof v.longitude === "number" && Object.keys(v).length <= 2) {
      return { latitude: v.latitude, longitude: v.longitude };
    }
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) out[k] = plain(x);
    return out;
  }
  return value;
}

/** Drops push tokens and secret-like keys at the top level and in nested objects. */
export function withoutTechnical(doc: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(doc)) {
    if (TECHNICAL_KEY.test(k)) continue;
    out[k] = v && typeof v === "object" && !Array.isArray(v) ? withoutTechnical(v as Record<string, unknown>) : v;
  }
  return out;
}

/** One booking as the caller may see it in their export. */
export function bookingForExport(doc: Record<string, unknown>, callerIs: "specialist" | "host"): Record<string, unknown> {
  const hidden = callerIs === "specialist" ? HOST_FIELDS_HIDDEN_FROM_SPECIALIST : SPECIALIST_FIELDS_HIDDEN_FROM_HOST;
  const out = withoutTechnical(doc);
  for (const k of hidden) delete out[k];
  return out;
}

export interface ExportParts {
  uid: string;
  exportedAt: Date;
  profile: Record<string, unknown> | null;
  notifications: Record<string, unknown>[];
  listings: Record<string, unknown>[];
  bookingsAsSpecialist: Record<string, unknown>[];
  bookingsAsHost: Record<string, unknown>[];
  /** The person's request to join the incentive program, without who decided it. */
  incentiveRequest?: Record<string, unknown> | null;
}

/** The request to join the incentive program, without which admin decided it. */
function requestForExport(doc: Record<string, unknown>): Record<string, unknown> {
  const out = withoutTechnical(doc);
  delete out.decidedBy;
  return out;
}

export function buildDataExport(p: ExportParts): Record<string, unknown> {
  return {
    schemaVersion: DATA_EXPORT_SCHEMA,
    service: "ProHost",
    exportedAt: p.exportedAt.toISOString(),
    accountId: p.uid,
    note: "Your ProHost data. Booking records leave out the other person's contact details. Questions: admin@pro-host.tech",
    profile: p.profile ? plain(withoutTechnical(p.profile)) : null,
    notifications: p.notifications.map((n) => plain(withoutTechnical(n))),
    listings: p.listings.map((l) => plain(withoutTechnical(l))),
    bookingsAsSpecialist: p.bookingsAsSpecialist.map((b) => plain(bookingForExport(b, "specialist"))),
    bookingsAsHost: p.bookingsAsHost.map((b) => plain(bookingForExport(b, "host"))),
    ...(p.incentiveRequest ? { incentiveProgramRequest: plain(requestForExport(p.incentiveRequest)) } : {}),
  };
}
