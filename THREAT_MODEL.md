# CHP Threat Model

This threat model maps CHP `1.0.0` protocol threats to protocol mechanisms. It is intentionally scoped to protocol risks, not implementation-specific cloud, UI, or deployment controls. Existing v0.1 and `1.0-rc.1` reference artifacts remain compatibility inputs during the v1.0 transition.

## Scope

CHP protects governed context handoff. It does not protect every raw system, every enterprise identity provider, or every agent runtime. CHP assumes transport security such as TLS or mTLS at deployment time and defines object-level and history-level checks above that transport.

## Threat Mapping

| Threat | Impact | CHP mechanism | Residual risk |
|---|---|---|---|
| Context tampering | A receiver may trust modified claims, raw references, policies, or history. | Canonical JSON, payload hash, node hash, JWS-style signature, trusted issuer verification, parent hash verification. | Compromised trusted signing keys can still sign bad data until revoked. |
| Fake issuer / fake agent | A malicious party may impersonate a known agent, schema issuer, or service. | Identity model, delegation chain, trust registry, public key/JWKS discovery, issuer revocation registry. | Registry governance and key custody remain operational responsibilities. |
| Raw data over-sharing | A context handoff may disclose more source data than required. | RawRef by default, no implicit raw sharing, purpose-bound policy, redaction model, resolver-mediated access. | A resolver implementation can still over-return raw data if it ignores policy. |
| Unauthorized RawRef resolution | An agent may access evidence it should not see. | Effective access intersection, requester identity, agent identity, purpose, tenant, expiry, revocation status, resolver statuses. | External source systems MUST enforce their own ACLs consistently. |
| Token replay | A stolen or replayed token may be used to resolve raw data. | Short-lived scoped tokens, timestamp rules, replay protection, optional sender-constrained token mechanisms in deployments. | CHP defines expectations but does not replace OAuth/OIDC infrastructure. |
| Revoked raw still trusted downstream | A claim may remain trusted after its source is no longer accessible or authorized. | `revoke_raw_access` operation, claim degradation statuses, replay rules, downstream invalidation events. | Previously read raw cannot be made unread; CHP can only degrade future trust and audit usage. |
| Summary unsupported by evidence | A generated summary may contain unsupported, stale, or hallucinated claims. | Claim-level provenance, `unsupported` and `unverified` statuses, quality metadata, replay validation. | CHP records evidence and status; it cannot prove real-world truth by itself. |
| Cross-system user correlation | Context packages may leak stable user identifiers across systems. | Scoped subject identifiers, internal audit indirection, data minimization guidance. | Poor deployments may still place real user IDs in cross-agent packages. |
| Schema extension abuse | A producer may hide critical semantics in unknown extension fields. | Stable core fields, `x-*` extension namespacing, `requires`, critical extension rejection, schema versioning. | Business semantics in domain schemas still need governance and review. |
| History rewrite | A malicious system may remove, reorder, or replace prior context nodes. | Append-only DAG, parent hash links, node inclusion checks, optional transparency log profile, replay from genesis to head. | Fully independent public consensus is out of scope for CHP v1.0. |

## Design Assumptions

- CHP context is shared intentionally through a protocol API or profile.
- Raw data is not copied by default; it is referenced through `RawRef`.
- Every important claim should carry provenance or be marked unsupported.
- Revocation is a new event, not deletion of historical nodes.
- A2A, MCP, email, workflow systems, and UI products can carry CHP pointers, but they do not change CHP core semantics.

## Out of Scope

- UI abuse and phishing flows.
- Prompt injection defenses inside agent runtimes.
- Enterprise IAM product selection.
- Data residency enforcement.
- Public blockchain consensus.
- Real-time collaborative text editing.
