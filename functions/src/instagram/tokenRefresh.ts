import { getFirestore } from "firebase-admin/firestore";
import * as logger from "firebase-functions/logger";
import { onSchedule } from "firebase-functions/v2/scheduler";
import "../lib/admin";
import { IgConfig, clearConfigCache, loadAllConfigs } from "./config";
import { exchangeToken } from "./linkedin";
import { brandRef, brandSecretsRef, isLegacyBrand } from "./store";
import { refreshToken } from "./graph";
import { alertAdmin } from "./notify";
import { runAs } from "../lib/runtimeIdentity";
import { agentActive } from "./runtimeSwitch";

const DAY = 86_400_000;
export const daysLeft = (expiresAt: number, now = Date.now()): number => Math.max(0, Math.floor((expiresAt - now) / DAY));

/** Weekly: long-lived Instagram tokens live 60 days and may be refreshed once they are a day old. */
export const igTokenRefresh = onSchedule({ ...runAs("ig"), schedule: "0 6 * * 1", timeoutSeconds: 120 }, async () => {
  if (!(await agentActive())) return;
  for (const config of await loadAllConfigs(true)) {
    if (!config.accessToken) continue;
    try {
      const r = await refreshToken(config.accessToken);
      if (!r.token) throw new Error("no token in refresh response");
      const expiresAt = Date.now() + r.expiresInSec * 1000;
      if (isLegacyBrand(config.brandId)) {
        await getFirestore().collection("app_config").doc("instagram").set({ accessToken: r.token, tokenExpiresAt: expiresAt }, { merge: true });
      } else {
        await brandSecretsRef(config.brandId).set({ instagram: { accessToken: r.token } }, { merge: true });
        await brandRef(config.brandId).set({ platforms: { instagram: { tokenExpiresAt: expiresAt } } }, { merge: true });
      }
      clearConfigCache(config.brandId);
      logger.info(`igTokenRefresh: ${config.brandId} ok, ${Math.floor(r.expiresInSec / 86400)} days`);
    } catch (e) {
      logger.error("igTokenRefresh failed", { brand: config.brandId, message: (e as Error).message });
      const left = config.tokenExpiresAt ? daysLeft(config.tokenExpiresAt) : null;
      if (left === null || left < 14) await alertAdmin(config, "Instagram token refresh failed", `${(e as Error).message} (${left ?? "?"} days left). Generate a new token and paste it in the console's Secrets tab.`);
    }
  }
});

/**
 * Weekly, same run as Instagram: a LinkedIn token issued with a refresh token is renewed when it has under 14 days left; one without
 * (a pasted token-generator token, or an app LinkedIn gives no refresh tokens) only warns the owner, 14 and 3 days ahead.
 */
export async function refreshLinkedIn(config: IgConfig, now = Date.now(), f: typeof fetch = fetch): Promise<"renewed" | "warned" | "ok" | "none"> {
  const l = config.linkedin;
  if (!l.accessToken || !l.tokenExpiresAt) return "none";
  const left = daysLeft(l.tokenExpiresAt, now);
  if (left >= 14) return "ok";
  if (l.refreshToken && l.refreshExpiresAt > now && l.clientId && l.clientSecret) {
    const t = await exchangeToken({ grant_type: "refresh_token", refresh_token: l.refreshToken, client_id: l.clientId, client_secret: l.clientSecret }, now, f);
    await brandSecretsRef(config.brandId).set({ linkedin: { accessToken: t.accessToken, tokenExpiresAt: t.expiresAt, ...(t.refreshToken ? { refreshToken: t.refreshToken, refreshExpiresAt: t.refreshExpiresAt } : {}) } }, { merge: true });
    clearConfigCache(config.brandId);
    return "renewed";
  }
  await alertAdmin(config, "LinkedIn token ends soon", `The LinkedIn connection ends in ${left} days. Open the Control Room › Platforms › LinkedIn and press "Connect LinkedIn" again.`);
  return "warned";
}

export const liTokenCheck = onSchedule({ ...runAs("ig"), schedule: "10 6 * * 1,4", timeoutSeconds: 120 }, async () => {
  if (!(await agentActive())) return;
  for (const config of await loadAllConfigs(true)) {
    if (!config.linkedin.accessToken) continue;
    try {
      const r = await refreshLinkedIn(config);
      if (r !== "ok" && r !== "none") logger.info(`liTokenCheck: ${config.brandId} ${r}`);
    } catch (e) {
      logger.error("liTokenCheck failed", { brand: config.brandId, message: (e as Error).message });
      await alertAdmin(config, "LinkedIn token renewal failed", `${(e as Error).message}. Press "Connect LinkedIn" in the Control Room.`).catch(() => undefined);
    }
  }
});
