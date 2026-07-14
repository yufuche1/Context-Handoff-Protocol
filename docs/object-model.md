# CHP Object Model

This document defines the CHP v1.0 data contract at field level. JSON Schema validation is defined later in `schemas/`; this document defines meaning. Existing v0.1 and `1.0-rc.1` wire artifacts remain accepted during the v1.0 transition.

## Design Rules

- A `ContextPackage` is the current consumable view.
- A `ContextNode` is the immutable event that changes that view.
- A `Claim` is the unit of factual or interpretive content.
- A `RawRef` points to source data; it does not copy raw data by default.
- A `Policy` describes intended access limits; enforcement happens through source systems and resolvers.
- `Provenance` answers who or what produced a claim and from which sources.
- `Quality` tells consumers whether context is fresh, complete, conflicted, degraded, or unsupported.

## ContextPackage

A `ContextPackage` is the current view a consumer reads before deciding whether to resolve raw evidence or append more work.

| Field | Required | Meaning |
|---|---:|---|
| `context_id` | yes | Stable identifier for one evolving context. |
| `chp_version` | yes | CHP protocol version used by this package. |
| `schema` | yes | Domain schema identifier, including version. |
| `purpose` | yes | Purpose for which the context was created or shared. |
| `heads` | yes | Current branch heads as `ContextNode.node_id` values. |
| `claims` | yes | Current claims available in this view. |
| `raw_refs` | yes | Raw evidence references used by claims or available for follow-up. |
| `policy` | yes | Package-level policy constraints. |
| `provenance` | yes | Package-level creation provenance. Claim-level provenance remains on claims. |
| `quality` | yes | Package-level quality and degradation summary. |
| `extensions` | no | Non-core extension fields, governed by `docs/extensions.md`. |

Implementations MUST reject a `ContextPackage` that omits any required field.

`ContextPackage` is not the source of truth. It is rebuilt from context nodes during replay.

## ContextNode

A `ContextNode` records one immutable change to a context.

| Field | Required | Meaning |
|---|---:|---|
| `node_id` | yes | Content-derived identifier for the node. |
| `context_id` | yes | Context this node belongs to. |
| `parents` | yes | Parent node ids. Empty only for genesis/create nodes. |
| `operation` | yes | Operation name from `docs/operations.md`. |
| `payload` | yes | Operation-specific data. |
| `payload_hash` | yes | Hash of canonicalized payload. |
| `created_by` | yes | Actor reference for the user, agent, or service that created the node. |
| `created_at` | yes | Creation timestamp. |
| `signature` | yes | Object signature over the signed node input. |

Implementations MUST reject a `ContextNode` that omits any required field.

Core requires the complete signed-node envelope (`signature.type`, `signature.value`, `signature.issuer`, `signature.kid`, and `signature.alg`) plus deterministic `payload_hash` and `node_id` validation. Real JWS validation and trust-registry lookup are required only by the Signing Profile.

Nodes are append-only. Existing nodes are never edited to represent revocation, correction, merge, or deletion.

## Claim

A `Claim` is a fact, conclusion, decision, question, or assertion carried in a context.

| Field | Required | Meaning |
|---|---:|---|
| `claim_id` | yes | Stable id within the context. |
| `type` | yes | Claim category, such as `fact`, `conclusion`, `decision`, or `question`. |
| `text` | yes | Human-readable claim text. |
| `structured_value` | no | Optional machine-readable value. |
| `confidence` | yes | Producer confidence, such as `low`, `medium`, or `high`. |
| `status` | yes | Trust state, such as `active`, `unsupported`, `unverified`, `source_revoked`, `stale`, `superseded`, or `conflicted`. |
| `derived_from` | yes | Evidence links, normally `RawRef` ids plus spans and hashes. |
| `generated_by` | yes | Agent, model, tool, or run that generated the claim. |
| `attributed_to` | no | Scoped subject ids to whom the claim is attributed. |
| `created_at` | yes | Claim creation timestamp. |

Important claims should be traceable to evidence or explicitly marked unsupported.

## RawRef

A `RawRef` identifies source material without copying raw data into the context package by default.

Consumers MUST treat `RawRef` as a reference, not embedded raw data.

| Field | Required | Meaning |
|---|---:|---|
| `raw_ref_id` | yes | Stable id used by claims and resolver requests. |
| `source_type` | yes | Source category, such as `conversation`, `document`, `ticket`, `url`, or `custom`. |
| `source_uri` | yes | Opaque URI or source locator understood by the resolver. |
| `span` | no | Message range, page range, field list, byte range, or other source slice. |
| `content_hash` | no | Hash of referenced content or slice when available. |
| `resolver` | yes | Endpoint or service id used to request raw access. |
| `access_hint` | yes | Intended action, scope, purpose, expiry, and audience hints. |
| `retention_hint` | no | Retention, deletion, or legal-hold hint for this reference. |

The resolver decides whether raw can be returned, redacted, denied, or treated as revoked.

## Policy

A `Policy` describes package-level access constraints. It is not a replacement for source-system authorization.

| Field | Required | Meaning |
|---|---:|---|
| `subject` | yes | User or scoped subject on whose behalf access is requested or granted. |
| `agent` | yes | Agent identity allowed to use the package or raw refs. |
| `organization` | no | Organization boundary. |
| `tenant` | no | Tenant boundary for multi-tenant deployments. |
| `actions` | yes | Allowed actions, such as `read_context`, `append_node`, or `resolve_raw`. |
| `purpose` | yes | Purpose allowed by this policy. |
| `scope` | yes | Context, claim, raw, or field-level scope. |
| `expires_at` | no | Expiry timestamp. |
| `constraints` | no | Additional structured constraints. |

Effective access is computed as an intersection, not inherited automatically.

## Provenance

`Provenance` records who or what generated an object and which source references were used.

| Field | Required | Meaning |
|---|---:|---|
| `user` | no | Scoped user identity reference. |
| `agent` | yes | Agent identity reference. |
| `model` | no | Model or model family reference. |
| `run` | no | Execution or trace id. |
| `sources` | no | Source references used by this object. |
| `scoped_subject` | no | Pseudonymous subject id used across agent boundaries. |

Internal audit systems may resolve scoped identifiers to real identities. Cross-agent packages should avoid unnecessary stable user ids.

## Quality

`Quality` summarizes how much a consumer should trust and rely on a context view.

| Field | Required | Meaning |
|---|---:|---|
| `confidence` | yes | Overall confidence in the current view. |
| `freshness` | yes | Timestamp or duration describing how current the view is. |
| `completeness` | yes | Completeness level or missing areas. |
| `staleness` | no | Known stale areas. |
| `conflicts` | no | Conflicting claim ids or unresolved merge conflicts. |
| `unsupported_claims` | no | Claim ids without sufficient evidence. |
| `raw_access_status` | no | Summary of raw availability, denial, expiry, or revocation. |
| `tombstone` | no | Tombstone reason, actor, and retained audit hash when normal consumption is disabled. |

Quality does not prove truth. It makes evidence gaps and degradation visible.
