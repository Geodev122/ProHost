/**
 * B4 createDraftListing for the sales console (docs/SALES_API.md): a NEW listing in DRAFT for an account linked to the calling
 * agent, with the agent's suggested details, one suggested price (owner, 14 Dec 2026: new drafts only) and photos. It never
 * updates, publishes or prices an existing listing. The host reviews it in the app and approves by publishing (which needs
 * Premium); the publish check then stamps `approvedByHostAt` (listings/publishValidation.ts).
 *
 * Field rules are pure and unit-tested; the price uses the app's own "one price for everything" (listings/quickPrice.ts,
 * mirrored with shared vectors), so the draft opens in the app exactly as if the host had typed that price.
 */
import { randomBytes, randomUUID } from "crypto";
import * as logger from "firebase-functions/logger";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import "../lib/admin";
import { applyQuickPrice, forStrategy, PricingMap, StrategyType, Today } from "../listings/quickPrice";
import { mintDisplayCode } from "../lib/displayCode";

export const DRAFT_PHOTOS_MAX = 8;
export const PHOTO_BYTES_MAX = 5 * 1024 * 1024;
/** Drafts one agent may create for one account per day. */
export const DRAFTS_PER_ACCOUNT_PER_DAY = 5;

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const UNIT_TO_STRATEGY: Record<string, StrategyType> = { month: "MONTHLY", day: "DAY_BASED", hour: "HOURLY", shift: "SHIFT_BASED" };
const KNOWN = new Set([
  "title", "description", "street_address", "district", "city", "country", "floor", "lat", "lng", "capacity",
  "opening_hour", "closing_hour", "operating_days", "price",
]);

export type PhotoKind = "jpg" | "png" | "webp";

/** The image type from the file's first bytes (never from a name or a declared type). */
export function photoKind(b: Buffer): PhotoKind | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.length >= 12 && b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return "webp";
  return null;
}

/** Decodes and checks the console's photos (base64 strings, or {data} objects). Throws a message for the API's 400. */
export function photosOf(raw: unknown): Array<{ bytes: Buffer; kind: PhotoKind }> {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) throw new Error("photos must be a list");
  if (raw.length > DRAFT_PHOTOS_MAX) throw new Error(`at most ${DRAFT_PHOTOS_MAX} photos`);
  return raw.map((p, i) => {
    const b64 = typeof p === "string" ? p : p && typeof p === "object" && typeof (p as { data?: unknown }).data === "string" ? (p as { data: string }).data : "";
    const clean = b64.replace(/^data:[^,]*,/, "").replace(/\s/g, "");
    if (!clean || !/^[A-Za-z0-9+/]+={0,2}$/.test(clean)) throw new Error(`photo ${i + 1}: base64 data required`);
    const bytes = Buffer.from(clean, "base64");
    if (bytes.length > PHOTO_BYTES_MAX) throw new Error(`photo ${i + 1}: larger than 5 MB`);
    const kind = photoKind(bytes);
    if (!kind) throw new Error(`photo ${i + 1}: only JPEG, PNG or WebP`);
    return { bytes, kind };
  });
}

const text = (v: unknown, name: string, max: number, min = 0): string => {
  if (v === undefined || v === null) {
    if (min > 0) throw new Error(`${name} required`);
    return "";
  }
  if (typeof v !== "string") throw new Error(`${name} must be text`);
  const s = v.trim().replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
  if (s.length < min || s.length > max) throw new Error(`${name}: ${min}-${max} characters`);
  return s;
};

const hour = (v: unknown, name: string, dflt: string): string => {
  if (v === undefined || v === null) return dflt;
  if (typeof v !== "string" || !/^([01]\d|2[0-4]):00$/.test(v)) throw new Error(`${name}: a whole hour like "08:00"`);
  return v;
};

export interface DraftFields {
  title: string;
  description: string;
  streetAddress: string;
  district: string;
  city: string;
  country: string;
  floorInfo: string;
  lat: number | null;
  lng: number | null;
  capacity: number | null;
  schedule: { openingHour: string; closingHour: string; operatingDays: string[]; isSundayOperating: boolean; blackoutSlots: never[] };
  pricing: PricingMap;
}

/** The whitelisted fields of a new draft (pure; unit-tested). Unknown fields are refused, so the console notices. */
export function draftFieldsOf(raw: unknown, today: Today): DraftFields {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("fields must be an object");
  const f = raw as Record<string, unknown>;
  const unknown = Object.keys(f).filter((k) => !KNOWN.has(k));
  if (unknown.length) throw new Error(`unknown field(s): ${unknown.slice(0, 5).join(", ")}`);

  const hasLat = f.lat !== undefined && f.lat !== null;
  const hasLng = f.lng !== undefined && f.lng !== null;
  if (hasLat !== hasLng) throw new Error("lat and lng go together");
  let lat: number | null = null, lng: number | null = null;
  if (hasLat) {
    if (typeof f.lat !== "number" || typeof f.lng !== "number" || !Number.isFinite(f.lat) || !Number.isFinite(f.lng) ||
      Math.abs(f.lat) > 90 || Math.abs(f.lng) > 180 || (f.lat === 0 && f.lng === 0)) throw new Error("lat/lng: a real map position");
    lat = f.lat; lng = f.lng;
  }
  let capacity: number | null = null;
  if (f.capacity !== undefined && f.capacity !== null) {
    if (!Number.isInteger(f.capacity) || (f.capacity as number) < 1 || (f.capacity as number) > 500) throw new Error("capacity: 1-500 people");
    capacity = f.capacity as number;
  }
  const openingHour = hour(f.opening_hour, "opening_hour", "08:00");
  const closingHour = hour(f.closing_hour, "closing_hour", "20:00");
  if (Number(closingHour.slice(0, 2)) <= Number(openingHour.slice(0, 2))) throw new Error("closing_hour must be after opening_hour");
  let operatingDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  if (f.operating_days !== undefined && f.operating_days !== null) {
    if (!Array.isArray(f.operating_days) || !f.operating_days.length || f.operating_days.some((d) => !DAYS.includes(d as string))) {
      throw new Error(`operating_days: some of ${DAYS.join(", ")}`);
    }
    operatingDays = DAYS.filter((d) => (f.operating_days as string[]).includes(d));
  }

  let pricing = forStrategy("MONTHLY", today);
  if (f.price !== undefined && f.price !== null) {
    const p = f.price as Record<string, unknown>;
    if (typeof p !== "object" || Array.isArray(p)) throw new Error("price must be an object {amount, currency, rented_by}");
    const strategy = UNIT_TO_STRATEGY[String(p.rented_by)];
    if (!strategy) throw new Error("price.rented_by: month, day, hour or shift");
    if (p.currency !== "USD") throw new Error("price.currency: USD (ProHost prices are in US dollars)");
    const amount = p.amount;
    if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0 || amount > 1_000_000) throw new Error("price.amount: a positive number");
    const rounded = Math.round(amount * 100) / 100;
    pricing = applyQuickPrice(forStrategy(strategy, today), rounded, operatingDays, openingHour, closingHour, today);
  }

  return {
    title: text(f.title, "title", 80, 3),
    description: text(f.description, "description", 2000),
    streetAddress: text(f.street_address, "street_address", 120),
    district: text(f.district, "district", 100),
    city: text(f.city, "city", 100),
    country: text(f.country, "country", 60),
    floorInfo: text(f.floor, "floor", 40),
    lat, lng, capacity,
    schedule: { openingHour, closingHour, operatingDays, isSundayOperating: operatingDays.includes("Sun"), blackoutSlots: [] },
    pricing,
  };
}

/** The new listing document (pure; unit-tested). Server-owned fields start as the rules require of any new listing. */
export function draftDoc(id: string, displayCode: string, ownerId: string, ownerName: string, fields: DraftFields, imageUrls: string[], agent: { agentId: string; leadId: string }, now: number) {
  return {
    id,
    displayCode,
    title: fields.title,
    description: fields.description,
    streetAddress: fields.streetAddress,
    district: fields.district,
    city: fields.city,
    country: fields.country,
    floorInfo: fields.floorInfo,
    ...(fields.capacity !== null ? { capacity: fields.capacity } : {}),
    ...(fields.lat !== null ? { lat: fields.lat, lng: fields.lng, locationPinned: true } : { locationPinned: false }),
    schedule: fields.schedule,
    pricing: fields.pricing,
    subdivisions: [],
    imageUrls,
    ownerId,
    ownerName,
    status: "DRAFT",
    isVerified: false,
    isActiveSubscription: false,
    createdAtMillis: now,
    updatedAt: now,
    // Server-owned (rules deny clients): who prepared it, for the app's "review and publish" card and the console.
    preparedByAgent: { agentId: agent.agentId, leadId: agent.leadId, at: now },
  };
}

export function todayUtc(now: number): Today {
  const d = new Date(now);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
}

const CONTENT_TYPE: Record<PhotoKind, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

/** Writes the photos to the listing's own Storage folder (as the app does) and the draft; returns its public L- code. */
export async function createDraft(uid: string, ownerName: string, fields: DraftFields, photos: Array<{ bytes: Buffer; kind: PhotoKind }>, agent: { agentId: string; leadId: string }, now: number): Promise<string> {
  const id = `SPC-${randomBytes(5).toString("hex").toUpperCase()}`;
  const code = await mintDisplayCode("L", `workspace_listings/${id}`);
  const bucket = getStorage().bucket();
  const urls: string[] = [];
  try {
    for (const p of photos) {
      const token = randomUUID();
      const file = bucket.file(`listings/${id}/photos/${randomUUID()}.${p.kind}`);
      await file.save(p.bytes, { resumable: false, contentType: CONTENT_TYPE[p.kind], metadata: { metadata: { firebaseStorageDownloadTokens: token } } });
      urls.push(`https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(file.name)}?alt=media&token=${token}`);
    }
    await getFirestore().collection("workspace_listings").doc(id).create(draftDoc(id, code, uid, ownerName, fields, urls, agent, now));
  } catch (e) {
    await bucket.deleteFiles({ prefix: `listings/${id}/` }).catch(() => undefined);
    throw e;
  }
  logger.info("sales_draft_created", { agent: agent.agentId, listing: code, photos: urls.length });
  return code;
}

/** Agent drafts already made for [uid] by [agentId] in the last day (rate limit). */
export async function recentDrafts(uid: string, agentId: string, now: number): Promise<number> {
  const snap = await getFirestore().collection("workspace_listings").where("ownerId", "==", uid).select("preparedByAgent").get();
  return snap.docs.filter((d) => {
    const p = d.get("preparedByAgent") as { agentId?: string; at?: number } | undefined;
    return p?.agentId === agentId && typeof p.at === "number" && now - p.at < 24 * 3600 * 1000;
  }).length;
}
