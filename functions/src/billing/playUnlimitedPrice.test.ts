import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { UNLIMITED_PRICES, amount, parseSinglePriceArg, repricedBasePlan, scaledUsd, usd } from "./playUnlimitedPrice";

describe("playUnlimitedPrice", () => {
  it("new Unlimited prices are double the old ones", () => {
    assert.equal(amount(UNLIMITED_PRICES.monthly), 17.99);
    assert.equal(amount(UNLIMITED_PRICES.yearly), 159.99);
  });

  it("scales an absolute offer price keeping .99", () => {
    assert.equal(amount(scaledUsd(usd("39.99"), 159.99 / 79.99)), 79.99);
    assert.equal(amount(scaledUsd(usd("10.00"), 2)), 20);
  });

  it("replaces converted regions and keeps the others", () => {
    const plan = { basePlanId: "pro-yearly", regionalConfigs: [
      { regionCode: "US", newSubscriberAvailability: true, price: usd("79.99") },
      { regionCode: "LB", newSubscriberAvailability: true, price: usd("79.99") },
    ] };
    const next = repricedBasePlan(plan, { US: { price: usd("159.99") } }, null);
    assert.equal(amount(next.regionalConfigs?.[0].price), 159.99);
    assert.equal(next.regionalConfigs?.[0].newSubscriberAvailability, true);
    assert.equal(amount(next.regionalConfigs?.[1].price), 79.99);
  });

  it("singleprice reads the owner's prices from the code, dry run unless apply", () => {
    const dry = parseSinglePriceArg("8.99 89.99");
    assert.ok(!("error" in dry));
    if (!("error" in dry)) {
      assert.equal(dry.apply, false);
      assert.equal(amount(dry.prices.monthly), 8.99);
      assert.equal(amount(dry.prices.yearly), 89.99);
      assert.deepEqual(dry.prices.monthly, { currencyCode: "USD", units: "8", nanos: 990_000_000 });
    }
    const live = parseSinglePriceArg("  8.99   79.99 apply ");
    assert.ok(!("error" in live) && live.apply && amount(live.prices.yearly) === 79.99);
  });

  it("singleprice refuses anything that is not two sane prices", () => {
    for (const bad of ["", "apply", "8.99", "8.99 89.99 go", "8.99 89.99 apply extra", "8.9 89.99", "$8.99 89.99",
      "0.50 89.99", "8.99 1000.00", "89.99 8.99", "8.99 8.99", "8,99 89,99"]) {
      assert.ok("error" in parseSinglePriceArg(bad), bad);
    }
  });
});
