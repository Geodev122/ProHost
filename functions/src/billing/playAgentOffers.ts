/**
 * Maintenance `agentoffers`: the Google Play offers behind the agent codes (docs/SALES_API.md, "Agent codes"). One offer per plan,
 * set up once and shared by every agent: the first period cheaper, for new customers of the subscription, then the regular price.
 *
 * The offers are tagged `promo` + `agent-code`. The app shows them only to an account with an agent code; every app version before
 * agent codes ignores a `promo` offer without a `code-` tag, so nobody sees them by accident. Which agent sent the person is never in
 * Google Play: that is `sales_codes` on this server.
 *
 * The discounts are not written here: they come in the run's code, "<single|unlimited> <monthly %> <yearly %>" (dry run), the same
 * plus "apply", or "<single|unlimited> off [apply]" to switch the offers off. Prices are whole amounts per country, computed from the
 * base plan's own price there, so Google Play shows exactly what the step lists.
 */
import type { androidpublisher_v3 } from "googleapis";
import { PACKAGE_NAME, getPlayPublisher } from "./billingHelpers";
import { PLAY_PRODUCT_ID, PLAY_SINGLE_PRODUCT_ID } from "./playCatalog";
import { liveMonthlyPlan } from "./playOfferFix";
import { createOffer, listOffers, newestRegionsVersion, playReason } from "./playRedDecember";

type Offer = androidpublisher_v3.Schema$SubscriptionOffer;
type BasePlan = androidpublisher_v3.Schema$BasePlan;
type Money = androidpublisher_v3.Schema$Money;

/** The app's `AgentOffer.TAG`: this offer needs an agent code. */
export const AGENT_OFFER_TAG = "agent-code";
export const AGENT_OFFER_TAGS = ["promo", AGENT_OFFER_TAG] as const;
export const AGENT_OFFER_IDS = { monthly: "agent-first-month", yearly: "agent-first-year" } as const;
/** A typo guard: a first period is never more than this much off. */
const MAX_PERCENT = 70;

export const isAgentOffer = (o: { offerTags?: Array<{ tag?: string | null }> | null }): boolean =>
  (o.offerTags ?? []).some((t) => (t.tag ?? "").toLowerCase() === AGENT_OFFER_TAG);

export type AgentOffersArg =
  | { productId: string; monthly: number; yearly: number; off: false; apply: boolean }
  | { productId: string; off: true; apply: boolean };

/** Pure: the run's code → what to do. Anything unclear is refused, never guessed. */
export function parseAgentOffersArg(arg: string): AgentOffersArg | { error: string } {
  const help = { error: "code must be '<single|unlimited> <monthly %> <yearly %> [apply]' or '<single|unlimited> off [apply]'" };
  const parts = String(arg ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  const productId = parts[0] === "single" ? PLAY_SINGLE_PRODUCT_ID : parts[0] === "unlimited" ? PLAY_PRODUCT_ID : null;
  if (!productId) return help;
  const apply = parts[parts.length - 1] === "apply";
  const rest = parts.slice(1, apply ? -1 : undefined);
  if (rest.length === 1 && rest[0] === "off") return { productId, off: true, apply };
  if (rest.length !== 2 || !rest.every((p) => /^\d{1,2}$/.test(p) && Number(p) >= 5 && Number(p) <= MAX_PERCENT)) {
    return rest.length === 2 ? { error: `each discount is a whole percent from 5 to ${MAX_PERCENT}` } : help;
  }
  return { productId, monthly: Number(rest[0]), yearly: Number(rest[1]), off: false, apply };
}

/** Pure: [m] less [percent], to the cent; a price without cents (many currencies have none) stays without. */
export function discounted(m: Money, percent: number): Money {
  const cents = Number(m.units ?? 0) * 100 + Math.round(Number(m.nanos ?? 0) / 1e7);
  const whole = Number(m.nanos ?? 0) === 0 && Number(m.units ?? 0) >= 100;
  const off = Math.round((cents * (100 - percent)) / 100);
  const c = whole ? Math.round(off / 100) * 100 : off;
  return { currencyCode: m.currencyCode, units: String(Math.floor(c / 100)), nanos: (c % 100) * 10_000_000 };
}

/** Pure: the first period of [basePlan] at [percent] off, wherever the base plan sells, for new customers of this subscription. */
export function agentOffer(productId: string, basePlan: BasePlan, kind: "monthly" | "yearly", percent: number): Offer {
  const regions = (basePlan.regionalConfigs ?? []).filter((r) => r.regionCode && r.price && r.newSubscriberAvailability !== false);
  const o = basePlan.otherRegionsConfig;
  const other = o?.usdPrice && o.eurPrice ? { usdPrice: discounted(o.usdPrice, percent), eurPrice: discounted(o.eurPrice, percent) } : null;
  return {
    packageName: PACKAGE_NAME, productId, basePlanId: basePlan.basePlanId, offerId: AGENT_OFFER_IDS[kind],
    phases: [{
      duration: kind === "monthly" ? "P1M" : "P1Y",
      recurrenceCount: 1,
      regionalConfigs: regions.map((r) => ({ regionCode: r.regionCode, price: discounted(r.price!, percent) })),
      ...(other ? { otherRegionsConfig: { otherRegionsPrices: other } } : {}),
    }],
    targeting: { acquisitionRule: { scope: { thisSubscription: {} } } },
    regionalConfigs: regions.map((r) => ({ regionCode: r.regionCode, newSubscriberAvailability: true })),
    ...(other ? { otherRegionsConfig: { otherRegionsNewSubscriberAvailability: true } } : {}),
    offerTags: AGENT_OFFER_TAGS.map((tag) => ({ tag })),
  };
}

const moneyText = (m?: Money | null) => (m ? `${m.currencyCode} ${(Number(m.units ?? 0) + Number(m.nanos ?? 0) / 1e9).toFixed(2)}` : "?");
const priceIn = (list: Array<{ regionCode?: string | null; price?: Money | null }> | null | undefined, region: string) =>
  list?.find((r) => r.regionCode === region)?.price ?? null;

export interface AgentOfferStep { step: string; action: string; result: string }

/** Creates (or switches on or off) one product's two offers. Dry run unless `apply`; an existing offer's price is never rewritten. */
export async function playAgentOffers(arg: string): Promise<{ apply: boolean; steps: AgentOfferStep[] }> {
  const p = parseAgentOffersArg(arg);
  if ("error" in p) return { apply: false, steps: [{ step: "code", action: "none", result: p.error }] };
  const publisher = await getPlayPublisher();
  const offersApi = publisher.monetization.subscriptions.basePlans.offers;
  const steps: AgentOfferStep[] = [];
  const existing = (await listOffers(publisher, p.productId)).filter(isAgentOffer);
  if (p.off) {
    const live = existing.filter((o) => o.state === "ACTIVE");
    if (!live.length) steps.push({ step: "off", action: "none", result: "no ACTIVE agent offer" });
    for (const o of live) {
      const ids = { packageName: PACKAGE_NAME, productId: p.productId, basePlanId: o.basePlanId ?? "", offerId: o.offerId ?? "" };
      const action = `deactivate ${ids.basePlanId}/${ids.offerId}`;
      if (!p.apply) { steps.push({ step: "off", action, result: "dry run" }); continue; }
      try {
        await offersApi.deactivate({ ...ids, requestBody: ids });
        steps.push({ step: "off", action, result: "INACTIVE (people who already used it keep their terms)" });
      } catch (e) { steps.push({ step: "off", action, result: `failed: ${playReason(e)}` }); }
    }
    return { apply: p.apply, steps };
  }
  const plans = (await publisher.monetization.subscriptions.get({ packageName: PACKAGE_NAME, productId: p.productId })).data.basePlans ?? [];
  const yearlyPlan = plans.find((bp) => bp.state === "ACTIVE" && bp.autoRenewingBasePlanType?.billingPeriodDuration === "P1Y") ?? null;
  for (const [kind, plan, percent] of [["monthly", liveMonthlyPlan(plans), p.monthly], ["yearly", yearlyPlan, p.yearly]] as const) {
    if (!plan?.basePlanId) { steps.push({ step: kind, action: "none", result: "no ACTIVE base plan" }); continue; }
    const offer = agentOffer(p.productId, plan, kind, percent);
    const where = `${plan.basePlanId}/${offer.offerId}`;
    const ids = { packageName: PACKAGE_NAME, productId: p.productId, basePlanId: plan.basePlanId, offerId: offer.offerId ?? "" };
    const old = existing.find((o) => o.basePlanId === plan.basePlanId && o.offerId === offer.offerId);
    const shown = (o: Offer) => ["LB", "US"].map((r) => `${r} ${moneyText(priceIn(plan.regionalConfigs, r))} → ${moneyText(priceIn(o.phases?.[0]?.regionalConfigs, r))}`).join(", ");
    if (old) {
      const same = shown(old) === shown(offer);
      if (!same) { steps.push({ step: kind, action: "none", result: `${where} exists with other prices (${shown(old)}); change it in Play Console` }); continue; }
      if (old.state === "ACTIVE") { steps.push({ step: kind, action: "none", result: `${where} already ACTIVE: ${shown(old)}` }); continue; }
    }
    const action = `${old ? "activate" : "create and activate"} ${where}: ${percent}% off the first ${kind === "monthly" ? "month" : "year"} (${shown(offer)}), new customers, ${offer.regionalConfigs?.length ?? 0} countries`;
    if (!p.apply) { steps.push({ step: kind, action, result: "dry run" }); continue; }
    try {
      const dropped = old ? [] : await createOffer(publisher, offer, await newestRegionsVersion(publisher));
      await offersApi.activate({ ...ids, requestBody: ids });
      steps.push({ step: kind, action, result: `ACTIVE${dropped.length ? ` (countries Play no longer bills: ${dropped.join(", ")})` : ""}` });
    } catch (e) { steps.push({ step: kind, action, result: `failed: ${playReason(e)}` }); }
  }
  return { apply: p.apply, steps };
}
