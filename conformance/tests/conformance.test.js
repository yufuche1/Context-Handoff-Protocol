import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { runConformance } from "./runner.js";

const fixtureNames = [
  "valid-minimal-package.json",
  "valid-signed-node.json",
  "tampered-node.json",
  "unknown-non-critical-extension.json",
  "unknown-critical-extension.json",
  "allowed-rawref.json",
  "denied-rawref-purpose.json",
  "denied-rawref-action.json",
  "denied-rawref-audience.json",
  "expired-rawref.json",
  "revoked-rawref.json",
  "branch.json",
  "merge.json",
  "replay-expected-output.json"
];
const verificationFixtureNames = [
  "verification/hash-mismatch.json",
  "verification/signature-mismatch.json",
  "verification/untrusted-issuer.json",
  "verification/unknown-required-capability.json",
  "verification/unknown-mutation-target.json"
];
const errorFixtureNames = [
  "errors/invalid-request.json",
  "errors/invalid-schema.json",
  "errors/invalid-operation.json",
  "errors/unsupported-required-capability.json"
];

const fixturesDir = resolve(dirname(fileURLToPath(import.meta.url)), "../fixtures");

test("fixture manifest is present and parseable", () => {
  for (const name of [...fixtureNames, ...verificationFixtureNames, ...errorFixtureNames]) {
    const path = resolve(fixturesDir, name);
    assert.equal(existsSync(path), true, `${name} should exist`);
    assert.doesNotThrow(() => JSON.parse(readFileSync(path, "utf8")), `${name} should be JSON`);
  }
});

test("core conformance manifest lists required categories", () => {
  const manifest = JSON.parse(readFileSync(new URL("../fixtures/manifest.json", import.meta.url), "utf8"));
  assert.deepEqual(manifest.categories, ["schema", "history", "verification", "rawref", "replay", "extension", "errors"]);
});

test("canonical fixtures publish expected vectors", () => {
  const canonicalFixture = JSON.parse(readFileSync(new URL("../fixtures/canonical-json.json", import.meta.url), "utf8"));
  const hashFixture = JSON.parse(readFileSync(new URL("../fixtures/canonical-hash.json", import.meta.url), "utf8"));

  assert.equal(typeof canonicalFixture.canonical, "string");
  assert.equal(hashFixture.tag, "chp-payload-v0.1");
  assert.match(hashFixture.expected_hash, /^sha256:[0-9a-f]{64}$/);
});

test("verification fixtures declare expected failures", () => {
  const path = resolve(fixturesDir, "tampered-node.json");
  const fixture = JSON.parse(readFileSync(path, "utf8"));
  assert.equal(fixture.expected_result, "invalid");
});

test("runner reports adapter failures without reference internals", async () => {
  const result = await runConformance({
    async call(method, path) {
      if (method === "GET" && path === "/health") return { status: 200, body: { data: { status: "ok" } } };
      return { status: 500, body: { error: { code: "adapter.not_implemented" } } };
    },
    verifyHistory() {
      return { valid: false, checks: {} };
    }
  });

  assert.equal(result.passed, false);
  assert.ok(result.failed.includes("create context"));
});
