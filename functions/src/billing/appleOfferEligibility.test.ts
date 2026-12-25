import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, verify } from "crypto";
import { isAppleTransactionId, signIntroEligibility } from "./appleOfferEligibility";

test("the eligibility Apple checks: signed ES256 with the claims StoreKit asks for", () => {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const key = { keyId: "TESTKEY123", issuerId: "11111111-2222-3333-4444-555555555555", privateKey: privateKey.export({ type: "pkcs8", format: "pem" }).toString() };
  for (const allow of [true, false]) {
    const jws = signIntroEligibility(key, "prohost.single.monthly", allow, "700000000000001");
    const [h, p, s] = jws.split(".");
    const head = JSON.parse(Buffer.from(h, "base64url").toString());
    const body = JSON.parse(Buffer.from(p, "base64url").toString());
    assert.deepEqual([head.alg, head.kid], ["ES256", "TESTKEY123"]);
    assert.equal(body.aud, "introductory-offer-eligibility");
    assert.equal(body.bid, "app.geonajjar.prohost");
    assert.equal(body.productId, "prohost.single.monthly");
    assert.equal(body.allowIntroductoryOffer, allow);
    assert.equal(body.transactionId, "700000000000001");
    assert.ok(verify("sha256", Buffer.from(`${h}.${p}`), { key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(s, "base64url")));
  }
});

test("only an App Store transaction id is signed", () => {
  assert.equal(isAppleTransactionId("700000000000001"), true);
  for (const v of ["", "abc", "1", 700000000000001, null]) assert.equal(isAppleTransactionId(v), false);
});
