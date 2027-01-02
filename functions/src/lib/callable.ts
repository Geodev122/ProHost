import {
  onCall as v2OnCall,
  CallableFunction,
  CallableOptions,
  CallableRequest,
  CallableResponse,
} from "firebase-functions/v2/https";
import * as logger from "firebase-functions/logger";
import { watched } from "../health/serverFailures";

/**
 * Single switch for App Check on every callable. Leave false until the App Check
 * console shows (nearly) all Android traffic as verified — see the
 * `app_check_unverified` log below — then flip to true and redeploy. Enforcing
 * before Play Integrity is registered rejects every call from the app,
 * including sign-in; testers on App Distribution debug APKs are rejected too
 * unless their debug token is registered.
 */
export const ENFORCE_APP_CHECK = process.env.ENFORCE_APP_CHECK === "true";

type Handler<T, Return, Stream> = (request: CallableRequest<T>, response?: CallableResponse<Stream>) => Return;
type Result<Return> = Return extends Promise<unknown> ? Return : Promise<Return>;

function withAppCheckAudit<T, Return, Stream>(handler: Handler<T, Return, Stream>): Handler<T, Return, Stream> {
  return (request, response) => {
    const fn = process.env.FUNCTION_TARGET ?? process.env.K_SERVICE ?? "unknown";
    if (!request.app) {
      logger.warn("app_check_unverified", { fn, uid: request.auth?.uid ?? null });
    } else {
      // Counterpart of app_check_unverified, so Maintenance `appcheck` can compute the verified share per function.
      logger.info("app_check_verified", { fn });
    }
    return handler(request, response);
  };
}

/** Drop-in replacement for firebase-functions/v2/https `onCall` that applies the App Check policy and notes what goes wrong inside (App health). */
export function onCall<T = any, Return = any | Promise<any>, Stream = unknown>(
  opts: CallableOptions<T>,
  handler: Handler<T, Return, Stream>
): CallableFunction<T, Result<Return>, Stream>;
export function onCall<T = any, Return = any | Promise<any>, Stream = unknown>(
  handler: Handler<T, Return, Stream>
): CallableFunction<T, Result<Return>, Stream>;
export function onCall<T = any, Return = any | Promise<any>, Stream = unknown>(
  optsOrHandler: CallableOptions<T> | Handler<T, Return, Stream>,
  maybeHandler?: Handler<T, Return, Stream>
): CallableFunction<T, Result<Return>, Stream> {
  const opts: CallableOptions<T> = typeof optsOrHandler === "function" ? {} : optsOrHandler;
  const handler = (typeof optsOrHandler === "function" ? optsOrHandler : maybeHandler) as Handler<T, Return, Stream>;
  return v2OnCall<T, Return, Stream>(
    { enforceAppCheck: ENFORCE_APP_CHECK, ...opts },
    watched(withAppCheckAudit(handler)) as Handler<T, Return, Stream>
  );
}
