import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createApp } from "../../server/src/app.js";
import { ChpClient } from "../src/client.js";

let server;
let client;

const minimalPackage = {
  context_id: "ctx_sdk_js_001",
  chp_version: "0.1",
  schema: "sales.renewal_handoff.v1",
  purpose: "renewal_risk_analysis",
  heads: ["pending"],
  claims: [],
  raw_refs: [
    {
      raw_ref_id: "raw_js_1",
      source_type: "ticket",
      source_uri: "ticket:JS-1",
      resolver: "mock",
      access_hint: {
        actions: ["read_excerpt"],
        purpose: "renewal_risk_analysis"
      }
    }
  ],
  policy: {
    subject: "subject:sdk-test",
    agent: "agent:sdk-js",
    actions: ["read_context", "append_node", "resolve_raw"],
    purpose: "renewal_risk_analysis",
    scope: {
      context_id: "ctx_sdk_js_001"
    }
  },
  provenance: {
    agent: "agent:sdk-js"
  },
  quality: {
    confidence: "medium",
    freshness: "2026-07-12T10:00:00Z",
    completeness: "partial"
  }
};

before(async () => {
  server = createApp({ dataPath: null });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  client = new ChpClient({ baseUrl: `http://${address.address}:${address.port}` });
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test("client creates, reads, appends, verifies, replays, and resolves raw refs", async () => {
  const created = await client.create(minimalPackage, { agent: "agent:sdk-js" });
  assert.equal(created.context_id, "ctx_sdk_js_001");

  const fetched = await client.get("ctx_sdk_js_001");
  assert.equal(fetched.context.context_id, "ctx_sdk_js_001");

  await client.append("ctx_sdk_js_001", {
    operation: "append_claims",
    payload: {
      claims: [
        {
          claim_id: "claim_js_1",
          type: "fact",
          text: "The reference client can append a CHP claim.",
          confidence: "high",
          status: "active",
          derived_from: [{ raw_ref_id: "raw_js_1" }],
          generated_by: { agent: "agent:sdk-js" },
          created_at: "2026-07-12T10:01:00Z"
        }
      ]
    },
    created_by: {
      agent: "agent:sdk-js"
    }
  });

  const verified = await client.verify("ctx_sdk_js_001");
  assert.equal(verified.valid, true);

  const allowed = await client.resolveRaw({
    context_id: "ctx_sdk_js_001",
    raw_ref_ids: ["raw_js_1"],
    requested_actions: ["read_excerpt"],
    purpose: "renewal_risk_analysis",
    requester: { agent: "agent:sdk-js", user: "subject:sdk-test" }
  });
  assert.equal(allowed.status, "allowed");

  await client.append("ctx_sdk_js_001", {
    operation: "revoke_raw_access",
    payload: {
      raw_ref_ids: ["raw_js_1"],
      reason: "source_access_revoked",
      revoked_by: { service: "service:policy" }
    },
    created_by: {
      service: "service:policy"
    }
  });

  const replayed = await client.replay("ctx_sdk_js_001");
  assert.equal(replayed.context.claims[0].status, "source_revoked");
});
