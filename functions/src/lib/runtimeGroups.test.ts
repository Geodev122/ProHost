import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as exported from "../index";

// Every deployed function runs as its group's account and carries the group label (runAs). Found 3 Dec 2026: 17 callables
// had no options, so they ran as the default compute account and were missing from the cost grouping.
type Endpoint = { serviceAccountEmail?: string; labels?: Record<string, string> };

const map = new Map(
  readFileSync(join(__dirname, "../../../scripts/gcp-remediation/services.map"), "utf8")
    .split("\n").map((l) => l.trim().split(/\s+/)).filter((p) => p.length === 2) as [string, string][]
);

const endpoints = Object.entries(exported)
  .filter(([name]) => name !== "onAuthUserDeleted") // 1st-gen auth trigger: no group option (and its endpoint needs a project)
  .map(([name, fn]) => [name, (fn as unknown as { __endpoint?: Endpoint }).__endpoint] as const)
  .filter((e): e is readonly [string, Endpoint] => !!e[1]);

test("every v2 function has a group account and label", () => {
  assert.ok(endpoints.length > 50, `only ${endpoints.length} endpoints found`);
  const missing = endpoints.filter(([, ep]) => !/^run-[a-z]+@prohost-f766f\.iam\.gserviceaccount\.com$/.test(ep.serviceAccountEmail ?? ""));
  assert.deepEqual(missing.map(([n]) => n), []);
  const unlabelled = endpoints.filter(([, ep]) => ep.serviceAccountEmail?.slice(4).split("@")[0] !== ep.labels?.group);
  assert.deepEqual(unlabelled.map(([n]) => n), []);
});

test("every function's group matches scripts/gcp-remediation/services.map", () => {
  const drift = endpoints
    .map(([name, ep]) => [name, ep.labels?.group, map.get(name.toLowerCase())] as const)
    .filter(([, group, mapped]) => mapped !== group);
  assert.deepEqual(drift.map(([n, g, m]) => `${n}: code ${g}, map ${m ?? "missing"}`), []);
});
