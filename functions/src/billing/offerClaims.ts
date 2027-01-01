/**
 * The one promotion ProHost runs, and what the website, the campaign email template and the marketing media say about
 * it. Owner, 1 Dec 2026: "Red December" is the only promo — every other offer (the monthly free month, 50 % off the
 * first year, PROHOST2026) is switched off in both stores (Maintenance `reddecember`, `ios-inspect` section `promos`).
 *
 * The stores are the only source of the real offer: `lintOffers` / `lintCampaign` (Maintenance `playcatalog`) warn when
 * Google Play stops matching this object, the App Store readiness report checks the offer code, and
 * `offerClaims.test.ts` fails CI when a page stops stating the campaign or still states a retired claim.
 * Change the offer in the stores, then this file, then the pages — never only one of them.
 *
 * Ended 31 Dec 2026 (L7): the Play offer and the App Store code are off (Maintenance `reddecember end`, asc_prepare
 * `offercode`), /reddecember and /rd send people to /get, and no page states it any more (ENDED_CLAIMS). The object stays
 * so the old app versions' card, the lints and the agent keep recognising (and skipping) the ended offer.
 */
export const RED_DECEMBER = {
  name: "Red December",
  /** The code people type or tap (in-app on Android, App Store offer code on iPhone). */
  code: "REDDECEMBER",
  /** The 1-listing plan, yearly: the first [freeMonths] months are free, then it renews at the yearly price. */
  freeMonths: 12,
  playProductId: "package_single_mrr",
  playBasePlanId: "single-yearly",
  playOfferId: "red-december",
  appleProductId: "prohost.single.yearly",
  appleAppId: "6831983164",
  /** Last day (Beirut) people can join with the code; the Play offer carries it as the `ends-` tag. */
  ends: "20261231",
  /** The one link for every device (website page that sends phones to the right store). */
  link: "https://pro-host.tech/reddecember",
} as const;

/** The Play offer tags of the campaign offer (the app's PlayPromo reads them). */
export const RED_DECEMBER_TAGS = ["promo", `code-${RED_DECEMBER.code.toLowerCase()}`, `ends-${RED_DECEMBER.ends}`] as const;

/** App Store redemption page with the code filled in (Apple's documented offer-code URL). */
export const APPLE_REDEEM_URL =
  `https://apps.apple.com/redeem?ctx=offercodes&id=${RED_DECEMBER.appleAppId}&code=${RED_DECEMBER.code}`;

/** After 31 Dec 2026 no website page, generator or the admin email template may still state Red December or link to it. */
export const ENDED_CLAIMS: RegExp[] = [/Red\s*December/i, /REDDECEMBER/i, /\/rd\b(?!\w)/, /(?:first|1) year (?:of [^.<]{0,60})?free/i, /سنة (?:أولى )?(?:[^.<]{0,40} )?مجان/];

/** Claims that were true once and are not any more (`&nbsp;` and plain spaces both caught). */
const S = "(?:\\s|&nbsp;|\\u00a0)+";
export const RETIRED_CLAIMS: RegExp[] = [
  new RegExp(`50%${S}off${S}(?:their${S}|your${S}|the${S})?first${S}(?:premium${S})?(?:subscription|month|year)`, "i"),
  /half[- ]price/i,
  /first (?:premium )?subscription is half/i,
  /خصم 50% على أول اشتراك/,
  /خصم 50% على السنة الأولى/,
  // 4 months free was the monthly offer until Oct 2026, then 1 month until 1 Dec 2026.
  /\b4 months free/i,
  /four months (?:of Premium )?(?:are )?free/i,
  /4 أشهر مجانًا/,
  new RegExp(`(?:first|1)${S}month${S}(?:of${S}(?:ProHost${S})?Premium${S})?(?:is${S})?free`, "i"),
  /شهر (?:من Premium )?(?:الأول )?مجانًا/,
  /PROHOST2026/i,
];
