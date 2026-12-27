import { test } from "node:test";
import assert from "node:assert/strict";
import { agentOffer, discounted, isAgentOffer, parseAgentOffersArg } from "./playAgentOffers";
import { createOffer, newestRegionsVersion } from "./playRedDecember";
import { offersToDeactivate } from "./playRedDecember";
import { lintOffers, summarizeBasePlan, summarizeOffer } from "./playCatalogLive";

const usd = (units: string, cents: number) => ({ currencyCode: "USD", units, nanos: cents * 10_000_000 });
const PLAN = {
  basePlanId: "single-monthly", state: "ACTIVE", autoRenewingBasePlanType: { billingPeriodDuration: "P1M" },
  regionalConfigs: [
    { regionCode: "LB", newSubscriberAvailability: true, price: usd("9", 99) },
    { regionCode: "US", newSubscriberAvailability: true, price: usd("9", 99) },
    { regionCode: "JP", newSubscriberAvailability: true, price: { currencyCode: "JPY", units: "1500" } },
    { regionCode: "XX", newSubscriberAvailability: false, price: usd("9", 99) },
  ],
  otherRegionsConfig: { newSubscriberAvailability: true, usdPrice: usd("9", 99), eurPrice: { currencyCode: "EUR", units: "9", nanos: 490_000_000 } },
};

test("the run's code: discounts come from it, nothing unclear is guessed", () => {
  assert.deepEqual(parseAgentOffersArg("single 30 10"), { productId: "package_single_mrr", monthly: 30, yearly: 10, off: false, apply: false });
  assert.deepEqual(parseAgentOffersArg(" Unlimited 30 10 APPLY "), { productId: "package_pro_mrr", monthly: 30, yearly: 10, off: false, apply: true });
  assert.deepEqual(parseAgentOffersArg("single off apply"), { productId: "package_single_mrr", off: true, apply: true });
  for (const bad of ["", "apply", "single", "single 30", "single 30 10 yes", "both 30 10", "single 100 10", "single 30 2", "single 30.5 10"]) {
    assert.ok("error" in parseAgentOffersArg(bad), bad);
  }
});

test("prices to the cent; a currency without cents stays without", () => {
  assert.deepEqual(discounted(usd("9", 99), 30), usd("6", 99));
  assert.deepEqual(discounted(usd("9", 99), 50), usd("5", 0));
  assert.deepEqual(discounted({ currencyCode: "JPY", units: "1500" }, 33), { currencyCode: "JPY", units: "1005", nanos: 0 });
});

test("the offer: one cheaper first period, new customers, hidden from older app versions", () => {
  const o = agentOffer("package_single_mrr", PLAN, "monthly", 30);
  assert.equal(o.offerId, "agent-first-month");
  assert.equal(o.phases?.length, 1);
  assert.equal(o.phases?.[0].duration, "P1M");
  assert.equal(o.phases?.[0].recurrenceCount, 1);
  assert.deepEqual(o.phases?.[0].regionalConfigs?.map((r) => r.regionCode), ["LB", "US", "JP"], "only where new people can subscribe");
  assert.deepEqual(o.targeting, { acquisitionRule: { scope: { thisSubscription: {} } } });
  assert.deepEqual(o.offerTags, [{ tag: "promo" }, { tag: "agent-code" }]);
  assert.ok(isAgentOffer(o));
});

test("the campaign's clean-up and the catalog check leave the agent offers alone", () => {
  const o = { ...agentOffer("package_single_mrr", PLAN, "monthly", 30), state: "ACTIVE" };
  assert.deepEqual(offersToDeactivate([o, { ...o, offerId: "old", offerTags: [] }]).map((x) => x.offerId), ["old"]);
  const about = (offer: typeof o) => lintOffers([summarizeBasePlan(PLAN, [summarizeOffer(offer)])], Date.now(), "package_single_mrr").filter((w) => w.includes("agent-first"));
  assert.deepEqual(about(o), []);
  const untagged = { ...o, offerTags: [{ tag: "agent-code" }] };
  assert.equal(about(untagged).length, 1);
});

test("a priced offer is created on the region list its base plan was priced on, and the first refusal is the one reported", async () => {
  const asked: string[] = [];
  const publisher = (refuse: (v: string) => string | null) => ({
    monetization: {
      convertRegionPrices: async () => ({ data: { regionVersion: { version: "2026/01" } } }),
      subscriptions: { basePlans: { offers: { create: async (r: Record<string, string>) => {
        const v = r["regionsVersion.version"];
        asked.push(v);
        const why = refuse(v);
        if (why) throw new Error(why);
      } } } },
    },
  }) as unknown as Parameters<typeof createOffer>[0];
  const offer = { productId: "p", basePlanId: "b", offerId: "o" };
  const ok = publisher((v) => (v === "2026/01" ? null : "Invalid currency for region code AR"));
  assert.equal(await newestRegionsVersion(ok), "2026/01");
  assert.deepEqual(await createOffer(ok, offer, "2026/01"), []);
  assert.deepEqual(asked, ["2026/01"]);
  await assert.rejects(createOffer(publisher((v) => `refused on ${v}`), offer, "2026/01"), /refused on 2026\/01/);
});
