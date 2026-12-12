import { test } from "node:test";
import assert from "node:assert/strict";
import { campaignOffer, offersToDeactivate } from "./playRedDecember";
import { RED_DECEMBER, RED_DECEMBER_TAGS, APPLE_REDEEM_URL } from "./offerClaims";

test("campaign offer: 1 year free wherever the yearly plan sells, new customers of this subscription, promo tags", () => {
  const o = campaignOffer({
    basePlanId: "single-yearly",
    regionalConfigs: [
      { regionCode: "LB", newSubscriberAvailability: true }, { regionCode: "US", newSubscriberAvailability: true },
      { regionCode: "XX", newSubscriberAvailability: false },
    ],
    otherRegionsConfig: { newSubscriberAvailability: true },
  });
  assert.equal(o.productId, "package_single_mrr");
  assert.equal(o.basePlanId, "single-yearly");
  assert.equal(o.offerId, "red-december");
  assert.equal(o.phases?.length, 1);
  assert.equal(o.phases?.[0].duration, "P1Y");
  assert.deepEqual(o.phases?.[0].regionalConfigs, [{ regionCode: "LB", free: {} }, { regionCode: "US", free: {} }]);
  assert.deepEqual(o.phases?.[0].otherRegionsConfig, { free: {} });
  assert.deepEqual(o.regionalConfigs?.map((r) => r.regionCode), ["LB", "US"]);
  assert.deepEqual(o.targeting, { acquisitionRule: { scope: { thisSubscription: {} } } });
  assert.deepEqual(o.offerTags?.map((t) => t.tag), ["promo", "code-reddecember", "ends-20261231"]);
});

test("every ACTIVE offer except Red December is switched off", () => {
  const off = offersToDeactivate([
    { productId: "package_pro_mrr", basePlanId: "pro-monthly1", offerId: "free-4-months", state: "ACTIVE" },
    { productId: "package_pro_mrr", basePlanId: "pro-monthly1", offerId: "prohost2026", state: "ACTIVE" },
    { productId: "package_pro_mrr", basePlanId: "pro-yearly", offerId: "launch-50-first-year", state: "ACTIVE" },
    { productId: "package_pro_mrr", basePlanId: "pro-monthly", offerId: "old", state: "INACTIVE" },
    { productId: "package_single_mrr", basePlanId: "single-yearly", offerId: "red-december", state: "ACTIVE" },
  ]);
  assert.deepEqual(off.map((o) => o.offerId), ["free-4-months", "prohost2026", "launch-50-first-year"]);
});

test("campaign constants: code, Apple redeem link, tags", () => {
  assert.equal(RED_DECEMBER.code, "REDDECEMBER");
  assert.equal(APPLE_REDEEM_URL, "https://apps.apple.com/redeem?ctx=offercodes&id=6831983164&code=REDDECEMBER");
  assert.deepEqual([...RED_DECEMBER_TAGS], ["promo", "code-reddecember", "ends-20261231"]);
});
