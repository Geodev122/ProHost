/**
 * What goes wrong in a server function, kept beside what the phones report (App health, `appHealth.ts`). [watched] wraps a function's handler:
 * an error that gets out of it is noted and thrown on as before. Imported by `lib/callable.ts` and `lib/triggers.ts`, so a new function is
 * covered without doing anything. Never throws, never waits long, writes at most [PER_MINUTE] a minute for one instance.
 */
import { randomBytes } from "crypto";
import { HttpsError } from "firebase-functions/v2/https";
import * as logger from "firebase-functions/logger";
import { getFirestore } from "firebase-admin/firestore";
import "../lib/admin";
import { cleanCode, cleanName } from "./healthRules";
import { addFailures } from "./healthStore";

const PER_MINUTE = 20;
let minute = 0, used = 0;

/** An answer meant for the person ("not found", "no permission") is the function doing its work; these codes are the server's own trouble. */
const OWN_FAULT = new Set(["internal", "unknown", "data-loss", "unavailable", "deadline-exceeded", "unimplemented"]);

/** The code to keep, or null when the error is an ordinary answer. Pure. */
export function serverCode(error: unknown): string | null {
  if (error instanceof HttpsError || (error as { httpErrorCode?: unknown })?.httpErrorCode) {
    const code = String((error as { code?: unknown }).code ?? "internal");
    return OWN_FAULT.has(code) ? cleanCode(code) : null;
  }
  const e = error as { code?: unknown; name?: unknown } | null;
  const code = cleanCode(typeof e?.code === "string" ? e.code : typeof e?.code === "number" ? `CODE_${e.code}` : e?.name);
  return code === "UNKNOWN" ? "ERROR" : code;
}

export const functionName = () => process.env.FUNCTION_TARGET ?? process.env.K_SERVICE ?? "unknown";

/** Keeps one failure of the server function (or of a step inside it, [step]). */
export async function noteServerFailure(code: string, step?: string): Promise<void> {
  try {
    const now = Date.now();
    if (Math.floor(now / 60_000) !== minute) { minute = Math.floor(now / 60_000); used = 0; }
    if (++used > PER_MINUTE) return;
    const batch = randomBytes(12).toString("hex");
    await Promise.race([
      addFailures(getFirestore(), { platform: "server", app: "server", build: "release", os: "", device: "", lang: "", install: "" }, [{
        id: `${batch}-0`, op: "server_call", code: cleanCode(code), detail: cleanName(step ?? functionName().replace(/-/g, "_")), screen: "", at: now, n: 1,
      }], now),
      new Promise((done) => setTimeout(done, 4_000).unref()),
    ]);
  } catch (e) {
    logger.warn("app_health_note_failed", { message: String(e).slice(0, 200) });
  }
}

/** [handler] with its errors noted; what it returns and throws stays the same. */
export function watched<A extends unknown[], R>(handler: (...args: A) => R): (...args: A) => R {
  return (...args: A): R => {
    const failed = (e: unknown) => { const code = serverCode(e); return code ? noteServerFailure(code) : Promise.resolve(); };
    let out: R;
    try { out = handler(...args); } catch (e) { void failed(e); throw e; }
    if (out && typeof (out as { then?: unknown }).then === "function") {
      return (out as unknown as Promise<unknown>).catch(async (e) => { await failed(e); throw e; }) as unknown as R;
    }
    return out;
  };
}

/** For an error that a function catches itself (a push that reached no device, a mail that couldn't be queued): [step] says where. */
export const noteCaught = (step: string, error: unknown): Promise<void> => noteServerFailure(serverCode(error) ?? cleanCode(String((error as { code?: unknown })?.code ?? "ERROR")), step);
