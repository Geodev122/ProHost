/**
 * Maintenance `reddecember` (owner, 1 Dec 2026): the only promotion is "Red December" (offerClaims.ts RED_DECEMBER).
 *
 *  1. Creates the Play offer `red-december` on the 1-listing yearly base plan (`package_single_mrr` / `single-yearly`):
 *     one free phase of 12 months in every region the base plan sells in, for new customers of this subscription,
 *     tagged `promo` + `code-reddecember` + `ends-20261231` so the app shows it as the Red December card and opens
 *     Google Play's checkout on it. After the free year it renews at the yearly price unless cancelled; Google Play
 *     shows the date and price before the person confirms. (Play promo codes can't do this: they give 3-90 days only.)
 *  2. Switches every other ACTIVE offer off on both products (owner: "I don't want any other promo now"):
 *     PROHOST2026, the monthly free month, 50 % off the first year. People already subscribed keep what they have.
 *
 * Dry run unless `apply`; idempotent (an existing campaign offer is only activated, never rewritten).
 */
import type { androidpublisher_v3 } from "googleapis";
import { PACKAGE_NAME, getPlayPublisher } from "./billingHelpers";
import { PLAY_PRODUCT_ID, PLAY_SINGLE_PRODUCT_ID } from "./playCatalog";
import { RED_DECEMBER, RED_DECEMBER_TAGS } from "./offerClaims";
import { withoutRegion } from "./playOfferFix";

type Offer = androidpublisher_v3.Schema$SubscriptionOffer;
type BasePlan = androidpublisher_v3.Schema$BasePlan;

export interface RedDecemberStep { step: string; action: string; result: string }

/** Regions versions to try, newest first (the single plan was created at 2025/03). */
const REGIONS_VERSIONS = ["2025/03", "2022/02"];

/** Pure: the campaign offer for [basePlan]: free for [RED_DECEMBER.freeMonths] months wherever the base plan sells. */
export function campaignOffer(basePlan: BasePlan): Offer {
  const regions = (basePlan.regionalConfigs ?? [])
    .filter((r) => r.regionCode && r.newSubscriberAvailability !== false)
    .map((r) => r.regionCode as string);
  const other = !!basePlan.otherRegionsConfig;
  const months = RED_DECEMBER.freeMonths;
  return {
    packageName: PACKAGE_NAME,
    productId: RED_DECEMBER.playProductId,
    basePlanId: RED_DECEMBER.playBasePlanId,
    offerId: RED_DECEMBER.playOfferId,
    phases: [{
      duration: months % 12 === 0 ? `P${months / 12}Y` : `P${months}M`,
      recurrenceCount: 1,
      regionalConfigs: regions.map((regionCode) => ({ regionCode, free: {} })),
      ...(other ? { otherRegionsConfig: { free: {} } } : {}),
    }],
    targeting: { acquisitionRule: { scope: { thisSubscription: {} } } },
    regionalConfigs: regions.map((regionCode) => ({ regionCode, newSubscriberAvailability: true })),
    ...(other ? { otherRegionsConfig: { otherRegionsNewSubscriberAvailability: true } } : {}),
    offerTags: RED_DECEMBER_TAGS.map((tag) => ({ tag })),
  };
}

/** Pure: the ACTIVE offers to switch off: every one except the campaign offer and the agent-code offers (playAgentOffers.ts, off by their own task). */
export function offersToDeactivate(offers: Offer[]): Offer[] {
  return offers.filter((o) => o.state === "ACTIVE" && !(o.offerTags ?? []).some((t) => t.tag === "agent-code") && !(
    o.productId === RED_DECEMBER.playProductId && o.basePlanId === RED_DECEMBER.playBasePlanId && o.offerId === RED_DECEMBER.playOfferId
  ));
}

export const playReason = (e: unknown) => {
  const err = e as { code?: number; status?: number; message?: string };
  const status = err?.code ?? err?.status;
  return `${status ? `HTTP ${status}: ` : ""}${String(err?.message ?? e).slice(0, 600)}`;
};

export async function listOffers(publisher: androidpublisher_v3.Androidpublisher, productId: string): Promise<Offer[]> {
  const out: Offer[] = [];
  let pageToken: string | undefined;
  do {
    const res = await publisher.monetization.subscriptions.basePlans.offers.list({
      packageName: PACKAGE_NAME, productId, basePlanId: "-", pageSize: 100, pageToken,
    });
    out.push(...(res.data.subscriptionOffers ?? []));
    pageToken = res.data.nextPageToken ?? undefined;
  } while (pageToken);
  return out;
}

/** Creates [offer], trying each regions version and dropping regions Play no longer bills. Returns the dropped regions. */
export async function createOffer(publisher: androidpublisher_v3.Androidpublisher, offer: Offer, newest?: string): Promise<string[]> {
  const dropped: string[] = [];
  let body = offer;
  let firstError: unknown = null;
  // An offer with prices must name the region list its base plan was priced on ([newest]); a free one passes on any of them.
  for (const version of newest ? [newest, ...REGIONS_VERSIONS.filter((v) => v !== newest)] : REGIONS_VERSIONS) {
    for (let i = 0; i < 20; i++) {
      try {
        await publisher.monetization.subscriptions.basePlans.offers.create({
          packageName: PACKAGE_NAME, productId: offer.productId ?? "", basePlanId: offer.basePlanId ?? "", offerId: offer.offerId ?? "",
          "regionsVersion.version": version, requestBody: body,
        });
        return dropped;
      } catch (e) {
        const m = /Region code ([A-Z]{2}) is not billable/.exec(String((e as { message?: string })?.message ?? e));
        if (!m) { firstError = firstError ?? e; break; }
        dropped.push(m[1]);
        body = withoutRegion(body, m[1]);
      }
    }
  }
  throw firstError ?? new Error("Play kept refusing countries");
}

/** Play's newest region list, as its own price conversion names it ("2026/01"); undefined when it doesn't say. */
export async function newestRegionsVersion(publisher: androidpublisher_v3.Androidpublisher): Promise<string | undefined> {
  const conv = (await publisher.monetization.convertRegionPrices({
    packageName: PACKAGE_NAME, requestBody: { price: { currencyCode: "USD", units: "1", nanos: 0 } },
  })).data;
  return (conv as { regionVersion?: { version?: string | null } }).regionVersion?.version ?? undefined;
}

export async function playRedDecember(apply: boolean): Promise<{ apply: boolean; steps: RedDecemberStep[] }> {
  const publisher = await getPlayPublisher();
  const steps: RedDecemberStep[] = [];
  const ids = { packageName: PACKAGE_NAME, productId: RED_DECEMBER.playProductId, basePlanId: RED_DECEMBER.playBasePlanId, offerId: RED_DECEMBER.playOfferId };

  // 1. The campaign offer.
  const single = (await publisher.monetization.subscriptions.get({ packageName: PACKAGE_NAME, productId: PLAY_SINGLE_PRODUCT_ID })).data;
  const basePlan = (single.basePlans ?? []).find((bp) => bp.basePlanId === RED_DECEMBER.playBasePlanId);
  const singleOffers = await listOffers(publisher, PLAY_SINGLE_PRODUCT_ID);
  const existing = singleOffers.find((o) => o.basePlanId === RED_DECEMBER.playBasePlanId && o.offerId === RED_DECEMBER.playOfferId);
  const where = `${RED_DECEMBER.playProductId}/${RED_DECEMBER.playBasePlanId}/${RED_DECEMBER.playOfferId}`;
  if (!basePlan || basePlan.state !== "ACTIVE") {
    steps.push({ step: "campaign", action: "none", result: `base plan ${RED_DECEMBER.playBasePlanId} is ${basePlan?.state ?? "missing"} — nothing created` });
  } else if (existing?.state === "ACTIVE") {
    steps.push({ step: "campaign", action: "none", result: `${where} already ACTIVE` });
  } else if (existing) {
    const action = `activate ${where} (${existing.state})`;
    if (!apply) steps.push({ step: "campaign", action, result: "dry run" });
    else {
      try {
        await publisher.monetization.subscriptions.basePlans.offers.activate({ ...ids, requestBody: ids });
        steps.push({ step: "campaign", action, result: "ACTIVE" });
      } catch (e) {
        steps.push({ step: "campaign", action, result: `failed — ${playReason(e)}` });
      }
    }
  } else {
    const offer = campaignOffer(basePlan);
    const regions = offer.regionalConfigs?.length ?? 0;
    const action = `create ${where}: ${offer.phases?.[0]?.duration} free in ${regions} regions${offer.otherRegionsConfig ? " + new regions" : ""}, new customers of this subscription, tags ${RED_DECEMBER_TAGS.join(" ")}; then activate`;
    if (!apply) steps.push({ step: "campaign", action, result: "dry run" });
    else {
      try {
        const dropped = await createOffer(publisher, offer);
        await publisher.monetization.subscriptions.basePlans.offers.activate({ ...ids, requestBody: ids });
        steps.push({ step: "campaign", action, result: `created and ACTIVE${dropped.length ? ` (dropped regions Play no longer bills: ${dropped.join(", ")})` : ""}` });
      } catch (e) {
        steps.push({ step: "campaign", action, result: `failed — ${playReason(e)}` });
      }
    }
  }

  // 2. Every other promotion off, on both products.
  const unlimitedOffers = await listOffers(publisher, PLAY_PRODUCT_ID);
  const off = offersToDeactivate([...unlimitedOffers, ...singleOffers]);
  if (!off.length) steps.push({ step: "others", action: "none", result: "no other ACTIVE offer" });
  for (const o of off) {
    const action = `deactivate ${o.productId}/${o.basePlanId}/${o.offerId}`;
    if (!apply) { steps.push({ step: "others", action, result: "dry run" }); continue; }
    try {
      const offerIds = { packageName: PACKAGE_NAME, productId: o.productId ?? "", basePlanId: o.basePlanId ?? "", offerId: o.offerId ?? "" };
      await publisher.monetization.subscriptions.basePlans.offers.deactivate({ ...offerIds, requestBody: offerIds });
      steps.push({ step: "others", action, result: "INACTIVE (current subscribers keep their terms)" });
    } catch (e) {
      steps.push({ step: "others", action, result: `failed — ${playReason(e)}` });
    }
  }
  return { apply, steps };
}

/** Pure: whether [offer] is the Red December campaign offer (and nothing else: agent-code offers and the rest are never it). */
export function isCampaignOffer(o: Offer): boolean {
  return o.productId === RED_DECEMBER.playProductId && o.basePlanId === RED_DECEMBER.playBasePlanId && o.offerId === RED_DECEMBER.playOfferId;
}

/**
 * Maintenance `reddecember end` (L7, after 31 Dec 2026): switches off ONLY the `red-december` offer. Every other offer,
 * the agent-code discounts included, is left as it is. People who took the free year keep it. Dry run unless `end apply`.
 */
export async function playRedDecemberEnd(apply: boolean): Promise<{ apply: boolean; steps: RedDecemberStep[] }> {
  const publisher = await getPlayPublisher();
  const steps: RedDecemberStep[] = [];
  const where = `${RED_DECEMBER.playProductId}/${RED_DECEMBER.playBasePlanId}/${RED_DECEMBER.playOfferId}`;
  const offers = await listOffers(publisher, PLAY_SINGLE_PRODUCT_ID);
  const campaign = offers.filter(isCampaignOffer);
  const others = offers.filter((o) => !isCampaignOffer(o) && o.state === "ACTIVE").map((o) => `${o.basePlanId}/${o.offerId}`);
  steps.push({ step: "others", action: "none", result: `left as they are: ${others.length ? others.join(", ") : "no other ACTIVE offer"}` });
  const offer = campaign[0];
  if (!offer) { steps.push({ step: "campaign", action: "none", result: `${where} not found` }); return { apply, steps }; }
  if (offer.state !== "ACTIVE") { steps.push({ step: "campaign", action: "none", result: `${where} already ${offer.state}` }); return { apply, steps }; }
  const action = `deactivate ${where}`;
  if (!apply) { steps.push({ step: "campaign", action, result: "dry run" }); return { apply, steps }; }
  try {
    const ids = { packageName: PACKAGE_NAME, productId: RED_DECEMBER.playProductId, basePlanId: RED_DECEMBER.playBasePlanId, offerId: RED_DECEMBER.playOfferId };
    await publisher.monetization.subscriptions.basePlans.offers.deactivate({ ...ids, requestBody: ids });
    steps.push({ step: "campaign", action, result: "INACTIVE (people who took the free year keep it)" });
  } catch (e) {
    steps.push({ step: "campaign", action, result: `failed — ${playReason(e)}` });
  }
  return { apply, steps };
}
