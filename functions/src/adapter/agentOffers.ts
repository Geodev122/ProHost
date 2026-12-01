/**
 * What the AI agent may say about Premium offers (AppAdapter `readOffers`), straight from Google Play: both products'
 * base plans (each named by its product) and the live campaign (owner, 1 Dec 2026: Red December is the only promotion).
 * The agent never invents an offer: a campaign appears here only while its Play offer is ACTIVE with its code tag.
 */
import { readPlayCatalog, readSinglePlanCatalog, LiveBasePlan } from "../billing/playCatalogLive";
import { RED_DECEMBER } from "../billing/offerClaims";

export type AgentBasePlan = LiveBasePlan & { product: string };

export interface AgentPromo {
  name: string;
  code: string;
  /** One link for every device (the website page that sends each phone to its store). */
  link: string;
  /** Last day people can join (yyyy-mm-dd, Beirut). */
  ends: string | null;
  product: string;
  period: string | null;
  regularPrice: string;
  phases: LiveBasePlan["offers"][number]["phases"];
  /** How each store redeems it. */
  howTo: string;
}

/** Pure: the live campaign offers among [basePlans] (ACTIVE, tagged promo + the campaign's code). */
export function campaignPromos(basePlans: AgentBasePlan[], nowMillis: number): AgentPromo[] {
  const code = `code-${RED_DECEMBER.code.toLowerCase()}`;
  const out: AgentPromo[] = [];
  for (const bp of basePlans) {
    if (bp.state !== "ACTIVE") continue;
    for (const o of bp.offers) {
      const tags = o.tags.map((t) => t.toLowerCase());
      if (o.state !== "ACTIVE" || !tags.includes("promo") || !tags.includes(code)) continue;
      const m = /^ends-(\d{4})(\d{2})(\d{2})$/.exec(tags.find((t) => t.startsWith("ends-")) ?? "");
      if (m && Date.parse(`${m[1]}-${m[2]}-${m[3]}T23:59:59+02:00`) < nowMillis) continue;
      out.push({
        name: RED_DECEMBER.name,
        code: RED_DECEMBER.code,
        link: RED_DECEMBER.link,
        ends: m ? `${m[1]}-${m[2]}-${m[3]}` : null,
        product: bp.product,
        period: bp.period,
        regularPrice: bp.prices.US !== "n/a" ? bp.prices.US : bp.prices.LB,
        phases: o.phases,
        howTo: "Android: in the app, Profile › ProHost Premium › Redeem code (Google Play checkout opens on the offer). " +
          "iPhone: App Store offer code (the link opens the App Store with the code filled in).",
      });
    }
  }
  return out;
}

export async function readAgentOffers(nowMillis = Date.now()): Promise<{ basePlans: AgentBasePlan[]; promos: AgentPromo[] }> {
  const [unlimited, single] = await Promise.all([readPlayCatalog(), readSinglePlanCatalog()]);
  const basePlans: AgentBasePlan[] = [
    ...unlimited.basePlans.map((bp) => ({ ...bp, product: "Unlimited listings" })),
    ...(single?.basePlans ?? []).map((bp) => ({ ...bp, product: "1 listing" })),
  ];
  return { basePlans, promos: campaignPromos(basePlans, nowMillis) };
}
