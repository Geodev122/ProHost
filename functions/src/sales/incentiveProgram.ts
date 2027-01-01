/**
 * Requests to join the incentive program (owner, 1 Jan 2027; docs/SALES_API.md "Requests to join"): the card on the app's Profile page,
 * for professional and host accounts. The request itself is one page for everybody, pro-host.tech/refer, whether they come from the app,
 * the website or a link in a post or an ad; it is filled in, signed, accepted and followed in the sales console (repo
 * Geodev122/social-agent, docs/JOIN_REQUESTS.md). This file holds the app's two parts of it: a pass that opens that page with the
 * account's own details in the form, and the card's state, which the console reports back (`joinStatus`, salesAdapter.ts).
 *
 * Closed until it is opened: the card shows only while `app_config/incentive_program.open` is exactly `true` (Maintenance `incentive`,
 * `open apply` / `close apply`), in every installed app and without a release. With no setting at all nobody sees it.
 */
import { createHash, randomBytes } from "crypto";
import { HttpsError } from "firebase-functions/v2/https";
import { getAuth } from "firebase-admin/auth";
import { Firestore, getFirestore } from "firebase-admin/firestore";
import "../lib/admin";
import { onCall } from "../lib/callable";
import { runAs } from "../lib/runtimeIdentity";

/** `incentive_requests/{uid}`: where the account's request stands. No detail of the request is kept here. */
export const INCENTIVE_REQUESTS = "incentive_requests";
/** `incentive_passes/{hash}`: which account pressed the button, for an hour. */
export const INCENTIVE_PASSES = "incentive_passes";
export const PASS_TTL = 3_600_000;
export const JOIN_PAGE = "https://pro-host.tech/refer";
/** The accounts the card is for. */
export const APPLICANT_ROLES = ["SPECIALIST", "PRO_HOST"];

export type RequestStatus = "pending" | "accepted" | "declined";
/** What the form opens with. */
export interface JoinPerson { name: string; email: string; email_verified: boolean; phone: string; city: string; lang: "en" | "ar"; user_code: string }

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const hashOf = (t: string) => createHash("sha256").update(t).digest("hex");

/** From the account's own profile; null when the account can't apply (pure). The email is the sign-in's: it is the one that is verified. */
export function personOf(profile: Record<string, unknown> | undefined, auth: { email?: string; emailVerified?: boolean }): JoinPerson | null {
  if (!profile || !APPLICANT_ROLES.includes(String(profile.role ?? ""))) return null;
  const name = text(profile.fullName, 80), email = text(auth.email, 254).toLowerCase();
  if (!name) return null;
  return { name, email: email || text(profile.email, 254).toLowerCase(), email_verified: !!email && auth.emailVerified === true, phone: text(profile.phone, 24), city: text(profile.city, 80), lang: profile.appLanguage === "ar" ? "ar" : "en", user_code: text(profile.displayCode, 20) };
}

/** Takes requests only when someone opened it: a missing or damaged setting means closed. */
export const programOpen = (config: Record<string, unknown> | undefined) => config?.open === true;

/** What the card shows: `none` until the account's request was signed. */
export function statusOf(doc: Record<string, unknown> | undefined): RequestStatus | "none" {
  const s = doc?.status;
  return s === "pending" || s === "accepted" || s === "declined" ? s : "none";
}

/** The app's one call: reads the card's state; with `start: true` also the address the button opens, good for an hour. */
export const incentiveProgram = onCall<{ start?: boolean }>({ ...runAs("auth") }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in first.");
  const db = getFirestore();
  const [config, existing] = await Promise.all([db.collection("app_config").doc("incentive_program").get(), db.collection(INCENTIVE_REQUESTS).doc(uid).get()]);
  const open = programOpen(config.data()), status = statusOf(existing.data());
  if (request.data?.start !== true || status !== "none") return { open, status };
  if (!open) throw new HttpsError("failed-precondition", "Requests are closed for now.");
  const profile = (await db.collection("user_profiles").doc(uid).get()).data();
  const person = personOf(profile, { email: String(request.auth?.token.email ?? "") });
  if (!person) throw new HttpsError("failed-precondition", "Finish registering first.");
  return { open, status, url: `${JOIN_PAGE}#app=${await newPass(uid, Date.now(), db)}&lang=${person.lang}` };
});

/** Only the pass's hash is stored, one per account: a new press ends the one before. */
export async function newPass(uid: string, now: number, db: Firestore): Promise<string> {
  const pass = randomBytes(32).toString("base64url"), col = db.collection(INCENTIVE_PASSES);
  const old = await col.where("uid", "==", uid).get();
  await Promise.all(old.docs.map((d) => d.ref.delete()));
  await col.doc(hashOf(pass)).create({ uid, expiresAt: now + PASS_TTL });
  return pass;
}

interface People { byUid: (uid: string) => Promise<{ email?: string; emailVerified?: boolean }>; byEmail: (email: string) => Promise<{ uid: string; emailVerified?: boolean } | null> }
const LIVE: People = {
  byUid: (uid) => getAuth().getUser(uid),
  byEmail: (email) => getAuth().getUserByEmail(email).catch((e: { code?: string }) => { if (e?.code === "auth/user-not-found") return null; throw e; }),
};

/** The account behind a pass (the console asks, for the page that holds it); null once it is over. */
export async function personOfPass(pass: string, now: number, db: Firestore = getFirestore(), people: People = LIVE): Promise<JoinPerson | null> {
  const d = (await db.collection(INCENTIVE_PASSES).doc(hashOf(pass)).get()).data();
  if (!d || now > Number(d.expiresAt)) return null;
  const uid = String(d.uid);
  return personOf((await db.collection("user_profiles").doc(uid).get()).data(), await people.byUid(uid));
}

/**
 * The console says where a request stands, and the account's card then shows it; true when there is an app account to show it to: the one
 * that pressed the card's button ([userCode], whatever email its person signed with), or the one whose verified sign-in is this email.
 */
export async function setRequestStatus(r: { email: string; userCode: string; status: RequestStatus; number: string }, now: number, db: Firestore = getFirestore(), people: People = LIVE): Promise<boolean> {
  let uid = r.userCode ? (await db.collection("user_profiles").where("displayCode", "==", r.userCode).limit(1).get()).docs[0]?.id : undefined;
  if (!uid) {
    const user = await people.byEmail(r.email);
    if (user?.emailVerified) uid = user.uid;
  }
  if (!uid) return false;
  await db.collection(INCENTIVE_REQUESTS).doc(uid).set({ uid, status: r.status, number: r.number, updatedAtMillis: now });
  return true;
}
