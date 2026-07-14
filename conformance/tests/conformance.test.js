import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { request } from "node:http";
import { dirname, resolve } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { createApp } from "../../reference/server/src/app.js";
import { canonicalJson, sha256Tagged } from "../../reference/server/src/canonical.js";
import { createCore } from "../../reference/server/src/core.js";
import { createValidators } from "../../reference/server/src/schemas.js";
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

let server;
let baseUrl;

function call(method, path, body) {
  const url = new URL(path, baseUrl);
  const payload = body === undefined ? undefined : JSON.stringify(body);
  return new Promise((resolveCall, reject) => {
    const req = request(url, {
      method,
      headers: {
        "content-type": "application/chp+json;version=0.1",
        ...(payload ? { "content-length": Buffer.byteLength(payload) } : {})
      }
    }, (res) => {
      let data = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => { data += chunk; });
      res.on("end", () => resolveCall({ status: res.statusCode, body: data ? JSON.parse(data) : null }));
    });
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

before(async () => {
  server = createApp({ dataPath: null });
  await new Promise((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
  const address = server.address();
  baseUrl = `http://${address.address}:${address.port}`;
});

after(async () => {
  await new Promise((resolveClose) => server.close(resolveClose));
});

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

test("canonical JSON and tagged hash match their fixtures", () => {
  const canonicalFixture = JSON.parse(readFileSync(new URL("../fixtures/canonical-json.json", import.meta.url), "utf8"));
  const hashFixture = JSON.parse(readFileSync(new URL("../fixtures/canonical-hash.json", import.meta.url), "utf8"));

  assert.equal(canonicalJson(canonicalFixture.input), canonicalFixture.canonical);
  assert.equal(sha256Tagged(hashFixture.tag, hashFixture.input), hashFixture.expected_hash);
});

test("tampered fixture has an invalid payload hash", () => {
  const path = resolve(fixturesDir, "tampered-node.json");
  const fixture = JSON.parse(readFileSync(path, "utf8"));
  assert.equal(fixture.expected_result, "invalid");
  assert.notEqual(sha256Tagged("chp-payload-v0.1", fixture.node.payload), fixture.node.payload_hash);
});

test("valid signed node fixture has valid mock hashes and signature", () => {
  const path = resolve(fixturesDir, "valid-signed-node.json");
  const node = JSON.parse(readFileSync(path, "utf8"));
  const payloadHash = sha256Tagged("chp-payload-v0.1", node.payload);
  const nodeId = sha256Tagged("chp-node-v0.1", {
    context_id: node.context_id,
    parents: node.parents,
    operation: node.operation,
    payload_hash: node.payload_hash,
    created_by: node.created_by,
    created_at: node.created_at
  });

  assert.equal(node.payload_hash, payloadHash);
  assert.equal(node.node_id, nodeId);
  assert.equal(node.signature.value, `mock:${node.node_id}`);
  assert.equal(node.payload.package.heads[0], "pending");
});

test("reference smoke runner reports pass for the reference server", async () => {
  let verifiedFixtures = 0;
  const result = await runConformance({
    call,
    verifyHistory(fixture) {
      verifiedFixtures += 1;
      const store = {
        getContext(contextId) {
          return contextId === fixture.history.context_id ? fixture.history : null;
        },
        save() {}
      };
      return createCore(store, createValidators()).verifyContext(fixture.history.context_id);
    }
  });
  assert.equal(result.passed, true);
  assert.deepEqual(result.failed, []);
  assert.equal(verifiedFixtures, verificationFixtureNames.length);
  assert.deepEqual(
    result.checks.filter((check) => check.name.startsWith("error ")).map((check) => check.name),
    [
      "error invalid-request",
      "error invalid-schema",
      "error invalid-operation",
      "error unsupported-required-capability"
    ]
  );
  assert.ok(result.checks.length >= 6);
});
