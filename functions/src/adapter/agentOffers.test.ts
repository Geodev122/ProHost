import { test } from "node:test";
import assert from "node:assert/strict";
import { campaignPromos, AgentBasePlan } from "./agentOffers";

const bp = (over: Partial<AgentBasePlan>): AgentBasePlan => ({
  basePlanId: "single-yearly", state: "ACTIVE", period: "P1Y", prices: { LB: "44.99 USD", US: "44.99 USD" },
  availableIn: { LB: true, US: true }, regionCount: 170, offers: [], product: "1 listing", ...over,
});
const rd = { offerId: "red-december", state: "ACTIVE", eligibility: "new customers: never had this subscription", tags: ["promo", "code-reddecember", "ends-20261231"],
  phases: [{ duration: "P1Y", recurrenceCount: 1, pricing: { LB: "free", US: "free" } }], availableIn: { LB: true, US: true }, regionCount: 170, otherRegions: true };

test("the agent hears about Red December only while its Play offer is live", () => {
  const dec = Date.parse("2026-12-05T10:00:00Z");
  const [p] = campaignPromos([bp({ offers: [rd] })], dec);
  assert.equal(p.code, "REDDECEMBER");
  assert.equal(p.link, "https://pro-host.tech/reddecember");
  assert.equal(p.ends, "2026-12-31");
  assert.equal(p.product, "1 listing");
  assert.equal(p.regularPrice, "44.99 USD");
  assert.deepEqual(campaignPromos([bp({ offers: [{ ...rd, state: "INACTIVE" }] })], dec), []);
  assert.deepEqual(campaignPromos([bp({ offers: [{ ...rd, tags: ["promo", "code-other"] }] })], dec), []);
  assert.deepEqual(campaignPromos([bp({ offers: [rd] })], Date.parse("2027-01-01T12:00:00Z")), []);
});
