import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { ENDED_CLAIMS, RETIRED_CLAIMS } from "./offerClaims";

// Compiled tests run from functions/lib/billing; the sources run from functions/src/billing.
const root = path.resolve(__dirname, "../../..");
const read = (f: string) => readFileSync(path.join(root, f), "utf8");

const PAGES: Array<[string, "en" | "ar"]> = [
  ["public/index.html", "en"],
  ["public/list-your-space.html", "en"],
  ["public/ar.html", "ar"],
  ["public/admin.html", "en"], // the campaign email template
];

for (const [file] of PAGES) {
  test(`${file} no longer states Red December (ended 31 Dec 2026)`, () => {
    const text = read(file);
    for (const phrase of ENDED_CLAIMS) assert.doesNotMatch(text, phrase, `${file} still matches ${phrase}`);
  });
}

test("the page generators no longer state Red December, and its links go to the smart store link", () => {
  for (const f of ["scripts/website/seo-pages.js", "scripts/website/build-seo-pages.js"]) {
    const text = read(f).replace(/^\/\/.*$/gm, "");
    for (const phrase of ENDED_CLAIMS) assert.doesNotMatch(text, phrase, `${f} still matches ${phrase}`);
  }
  assert.match(read("public/_redirects"), /^\/reddecember \/get\?\S+ 302$/m);
  assert.match(read("public/_redirects"), /^\/rd \/get\?\S+ 302$/m);
  assert.doesNotMatch(read("public/_redirects"), /reddecember\.html/);
});

test("no page, template, marketing script or voiceover still states a retired offer", () => {
  const files = [
    ...PAGES.map(([f]) => f),
    "marketing/README.md",
    "scripts/marketing/voiceover_en.json",
    "scripts/website/seo-pages.js",
    "scripts/website/build-seo-pages.js",
  ];
  for (const f of files) {
    const text = read(f);
    for (const retired of RETIRED_CLAIMS) assert.doesNotMatch(text, retired, `${f} still matches retired claim ${retired}`);
  }
});
