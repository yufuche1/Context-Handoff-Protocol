# CHP History

This document defines CHP v1.0 append-only history, parent links, branch heads, merge nodes, and append-only log expectations.

## ContextNode Data Contract

A `ContextNode` is one immutable event in a context history.

| Field | Required | Meaning |
|---|---:|---|
| `node_id` | yes | Content-derived node identifier. |
| `context_id` | yes | Context this node belongs to. |
| `parents` | yes | Parent node ids. Empty only for `create_context`. |
| `operation` | yes | Operation name from `docs/operations.md`. |
| `payload` | yes | Operation-specific payload. |
| `payload_hash` | yes | Hash of the canonical payload. |
| `created_by` | yes | Actor that created the node. |
| `created_at` | yes | Creation timestamp. |
| `signature` | yes | Signed-node envelope; JWS validation is required only by the Signing Profile. |

Core implementations MUST validate the signed-node envelope and deterministic hashes/node ids before accepting a node. Nodes are never edited after creation. Corrections, revocations, supersession, merges, and tombstones are represented by later nodes.

## Append-Only DAG

CHP history is an append-only directed acyclic graph.

Rules:

- A context MUST have exactly one `create_context` genesis node.
- The genesis node MUST have `parents: []`.
- Every non-genesis node MUST have at least one parent.
- Every parent MUST belong to the same `context_id`.
- A node MUST NOT list the same parent twice.
- A node MUST NOT create a cycle.
- Existing nodes are immutable.

Append-only means no operation edits a prior node. A later node can supersede, revoke, invalidate, merge, or tombstone prior state, but the earlier node remains part of the audit history.

## Heads

A head is a node with no accepted child in a selected branch view.

When replay accepts a new node:

- remove each parent from the current head set;
- add the new node as a head.

If two children share the same parent, the context has multiple heads and therefore multiple branches.

## Branches

A branch is a path from genesis to a head.

Branches are normal in CHP. The protocol does not require automatic merge. Consumers may choose a head explicitly, read all heads, or request a merge node.

## Merge Nodes

A `merge_context` node has multiple parents.

Rules:

- `parents` MUST contain the heads being merged.
- `payload.merged_heads` MUST match the parent heads.
- `payload.merge_policy` records how the merge was chosen, such as `human_reviewed` or `merge_agent_reviewed`.
- `payload.conflicts` records unresolved or resolved conflicts.
- Conflicts MUST NOT be silently discarded.

Merge creates a new node and a new head. It never rewrites either parent branch.

## Append-Only Log Requirement

Every accepted node MUST be recorded in an append-only node log for its context.

Minimum log entry:

| Field | Meaning |
|---|---|
| `context_id` | Context id. |
| `node_id` | Accepted node id. |
| `parents` | Parent node ids. |
| `accepted_at` | Log acceptance timestamp. |
| `accepted_by` | Service that accepted the node. |

The minimum reference implementation may use a local append-only table or file. Production deployments should support inclusion and consistency proofs or an equivalent tamper-evident log.

Verification MUST fail when:

- a non-genesis parent is missing;
- a node is not present in the log when log verification is required;
- a logged node's parent set differs from the node content;
- the log shows a revoked issuer/key at the accepted time.

## History Rewrite Detection

CHP detects history rewrite through:

- parent hash links in `parents`;
- content-derived `node_id`;
- object signatures;
- append-only node log inclusion;
- replay from genesis to selected head.

A rewritten history will either produce different node ids, missing parent links, signature failures, or log inconsistency.

## Operation Ordering

Replay order MUST respect parent-before-child causality.

When multiple nodes are causally independent, implementations MUST use deterministic ordering:

1. `created_at`;
2. `node_id` lexical order as a tie-breaker.

This deterministic order is only for building a view; it does not imply one branch is more authoritative than another.

## Revocation Operations

Revocation is represented as later nodes. It never deletes historical nodes.

Supported revocation-related operations:

| Operation | Effect |
|---|---|
| `revoke_raw_access` | Future RawRef resolution fails with `revoked`; dependent claims degrade during replay. |
| `revoke_context_access` | Future context access for a subject or scope is denied. |
| `supersede_claim` | Earlier claim remains historical but is no longer the active claim. |
| `invalidate_claim` | Claims are marked unreliable for a stated reason. |
| `tombstone_context` | Context is unavailable for normal use while retaining audit proof. |

## Claim Degradation Rules

Replay MUST compute claim status from the latest applicable node state.

Claim statuses:

| Status | Meaning |
|---|---|
| `active` | Claim is currently usable. |
| `unsupported` | Claim lacks sufficient evidence. |
| `unverified` | Claim needs re-verification before use. |
| `source_revoked` | At least one required source raw ref is revoked. |
| `stale` | Claim may be outdated. |
| `superseded` | Claim was replaced by a later claim. |
| `conflicted` | Claim conflicts with another unresolved claim. |

Status precedence, from strongest to weakest:

1. `superseded`
2. `source_revoked`
3. `conflicted`
4. `unverified`
5. `unsupported`
6. `stale`
7. `active`

If a claim has multiple applicable degradation reasons, replay uses the strongest status.

## Raw Revocation Effect

When replay applies `revoke_raw_access`:

1. Mark each `raw_ref_id` as revoked.
2. Find claims whose `derived_from.raw_ref_id` references a revoked raw ref.
3. Change those claims to `source_revoked` unless they are already `superseded`.
4. Add affected claim ids to `quality.raw_access_status` or `quality.unsupported_claims`.
5. Emit or expose downstream invalidation through audit event rules.

Raw revocation does not erase summaries or prior claims. It changes future trust and resolution behavior.

## Context Revocation Effect

When replay applies `revoke_context_access`, the context view remains auditable, but normal consumers matching the revoked subject or scope MUST be denied access.

Auditors may still replay the history when authorized by audit policy.

## Supersession Effect

When replay applies `supersede_claim`:

1. Mark `old_claim_id` as `superseded`.
2. Add `new_claim` as the active replacement.
3. Preserve both claims in audit history.

## Invalidation Effect

When replay applies `invalidate_claim`, each listed claim changes to the status implied by `reason`.

Required reason mapping:

| Reason | Status |
|---|---|
| `missing_evidence` | `unsupported` |
| `needs_reverification` | `unverified` |
| `source_access_revoked` | `source_revoked` |
| `outdated` | `stale` |
| `conflict_detected` | `conflicted` |

## Tombstone Effect

When replay applies `tombstone_context`, the context is marked unavailable for normal consumption. The node id, tombstone reason, and retained audit hash remain available to authorized auditors.
