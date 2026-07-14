import { canonicalJson, clone, sha256Tagged } from "./canonical.js";

const signer = {
  issuer: "issuer:chp-reference-server",
  kid: "reference-key-1",
  alg: "EdDSA"
};

const supportedCapabilities = new Set(["chp.rawref.v1", "chp.provenance.v1"]);
const unsupportedAppendOperations = new Set([
  "request_consent",
  "grant_consent",
  "deny_consent",
  "revoke_context_access",
  "merge_context"
]);

export class ChpError extends Error {
  constructor(status, code, message, details = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function createCore(store, validators) {
  function validatePackage(pkg) {
    if (!validators.package(pkg)) {
      throw new ChpError(400, "chp.invalid_schema", "ContextPackage validation failed.", {
        errors: validators.errors(validators.package)
      });
    }
    const unsupported = unsupportedRequires(pkg.requires);
    if (unsupported.length > 0) {
      throw new ChpError(400, "chp.unsupported_required_capability", "Unsupported required capability.", {
        unsupported
      });
    }
  }

  function unsupportedRequires(requires = []) {
    return requires.filter((capability) => !supportedCapabilities.has(capability));
  }

  function validateNode(node) {
    if (!validators.node(node)) {
      throw new ChpError(400, "chp.invalid_schema", "ContextNode validation failed.", {
        errors: validators.errors(validators.node)
      });
    }
  }

  function invalidPayload(operation, errors = "payload is invalid") {
    throw new ChpError(400, "chp.invalid_schema", `${operation} payload validation failed.`, { errors });
  }

  function isObject(value) {
    return value && typeof value === "object" && !Array.isArray(value);
  }

  function isString(value) {
    return typeof value === "string" && value.length > 0;
  }

  function isStringArray(value) {
    return Array.isArray(value) && value.every(isString);
  }

  function isActor(value) {
    return isObject(value) && [value.user, value.agent, value.service].some(isString);
  }

  function isDateTime(value) {
    if (!isString(value) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)) return false;
    const parsed = new Date(value);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString() === (value.includes(".") ? value : value.replace("Z", ".000Z"));
  }

  function isExpired(value) {
    return isString(value) && Date.parse(value) <= Date.now();
  }

  function invalidRequest(errors = "request is invalid") {
    throw new ChpError(400, "chp.invalid_request", "Request validation failed.", { errors });
  }

  function validateUniqueIds(context) {
    function rejectDuplicate(items, key) {
      const seen = new Set();
      for (const item of items) {
        if (seen.has(item[key])) {
          throw new ChpError(400, "chp.invalid_schema", `Duplicate ${key}.`);
        }
        seen.add(item[key]);
      }
    }

    rejectDuplicate(context.claims, "claim_id");
    rejectDuplicate(context.raw_refs, "raw_ref_id");
  }

  function validateClaimEvidence(claims, rawRefs, operation = "create_context") {
    const rawRefIds = new Set(rawRefs.map((rawRef) => rawRef.raw_ref_id));
    for (const claim of claims) {
      if (claim.status === "unsupported") continue;
      const missing = claim.derived_from.some((source) => !rawRefIds.has(source.raw_ref_id));
      if (missing) invalidPayload(operation, "active claims must cite existing raw refs");
    }
  }

  function validateMutationTargets(context, operation, payload) {
    const claimIds = new Set(context.claims.map((claim) => claim.claim_id));
    const rawRefIds = new Set(context.raw_refs.map((rawRef) => rawRef.raw_ref_id));

    function requireKnownIds(ids, known, label) {
      if (ids.length === 0 || ids.some((id) => !known.has(id))) {
        invalidPayload(operation, `${label} must reference existing ids`);
      }
    }

    if (operation === "revoke_raw_access") {
      requireKnownIds(payload.raw_ref_ids, rawRefIds, "raw_ref_ids");
    } else if (operation === "append_claims") {
      validateClaimEvidence(payload.claims, context.raw_refs, operation);
    } else if (operation === "supersede_claim") {
      requireKnownIds([payload.old_claim_id], claimIds, "old_claim_id");
      validateClaimEvidence([payload.new_claim], context.raw_refs, operation);
    } else if (operation === "invalidate_claim") {
      requireKnownIds(payload.claim_ids, claimIds, "claim_ids");
    }
  }

  function validateOperationPayload(operation, payload) {
    if (!isObject(payload)) invalidPayload(operation);

    if (operation === "create_context") {
      if (!payload.package) invalidPayload(operation, "package is required");
      validatePackage(payload.package);
    } else if (operation === "append_claims") {
      if (!Array.isArray(payload.claims) || payload.claims.length === 0) invalidPayload(operation, "claims must be a non-empty array");
      for (const claim of payload.claims) {
        if (!validators.claim(claim)) invalidPayload(operation, validators.errors(validators.claim));
      }
    } else if (operation === "add_raw_ref") {
      if (!Array.isArray(payload.raw_refs) || payload.raw_refs.length === 0) invalidPayload(operation, "raw_refs must be a non-empty array");
      for (const rawRef of payload.raw_refs) {
        if (!validators.rawRef(rawRef)) invalidPayload(operation, validators.errors(validators.rawRef));
      }
    } else if (operation === "update_quality") {
      if (!payload.quality || typeof payload.quality !== "object" || Array.isArray(payload.quality)) invalidPayload(operation, "quality is required");
    } else if (operation === "request_consent") {
      if (!isString(payload.request_id) || !isStringArray(payload.raw_ref_ids) || !isStringArray(payload.requested_actions) || !isString(payload.purpose) || !isActor(payload.requested_by)) {
        invalidPayload(operation, "request_id, raw_ref_ids, requested_actions, purpose, and requested_by are required");
      }
    } else if (operation === "grant_consent") {
      if (!isString(payload.request_id) || !isString(payload.grant_id) || !isObject(payload.scope) || !isDateTime(payload.expires_at) || !isActor(payload.granted_by)) {
        invalidPayload(operation, "request_id, grant_id, scope, expires_at, and granted_by are required");
      }
    } else if (operation === "deny_consent") {
      if (!isString(payload.request_id) || !isString(payload.reason) || !isActor(payload.denied_by)) {
        invalidPayload(operation, "request_id, reason, and denied_by are required");
      }
    } else if (operation === "revoke_raw_access") {
      if (!isStringArray(payload.raw_ref_ids)) invalidPayload(operation, "raw_ref_ids must be an array of strings");
      if (!isString(payload.reason) || !isActor(payload.revoked_by)) invalidPayload(operation, "reason and revoked_by are required");
    } else if (operation === "revoke_context_access") {
      if (!isString(payload.subject) || !isString(payload.reason) || !isActor(payload.revoked_by)) {
        invalidPayload(operation, "subject, reason, and revoked_by are required");
      }
    } else if (operation === "supersede_claim") {
      if (!isString(payload.old_claim_id) || !payload.new_claim) invalidPayload(operation, "old_claim_id and new_claim are required");
      if (!validators.claim(payload.new_claim)) invalidPayload(operation, validators.errors(validators.claim));
    } else if (operation === "invalidate_claim") {
      if (!isStringArray(payload.claim_ids) || !isString(payload.reason) || !isActor(payload.invalidated_by)) {
        invalidPayload(operation, "claim_ids, reason, and invalidated_by are required");
      }
    } else if (operation === "merge_context") {
      if (!Array.isArray(payload.merged_heads) || !payload.merge_policy || !Array.isArray(payload.claims_added) || !Array.isArray(payload.conflicts)) {
        invalidPayload(operation, "merged_heads, merge_policy, claims_added, and conflicts are required");
      }
    } else if (operation === "tombstone_context") {
      if (!isString(payload.reason) || !isActor(payload.tombstoned_by) || !isString(payload.retain_audit_hash)) {
        invalidPayload(operation, "reason, tombstoned_by, and retain_audit_hash are required");
      }
    } else {
      throw new ChpError(400, "chp.invalid_operation", `${operation} is not a supported CHP operation.`);
    }
  }

  function buildNode({ contextId, parents, operation, payload, createdBy }) {
    const createdAt = new Date().toISOString();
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
        ...signer
      }
    };
  }

  function verifyNode(node) {
    validateNode(node);

    const payloadHash = sha256Tagged("chp-payload-v0.1", node.payload);
    const core = {
      context_id: node.context_id,
      parents: node.parents,
      operation: node.operation,
      payload_hash: node.payload_hash,
      created_by: node.created_by,
      created_at: node.created_at
    };
    const nodeId = sha256Tagged("chp-node-v0.1", core);
    const signatureValid = node.signature.value === `mock:${node.node_id}`;
    const requires = node.operation === "create_context" ? node.payload.package?.requires : [];

    return {
      schema_valid: true,
      hash_valid: payloadHash === node.payload_hash && nodeId === node.node_id,
      signature_valid: signatureValid,
      trust_valid: node.signature.issuer === signer.issuer && node.signature.kid === signer.kid,
      extensions_valid: unsupportedRequires(requires).length === 0
    };
  }

  function assertVerified(node) {
    const checks = verifyNode(node);
    const valid = Object.values(checks).every(Boolean);
    if (!valid) {
      throw new ChpError(400, "chp.invalid_node", "Node verification failed.", checks);
    }
    return checks;
  }

  function updateHeads(heads, node) {
    return [...heads.filter((head) => !node.parents.includes(head)), node.node_id];
  }

  function applyNode(view, state, node) {
    if (node.operation === "create_context") {
      const next = clone(node.payload.package);
      next.heads = [node.node_id];
      return next;
    }

    const next = clone(view);

    if (node.operation === "append_claims") {
      next.claims.push(...clone(node.payload.claims));
    } else if (node.operation === "add_raw_ref") {
      next.raw_refs.push(...clone(node.payload.raw_refs));
    } else if (node.operation === "update_quality") {
      next.quality = clone(node.payload.quality);
    } else if (node.operation === "revoke_raw_access") {
      for (const rawRefId of node.payload.raw_ref_ids) {
        state.revokedRaw.add(rawRefId);
      }
      for (const claim of next.claims) {
        if (claim.status !== "superseded" && claim.derived_from?.some((source) => state.revokedRaw.has(source.raw_ref_id))) {
          claim.status = "source_revoked";
        }
      }
      next.quality.raw_access_status = next.quality.raw_access_status ?? {};
      for (const rawRefId of node.payload.raw_ref_ids) {
        next.quality.raw_access_status[rawRefId] = "revoked";
      }
    } else if (node.operation === "supersede_claim") {
      const oldClaim = next.claims.find((claim) => claim.claim_id === node.payload.old_claim_id);
      if (oldClaim) oldClaim.status = "superseded";
      next.claims.push(clone(node.payload.new_claim));
    } else if (node.operation === "invalidate_claim") {
      const statusByReason = {
        missing_evidence: "unsupported",
        needs_reverification: "unverified",
        source_access_revoked: "source_revoked",
        outdated: "stale",
        conflict_detected: "conflicted"
      };
      for (const claim of next.claims) {
        if (node.payload.claim_ids.includes(claim.claim_id)) {
          claim.status = statusByReason[node.payload.reason] ?? "unverified";
        }
      }
    } else if (node.operation === "merge_context") {
      next.quality.conflicts = clone(node.payload.conflicts ?? []);
    } else if (node.operation === "tombstone_context") {
      next.quality.tombstone = {
        reason: node.payload.reason,
        tombstoned_by: clone(node.payload.tombstoned_by),
        retain_audit_hash: node.payload.retain_audit_hash
      };
    }

    next.heads = updateHeads(next.heads, node);
    return next;
  }

  function replayRecord(record) {
    let view = null;
    const state = { revokedRaw: new Set() };
    const applied = [];

    for (const node of record.nodes) {
      assertVerified(node);
      view = applyNode(view, state, node);
      applied.push(node.node_id);
    }

    return { context: view, applied_nodes: applied };
  }

  function createContext(pkg, createdBy) {
    validatePackage(pkg);
    const contextId = pkg.context_id;
    if (store.getContext(contextId)) {
      throw new ChpError(409, "chp.conflict", "Context already exists.");
    }

    const payloadPackage = clone(pkg);
    payloadPackage.heads = ["pending"];

    const node = buildNode({
      contextId,
      parents: [],
      operation: "create_context",
      payload: { package: payloadPackage },
      createdBy
    });

    assertVerified(node);
    validateUniqueIds(payloadPackage);
    validateClaimEvidence(payloadPackage.claims, payloadPackage.raw_refs);
    store.putContext(contextId, { nodes: [node] });

    return { context_id: contextId, head: node.node_id, node };
  }

  function appendNode(contextId, { operation, payload, created_by: createdBy }) {
    const record = store.getContext(contextId);
    if (!record) throw new ChpError(404, "chp.unknown_context", "Context not found.");
    validateOperationPayload(operation, payload);
    if (operation === "create_context") {
      throw new ChpError(400, "chp.invalid_operation", "create_context is only valid as the genesis node.");
    }
    if (unsupportedAppendOperations.has(operation)) {
      throw new ChpError(400, "chp.invalid_operation", `${operation} replay is not implemented by the reference server.`);
    }

    const current = replayRecord(record).context;
    validateMutationTargets(current, operation, payload);
    const node = buildNode({
      contextId,
      parents: current.heads,
      operation,
      payload,
      createdBy
    });

    assertVerified(node);
    const nextRecord = { nodes: [...record.nodes, node] };
    const replayed = replayRecord(nextRecord);
    validatePackage(replayed.context);
    validateUniqueIds(replayed.context);
    record.nodes = nextRecord.nodes;
    store.save();

    return { node_id: node.node_id, heads: replayed.context.heads, node };
  }

  function getContext(contextId) {
    const record = store.getContext(contextId);
    if (!record) throw new ChpError(404, "chp.unknown_context", "Context not found.");
    return replayRecord(record).context;
  }

  function heads(contextId) {
    return getContext(contextId).heads.map((nodeId) => {
      const node = store.getContext(contextId).nodes.find((candidate) => candidate.node_id === nodeId);
      return { node_id: nodeId, created_at: node?.created_at };
    });
  }

  function verifyContext(contextId) {
    const record = store.getContext(contextId);
    if (!record) throw new ChpError(404, "chp.unknown_context", "Context not found.");

    const checks = {
      schema_valid: true,
      hash_valid: true,
      signature_valid: true,
      trust_valid: true,
      parents_valid: true,
      log_valid: true,
      extensions_valid: true,
      revocation_valid: true
    };
    const seen = new Set();

    for (const [index, node] of record.nodes.entries()) {
      try {
        const nodeChecks = verifyNode(node);
        checks.hash_valid &&= nodeChecks.hash_valid;
        checks.signature_valid &&= nodeChecks.signature_valid;
        checks.trust_valid &&= nodeChecks.trust_valid;
        checks.extensions_valid &&= nodeChecks.extensions_valid;
        validateOperationPayload(node.operation, node.payload);
        if (index === 0) {
          checks.schema_valid &&= node.operation === "create_context";
        } else {
          checks.schema_valid &&= node.operation !== "create_context" && !unsupportedAppendOperations.has(node.operation);
        }
      } catch {
        checks.schema_valid = false;
      }
      checks.parents_valid &&= Array.isArray(node.parents) && node.parents.every((parent) => seen.has(parent));
      if (isString(node.node_id)) seen.add(node.node_id);
    }

    if (checks.schema_valid && checks.hash_valid && checks.signature_valid && checks.trust_valid && checks.extensions_valid) {
      try {
        let replayed = null;
        const state = { revokedRaw: new Set() };
        for (const node of record.nodes) {
          if (node.operation !== "create_context") validateMutationTargets(replayed, node.operation, node.payload);
          replayed = applyNode(replayed, state, node);
        }
        validatePackage(replayed);
        validateUniqueIds(replayed);
        validateClaimEvidence(replayed.claims, replayed.raw_refs);
      } catch {
        checks.schema_valid = false;
      }
    }

    return { valid: Object.values(checks).every(Boolean), checks };
  }

  function resolveRaw(request) {
    if (!isObject(request)) invalidRequest();
    const { context_id: contextId, raw_ref_ids: rawRefIds = [], requested_actions: requestedActions = [], purpose, requester = {} } = request;
    if (!isString(contextId) || !isStringArray(rawRefIds) || !isStringArray(requestedActions) || !isString(purpose) || !isObject(requester)) {
      invalidRequest("context_id, raw_ref_ids, requested_actions, purpose, and requester are required");
    }
    const record = store.getContext(contextId);
    if (!record) throw new ChpError(404, "chp.unknown_context", "Context not found.");
    const replayed = replayRecord(record).context;
    const rawRefs = new Map(replayed.raw_refs.map((rawRef) => [rawRef.raw_ref_id, rawRef]));

    function denied(reason, rawRefId = rawRefIds[0]) {
      return { status: "denied", context_id: contextId, raw_ref_id: rawRefId, reason };
    }

    if (rawRefIds.length === 0) return denied("unknown_raw_ref", null);
    if (requestedActions.length === 0) return denied("action_not_allowed", rawRefIds[0]);

    for (const rawRefId of rawRefIds) {
      const rawRef = rawRefs.get(rawRefId);
      if (!rawRef) return denied("unknown_raw_ref", rawRefId);
      if (replayed.quality.raw_access_status?.[rawRefId] === "revoked") {
        return { status: "revoked", context_id: contextId, raw_ref_id: rawRefId, reason: "source_access_revoked" };
      }
      if (replayed.policy.agent && requester.agent !== replayed.policy.agent) return denied("agent_not_allowed", rawRefId);
      if (replayed.policy.subject && requester.user !== replayed.policy.subject) return denied("subject_not_allowed", rawRefId);
      if (isExpired(replayed.policy.expires_at) || isExpired(rawRef.access_hint?.expires_at)) {
        return { status: "expired", context_id: contextId, raw_ref_id: rawRefId, reason: "access_expired" };
      }
      if (rawRef.access_hint?.audience && requester.agent !== rawRef.access_hint.audience) return denied("audience_not_allowed", rawRefId);
      if (purpose !== replayed.policy.purpose || purpose !== rawRef.access_hint?.purpose) return denied("purpose_not_allowed", rawRefId);
      if (!replayed.policy.actions.includes("resolve_raw")) return denied("action_not_allowed", rawRefId);
      const allowedActions = rawRef.access_hint?.actions ?? [];
      if (requestedActions.some((action) => !allowedActions.includes(action))) return denied("action_not_allowed", rawRefId);
    }

    return {
      status: "allowed",
      context_id: contextId,
      resolved: rawRefIds.map((rawRefId) => ({
        raw_ref_id: rawRefId,
        reveal: "excerpt",
        content: `mock raw content for ${rawRefId}`,
        redactions: []
      }))
    };
  }

  return {
    createContext,
    appendNode,
    getContext,
    heads,
    verifyContext,
    replay: (contextId) => {
      const record = store.getContext(contextId);
      if (!record) throw new ChpError(404, "chp.unknown_context", "Context not found.");
      return replayRecord(record);
    },
    resolveRaw
  };
}
