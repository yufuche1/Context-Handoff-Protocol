import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { request } from "node:http";
import { after, before, test } from "node:test";
import { createApp } from "../src/app.js";
import { canonicalJson, sha256Tagged } from "../src/canonical.js";
import { createCore } from "../src/core.js";
import { createValidators } from "../src/schemas.js";
import { runConformance } from "../../../conformance/tests/runner.js";

let server;
let baseUrl;

function call(method, path, body) {
  const url = new URL(path, baseUrl);
  const payload = body === undefined ? undefined : JSON.stringify(body);

  return new Promise((resolve, reject) => {
    const req = request(url, {
      method,
      headers: {
        "content-type": "application/chp+json;version=1.0",
        ...(payload ? { "content-length": Buffer.byteLength(payload) } : {})
      }
    }, (res) => {
      let data = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => { data += chunk; });
      res.on("end", () => resolve({ status: res.statusCode, body: data ? JSON.parse(data) : null }));
    });
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

before(async () => {
  server = createApp({ dataPath: null });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  baseUrl = `http://${address.address}:${address.port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test("canonical JSON and tagged hash match conformance fixtures", () => {
  const canonicalFixture = JSON.parse(readFileSync(new URL("../../../conformance/fixtures/canonical-json.json", import.meta.url), "utf8"));
  const hashFixture = JSON.parse(readFileSync(new URL("../../../conformance/fixtures/canonical-hash.json", import.meta.url), "utf8"));

  assert.equal(canonicalJson(canonicalFixture.input), canonicalFixture.canonical);
  assert.equal(sha256Tagged(hashFixture.tag, hashFixture.input), hashFixture.expected_hash);
});

test("canonical JSON rejects JavaScript-only values", () => {
  assert.throws(() => canonicalJson({ a: undefined }), TypeError);
  assert.throws(() => canonicalJson(Number.NaN), TypeError);
  assert.throws(() => canonicalJson(Infinity), TypeError);
});

test("reference server passes the adapter-driven conformance runner", async () => {
  let verifiedFixtures = 0;
  const result = await runConformance({
    call,
    profiles: ["rawref"],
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
  assert.equal(verifiedFixtures, 5);
});
