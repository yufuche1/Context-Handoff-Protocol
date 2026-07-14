# CHP v1.0 Specification (`1.0.0`)

This document is the normative entry point for the Context Handoff Protocol v1.0. Existing v0.1 and `1.0-rc.1` wire artifacts remain accepted during the v1.0 transition.

CHP defines a protocol for passing governed, verifiable, append-only working context between agents, users, and enterprise systems. It does not define an agent runtime, UI, blockchain network, CRDT editor, or enterprise data platform.

## Normative Language

The keywords MUST, MUST NOT, REQUIRED, SHOULD, SHOULD NOT, RECOMMENDED, MAY, and OPTIONAL are to be interpreted as protocol requirement levels.

Documents in `docs/` are normative when referenced by this specification. Examples are informative unless explicitly marked as conformance fixtures.

## 1. Terminology

Defines protocol terms used across CHP, including context, package, node, claim, raw reference, policy, provenance, quality, head, branch, merge, resolver, issuer, subject, actor, and verifier.

## 2. Object Model

Defines the core objects:

- `ContextPackage`
- `ContextNode`
- `Claim`
- `RawRef`
- `Policy`
- `Provenance`
- `Quality`

Detailed object fields live in `docs/object-model.md`.

## 3. ContextNode Operation Vocabulary

Defines allowed `ContextNode.operation` values, payload shapes, replay effects, audit event mapping, and failure modes.

Detailed operation rules live in `docs/operations.md`.

## 4. Schema Model

Defines CHP core schemas, domain schemas, enterprise extensions, schema identifiers, schema versions, and validation expectations.

JSON Schemas live in `schemas/`.

## 5. Identity

Defines user identity, agent identity, organization identity, tenant identity, service identity, scoped subject identifiers, and delegation chains.

Identity rules live in `docs/security.md`.

## 6. Trust Registry

Defines trusted issuers, agent registry, schema issuer registry, public key and JWKS discovery, and revocation registry.

Trust rules live in `docs/security.md`.
Trust registry profile rules live in `docs/trust-registry.md`.

## 7. Authorization

Defines the effective access algorithm and how CHP combines source policy, package policy, requester identity, agent identity, purpose, tenant, time, and revocation status.

Authorization rules live in `docs/authorization.md`.

## 8. RawRef Resolution

Defines how agents resolve `RawRef` objects without embedding raw secrets in context packages.

Resolver statuses:

- `allowed`
- `denied`
- `auth_required`
- `expired`
- `revoked`
- `unavailable`

RawRef resolver rules live in `docs/authorization.md`.

## 9. Provenance

Defines claim-level provenance: which raw references, spans, hashes, agents, users, models, and runs contributed to a claim.

Provenance rules live in `docs/object-model.md`.

## 10. History

Defines append-only context history, parent links, heads, branches, merge nodes, node inclusion, and history rewrite detection.

History rules live in `docs/history.md`.

## 11. Revocation

Defines revocation as new protocol events, not history deletion.

Revocation covers:

- raw access revocation
- context access revocation
- claim invalidation
- claim supersession
- context tombstoning

Revocation rules live in `docs/history.md`.

## 12. Replay

Defines how an implementation reconstructs a `ContextPackage` view from a genesis node to a selected head or timestamp.

Replay rules live in `docs/replay.md`.

## 13. Audit Events

Defines audit event envelope, required event types, downstream invalidation events, and subscription behavior.

Audit event rules live in `docs/audit-events.md`.

## 14. Extensions

Defines stable core fields, enterprise `x-*` extensions, critical and non-critical extensions, `requires`, and versioning rules.

Extension rules live in `docs/extensions.md`.

## 15. API Conventions

Defines shared HTTP API conventions:

- media type and versioning
- request and response envelope
- error object shape
- authentication header expectations
- idempotency key behavior
- pagination shape
- timestamp format
- correlation and audit ids

API conventions live in `docs/api-conventions.md`.

HTTP idempotency is part of the HTTP+JSON profile, not the object model.

## 16. Protocol APIs

Defines CHP HTTP+JSON endpoints:

| Endpoint | Purpose | Defined in |
|---|---|---|
| `POST /contexts` | Create a context with a genesis node. | `docs/api-conventions.md` |
| `GET /contexts/{context_id}` | Return a context view for a selected head or time. | `docs/api-conventions.md` |
| `POST /contexts/{context_id}/nodes` | Append a signed node. | `docs/api-conventions.md` |
| `GET /contexts/{context_id}/heads` | List current branch heads. | `docs/api-conventions.md` |
| `POST /raw/resolve` | Resolve raw refs through scoped authorization. | `docs/authorization.md` |
| `POST /verify` | Verify schema, hashes, signatures, trust, parents, log, revocation, and extensions; the reference server documents placeholder checks separately. | `docs/api-conventions.md` |
| `POST /contexts/{context_id}/replay` | Reconstruct a context view from history. | `docs/api-conventions.md` |
| `POST /subscriptions` | Subscribe to audit/context events. | `docs/audit-events.md` |

All endpoint envelopes, errors, idempotency, pagination, timestamps, and authentication header expectations are defined in `docs/api-conventions.md`.

## 17. Profiles

Defines the core and optional profiles. Profiles do not change CHP core semantics.

- Core and optional profiles: `docs/profiles.md`
- A2A profile: `docs/profiles-a2a.md`
- MCP profile: `docs/profiles-mcp.md`

An implementation MUST NOT claim support for a profile unless it passes that profile's conformance tests.

## 18. Conformance

Defines conformance levels, fixture expectations, and test runner behavior.

Conformance levels are defined in `GOVERNANCE.md`; fixtures and tests live in `conformance/`.

## 19. Security and Privacy Considerations

Summarizes trust, signing, authorization, raw access, revocation, redaction, privacy, and audit risks.

Threat mapping lives in `THREAT_MODEL.md`.

## 20. Versioning

Defines CHP versioning and compatibility expectations.

Versioning policy lives in `GOVERNANCE.md`.

## v1.0 Readiness Criteria

CHP v1.0 is ready when:

- the core protocol requirements use normative RFC 2119-style language;
- the core object model and schemas are frozen for v1.0;
- the canonicalization, hashing, signing, and trust inputs are deterministic;
- the core API profile defines request envelopes, response envelopes, error codes, and idempotency behavior;
- the core replay algorithm is deterministic and conformance-tested;
- RawRef references never imply raw data sharing, and RawRef Resolver Profile behavior is separately conformance-tested;
- required capabilities and critical extensions have deterministic accept/reject behavior;
- optional profiles are clearly separated from core requirements;
- a third-party implementation can run the conformance suite without depending on the reference server internals.
