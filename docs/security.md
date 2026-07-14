# CHP Security

This document defines CHP v1.0 identity, delegation, trust, canonicalization, hashing, and Signing Profile rules.

CHP assumes transport security such as TLS or mTLS. This document defines object-level and history-level checks above transport.

## Identity Model

CHP uses typed identity references. The exact backing identity provider is deployment-specific.

| Identity | Prefix example | Meaning |
|---|---|---|
| User | `user:alice` or `subject:acct_team_scoped` | Human principal or scoped pseudonymous subject. |
| Agent | `agent:renewal-risk-agent` | Agent that creates, reads, appends, or resolves context. |
| Organization | `org:example` | Organization boundary. |
| Tenant | `tenant:example-prod` | Tenant boundary inside an organization or SaaS deployment. |
| Service | `service:ctx-resolver` | Non-agent service, such as a resolver or policy service. |

Cross-agent context should prefer scoped subject identifiers over stable real user ids. Internal audit systems may map scoped identifiers to real identities.

## Actor

`ContextNode.created_by` identifies the actor that created a node. It may include:

- `user`
- `agent`
- `service`

At least one MUST be present. When an agent acts for a user, both `user` and `agent` SHOULD be present.

## Delegation Chain

Raw access and context mutation often happen through delegated authority. CHP represents that as a delegation chain in policy, provenance, resolver requests, or audit events.

Each delegation entry should include:

| Field | Meaning |
|---|---|
| `delegator` | Principal granting authority. |
| `delegate` | Principal receiving authority. |
| `basis` | Reason, such as `user_delegated`, `organization_delegated`, `agent_to_agent`, or `temporary_delegated_identity`. |
| `purpose` | Purpose for which authority is granted. |
| `scope` | Context, claim, raw ref, action, tenant, or time scope. |
| `expires_at` | Optional expiry timestamp. |

Supported delegation types:

- `user_delegated`: an agent acts for a user.
- `organization_delegated`: an agent or service acts for an organization.
- `agent_to_agent`: one agent passes limited authority to another agent.
- `temporary_delegated_identity`: short-lived delegated identity for one bounded action.

Delegation never expands raw access by itself. Effective access is still computed by authorization rules in `docs/authorization.md`.

## Trust Registry

Cryptographic validity is not enough. A signature proves a key signed data; the trust registry determines whether that key belongs to a trusted issuer, agent, service, or schema authority.

The Signing Profile uses registries for:

| Registry | Answers |
|---|---|
| trusted issuers | Is this issuer allowed to sign CHP objects? |
| agent ids | Is this `agent` known and active? |
| service ids | Is this resolver or policy service known and active? |
| schema issuers | Is this schema owner trusted for the schema id? |
| public keys / JWKS | Which keys can verify signatures for this issuer? |
| revoked issuers / keys | Has this issuer or key been revoked? |

A Signing Profile verifier MUST reject a signed object when:

- the signature is invalid;
- the signing key is unknown;
- the issuer is unknown or untrusted;
- the key or issuer is revoked;
- the schema issuer is not trusted for the declared schema;
- a required critical extension is unknown.

## Canonical JSON Rules

CHP hashes and signs canonical JSON, not raw bytes as received.

CHP canonical JSON is the RFC 8785 JSON Canonicalization Scheme (JCS). The repository canonicalization fixture at `conformance/fixtures/canonical-json.json` is a v1.0 interoperability vector for that algorithm. The reference helper operates on already-validated JSON values and rejects JavaScript-only values such as `undefined`, `NaN`, and `Infinity`; production Signing Profile implementations should use an independently reviewed JCS implementation.

CHP canonical JSON MUST:

- encode objects with lexicographically sorted keys as defined by JCS;
- preserve array order;
- encode strings using JSON string escaping;
- encode only finite numbers using JCS number serialization;
- omit insignificant whitespace;
- hash UTF-8 bytes of the canonical JSON string.

Non-finite numbers are invalid JSON. Implementations MUST NOT emit non-deterministic numeric encodings and MUST canonicalize before computing `payload_hash`, `node_id`, or signing input.

## Payload Hash

`payload_hash` is:

```text
sha256("chp-payload-v0.1\n" + canonical_json(payload))
```

The result is encoded as:

```text
sha256:{lowercase_hex}
```

Changing any payload field changes `payload_hash`.

## Signing Input

CHP signers MUST sign the canonical JSON representation of:

```json
{
  "context_id": "<context_id>",
  "parents": [],
  "operation": "<operation>",
  "payload_hash": "<payload_hash>",
  "created_by": {},
  "created_at": "<timestamp>"
}
```

The `node_id` MUST be derived from the same signing input.

## Node ID

`node_id` is derived from the node core, excluding `node_id` and `signature`.

Node core fields:

- `context_id`
- `parents`
- `operation`
- `payload_hash`
- `created_by`
- `created_at`

Derivation:

```text
node_core = {
  "context_id": ...,
  "parents": ...,
  "operation": ...,
  "payload_hash": ...,
  "created_by": ...,
  "created_at": ...
}

node_id = sha256("chp-node-v0.1\n" + canonical_json(node_core))
```

The result is encoded as:

```text
sha256:{lowercase_hex}
```

Changing payload, operation, parent links, actor, or timestamp changes `node_id`.

## Signing Profile

The Signing Profile uses a detached compact JWS over the canonical signing input.

The signing input is the canonical JSON representation defined in [Signing Input](#signing-input).

The `payload` itself is not duplicated in the signing input because it is already bound through `payload_hash`.

The protected JWS header MUST contain `alg`, `kid`, `typ: "chp-node+jws"`, `b64: false`, and `crit: ["b64"]`. The detached compact serialization stored in `signature.value` is:

```text
BASE64URL(UTF8(protected_header))..BASE64URL(signature)
```

The JWS signing input is:

```text
BASE64URL(UTF8(protected_header)) + "." + UTF8(canonical_signing_input)
```

Signing Profile verifiers MUST reject signatures whose protected header `alg` or `kid` does not match the CHP `signature` envelope.

Supported `1.0.0` algorithms:

- `EdDSA`
- `ES256`

Core requires the `signature` envelope fields. A Signing Profile implementation MUST require them and validate the detached JWS:

| Field | Meaning |
|---|---|
| `type` | `jws` |
| `value` | Detached compact JWS value. |
| `issuer` | Signing issuer. |
| `kid` | Key id for discovery. |
| `alg` | Signing algorithm. |

`signature.issuer`, `signature.kid`, and `signature.alg` MUST match the selected trust registry key metadata.

## Verification Procedure

A Core verifier MUST:

1. Validate the node shape.
2. Canonicalize `payload`.
3. Recompute `payload_hash`.
4. Recompute `node_id` from node core.
5. Check all parent nodes exist for non-genesis nodes.
6. Check required capabilities and critical extensions.

When the Signing Profile is claimed, the verifier MUST additionally discover the signing key through trust registry metadata, verify the detached JWS over the canonical signing input, and check issuer, key, agent, schema issuer, and revocation status. Any required check failure makes the node invalid for that claimed profile.

## Replay Protection

CHP replay protection is history-based:

- `node_id` binds actor, operation, payload hash, parents, and timestamp.
- Parent links prevent moving a node to a different history without detection.
- Append-only log inclusion prevents removing or replacing accepted nodes silently.
- Authorization tokens used for RawRef resolution MUST be short-lived and scoped; token mechanics are defined by the deployment's authorization system.

Old valid nodes remain valid historical statements. They MUST NOT be treated as fresh authorization grants unless replay rules and policy state allow them at the target point in time.
