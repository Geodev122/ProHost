// Firestore security rules tests (run in the emulator: `npm test` in tests/rules).
// Covers the production-readiness findings: booking creation/transitions, profile
// server-owned fields and contact details, listing server fields and counters.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import { deleteDoc, doc, getDoc, setDoc, updateDoc } from "firebase/firestore";

let env;

const HOST = "host1";
const SPEC = "spec1";
const SPEC2 = "spec2";

const hostCtx = () => env.authenticatedContext(HOST, { role: "PRO_HOST", email: "h@x.com" }).firestore();
const specCtx = () =>
  env.authenticatedContext(SPEC, { role: "SPECIALIST", email: "s@x.com", phone_number: "+96170000001" }).firestore();
const adminCtx = () => env.authenticatedContext("admin1", { role: "ADMIN", email: "a@x.com" }).firestore();
const spec2Ctx = () => env.authenticatedContext(SPEC2, { role: "SPECIALIST", email: "s2@x.com" }).firestore();

function booking(overrides = {}) {
  return {
    spaceId: "L1",
    ownerId: HOST,
    practitionerId: SPEC,
    totalAmountUsd: 120,
    status: "PENDING",
    reviewedAt: null,
    agreementUrl: null,
    rejectionReason: null,
    cancellationReasonCode: null,
    cancellationNote: null,
    cancelledByRole: null,
    paymentAcknowledgedByHost: false,
    paymentAcknowledgedBySpecialist: false,
    replacesBookingId: null,
    createdAt: 1,
    ...overrides,
  };
}

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-prohost",
    firestore: {
      rules: readFileSync(new URL("../../firestore.rules", import.meta.url), "utf8"),
      host: "127.0.0.1",
      port: 8080,
    },
  });
});

after(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "user_profiles", HOST), { role: "PRO_HOST", ownerPackageId: "pro-montly", email: "h@x.com", phone: "" });
    await setDoc(doc(db, "user_profiles", SPEC), { role: "SPECIALIST", email: "s@x.com", phone: "" });
    await setDoc(doc(db, "user_profiles", SPEC2), { role: "SPECIALIST", email: "s2@x.com", phone: "", isSuspended: true });
    await setDoc(doc(db, "workspace_listings", "L1"), { ownerId: HOST, status: "ACTIVE", title: "Room", avatarEngagementViews: 3 });
    await setDoc(doc(db, "workspace_listings", "L2"), { ownerId: HOST, status: "DRAFT", title: "Draft" });
    await setDoc(doc(db, "booking_requests", "B_PENDING"), booking());
    await setDoc(doc(db, "booking_requests", "B_ACCEPTED"), booking({ status: "ACCEPTED" }));
    await setDoc(doc(db, "booking_requests", "B_OTHER"), booking({ practitionerId: SPEC2, status: "ACCEPTED" }));
  });
});

describe("booking create", () => {
  test("a PENDING request on an active listing is allowed", async () => {
    await assertSucceeds(setDoc(doc(specCtx(), "booking_requests", "new1"), booking()));
  });
  test("a request created already ACCEPTED is denied", async () => {
    await assertFails(setDoc(doc(specCtx(), "booking_requests", "new2"), booking({ status: "ACCEPTED" })));
  });
  test("review fields can't be pre-filled", async () => {
    await assertFails(setDoc(doc(specCtx(), "booking_requests", "new3"), booking({ agreementUrl: "https://x" })));
    await assertFails(setDoc(doc(specCtx(), "booking_requests", "new4"), booking({ paymentAcknowledgedByHost: true })));
  });
  test("a draft listing can't be booked", async () => {
    await assertFails(setDoc(doc(specCtx(), "booking_requests", "new5"), booking({ spaceId: "L2" })));
  });
  test("an edit may replace only the caller's own booking", async () => {
    await assertSucceeds(setDoc(doc(specCtx(), "booking_requests", "new6"), booking({ replacesBookingId: "B_ACCEPTED" })));
    await assertFails(setDoc(doc(specCtx(), "booking_requests", "new7"), booking({ replacesBookingId: "B_OTHER" })));
  });
  test("price-change history is server-only", async () => {
    await assertFails(setDoc(doc(specCtx(), "booking_requests", "new9"), booking({ priceChanges: [] })));
    await assertFails(setDoc(doc(specCtx(), "booking_requests", "new10"), booking({ lastPriceChange: { newTotal: 1 } })));
    await assertFails(updateDoc(doc(hostCtx(), "booking_requests", "B_ACCEPTED"), { lastPriceChange: { newTotal: 1 } }));
    await assertFails(updateDoc(doc(specCtx(), "booking_requests", "B_ACCEPTED"), { priceChanges: [] }));
  });
  test("a Pro Host can't book", async () => {
    await assertFails(setDoc(doc(hostCtx(), "booking_requests", "new8"), booking({ practitionerId: HOST })));
  });
});

describe("booking transitions", () => {
  test("practitioner withdraws a pending request as SPECIALIST", async () => {
    await assertSucceeds(updateDoc(doc(specCtx(), "booking_requests", "B_PENDING"),
      { status: "CANCELLED", reviewedAt: 2, cancelledByRole: "SPECIALIST" }));
  });
  test("practitioner cancel without a role, or claiming ADMIN, is denied", async () => {
    await assertFails(updateDoc(doc(specCtx(), "booking_requests", "B_PENDING"), { status: "CANCELLED", reviewedAt: 2 }));
    await assertFails(updateDoc(doc(specCtx(), "booking_requests", "B_PENDING"),
      { status: "CANCELLED", reviewedAt: 2, cancelledByRole: "ADMIN" }));
  });
  test("practitioner can't accept their own request", async () => {
    await assertFails(updateDoc(doc(specCtx(), "booking_requests", "B_PENDING"), { status: "ACCEPTED", reviewedAt: 2 }));
  });
  test("host accepts or rejects a pending request", async () => {
    await assertSucceeds(updateDoc(doc(hostCtx(), "booking_requests", "B_PENDING"),
      { status: "ACCEPTED", reviewedAt: 2, agreementUrl: "https://lease" }));
  });
  test("accepting may clear a stale reason, never set one", async () => {
    await assertSucceeds(updateDoc(doc(hostCtx(), "booking_requests", "B_PENDING"),
      { status: "ACCEPTED", reviewedAt: 2, rejectionReason: null }));
  });
  test("accepting can't write a new reason", async () => {
    await assertFails(updateDoc(doc(hostCtx(), "booking_requests", "B_PENDING"),
      { status: "ACCEPTED", reviewedAt: 2, rejectionReason: "sneaky" }));
  });
  test("host rejects a pending request", async () => {
    await assertSucceeds(updateDoc(doc(hostCtx(), "booking_requests", "B_PENDING"),
      { status: "REJECTED", reviewedAt: 2, rejectionReason: "busy" }));
  });
  test("host can't re-open a cancelled or move a rejected booking to accepted", async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "booking_requests", "B_REJ"), booking({ status: "REJECTED" })));
    await assertFails(updateDoc(doc(hostCtx(), "booking_requests", "B_REJ"), { status: "ACCEPTED", reviewedAt: 3 }));
  });
  test("host cancels an accepted booking as PRO_HOST, or supersedes it for an edit", async () => {
    await assertSucceeds(updateDoc(doc(hostCtx(), "booking_requests", "B_ACCEPTED"),
      { status: "CANCELLED", reviewedAt: 3, cancelledByRole: "PRO_HOST", cancellationReasonCode: "OTHER" }));
    await assertSucceeds(updateDoc(doc(hostCtx(), "booking_requests", "B_OTHER"),
      { status: "CANCELLED", reviewedAt: 3, rejectionReason: "Superseded by an accepted edit (B-ABC123)" }));
  });
  test("host can't change the price or the practitioner", async () => {
    await assertFails(updateDoc(doc(hostCtx(), "booking_requests", "B_PENDING"), { totalAmountUsd: 1 }));
    await assertFails(updateDoc(doc(hostCtx(), "booking_requests", "B_ACCEPTED"), { totalAmountUsd: 1 }));
    await assertFails(updateDoc(doc(hostCtx(), "booking_requests", "B_PENDING"), { practitionerId: SPEC2 }));
  });
  test("both sides can acknowledge payment", async () => {
    await assertSucceeds(updateDoc(doc(hostCtx(), "booking_requests", "B_ACCEPTED"), { paymentAcknowledgedByHost: true }));
    await assertSucceeds(updateDoc(doc(specCtx(), "booking_requests", "B_ACCEPTED"), { paymentAcknowledgedBySpecialist: true }));
  });
});

describe("user_profiles", () => {
  test("create can't claim server-owned state", async () => {
    const db = env.authenticatedContext("newbie", { email: "n@x.com" }).firestore();
    await assertFails(setDoc(doc(db, "user_profiles", "newbie"), { role: "SPECIALIST", isVerified: false, emailVerified: true }));
    await assertFails(setDoc(doc(db, "user_profiles", "newbie"), { role: "SPECIALIST", isVerified: false, displayCode: "U-AAAAAA" }));
    await assertFails(setDoc(doc(db, "user_profiles", "newbie"), { role: "SPECIALIST", isVerified: false, blockedUserIds: ["host1"] }));
    await assertSucceeds(setDoc(doc(db, "user_profiles", "newbie"), { role: "SPECIALIST", isVerified: false, fullName: "N" }));
  });
  test("the one-screen sign-up's profile write is accepted (blank place, no photo, no profession)", async () => {
    // ProfilesRepository.registerMember after assignInitialRole: AppUser.toFirestoreMap() minus PROTECTED_UPDATE_FIELDS,
    // merged, for a name + WhatsApp sign-up (audit R1.0.60, F11). country stays "" (a missing key reads as Lebanon).
    const write = {
      id: SPEC, email: "s@x.com", fullName: "Sam Specialist", specialty: "", phone: "+96170000001",
      profilePictureUrl: null, country: "", governorate: "", city: "", savedSpaceIds: [], isDemo: false, updatedAt: Date.now(),
    };
    await assertSucceeds(setDoc(doc(specCtx(), "user_profiles", SPEC), write, { merge: true }));
    // The same write with any protected field is refused.
    await assertFails(setDoc(doc(specCtx(), "user_profiles", SPEC), { ...write, role: "SPECIALIST", isVerified: true }, { merge: true }));
  });
  test("the app language is the owner's to save (pushes follow it; owner, 19 Dec 2026)", async () => {
    // ProfilesRepository.saveAppLanguage: a plain update() of appLanguage only.
    await assertSucceeds(updateDoc(doc(specCtx(), "user_profiles", SPEC), { appLanguage: "ar" }));
    await assertSucceeds(updateDoc(doc(specCtx(), "user_profiles", SPEC), { appLanguage: "en" }));
    await assertFails(updateDoc(doc(spec2Ctx(), "user_profiles", SPEC2), { appLanguage: "ar" }));
  });
  test("what the automatic notices read is the owner's to save, and what they sent is the server's (owner, 1 Jan 2027)", async () => {
    await assertSucceeds(updateDoc(doc(specCtx(), "user_profiles", SPEC), { appLanguage: "en", noticeLevel: 1 }));
    await assertSucceeds(updateDoc(doc(specCtx(), "user_profiles", SPEC), { listingStartedAt: Date.now() }));
    await assertFails(updateDoc(doc(spec2Ctx(), "user_profiles", SPEC), { listingStartedAt: 1 }));
    await assertSucceeds(setDoc(doc(specCtx(), "user_profiles", SPEC), { announcementsOff: true, updatedAt: 1 }, { merge: true }));
    await assertFails(setDoc(doc(spec2Ctx(), "user_profiles", SPEC), { announcementsOff: false, updatedAt: 1 }, { merge: true }));
    await assertFails(getDoc(doc(specCtx(), "notice_log", "x")));
    await assertFails(setDoc(doc(specCtx(), "notice_log", "x"), { uid: SPEC }));
  });
  test("the WhatsApp contact number stays editable", async () => {
    await assertSucceeds(updateDoc(doc(specCtx(), "user_profiles", SPEC), { phone: "+96179999999" }));
  });
  test("email must be the signed-in email", async () => {
    await assertFails(updateDoc(doc(specCtx(), "user_profiles", SPEC), { email: "other@x.com" }));
    await assertSucceeds(updateDoc(doc(specCtx(), "user_profiles", SPEC), { fullName: "Sam", email: "s@x.com" }));
  });
  test("resend throttle and role stay server-only", async () => {
    await assertFails(updateDoc(doc(specCtx(), "user_profiles", SPEC), { emailVerificationResendCount: 0 }));
    await assertFails(updateDoc(doc(specCtx(), "user_profiles", SPEC), { role: "PRO_HOST" }));
  });
  test("a suspended user can't edit their profile", async () => {
    await assertFails(updateDoc(doc(spec2Ctx(), "user_profiles", SPEC2), { fullName: "X" }));
  });
  test("saved listings are capped at 300", async () => {
    const ids = (n) => Array.from({ length: n }, (_, i) => `L${i}`);
    await assertSucceeds(updateDoc(doc(specCtx(), "user_profiles", SPEC), { savedSpaceIds: ids(300) }));
    await assertFails(updateDoc(doc(specCtx(), "user_profiles", SPEC), { savedSpaceIds: ids(301) }));
  });
  test("profiles are private", async () => {
    await assertFails(getDoc(doc(specCtx(), "user_profiles", HOST)));
  });
});

describe("workspace_listings", () => {
  test("engagement counters only go up by one", async () => {
    await assertSucceeds(updateDoc(doc(specCtx(), "workspace_listings", "L1"), { avatarEngagementViews: 4 }));
    await assertFails(updateDoc(doc(specCtx(), "workspace_listings", "L1"), { avatarEngagementViews: 500 }));
  });
  test("owner can edit content but not server fields", async () => {
    await assertSucceeds(updateDoc(doc(hostCtx(), "workspace_listings", "L1"), { title: "Better room" }));
    await assertFails(updateDoc(doc(hostCtx(), "workspace_listings", "L1"), { verificationRequestedAt: 5 }));
    await assertFails(updateDoc(doc(hostCtx(), "workspace_listings", "L1"), { isVerified: true }));
    await assertFails(updateDoc(doc(specCtx(), "workspace_listings", "L1"), { title: "Hijacked" }));
  });
  test("a revoked host's stale PRO_HOST token can't edit listings (live profile role)", async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), "user_profiles", "host-revoked"), { role: "SPECIALIST", email: "r@x.com", phone: "" });
      await setDoc(doc(c.firestore(), "workspace_listings", "L-REV"), { ownerId: "host-revoked", status: "ACTIVE", title: "Old" });
    });
    const stale = env.authenticatedContext("host-revoked", { role: "PRO_HOST", email: "r@x.com" }).firestore();
    await assertFails(updateDoc(doc(stale, "workspace_listings", "L-REV"), { title: "Still mine?" }));
  });
  test("a listing ProHost hid stays hidden: the host can edit it but not publish it or clear the flag", async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), "workspace_listings", "L-HID"), { ownerId: HOST, status: "PAUSED", title: "Hidden", adminHidden: true, adminHiddenPrevStatus: "ACTIVE" });
    });
    await assertSucceeds(updateDoc(doc(hostCtx(), "workspace_listings", "L-HID"), { title: "Fixed" }));
    await assertFails(updateDoc(doc(hostCtx(), "workspace_listings", "L-HID"), { status: "ACTIVE" }));
    await assertFails(updateDoc(doc(hostCtx(), "workspace_listings", "L-HID"), { adminHidden: false }));
  });
  test("a new listing can't carry server fields", async () => {
    await assertFails(setDoc(doc(hostCtx(), "workspace_listings", "L-NEW1"), { ownerId: HOST, status: "DRAFT", title: "X", searchName: "x" }));
    await assertFails(setDoc(doc(hostCtx(), "workspace_listings", "L-NEW2"), { ownerId: HOST, status: "DRAFT", title: "X", isActiveSubscription: true }));
    await assertFails(setDoc(doc(hostCtx(), "workspace_listings", "L-NEW3"), { ownerId: HOST, status: "DRAFT", title: "X", adminHidden: false }));
    await assertSucceeds(setDoc(doc(hostCtx(), "workspace_listings", "L-NEW4"), { ownerId: HOST, status: "DRAFT", title: "X", isActiveSubscription: false }));
  });
  test("a sales agent's draft: the host edits and publishes it, but no client writes who prepared it or the approval stamp", async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), "workspace_listings", "L-AGT"), { ownerId: HOST, status: "DRAFT", title: "Prepared", preparedByAgent: { agentId: "agent-1", leadId: "lead-1", at: 1 } });
    });
    await assertSucceeds(getDoc(doc(hostCtx(), "workspace_listings", "L-AGT")));
    await assertSucceeds(setDoc(doc(hostCtx(), "workspace_listings", "L-AGT"), { title: "Mine now" }, { merge: true }));
    await assertFails(updateDoc(doc(hostCtx(), "workspace_listings", "L-AGT"), { approvedByHostAt: 5 }));
    await assertFails(updateDoc(doc(hostCtx(), "workspace_listings", "L-AGT"), { preparedByAgent: null }));
    await assertFails(updateDoc(doc(adminCtx(), "workspace_listings", "L-AGT"), { preparedByAgent: { agentId: "agent-2" } }));
    await assertFails(setDoc(doc(hostCtx(), "workspace_listings", "L-NEW5"), { ownerId: HOST, status: "DRAFT", title: "X", preparedByAgent: { agentId: "a" } }));
    await assertFails(setDoc(doc(hostCtx(), "workspace_listings", "L-NEW6"), { ownerId: HOST, status: "DRAFT", title: "X", approvedByHostAt: 1 }));
    await assertFails(setDoc(doc(adminCtx(), "workspace_listings", "L-NEW7"), { ownerId: HOST, status: "DRAFT", title: "X", preparedByAgent: { agentId: "a" } }));
  });
  // tests/vectors/listing-owner-write.json is exactly what the app's listing save sends (ListingWriteVectorTest pins it),
  // written as a merge (FirestoreService.updateWorkspaceListingFields). Before 10 Dec 2026 the app also sent the
  // server-owned flags, with isActiveSubscription=true, so a Pro Host's first save of a new listing was refused.
  const listingWrite = JSON.parse(readFileSync(new URL("../vectors/listing-owner-write.json", import.meta.url), "utf8"));
  const ownerWrite = (overrides = {}) => ({ ...listingWrite.ownerWrite, ...overrides });
  test("a Pro Host saves a new listing as the app does: draft create, then publish", async () => {
    const ref = doc(hostCtx(), "workspace_listings", "L-VEC");
    await assertSucceeds(setDoc(ref, ownerWrite(), { merge: true }));
    await assertSucceeds(setDoc(ref, ownerWrite({ title: "Vector office, edited" }), { merge: true }));
    await assertSucceeds(setDoc(ref, ownerWrite({ status: "ACTIVE" }), { merge: true }));
  });
  test("a Pro Host publishes a new listing in one save, and the old payload with the server flags is refused", async () => {
    await assertSucceeds(setDoc(doc(hostCtx(), "workspace_listings", "L-VEC2"), ownerWrite({ id: "L-VEC2", status: "ACTIVE" }), { merge: true }));
    const old = ownerWrite({ id: "L-VEC3", isVerified: false, isActiveSubscription: true, isOwnerSuspended: false, isOwnerPackageLapsed: false });
    await assertFails(setDoc(doc(hostCtx(), "workspace_listings", "L-VEC3"), old, { merge: true }));
    for (const key of listingWrite.serverOwnedKeys) assert.ok(!(key in listingWrite.ownerWrite), `${key} is server-owned`);
  });
  test("an edit keeps the server's flags: a listing storing isActiveSubscription=true, or none at all, saves", async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), "workspace_listings", "L-OLD1"), { ownerId: HOST, status: "ACTIVE", title: "Old", isActiveSubscription: true, isVerified: true, isOwnerSuspended: false, isOwnerPackageLapsed: false });
      await setDoc(doc(c.firestore(), "workspace_listings", "L-OLD2"), { ownerId: HOST, status: "ACTIVE", title: "Older" });
    });
    await assertSucceeds(setDoc(doc(hostCtx(), "workspace_listings", "L-OLD1"), ownerWrite({ id: "L-OLD1", status: "ACTIVE" }), { merge: true }));
    await assertSucceeds(setDoc(doc(hostCtx(), "workspace_listings", "L-OLD2"), ownerWrite({ id: "L-OLD2", status: "ACTIVE" }), { merge: true }));
    // Before the fix the app echoed isActiveSubscription=true onto L-OLD2, which changes a server field.
    await assertFails(setDoc(doc(hostCtx(), "workspace_listings", "L-OLD2"), ownerWrite({ id: "L-OLD2", isActiveSubscription: true }), { merge: true }));
  });
  // D10 #65 (10 Dec 2026): the web console's "New listing" saves the app's payload with the signed-in admin as owner.
  test("an admin creates a listing of their own as the app does (draft, then publish), never one in another person's name", async () => {
    // A signed-in admin always has a profile (console sign-in runs assignInitialRole); the create rule reads it (isSuspended).
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "user_profiles", "admin1"), { role: "ADMIN", fullName: "Admin" }));
    const ref = doc(adminCtx(), "workspace_listings", "L-ADM");
    await assertSucceeds(setDoc(ref, ownerWrite({ id: "L-ADM", ownerId: "admin1", status: "DRAFT" }), { merge: true }));
    await assertSucceeds(setDoc(ref, ownerWrite({ id: "L-ADM", ownerId: "admin1", status: "ACTIVE" }), { merge: true }));
    await assertFails(setDoc(doc(adminCtx(), "workspace_listings", "L-ADM2"), ownerWrite({ id: "L-ADM2", ownerId: HOST, status: "ACTIVE" }), { merge: true }));
  });
  test("save counts and save history are server-only", async () => {
    await assertFails(updateDoc(doc(hostCtx(), "workspace_listings", "L1"), { favoriteCount: 99 }));
    await assertFails(updateDoc(doc(hostCtx(), "workspace_listings", "L1"), { favoritesByMonth: { "202610": 99 } }));
    await assertFails(updateDoc(doc(hostCtx(), "workspace_listings", "L1"), { unsavesByMonth: {} }));
    await assertFails(setDoc(doc(hostCtx(), "workspace_listings", "L9"), { ownerId: HOST, status: "DRAFT", title: "X", favoritesByMonth: { "202610": 5 } }));
  });
  test("server-only collections are closed", async () => {
    await assertFails(getDoc(doc(specCtx(), "display_codes", "U-AAAAAA")));
    await assertFails(setDoc(doc(specCtx(), "mail", "m1"), { to: "a@b.c" }));
    await assertFails(setDoc(doc(hostCtx(), "maintenance_requests", "r1"), { task: "playCatalog" }));
    await assertFails(getDoc(doc(specCtx(), "maintenance_requests", "r1")));
  });
  test("retired promo campaign doc: nobody reads or writes it (the promo is a Play offer)", async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), "promo_campaigns", "current"), { code: "PROHOST2026", active: true }));
    await assertFails(getDoc(doc(specCtx(), "promo_campaigns", "current")));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), "promo_campaigns", "current")));
    await assertFails(setDoc(doc(hostCtx(), "promo_campaigns", "current"), { code: "FREE", active: true }));
    await assertFails(updateDoc(doc(specCtx(), "promo_campaigns", "current"), { redeemed: 0 }));
  });
  test("sign-in secrets and the auth switch are server-only (own account included)", async () => {
    for (const [col, id] of [["email_otps", "a@b.c"], ["email_send_limits", "otp_x"], ["auth_password_invites", "spec1"], ["app_config", "auth"]]) {
      await assertFails(getDoc(doc(specCtx(), col, id)));
      await assertFails(setDoc(doc(specCtx(), col, id), { legacyEmailSignIn: true, tokenHash: "x" }));
      await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), col, id)));
    }
  });
  test("sales agent API collections are server-only, even for admins and the account they are about", async () => {
    for (const [col, id] of [["sales_api_log", "c1"], ["sales_attributions", SPEC], ["sales_payments", "gp:GPA.1"], ["sales_invites", "i1"], ["sales_outbox", "gp:GPA.1"], ["sales_rate", "agent-1_2026121412"], ["sales_codes", "MAYA27"], ["incentive_requests", SPEC], ["incentive_passes", "h1"],
      ["app_health_failures", "f1"], ["app_health_issues", "i1"], ["app_health_daily", "2027-01-10_android_1.0.66_release"], ["app_health_batches", "b1"], ["app_config", "app_health"]]) {
      await assertFails(getDoc(doc(specCtx(), col, id)));
      await assertFails(setDoc(doc(specCtx(), col, id), { uid: SPEC, agentId: "agent-1" }));
      await assertFails(getDoc(doc(adminCtx(), col, id)));
      await assertFails(setDoc(doc(adminCtx(), col, id), { uid: SPEC, agentId: "agent-1" }));
      await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), col, id)));
    }
  });
  test("website address book, messages, campaigns and admin sessions are server-only", async () => {
    for (const col of ["mailing_list", "mailing_messages", "mail_campaigns", "mailing_admin_sessions"]) {
      await assertFails(getDoc(doc(specCtx(), col, "x1")));
      await assertFails(setDoc(doc(specCtx(), col, "x1"), { email: "a@b.c", subscribed: true }));
      await assertFails(getDoc(doc(hostCtx(), col, "x1")));
    }
  });
});

describe("instagram automation collections", () => {
  test("rules, events, contacts, stats and its config are server-only", async () => {
    for (const [col, id] of [["ig_rules", "r1"], ["ig_events", "c_1"], ["ig_contacts", "u1"], ["ig_stats", "errors"], ["ig_threads", "u1"], ["ig_learn", "q1"], ["ig_leads", "u1"], ["ig_brands", "acme"], ["app_config", "instagram"], ["app_config", "instagram_knowledge"], ["app_config", "instagram_offers"]]) {
      await assertFails(getDoc(doc(specCtx(), col, id)));
      await assertFails(setDoc(doc(specCtx(), col, id), { text: "x" }));
      await assertFails(getDoc(doc(hostCtx(), col, id)));
      await assertFails(setDoc(doc(hostCtx(), col, id), { text: "x" }));
      await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), col, id)));
    }
  });
});

describe("retired prospect research agent collections (moved to the social agent, 13 Dec 2026)", () => {
  test("leftover research_* docs and app_config/research(_secrets) stay closed without their own rules", async () => {
    for (const [col, id] of [["research_prospects", "p1"], ["research_runs", "2026-12-12"], ["research_queue", "disc_x"], ["research_seen", "media_1"],
      ["research_stats", "main"], ["research_requests", "r1"], ["app_config", "research"], ["app_config", "research_secrets"]]) {
      await assertFails(getDoc(doc(specCtx(), col, id)));
      await assertFails(setDoc(doc(specCtx(), col, id), { text: "x" }));
      await assertFails(getDoc(doc(hostCtx(), col, id)));
      await assertFails(setDoc(doc(hostCtx(), col, id), { text: "x" }));
      await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), col, id)));
    }
  });
});

describe("instagram multi-brand registry", () => {
  test("brand documents, their sub-collections and secrets are server-only", async () => {
    for (const path of [["ig_brands", "acme", "private", "secrets"], ["ig_brands", "acme", "events", "c_1"], ["ig_brands", "acme", "threads", "u1"]]) {
      await assertFails(getDoc(doc(specCtx(), ...path)));
      await assertFails(setDoc(doc(specCtx(), ...path), { text: "x" }));
      await assertFails(getDoc(doc(hostCtx(), ...path)));
      await assertFails(setDoc(doc(hostCtx(), ...path), { text: "x" }));
      await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), ...path)));
    }
  });
});

describe("in-app notifications", () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "user_profiles", SPEC, "notifications", "n1"),
        { title: "Accepted", body: "See you", read: false, createdAt: 1, expireAt: 2 }));
  });
  test("the owner reads and marks read", async () => {
    await assertSucceeds(getDoc(doc(specCtx(), "user_profiles", SPEC, "notifications", "n1")));
    await assertSucceeds(updateDoc(doc(specCtx(), "user_profiles", SPEC, "notifications", "n1"), { read: true, readAt: 3 }));
  });
  test("nobody rewrites, creates or reads someone else's", async () => {
    await assertFails(updateDoc(doc(specCtx(), "user_profiles", SPEC, "notifications", "n1"), { title: "Fake" }));
    await assertFails(setDoc(doc(specCtx(), "user_profiles", SPEC, "notifications", "n2"), { title: "Fake", read: false }));
    await assertFails(getDoc(doc(hostCtx(), "user_profiles", SPEC, "notifications", "n1")));
  });
});

describe("booking occupancy projection", () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "booking_occupancy", "B_OTHER"),
        { spaceId: "L1", status: "ACCEPTED", formula: { type: "FULL_MONTH" }, startDate: "2026-10-01", durationMonths: 1 }));
  });
  test("any signed-in user reads it (specialists see slots others hold)", async () => {
    await assertSucceeds(getDoc(doc(specCtx(), "booking_occupancy", "B_OTHER")));
  });
  test("nobody writes it from a client", async () => {
    await assertFails(setDoc(doc(specCtx(), "booking_occupancy", "fake"), { spaceId: "L1", status: "ACCEPTED" }));
    await assertFails(updateDoc(doc(hostCtx(), "booking_occupancy", "B_OTHER"), { startDate: "2020-01-01" }));
  });
});

// Positive admin cases: the web admin console (adminWeb) writes these paths directly as the signed-in admin.
describe("admin console direct writes (positive cases)", () => {
  test("schema_architecture: an admin writes it, a specialist cannot, everyone reads it", async () => {
    await assertSucceeds(setDoc(doc(adminCtx(), "schema_architecture", "main"), { spaceTypes: [], divisionTypes: [] }, { merge: true }));
    await assertFails(setDoc(doc(specCtx(), "schema_architecture", "main"), { spaceTypes: [] }, { merge: true }));
    await assertSucceeds(getDoc(doc(specCtx(), "schema_architecture", "main")));
  });
  test("legal_documents: an admin publishes the pointer and a version; a version can never be rewritten", async () => {
    const db = adminCtx();
    await assertSucceeds(setDoc(doc(db, "legal_documents", "privacy_policy"), { version: 1, url: "u" }, { merge: true }));
    await assertSucceeds(setDoc(doc(db, "legal_documents", "privacy_policy", "versions", "1"), { version: 1, url: "u" }));
    await assertFails(setDoc(doc(db, "legal_documents", "privacy_policy", "versions", "1"), { version: 1, url: "other" }));
    await assertFails(setDoc(doc(specCtx(), "legal_documents", "privacy_policy"), { version: 2 }, { merge: true }));
    await assertSucceeds(getDoc(doc(specCtx(), "legal_documents", "privacy_policy")));
  });
  test("audit_security_logs: only an admin reads, nobody writes", async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), "audit_security_logs", "a1"), { timestamp: 1, actionType: "X" }));
    await assertSucceeds(getDoc(doc(adminCtx(), "audit_security_logs", "a1")));
    await assertFails(getDoc(doc(hostCtx(), "audit_security_logs", "a1")));
    await assertFails(setDoc(doc(adminCtx(), "audit_security_logs", "a2"), { timestamp: 2 }));
  });
  test("user_profiles: an admin reads another profile and edits contact fields; a specialist cannot read it", async () => {
    await assertSucceeds(getDoc(doc(adminCtx(), "user_profiles", SPEC)));
    await assertSucceeds(updateDoc(doc(adminCtx(), "user_profiles", SPEC), { specialty: "Therapist", city: "Beirut", updatedAt: 5 }));
    await assertFails(getDoc(doc(specCtx(), "user_profiles", HOST)));
  });
  test("user_profiles and workspace_listings: an admin deletes, a specialist cannot", async () => {
    await assertFails(deleteDoc(doc(specCtx(), "workspace_listings", "L1")));
    await assertSucceeds(deleteDoc(doc(adminCtx(), "workspace_listings", "L1")));
    await assertFails(deleteDoc(doc(specCtx(), "user_profiles", HOST)));
    await assertSucceeds(deleteDoc(doc(adminCtx(), "user_profiles", HOST)));
  });
  test("workspace_listings: the review-queue read works for an admin", async () => {
    await assertSucceeds(getDoc(doc(adminCtx(), "workspace_listings", "L2")));
  });
  // D10 (3 Dec 2026): the rest of the admin paths in firestore.rules, so a rules change can't lock the console out unnoticed.
  test("workspace_listings: an admin edits another host's listing and may publish a hidden one; server fields stay with the callables", async () => {
    await assertSucceeds(updateDoc(doc(adminCtx(), "workspace_listings", "L1"), { title: "Room (edited)", updatedAt: 9 }));
    await assertFails(updateDoc(doc(specCtx(), "workspace_listings", "L1"), { title: "x" }));
    // isVerified, adminHidden and ownerId change only through setListingVerification / setListingSubscriptionActive.
    await assertFails(updateDoc(doc(adminCtx(), "workspace_listings", "L1"), { isVerified: true }));
    await assertFails(updateDoc(doc(adminCtx(), "workspace_listings", "L1"), { adminHidden: true }));
    await assertFails(updateDoc(doc(adminCtx(), "workspace_listings", "L1"), { ownerId: SPEC }));
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), "workspace_listings", "L-HID2"),
      { ownerId: HOST, status: "PAUSED", title: "Hidden", adminHidden: true }));
    await assertSucceeds(updateDoc(doc(adminCtx(), "workspace_listings", "L-HID2"), { status: "ACTIVE" }));
  });
  test("subscription_formulas: an admin writes, any signed-in user reads, nobody else writes", async () => {
    await assertSucceeds(setDoc(doc(adminCtx(), "subscription_formulas", "f1"), { name: "Formula" }));
    await assertSucceeds(getDoc(doc(specCtx(), "subscription_formulas", "f1")));
    await assertFails(setDoc(doc(hostCtx(), "subscription_formulas", "f2"), { name: "Mine" }));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), "subscription_formulas", "f1")));
  });
  test("booking_requests: an admin reads any booking, can change and delete it; others can't", async () => {
    await assertSucceeds(getDoc(doc(adminCtx(), "booking_requests", "B_OTHER")));
    await assertFails(getDoc(doc(specCtx(), "booking_requests", "B_OTHER")));
    await assertSucceeds(updateDoc(doc(adminCtx(), "booking_requests", "B_PENDING"),
      { status: "CANCELLED", cancelledByRole: "ADMIN", reviewedAt: 3 }));
    await assertFails(deleteDoc(doc(hostCtx(), "booking_requests", "B_ACCEPTED")));
    await assertFails(deleteDoc(doc(specCtx(), "booking_requests", "B_ACCEPTED")));
    await assertSucceeds(deleteDoc(doc(adminCtx(), "booking_requests", "B_OTHER")));
  });
  test("reports: an admin reads them, a host can't", async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), "reports", "r-adm"), { reason: "spam", status: "OPEN" }));
    await assertSucceeds(getDoc(doc(adminCtx(), "reports", "r-adm")));
    await assertFails(getDoc(doc(hostCtx(), "reports", "r-adm")));
  });
});

describe("report / block (server-written)", () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "user_profiles", SPEC), { fullName: "Spec", email: "s@x.com", role: "SPECIALIST", blockedUserIds: [HOST] }, { merge: true });
      await setDoc(doc(db, "user_profiles", SPEC, "blocks", HOST), { displayName: "Host", displayCode: "U-AAAAAA", blockedAtMillis: 1 });
      await setDoc(doc(db, "reports", "r1"), { status: "NEW", targetType: "user", targetUid: HOST, reporterUid: SPEC, reason: "SCAM", createdAtMillis: 1 });
    });
  });
  test("the owner reads their blocked list but cannot write it", async () => {
    await assertSucceeds(getDoc(doc(specCtx(), "user_profiles", SPEC, "blocks", HOST)));
    await assertFails(setDoc(doc(specCtx(), "user_profiles", SPEC, "blocks", "someone"), { displayName: "x" }));
    await assertFails(deleteDoc(doc(specCtx(), "user_profiles", SPEC, "blocks", HOST)));
    await assertFails(getDoc(doc(hostCtx(), "user_profiles", SPEC, "blocks", HOST)));
  });
  test("the plan's listing limit is server-only; device push tokens are the owner's to write", async () => {
    await assertFails(updateDoc(doc(hostCtx(), "user_profiles", HOST), { ownerListingLimit: 99 }));
    await assertFails(updateDoc(doc(adminCtx(), "user_profiles", HOST), { ownerListingLimit: null }));
    await assertSucceeds(updateDoc(doc(hostCtx(), "user_profiles", HOST), { fcmToken: "t1", fcmTokens: ["t1"] }));
  });
  test("blockedUserIds on the profile is server-only", async () => {
    await assertFails(updateDoc(doc(specCtx(), "user_profiles", SPEC), { blockedUserIds: [] }));
    await assertFails(updateDoc(doc(adminCtx(), "user_profiles", SPEC), { blockedUserIds: [] }));
  });
  test("only admins read reports; nobody writes them from a client", async () => {
    await assertSucceeds(getDoc(doc(adminCtx(), "reports", "r1")));
    await assertFails(getDoc(doc(specCtx(), "reports", "r1")));
    await assertFails(getDoc(doc(hostCtx(), "reports", "r1")));
    await assertFails(setDoc(doc(specCtx(), "reports", "r2"), { status: "NEW", reporterUid: SPEC }));
    await assertFails(updateDoc(doc(adminCtx(), "reports", "r1"), { status: "DISMISSED" }));
    await assertFails(deleteDoc(doc(adminCtx(), "reports", "r1")));
  });
  test("schema suggestions and their limits are server-only, even for admins", async () => {
    await assertFails(setDoc(doc(hostCtx(), "schema_suggestions", "AMENITY_x"), { name: "x", status: "OPEN" }));
    await assertFails(getDoc(doc(hostCtx(), "schema_suggestions", "AMENITY_x")));
    await assertFails(getDoc(doc(adminCtx(), "schema_suggestions", "AMENITY_x")));
    await assertFails(setDoc(doc(adminCtx(), "schema_suggestions", "AMENITY_x"), { name: "x", status: "APPROVED" }));
    await assertFails(setDoc(doc(hostCtx(), "schema_suggestion_limits", HOST), { day: "2026-11-28", count: 0 }));
    await assertFails(getDoc(doc(hostCtx(), "schema_suggestion_limits", HOST)));
  });
});
