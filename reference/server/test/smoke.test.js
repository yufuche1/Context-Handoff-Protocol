import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { request } from "node:http";
import { createApp } from "../src/app.js";
import { canonicalJson, sha256Tagged } from "../src/canonical.js";
import { createCore } from "../src/core.js";
import { createValidators } from "../src/schemas.js";

let server;
let baseUrl;

function call(method, path, body) {
  const url = new URL(path, baseUrl);
  const payload = body === undefined ? undefined : JSON.stringify(body);

  return new Promise((resolve, reject) => {
    const req = request(
      url,
      {
        method,
        headers: {
          "content-type": "application/chp+json;version=1.0",
          ...(payload ? { "content-length": Buffer.byteLength(payload) } : {})
        }
      },
      (res) => {
        let data = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => {
          data += chunk;
        });
        res.on("end", () => {
          resolve({
            status: res.statusCode,
            body: data ? JSON.parse(data) : null
          });
        });
      }
    );

    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function callRaw(method, path, payload) {
  const url = new URL(path, baseUrl);

  return new Promise((resolve, reject) => {
    const req = request(
      url,
      {
        method,
        headers: {
          "content-type": "application/chp+json;version=1.0",
          ...(payload ? { "content-length": Buffer.byteLength(payload) } : {})
        }
      },
      (res) => {
        let data = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => {
          data += chunk;
        });
        res.on("end", () => {
          resolve({
            status: res.statusCode,
            body: data ? JSON.parse(data) : null
          });
        });
      }
    );

    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function packageFor(contextId, overrides = {}) {
  return {
    context_id: contextId,
    chp_version: "0.1",
    schema: "sales.renewal_handoff.v1",
    purpose: "renewal_risk_analysis",
    heads: ["pending"],
    claims: [],
    raw_refs: [
      {
        raw_ref_id: "raw_ticket_1",
        source_type: "ticket",
        source_uri: "ticket:T-1",
        resolver: "mock",
        access_hint: {
          actions: ["read_excerpt"],
          purpose: "renewal_risk_analysis"
        }
      }
    ],
    policy: {
      subject: "subject:acct_team_scoped",
      agent: "agent:renewal-risk-agent",
      actions: ["read_context", "append_node", "resolve_raw"],
      purpose: "renewal_risk_analysis",
      scope: {
        context_id: contextId
      }
    },
    provenance: {
      agent: "agent:crm-context-compiler"
    },
    quality: {
      confidence: "medium",
      freshness: "2026-07-12T10:00:00Z",
      completeness: "partial"
    },
    ...overrides
  };
}

function signedNode({ contextId, parents, operation, payload, createdBy, createdAt }) {
  const payloadHash = sha256Tagged("chp-payload-v0.1", payload);
  const core = {
    context_id: contextId,
    parents,
    operation,
    payload_hash: payloadHash,
    created_by: createdBy,
    created_at: createdAt
  };
  const nodeId = sha256Tagged("chp-node-v0.1", core);

  return {
    node_id: nodeId,
    context_id: contextId,
    parents,
    operation,
    payload,
    payload_hash: payloadHash,
    created_by: createdBy,
    created_at: createdAt,
    signature: {
      type: "jws",
      value: `mock:${nodeId}`,
      issuer: "issuer:chp-reference-server",
      kid: "reference-key-1",
      alg: "EdDSA"
    }
  };
}

test("canonical JSON and tagged hash match conformance fixtures", () => {
  const canonicalFixture = JSON.parse(readFileSync(new URL("../../../conformance/fixtures/canonical-json.json", import.meta.url), "utf8"));
  const hashFixture = JSON.parse(readFileSync(new URL("../../../conformance/fixtures/canonical-hash.json", import.meta.url), "utf8"));

  assert.equal(canonicalJson(canonicalFixture.input), canonicalFixture.canonical);
  assert.equal(sha256Tagged(hashFixture.tag, hashFixture.input), hashFixture.expected_hash);
});

class MemoryStore {
  constructor(contextId, record) {
    this.contextId = contextId;
    this.record = record;
  }

  getContext(contextId) {
    return contextId === this.contextId ? this.record : null;
  }

  save() {}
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

async function createContext(contextId, overrides = {}) {
  return call("POST", "/contexts", {
    data: {
      package: packageFor(contextId, overrides),
      created_by: {
        agent: "agent:crm-context-compiler"
      }
    }
  });
}

test("reference server creates, appends, verifies, revokes, and replays a context", async () => {
  const health = await call("GET", "/health");
  assert.equal(health.status, 200);
  assert.equal(health.body.data.status, "ok");

  const created = await call("POST", "/contexts", {
    data: {
      package: {
        context_id: "ctx_smoke_001",
        chp_version: "0.1",
        schema: "sales.renewal_handoff.v1",
        purpose: "renewal_risk_analysis",
        heads: ["pending"],
        claims: [],
        raw_refs: [
          {
            raw_ref_id: "raw_ticket_1",
            source_type: "ticket",
            source_uri: "ticket:T-1",
            resolver: "mock",
            access_hint: {
              actions: ["read_excerpt"],
              purpose: "renewal_risk_analysis"
            }
          }
        ],
        policy: {
          subject: "subject:acct_team_scoped",
          agent: "agent:renewal-risk-agent",
          actions: ["read_context", "append_node", "resolve_raw"],
          purpose: "renewal_risk_analysis",
          scope: {
            context_id: "ctx_smoke_001"
          }
        },
        provenance: {
          agent: "agent:crm-context-compiler"
        },
        quality: {
          confidence: "medium",
          freshness: "2026-07-12T10:00:00Z",
          completeness: "partial"
        }
      },
      created_by: {
        agent: "agent:crm-context-compiler"
      }
    }
  });

  assert.equal(created.status, 201);
  assert.equal(created.body.data.context_id, "ctx_smoke_001");
  assert.equal(created.body.data.head, created.body.data.node.node_id);
  assert.equal(created.body.data.node.payload.package.heads[0], "pending");

  const appended = await call("POST", "/contexts/ctx_smoke_001/nodes", {
    data: {
      operation: "append_claims",
      payload: {
        claims: [
          {
            claim_id: "claim_1",
            type: "fact",
            text: "The customer reported a performance issue.",
            confidence: "high",
            status: "active",
            derived_from: [{ raw_ref_id: "raw_ticket_1" }],
            generated_by: { agent: "agent:crm-context-compiler" },
            created_at: "2026-07-12T10:01:00Z"
          }
        ]
      },
      created_by: {
        agent: "agent:crm-context-compiler"
      }
    }
  });

  assert.equal(appended.status, 201);

  const verified = await call("POST", "/verify", {
    data: {
      context_id: "ctx_smoke_001"
    }
  });

  assert.equal(verified.status, 200);
  assert.equal(verified.body.data.valid, true);

  const revoked = await call("POST", "/contexts/ctx_smoke_001/nodes", {
    data: {
      operation: "revoke_raw_access",
      payload: {
        raw_ref_ids: ["raw_ticket_1"],
        reason: "source_access_revoked",
        revoked_by: { service: "service:policy" }
      },
      created_by: {
        service: "service:policy"
      }
    }
  });

  assert.equal(revoked.status, 201);

  const resolved = await call("POST", "/raw/resolve", {
    data: {
      context_id: "ctx_smoke_001",
      raw_ref_ids: ["raw_ticket_1"],
      requested_actions: ["read_excerpt"],
      purpose: "renewal_risk_analysis",
      requester: {
        agent: "agent:renewal-risk-agent",
        user: "subject:acct_team_scoped"
      }
    }
  });

  assert.equal(resolved.status, 200);
  assert.equal(resolved.body.data.status, "revoked");

  const replayed = await call("POST", "/contexts/ctx_smoke_001/replay", {
    data: {}
  });

  assert.equal(replayed.status, 200);
  assert.equal(replayed.body.data.context.claims[0].status, "source_revoked");
});

test("reference server denies raw resolution unless raw ref, requester, action, and purpose match", async () => {
  const contextId = "ctx_raw_policy_001";
  const created = await createContext(contextId);
  assert.equal(created.status, 201);

  const empty = await call("POST", "/raw/resolve", {
    data: {
      context_id: contextId,
      raw_ref_ids: [],
      requested_actions: ["read_excerpt"],
      purpose: "renewal_risk_analysis",
      requester: { agent: "agent:renewal-risk-agent", user: "subject:acct_team_scoped" }
    }
  });
  assert.equal(empty.status, 200);
  assert.equal(empty.body.data.status, "denied");
  assert.equal(empty.body.data.reason, "unknown_raw_ref");

  const unknown = await call("POST", "/raw/resolve", {
    data: {
      context_id: contextId,
      raw_ref_ids: ["raw_missing"],
      requested_actions: ["read_excerpt"],
      purpose: "renewal_risk_analysis",
      requester: { agent: "agent:renewal-risk-agent", user: "subject:acct_team_scoped" }
    }
  });
  assert.equal(unknown.status, 200);
  assert.equal(unknown.body.data.status, "denied");
  assert.equal(unknown.body.data.reason, "unknown_raw_ref");

  const missingActions = await call("POST", "/raw/resolve", {
    data: {
      context_id: contextId,
      raw_ref_ids: ["raw_ticket_1"],
      requested_actions: [],
      purpose: "renewal_risk_analysis",
      requester: { agent: "agent:renewal-risk-agent", user: "subject:acct_team_scoped" }
    }
  });
  assert.equal(missingActions.body.data.status, "denied");
  assert.equal(missingActions.body.data.reason, "action_not_allowed");

  const wrongAction = await call("POST", "/raw/resolve", {
    data: {
      context_id: contextId,
      raw_ref_ids: ["raw_ticket_1"],
      requested_actions: ["read_full"],
      purpose: "renewal_risk_analysis",
      requester: { agent: "agent:renewal-risk-agent", user: "subject:acct_team_scoped" }
    }
  });
  assert.equal(wrongAction.body.data.status, "denied");
  assert.equal(wrongAction.body.data.reason, "action_not_allowed");

  const wrongPurpose = await call("POST", "/raw/resolve", {
    data: {
      context_id: contextId,
      raw_ref_ids: ["raw_ticket_1"],
      requested_actions: ["read_excerpt"],
      purpose: "unrelated_analysis",
      requester: { agent: "agent:renewal-risk-agent", user: "subject:acct_team_scoped" }
    }
  });
  assert.equal(wrongPurpose.body.data.status, "denied");
  assert.equal(wrongPurpose.body.data.reason, "purpose_not_allowed");

  const wrongAgent = await call("POST", "/raw/resolve", {
    data: {
      context_id: contextId,
      raw_ref_ids: ["raw_ticket_1"],
      requested_actions: ["read_excerpt"],
      purpose: "renewal_risk_analysis",
      requester: { agent: "agent:other" }
    }
  });
  assert.equal(wrongAgent.body.data.status, "denied");
  assert.equal(wrongAgent.body.data.reason, "agent_not_allowed");

  const wrongSubject = await call("POST", "/raw/resolve", {
    data: {
      context_id: contextId,
      raw_ref_ids: ["raw_ticket_1"],
      requested_actions: ["read_excerpt"],
      purpose: "renewal_risk_analysis",
      requester: { agent: "agent:renewal-risk-agent", user: "subject:other" }
    }
  });
  assert.equal(wrongSubject.body.data.status, "denied");
  assert.equal(wrongSubject.body.data.reason, "subject_not_allowed");

  const audienceContextId = "ctx_raw_audience_001";
  const audienceContext = await createContext(audienceContextId, {
    raw_refs: [
      {
        raw_ref_id: "raw_ticket_1",
        source_type: "ticket",
        source_uri: "ticket:T-1",
        resolver: "mock",
        access_hint: {
          actions: ["read_excerpt"],
          purpose: "renewal_risk_analysis",
          audience: "agent:other"
        }
      }
    ],
    policy: {
      subject: "subject:acct_team_scoped",
      agent: "agent:renewal-risk-agent",
      actions: ["read_context", "append_node", "resolve_raw"],
      purpose: "renewal_risk_analysis",
      scope: { context_id: audienceContextId }
    }
  });
  assert.equal(audienceContext.status, 201);

  const wrongAudience = await call("POST", "/raw/resolve", {
    data: {
      context_id: audienceContextId,
      raw_ref_ids: ["raw_ticket_1"],
      requested_actions: ["read_excerpt"],
      purpose: "renewal_risk_analysis",
      requester: { agent: "agent:renewal-risk-agent", user: "subject:acct_team_scoped" }
    }
  });
  assert.equal(wrongAudience.body.data.status, "denied");
  assert.equal(wrongAudience.body.data.reason, "audience_not_allowed");
});

test("reference server expires raw resolution from package policy and access hints", async () => {
  const contextId = "ctx_raw_expired_001";
  const created = await createContext(contextId, {
    policy: {
      subject: "subject:acct_team_scoped",
      agent: "agent:renewal-risk-agent",
      actions: ["read_context", "append_node", "resolve_raw"],
      purpose: "renewal_risk_analysis",
      expires_at: "2000-01-01T00:00:00Z",
      scope: { context_id: contextId }
    }
  });
  assert.equal(created.status, 201);

  const policyExpired = await call("POST", "/raw/resolve", {
    data: {
      context_id: contextId,
      raw_ref_ids: ["raw_ticket_1"],
      requested_actions: ["read_excerpt"],
      purpose: "renewal_risk_analysis",
      requester: { agent: "agent:renewal-risk-agent", user: "subject:acct_team_scoped" }
    }
  });
  assert.equal(policyExpired.body.data.status, "expired");

  const rawExpiredContextId = "ctx_raw_hint_expired_001";
  const rawExpired = await createContext(rawExpiredContextId, {
    raw_refs: [
      {
        raw_ref_id: "raw_ticket_1",
        source_type: "ticket",
        source_uri: "ticket:T-1",
        resolver: "mock",
        access_hint: {
          actions: ["read_excerpt"],
          purpose: "renewal_risk_analysis",
          expires_at: "2000-01-01T00:00:00Z"
        }
      }
    ],
    policy: {
      subject: "subject:acct_team_scoped",
      agent: "agent:renewal-risk-agent",
      actions: ["read_context", "append_node", "resolve_raw"],
      purpose: "renewal_risk_analysis",
      scope: { context_id: rawExpiredContextId }
    }
  });
  assert.equal(rawExpired.status, 201);

  const rawHintExpired = await call("POST", "/raw/resolve", {
    data: {
      context_id: rawExpiredContextId,
      raw_ref_ids: ["raw_ticket_1"],
      requested_actions: ["read_excerpt"],
      purpose: "renewal_risk_analysis",
      requester: { agent: "agent:renewal-risk-agent", user: "subject:acct_team_scoped" }
    }
  });
  assert.equal(rawHintExpired.body.data.status, "expired");
});

test("reference server rejects unknown required capabilities", async () => {
  const response = await createContext("ctx_unknown_requires_001", {
    requires: ["x-acme-regulated-claim-review.v1"]
  });

  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, "chp.unsupported_required_capability");
});

test("reference server rejects genesis active claims that cite unknown raw refs", async () => {
  const response = await createContext("ctx_bad_genesis_evidence_001", {
    claims: [
      {
        claim_id: "claim_bad_genesis_evidence_001",
        type: "fact",
        text: "The customer reported a performance issue.",
        confidence: "high",
        status: "active",
        derived_from: [{ raw_ref_id: "raw_missing" }],
        generated_by: { agent: "agent:crm-context-compiler" },
        created_at: "2026-07-12T10:01:00Z"
      }
    ]
  });

  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, "chp.invalid_schema");
});

test("reference verifier rejects semantically invalid stored histories", () => {
  const contextId = "ctx_verify_semantic_001";
  const createdBy = { agent: "agent:crm-context-compiler" };
  const genesis = signedNode({
    contextId,
    parents: [],
    operation: "create_context",
    payload: { package: packageFor(contextId) },
    createdBy,
    createdAt: "2026-07-12T10:00:00Z"
  });
  const badAppend = signedNode({
    contextId,
    parents: [genesis.node_id],
    operation: "append_claims",
    payload: { claims: "not-an-array" },
    createdBy,
    createdAt: "2026-07-12T10:01:00Z"
  });
  const core = createCore(new MemoryStore(contextId, { nodes: [genesis, badAppend] }), createValidators());

  const result = core.verifyContext(contextId);

  assert.equal(result.valid, false);
  assert.equal(result.checks.schema_valid, false);
});

test("reference verifier rejects stored mutations with unknown target ids", () => {
  const contextId = "ctx_verify_mutation_target_001";
  const createdBy = { agent: "agent:crm-context-compiler" };
  const genesis = signedNode({
    contextId,
    parents: [],
    operation: "create_context",
    payload: { package: packageFor(contextId) },
    createdBy,
    createdAt: "2026-07-12T10:00:00Z"
  });
  const badRevoke = signedNode({
    contextId,
    parents: [genesis.node_id],
    operation: "revoke_raw_access",
    payload: {
      raw_ref_ids: ["raw_missing"],
      reason: "source_access_revoked",
      revoked_by: { service: "service:policy" }
    },
    createdBy,
    createdAt: "2026-07-12T10:01:00Z"
  });
  const core = createCore(new MemoryStore(contextId, { nodes: [genesis, badRevoke] }), createValidators());

  const result = core.verifyContext(contextId);

  assert.equal(result.valid, false);
  assert.equal(result.checks.schema_valid, false);
});

test("reference server rejects malformed operation payloads before storing them", async () => {
  const contextId = "ctx_bad_append_001";
  const created = await createContext(contextId);
  assert.equal(created.status, 201);

  for (const operation of [
    "create_context",
    "append_claims",
    "add_raw_ref",
    "update_quality",
    "request_consent",
    "grant_consent",
    "deny_consent",
    "revoke_raw_access",
    "revoke_context_access",
    "supersede_claim",
    "invalidate_claim",
    "merge_context",
    "tombstone_context"
  ]) {
    const response = await call("POST", `/contexts/${contextId}/nodes`, {
      data: {
        operation,
        payload: {},
        created_by: { agent: "agent:crm-context-compiler" }
      }
    });

    assert.equal(response.status, 400, operation);
    assert.equal(response.body.error.code, "chp.invalid_schema", operation);
  }

  const fetched = await call("GET", `/contexts/${contextId}`);
  assert.equal(fetched.status, 200);
  assert.deepEqual(fetched.body.data.context.claims, []);
});

test("reference server rejects empty append arrays before storing no-op nodes", async () => {
  const contextId = "ctx_empty_append_001";
  const created = await createContext(contextId);
  assert.equal(created.status, 201);
  const initialHeads = (await call("GET", `/contexts/${contextId}/heads`)).body.data.heads;

  for (const { operation, payload } of [
    { operation: "append_claims", payload: { claims: [] } },
    { operation: "add_raw_ref", payload: { raw_refs: [] } }
  ]) {
    const response = await call("POST", `/contexts/${contextId}/nodes`, {
      data: {
        operation,
        payload,
        created_by: { agent: "agent:crm-context-compiler" }
      }
    });
    assert.equal(response.status, 400, operation);
    assert.equal(response.body.error.code, "chp.invalid_schema", operation);
  }

  const afterHeads = (await call("GET", `/contexts/${contextId}/heads`)).body.data.heads;
  assert.deepEqual(afterHeads, initialHeads);
});

test("reference server rejects invalid request envelopes", async () => {
  const contextId = "ctx_bad_envelope_001";
  const created = await createContext(contextId);
  assert.equal(created.status, 201);

  for (const path of ["/contexts", `/contexts/${contextId}/nodes`, `/contexts/${contextId}/replay`, "/verify", "/raw/resolve"]) {
    const response = await call("POST", path, {});
    assert.equal(response.status, 400, path);
    assert.equal(response.body.error.code, "chp.invalid_request", path);

    const nullData = await call("POST", path, { data: null });
    assert.equal(nullData.status, 400, path);
    assert.equal(nullData.body.error.code, "chp.invalid_request", path);
  }

  const malformed = await callRaw("POST", "/contexts", "{bad");
  assert.equal(malformed.status, 400);
  assert.equal(malformed.body.error.code, "chp.invalid_request");
});

test("reference server protects genesis and replayed package schema", async () => {
  const missingPackage = await call("POST", "/contexts", {
    data: {
      created_by: { agent: "agent:crm-context-compiler" }
    }
  });
  assert.equal(missingPackage.status, 400);
  assert.equal(missingPackage.body.error.code, "chp.invalid_schema");

  const missingHeads = await call("POST", "/contexts", {
    data: {
      package: packageFor("ctx_missing_heads_001", { heads: undefined }),
      created_by: { agent: "agent:crm-context-compiler" }
    }
  });
  assert.equal(missingHeads.status, 400);
  assert.equal(missingHeads.body.error.code, "chp.invalid_schema");

  const contextId = "ctx_schema_hardening_001";
  const created = await createContext(contextId);
  assert.equal(created.status, 201);

  const appended = await call("POST", `/contexts/${contextId}/nodes`, {
    data: {
      operation: "append_claims",
      payload: {
        claims: [{
          claim_id: "claim_keep_001",
          type: "fact",
          text: "The customer reported a performance issue.",
          confidence: "high",
          status: "active",
          derived_from: [{ raw_ref_id: "raw_ticket_1" }],
          generated_by: { agent: "agent:crm-context-compiler" },
          created_at: "2026-07-12T10:01:00Z"
        }]
      },
      created_by: { agent: "agent:crm-context-compiler" }
    }
  });
  assert.equal(appended.status, 201);

  const secondGenesis = await call("POST", `/contexts/${contextId}/nodes`, {
    data: {
      operation: "create_context",
      payload: { package: packageFor(contextId) },
      created_by: { agent: "agent:crm-context-compiler" }
    }
  });
  assert.equal(secondGenesis.status, 400);
  assert.equal(secondGenesis.body.error.code, "chp.invalid_operation");

  const badQuality = await call("POST", `/contexts/${contextId}/nodes`, {
    data: {
      operation: "update_quality",
      payload: { quality: { confidence: "high" } },
      created_by: { agent: "agent:crm-context-compiler" }
    }
  });
  assert.equal(badQuality.status, 400);
  assert.equal(badQuality.body.error.code, "chp.invalid_schema");

  const tombstone = await call("POST", `/contexts/${contextId}/nodes`, {
    data: {
      operation: "tombstone_context",
      payload: {
        reason: "retention_expired",
        tombstoned_by: { service: "service:retention" },
        retain_audit_hash: "sha256:audit"
      },
      created_by: { service: "service:retention" }
    }
  });
  assert.equal(tombstone.status, 201);

  const fetched = await call("GET", `/contexts/${contextId}`);
  assert.equal(fetched.status, 200);
  assert.equal(fetched.body.data.context.claims[0].claim_id, "claim_keep_001");
  assert.equal(fetched.body.data.context.quality.tombstone.reason, "retention_expired");
});

test("reference server rejects malformed raw resolve requests without internal errors", async () => {
  const contextId = "ctx_bad_raw_resolve_001";
  const created = await createContext(contextId);
  assert.equal(created.status, 201);

  for (const data of [
    {
      context_id: contextId,
      raw_ref_ids: ["raw_ticket_1"],
      requested_actions: "read_excerpt",
      purpose: "renewal_risk_analysis",
      requester: { agent: "agent:renewal-risk-agent" }
    },
    {
      context_id: contextId,
      raw_ref_ids: "raw_ticket_1",
      requested_actions: ["read_excerpt"],
      purpose: "renewal_risk_analysis",
      requester: { agent: "agent:renewal-risk-agent" }
    }
  ]) {
    const response = await call("POST", "/raw/resolve", { data });
    assert.equal(response.status, 400);
    assert.equal(response.body.error.code, "chp.invalid_request");
  }
});

test("reference server rejects malformed supported operation payload fields", async () => {
  const contextId = "ctx_bad_supported_payloads_001";
  const created = await createContext(contextId);
  assert.equal(created.status, 201);

  const cases = [
    {
      operation: "revoke_raw_access",
      payload: {
        raw_ref_ids: [42],
        reason: 123,
        revoked_by: "service:policy"
      }
    },
    {
      operation: "invalidate_claim",
      payload: {
        claim_ids: [42],
        reason: 123,
        invalidated_by: "agent:bad"
      }
    },
    {
      operation: "tombstone_context",
      payload: {
        reason: 123,
        tombstoned_by: "service:retention",
        retain_audit_hash: true
      }
    }
  ];

  const validWithFractionalSeconds = await call("POST", `/contexts/${contextId}/nodes`, {
    data: {
      operation: "grant_consent",
      payload: {
        request_id: "consent_request_002",
        grant_id: "grant_002",
        scope: { raw_ref_ids: ["raw_ticket_1"] },
        expires_at: "2026-08-12T10:00:00.000Z",
        granted_by: { user: "user:owner" }
      },
      created_by: { agent: "agent:crm-context-compiler" }
    }
  });
  assert.equal(validWithFractionalSeconds.status, 400);
  assert.equal(validWithFractionalSeconds.body.error.code, "chp.invalid_operation");

  for (const { operation, payload } of cases) {
    const response = await call("POST", `/contexts/${contextId}/nodes`, {
      data: {
        operation,
        payload,
        created_by: { agent: "agent:crm-context-compiler" }
      }
    });

    assert.equal(response.status, 400, operation);
    assert.equal(response.body.error.code, "chp.invalid_schema", operation);
  }
});

test("reference server rejects duplicate claim and raw ref ids", async () => {
  const duplicateGenesis = await createContext("ctx_duplicate_genesis_ids_001", {
    claims: [
      {
        claim_id: "claim_duplicate_genesis_001",
        type: "fact",
        text: "The customer reported a performance issue.",
        confidence: "high",
        status: "active",
        derived_from: [{ raw_ref_id: "raw_ticket_1" }],
        generated_by: { agent: "agent:crm-context-compiler" },
        created_at: "2026-07-12T10:01:00Z"
      },
      {
        claim_id: "claim_duplicate_genesis_001",
        type: "fact",
        text: "The customer repeated the report.",
        confidence: "medium",
        status: "active",
        derived_from: [{ raw_ref_id: "raw_ticket_1" }],
        generated_by: { agent: "agent:crm-context-compiler" },
        created_at: "2026-07-12T10:02:00Z"
      }
    ]
  });
  assert.equal(duplicateGenesis.status, 400);
  assert.equal(duplicateGenesis.body.error.code, "chp.invalid_schema");

  const contextId = "ctx_duplicate_ids_001";
  const created = await createContext(contextId);
  assert.equal(created.status, 201);

  const duplicateRaw = await call("POST", `/contexts/${contextId}/nodes`, {
    data: {
      operation: "add_raw_ref",
      payload: {
        raw_refs: [{
          raw_ref_id: "raw_ticket_1",
          source_type: "ticket",
          source_uri: "ticket:T-duplicate",
          resolver: "mock",
          access_hint: {
            actions: ["read_excerpt"],
            purpose: "renewal_risk_analysis"
          }
        }]
      },
      created_by: { agent: "agent:crm-context-compiler" }
    }
  });
  assert.equal(duplicateRaw.status, 400);
  assert.equal(duplicateRaw.body.error.code, "chp.invalid_schema");

  const firstClaim = await call("POST", `/contexts/${contextId}/nodes`, {
    data: {
      operation: "append_claims",
      payload: {
        claims: [{
          claim_id: "claim_duplicate_001",
          type: "fact",
          text: "The customer reported a performance issue.",
          confidence: "high",
          status: "active",
          derived_from: [{ raw_ref_id: "raw_ticket_1" }],
          generated_by: { agent: "agent:crm-context-compiler" },
          created_at: "2026-07-12T10:01:00Z"
        }]
      },
      created_by: { agent: "agent:crm-context-compiler" }
    }
  });
  assert.equal(firstClaim.status, 201);

  const duplicateClaim = await call("POST", `/contexts/${contextId}/nodes`, {
    data: {
      operation: "append_claims",
      payload: {
        claims: [{
          claim_id: "claim_duplicate_001",
          type: "fact",
          text: "The customer repeated the report.",
          confidence: "medium",
          status: "active",
          derived_from: [{ raw_ref_id: "raw_ticket_1" }],
          generated_by: { agent: "agent:crm-context-compiler" },
          created_at: "2026-07-12T10:02:00Z"
        }]
      },
      created_by: { agent: "agent:crm-context-compiler" }
    }
  });
  assert.equal(duplicateClaim.status, 400);
  assert.equal(duplicateClaim.body.error.code, "chp.invalid_schema");
});

test("reference server rejects supported mutations with empty or unknown target ids", async () => {
  const contextId = "ctx_noop_mutation_001";
  const created = await createContext(contextId);
  assert.equal(created.status, 201);

  const cases = [
    {
      operation: "revoke_raw_access",
      payload: {
        raw_ref_ids: [],
        reason: "source_access_revoked",
        revoked_by: { service: "service:policy" }
      }
    },
    {
      operation: "revoke_raw_access",
      payload: {
        raw_ref_ids: ["raw_missing"],
        reason: "source_access_revoked",
        revoked_by: { service: "service:policy" }
      }
    },
    {
      operation: "supersede_claim",
      payload: {
        old_claim_id: "claim_missing",
        new_claim: {
          claim_id: "claim_replacement_001",
          type: "fact",
          text: "The customer reported a performance issue.",
          confidence: "high",
          status: "active",
          derived_from: [{ raw_ref_id: "raw_ticket_1" }],
          generated_by: { agent: "agent:crm-context-compiler" },
          created_at: "2026-07-12T10:01:00Z"
        }
      }
    },
    {
      operation: "invalidate_claim",
      payload: {
        claim_ids: [],
        reason: "missing_evidence",
        invalidated_by: { agent: "agent:crm-context-compiler" }
      }
    },
    {
      operation: "invalidate_claim",
      payload: {
        claim_ids: ["claim_missing"],
        reason: "missing_evidence",
        invalidated_by: { agent: "agent:crm-context-compiler" }
      }
    }
  ];

  for (const { operation, payload } of cases) {
    const response = await call("POST", `/contexts/${contextId}/nodes`, {
      data: {
        operation,
        payload,
        created_by: { agent: "agent:crm-context-compiler" }
      }
    });

    assert.equal(response.status, 400, operation);
    assert.equal(response.body.error.code, "chp.invalid_schema", operation);
  }
});

test("reference server rejects active claims that cite unknown raw refs", async () => {
  const contextId = "ctx_unknown_evidence_001";
  const created = await createContext(contextId);
  assert.equal(created.status, 201);

  const seed = await call("POST", `/contexts/${contextId}/nodes`, {
    data: {
      operation: "append_claims",
      payload: {
        claims: [
          {
            claim_id: "claim_1",
            type: "fact",
            text: "The customer reported a performance issue.",
            confidence: "high",
            status: "active",
            derived_from: [{ raw_ref_id: "raw_ticket_1" }],
            generated_by: { agent: "agent:crm-context-compiler" },
            created_at: "2026-07-12T10:01:00Z"
          }
        ]
      },
      created_by: { agent: "agent:crm-context-compiler" }
    }
  });
  assert.equal(seed.status, 201);

  const cases = [
    {
      operation: "append_claims",
      payload: {
        claims: [
          {
            claim_id: "claim_unknown_evidence_001",
            type: "fact",
            text: "The customer reported a performance issue.",
            confidence: "high",
            status: "active",
            derived_from: [{ raw_ref_id: "raw_missing" }],
            generated_by: { agent: "agent:crm-context-compiler" },
            created_at: "2026-07-12T10:02:00Z"
          }
        ]
      }
    },
    {
      operation: "supersede_claim",
      payload: {
        old_claim_id: "claim_1",
        new_claim: {
          claim_id: "claim_replacement_001",
          type: "fact",
          text: "The customer reported a performance issue.",
          confidence: "high",
          status: "active",
          derived_from: [{ raw_ref_id: "raw_missing" }],
          generated_by: { agent: "agent:crm-context-compiler" },
          created_at: "2026-07-12T10:03:00Z"
        }
      }
    }
  ];

  for (const { operation, payload } of cases) {
    const response = await call("POST", `/contexts/${contextId}/nodes`, {
      data: {
        operation,
        payload,
        created_by: { agent: "agent:crm-context-compiler" }
      }
    });
    assert.equal(response.status, 400, operation);
    assert.equal(response.body.error.code, "chp.invalid_schema", operation);
  }
});

test("reference server rejects merge_context instead of overclaiming merge replay", async () => {
  const contextId = "ctx_merge_honesty_001";
  const created = await createContext(contextId);
  assert.equal(created.status, 201);

  const merge = await call("POST", `/contexts/${contextId}/nodes`, {
    data: {
      operation: "merge_context",
      payload: {
        merged_heads: [created.body.data.head],
        merge_policy: "human_reviewed",
        claims_added: ["claim_merge_001"],
        conflicts: []
      },
      created_by: { agent: "agent:crm-context-compiler" }
    }
  });

  assert.equal(merge.status, 400);
  assert.equal(merge.body.error.code, "chp.invalid_operation");
});

test("reference server rejects unknown operations as invalid operations", async () => {
  const contextId = "ctx_unknown_operation_001";
  const created = await createContext(contextId);
  assert.equal(created.status, 201);

  const response = await call("POST", `/contexts/${contextId}/nodes`, {
    data: {
      operation: "future_operation",
      payload: {},
      created_by: { agent: "agent:crm-context-compiler" }
    }
  });

  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, "chp.invalid_operation");
});

test("reference server rejects unsupported governance operations instead of no-op replay", async () => {
  const contextId = "ctx_unsupported_governance_001";
  const created = await createContext(contextId);
  assert.equal(created.status, 201);

  const cases = [
    {
      operation: "request_consent",
      payload: {
        request_id: "consent_request_001",
        raw_ref_ids: ["raw_ticket_1"],
        requested_actions: ["read_excerpt"],
        purpose: "renewal_risk_analysis",
        requested_by: { agent: "agent:renewal-risk-agent" }
      }
    },
    {
      operation: "grant_consent",
      payload: {
        request_id: "consent_request_001",
        grant_id: "grant_001",
        scope: { raw_ref_ids: ["raw_ticket_1"] },
        expires_at: "2026-08-12T10:00:00Z",
        granted_by: { user: "user:owner" }
      }
    },
    {
      operation: "deny_consent",
      payload: {
        request_id: "consent_request_001",
        reason: "out_of_scope",
        denied_by: { user: "user:owner" }
      }
    },
    {
      operation: "revoke_context_access",
      payload: {
        subject: "agent:renewal-risk-agent",
        reason: "access_expired",
        revoked_by: { service: "service:policy" }
      }
    }
  ];

  for (const { operation, payload } of cases) {
    const response = await call("POST", `/contexts/${contextId}/nodes`, {
      data: {
        operation,
        payload,
        created_by: { agent: "agent:crm-context-compiler" }
      }
    });

    assert.equal(response.status, 400, operation);
    assert.equal(response.body.error.code, "chp.invalid_operation", operation);
  }
});

test("reference server validates unsupported governance payload shape before rejecting the operation", async () => {
  const contextId = "ctx_unsupported_governance_schema_001";
  const created = await createContext(contextId);
  assert.equal(created.status, 201);

  const cases = [
    {
      operation: "request_consent",
      payload: {
        request_id: "consent_request_001",
        raw_ref_ids: ["raw_ticket_1"],
        requested_actions: ["read_excerpt"],
        purpose: "renewal_risk_analysis",
        requested_by: "agent:renewal-risk-agent"
      }
    },
    {
      operation: "grant_consent",
      payload: {
        request_id: "consent_request_001",
        grant_id: "grant_001",
        scope: "raw_ticket_1",
        expires_at: "2026-08-12T10:00:00Z",
        granted_by: "user:owner"
      }
    },
    {
      operation: "grant_consent",
      payload: {
        request_id: "consent_request_001",
        grant_id: "grant_001",
        scope: { raw_ref_ids: ["raw_ticket_1"] },
        expires_at: "not-a-date",
        granted_by: {}
      }
    },
    {
      operation: "grant_consent",
      payload: {
        request_id: "consent_request_001",
        grant_id: "grant_001",
        scope: { raw_ref_ids: ["raw_ticket_1"] },
        expires_at: "2026-02-31T10:00:00Z",
        granted_by: { user: "user:owner" }
      }
    },
    {
      operation: "deny_consent",
      payload: {
        request_id: "consent_request_001",
        reason: "out_of_scope",
        denied_by: "user:owner"
      }
    },
    {
      operation: "revoke_context_access",
      payload: {
        subject: "agent:renewal-risk-agent",
        reason: "access_expired",
        revoked_by: "service:policy"
      }
    }
  ];

  for (const { operation, payload } of cases) {
    const response = await call("POST", `/contexts/${contextId}/nodes`, {
      data: {
        operation,
        payload,
        created_by: { agent: "agent:crm-context-compiler" }
      }
    });

    assert.equal(response.status, 400, operation);
    assert.equal(response.body.error.code, "chp.invalid_schema", operation);
  }
});
