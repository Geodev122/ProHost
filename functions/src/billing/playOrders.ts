/**
 * Google Play Orders API (`orders.get`): the exact total, tax, currency, state and refunds of one order. It is in the
 * Android Publisher v3 discovery document but not in the googleapis typings we pin (v144), so it is called over REST with the
 * same runtime credentials as every other Play call (no key file). Needs "View financial data" in Play Console, which the
 * billing and admin runtime accounts have (docs/GCP_IAM.md).
 */
import { googleApis } from "../lib/googleApis";
import { PACKAGE_NAME } from "./billingHelpers";

export interface PlayMoney { currencyCode?: string | null; units?: string | null; nanos?: number | null }

export interface PlayOrder {
  orderId?: string;
  purchaseToken?: string;
  /** PENDING, PROCESSED, CANCELED, PENDING_REFUND, PARTIALLY_REFUNDED, REFUNDED. */
  state?: string;
  total?: PlayMoney;
  tax?: PlayMoney;
  /** What the store pays us for this order: after its fee, taxes and partial refunds, in the buyer's currency. */
  developerRevenueInBuyerCurrency?: PlayMoney;
  createTime?: string;
  lastEventTime?: string;
  lineItems?: Array<{
    productId?: string;
    total?: PlayMoney;
    subscriptionDetails?: { basePlanId?: string; offerId?: string; offerPhase?: string; servicePeriodStartTime?: string; servicePeriodEndTime?: string };
  }>;
  orderHistory?: {
    refundEvent?: { eventTime?: string; refundReason?: string; refundDetails?: { total?: PlayMoney; tax?: PlayMoney } };
    partialRefundEvents?: Array<{ state?: string; createTime?: string; processTime?: string; refundDetails?: { total?: PlayMoney; tax?: PlayMoney } }>;
  };
}

/** [m] in micros (1 USD = 1,000,000), or null when it has no currency. */
export function moneyMicros(m: PlayMoney | null | undefined): number | null {
  if (!m || !m.currencyCode) return null;
  const units = Number(m.units ?? 0);
  const nanos = Number(m.nanos ?? 0);
  if (!Number.isFinite(units) || !Number.isFinite(nanos)) return null;
  return units * 1_000_000 + Math.round(nanos / 1000);
}

const SCOPES = ["https://www.googleapis.com/auth/androidpublisher"];
let authClient: { request: <T>(o: { url: string }) => Promise<{ data: T }> } | null = null;

/** Reads one order. Throws on any API error (callers decide whether to retry). */
export async function getPlayOrder(orderId: string): Promise<PlayOrder> {
  if (!orderId) throw new Error("orderId required");
  if (!authClient) {
    const auth = new (googleApis().auth).GoogleAuth({ scopes: SCOPES });
    authClient = (await auth.getClient()) as unknown as typeof authClient;
  }
  const url = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(PACKAGE_NAME)}/orders/${encodeURIComponent(orderId)}`;
  return (await authClient!.request<PlayOrder>({ url })).data;
}
