import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const fixturesDir = resolve(dirname(fileURLToPath(import.meta.url)), "../fixtures");

function fixture(name) {
  return JSON.parse(readFileSync(resolve(fixturesDir, name), "utf8"));
}

async function verifyFixture(verifyHistory, expected) {
  const result = await verifyHistory(expected);
  assert.equal(result.valid, expected.expected.valid);
  for (const [name, value] of Object.entries(expected.expected.checks)) {
    assert.equal(result.checks[name], value, name);
  }
}

async function expectRawDecision(call, name, contextId) {
  const expected = fixture(name);
  const response = await call("POST", "/raw/resolve", {
    data: { ...expected.request, context_id: contextId }
  });
  assert.equal(response.status, 200);
  assert.equal(response.body.data.status, expected.expected.status);
  if (expected.expected.reason) assert.equal(response.body.data.reason, expected.expected.reason);
}

async function expectError(call, fixture) {
  const response = await call(fixture.request);
  assert.equal(response.status, fixture.expected.status);
  assert.equal(response.body.error.code, fixture.expected.code);
}

function packageFor(contextId, chpVersion = "0.1") {
  return {
    context_id: contextId,
    chp_version: chpVersion,
    schema: "sales.renewal_handoff.v1",
    purpose: "renewal_risk_analysis",
    heads: ["pending"],
    claims: [],
    raw_refs: [{
      raw_ref_id: "raw_ticket_1",
      source_type: "ticket",
      source_uri: "ticket:T-1",
      resolver: "mock",
      access_hint: {
        actions: ["read_excerpt"],
        purpose: "renewal_risk_analysis"
      }
    }],
    policy: {
      subject: "subject:acct_team_scoped",
      agent: "agent:renewal-risk-agent",
      actions: ["read_context", "append_node", "resolve_raw"],
      purpose: "renewal_risk_analysis",
      scope: { context_id: contextId }
    },
    provenance: { agent: "agent:crm-context-compiler" },
    quality: {
      confidence: "medium",
      freshness: "2026-07-12T10:00:00Z",
      completeness: "partial"
    }
  };
}

function claim() {
  return {
    claim_id: "claim_1",
    type: "fact",
    text: "The customer reported a performance issue.",
    confidence: "high",
    status: "active",
    derived_from: [{ raw_ref_id: "raw_ticket_1" }],
    generated_by: { agent: "agent:crm-context-compiler" },
    created_at: "2026-07-12T10:01:00Z"
  };
}

async function check(checks, name, fn) {
  try {
    await fn();
    checks.push({ name, passed: true });
  } catch (error) {
    checks.push({ name, passed: false, error: error.message });
  }
}

export async function runConformance({ call, verifyHistory, profiles = [] }) {
  const contextId = `ctx_conf_${Date.now()}`;
  const checks = [];
  const enabledProfiles = new Set(profiles);

  await check(checks, "health", async () => {
    const response = await call("GET", "/health");
    if (response.status !== 200 || response.body.data.status !== "ok") throw new Error("health failed");
  });

  for (const name of ["invalid-request", "invalid-schema"]) {
    const expected = fixture(`errors/${name}.json`);
    await check(checks, `error ${expected.name}`, () => expectError(
      (body) => call("POST", "/contexts", body),
      expected
    ));
  }

  await check(checks, "create context", async () => {
    const response = await call("POST", "/contexts", {
      data: {
        package: packageFor(contextId),
        created_by: { agent: "agent:crm-context-compiler" }
      }
    });
    if (response.status !== 201) throw new Error(`create failed: ${response.status}`);
  });

  await check(checks, "create 1.0-rc.1 context", async () => {
    const response = await call("POST", "/contexts", {
      data: {
        package: packageFor(`${contextId}_rc`, "1.0-rc.1"),
        created_by: { agent: "agent:crm-context-compiler" }
      }
    });
    if (response.status !== 201) throw new Error(`create rc failed: ${response.status}`);
  });

  await check(checks, "create 1.0.0 context", async () => {
    const response = await call("POST", "/contexts", {
      data: {
        package: packageFor(`${contextId}_v1`, "1.0.0"),
        created_by: { agent: "agent:crm-context-compiler" }
      }
    });
    if (response.status !== 201) throw new Error(`create v1 failed: ${response.status}`);
  });

  const invalidOperation = fixture("errors/invalid-operation.json");
  await check(checks, `error ${invalidOperation.name}`, () => expectError(
    (body) => call("POST", `/contexts/${contextId}/nodes`, body),
    invalidOperation
  ));

  const unsupportedRequiredCapability = fixture("errors/unsupported-required-capability.json");
  await check(checks, `error ${unsupportedRequiredCapability.name}`, () => expectError(
    (body) => call("POST", "/contexts", body),
    unsupportedRequiredCapability
  ));

  await check(checks, "unknown critical extension rejected", async () => {
    const critical = fixture("unknown-critical-extension.json");
    const response = await call("POST", "/contexts", {
      data: {
        package: {
          ...packageFor(`${contextId}_critical`),
          requires: critical.requires
        },
        created_by: { agent: "agent:crm-context-compiler" }
      }
    });
    if (response.status !== 400 || response.body.error?.code !== "chp.unsupported_required_capability") {
      throw new Error("unknown critical extension should be rejected");
    }
  });

  await check(checks, "append claim", async () => {
    const response = await call("POST", `/contexts/${contextId}/nodes`, {
      data: {
        operation: "append_claims",
        payload: { claims: [claim()] },
        created_by: { agent: "agent:crm-context-compiler" }
      }
    });
    if (response.status !== 201) throw new Error(`append failed: ${response.status}`);
  });

  await check(checks, "verify context", async () => {
    const response = await call("POST", "/verify", { data: { context_id: contextId } });
    if (response.status !== 200 || response.body.data.valid !== true) throw new Error("verify failed");
  });

  for (const name of [
    "hash-mismatch",
    "signature-mismatch",
    "untrusted-issuer",
    "unknown-required-capability",
    "unknown-mutation-target"
  ]) {
    await check(checks, `verification ${name}`, () => verifyFixture(verifyHistory, fixture(`verification/${name}.json`)));
  }

  if (enabledProfiles.has("rawref")) {
    await check(checks, "allowed rawref", async () => {
      await expectRawDecision(call, "allowed-rawref.json", contextId);
    });

    for (const name of ["denied-rawref-purpose.json", "denied-rawref-action.json"]) {
      await check(checks, fixture(name).name, async () => {
        await expectRawDecision(call, name, contextId);
      });
    }

    await check(checks, "denied-rawref-audience", async () => {
      const audienceContextId = `${contextId}_audience`;
      const audiencePackage = packageFor(audienceContextId);
      audiencePackage.raw_refs[0].access_hint.audience = "agent:other";
      const created = await call("POST", "/contexts", {
        data: { package: audiencePackage, created_by: { agent: "agent:crm-context-compiler" } }
      });
      assert.equal(created.status, 201);
      await expectRawDecision(call, "denied-rawref-audience.json", audienceContextId);
    });

    await check(checks, "expired-rawref", async () => {
      const expiredContextId = `${contextId}_expired`;
      const expiredPackage = packageFor(expiredContextId);
      expiredPackage.policy.expires_at = "2000-01-01T00:00:00Z";
      const created = await call("POST", "/contexts", {
        data: { package: expiredPackage, created_by: { agent: "agent:crm-context-compiler" } }
      });
      assert.equal(created.status, 201);
      await expectRawDecision(call, "expired-rawref.json", expiredContextId);
    });
  }

  await check(checks, "revoke rawref", async () => {
    const response = await call("POST", `/contexts/${contextId}/nodes`, {
      data: {
        operation: "revoke_raw_access",
        payload: {
          raw_ref_ids: ["raw_ticket_1"],
          reason: "source_access_revoked",
          revoked_by: { service: "service:policy" }
        },
        created_by: { service: "service:policy" }
      }
    });
    if (response.status !== 201) throw new Error(`revoke failed: ${response.status}`);
  });

  if (enabledProfiles.has("rawref")) {
    await check(checks, "revoked rawref", async () => {
      await expectRawDecision(call, "revoked-rawref.json", contextId);
    });
  }

  await check(checks, "replay source revoked", async () => {
    const expected = fixture("replay-expected-output.json");
    const response = await call("POST", `/contexts/${contextId}/replay`, { data: {} });
    const status = response.body.data.context.claims[0].status;
    if (response.status !== 200 || status !== expected.claim_status_after_raw_revocation) {
      throw new Error(`unexpected claim status ${status}`);
    }
    for (const checkName of expected.required_checks) {
      if (response.body.data.verification.checks[checkName] !== true) {
        throw new Error(`missing verification check ${checkName}`);
      }
    }
  });

  const failed = checks.filter((item) => !item.passed).map((item) => item.name);
  return { passed: failed.length === 0, failed, checks };
}
