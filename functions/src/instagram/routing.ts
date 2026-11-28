import { IgConfig } from "./config";
import { verifySignature } from "./signature";
import { Channel } from "./types";

/** Meta's handshake carries no account id: the verify token tells which brand is being connected. */
export function brandForVerifyToken(configs: IgConfig[], token: string, platform: "instagram" | "whatsapp" = "instagram"): IgConfig | undefined {
  if (!token) return undefined;
  return configs.find((c) => (platform === "instagram" ? c.verifyToken : c.whatsapp.verifyToken) === token);
}

/** The account id each platform's webhook entries carry, and the secret that must have signed them. */
const ACCOUNT: Record<Channel, (c: IgConfig) => string> = {
  instagram: (c) => c.igUserId, whatsapp: (c) => c.whatsapp.phoneNumberId, linkedin: (c) => c.linkedin.organizationId,
};
const SECRET: Record<Channel, (c: IgConfig) => string> = {
  instagram: (c) => c.appSecret, whatsapp: (c) => c.whatsapp.appSecret, linkedin: (c) => c.linkedin.clientSecret,
};

export interface Routed<E> { config: IgConfig; entry: E }

/**
 * One webhook, many accounts. Each entry belongs to the brand that owns the account id it carries (Instagram user id, or
 * WhatsApp phone number id); the body must have been signed with THAT brand's app secret. Entries nobody owns, or whose
 * signature does not fit their brand, are dropped.
 */
export function routeEntries<E extends { id?: unknown }>(
  configs: IgConfig[], entries: E[], rawBody: Buffer | string | undefined, signature: string | undefined,
  platform: Channel = "instagram", accountOf: (e: E) => string = (e) => String(e?.id ?? ""),
  verify: (raw: Buffer | string | undefined, sig: string | undefined, secret: string) => boolean = verifySignature,
): { work: Array<Routed<E>>; unowned: string[]; badSignature: string[] } {
  const verified = new Map<string, boolean>();
  const work: Array<Routed<E>> = [];
  const unowned: string[] = [];
  const badSignature: string[] = [];
  for (const entry of entries) {
    const account = accountOf(entry);
    const config = configs.find((c) => !!account && ACCOUNT[platform](c) === account);
    if (!config) { unowned.push(account); continue; }
    if (!verified.has(config.brandId)) verified.set(config.brandId, verify(rawBody, signature, SECRET[platform](config)));
    if (verified.get(config.brandId)) work.push({ config, entry }); else badSignature.push(config.brandId);
  }
  return { work, unowned, badSignature };
}
