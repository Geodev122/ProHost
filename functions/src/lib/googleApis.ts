import type { GoogleApis } from "googleapis";

let cached: GoogleApis | null = null;

/**
 * The `googleapis` package takes about 450 ms to load (measured 3 Dec 2026, most of the index load). Every function in this
 * codebase loads `index.js` on a cold start, so a top-level import made all ~100 functions pay it. Load it on first use
 * instead: only the functions that call a Google REST API (Play, Sheets, Drive, Pub/Sub, ID tokens) pay, once per instance.
 * Same `google` object as `import { google } from "googleapis"`; type-only imports stay as they are.
 */
export function googleApis(): GoogleApis {
  if (!cached) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cached = (require("googleapis") as typeof import("googleapis")).google;
  }
  return cached;
}
