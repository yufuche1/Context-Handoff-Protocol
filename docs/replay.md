# CHP Replay

Replay reconstructs a `ContextPackage` view from context history. Auditors replay nodes, not summaries.

## Inputs

Replay requires:

- `context_id`;
- genesis node;
- target head when the Selected Head Replay Profile is claimed; otherwise the single latest accepted head for Core replay;
- all ancestor nodes required to reach the target;
- schemas needed to validate packages, nodes, claims, raw refs, policy, and provenance;
- trust registry state for the verification time.

## Output

Replay returns:

- reconstructed `ContextPackage`;
- selected head;
- applied node ids;
- skipped or invalid node ids with reasons;
- verification results;
- unresolved conflicts;
- raw access and claim status summary when available.

## Replay Algorithm

1. Load the genesis node.
2. Verify the genesis node shape, signed-node envelope, hash, node id, and required log inclusion; validate JWS and trust only when the Signing Profile is claimed.
3. Confirm the genesis operation is `create_context`.
4. Initialize the context view from `payload.package`.
5. Load candidate descendant nodes.
6. Keep only nodes that are ancestors of the target head when that optional profile is claimed, or nodes accepted at or before the target timestamp when the Point-in-Time Replay Profile is claimed.
7. Sort nodes in parent-before-child order.
8. For each node:
   - verify schema shape;
   - recompute `payload_hash`;
   - recompute `node_id`;
   - validate the signed-node envelope; validate JWS and trust only when the Signing Profile is claimed;
   - verify parents are already applied;
   - apply the operation effect from `docs/operations.md`;
   - update the head set.
9. Return the reconstructed view and verification report.

Core replay MUST deterministically reconstruct the latest accepted head for a linear append history with one current head. If the accepted node set has multiple current heads and no selected head is supplied by the Selected Head Replay Profile, Core replay MUST reject the request as ambiguous instead of choosing a branch. Point-in-time replay is an optional profile; a Signing Profile replay also uses the same trust-registry state for the same result.

## Operation Effects

Replay uses the operation vocabulary in `docs/operations.md`.

Minimum effects:

| Operation | Replay effect |
|---|---|
| `create_context` | Initializes context view. |
| `append_claims` | Adds claims. |
| `add_raw_ref` | Adds raw refs. |
| `update_quality` | Updates quality summary. |
| `request_consent` | Records pending consent. |
| `grant_consent` | Records scoped consent grant. |
| `deny_consent` | Records consent denial. |
| `revoke_raw_access` | Marks raw refs revoked; `docs/history.md` defines claim degradation details. |
| `revoke_context_access` | Marks subject or scope revoked for future access. |
| `supersede_claim` | Marks old claim superseded and adds replacement. |
| `invalidate_claim` | Marks claims unverified, unsupported, or source revoked. |
| `merge_context` | Creates a merged view and preserves conflicts. |
| `tombstone_context` | Marks context unavailable for normal consumption. |

## Point-In-Time View

Replay by timestamp is OPTIONAL for v1.0 unless the Point-in-Time Replay Profile is claimed.

Point-in-time replay requires a stable node acceptance time source. Implementations that do not maintain acceptance time MUST NOT claim the Point-in-Time Replay Profile.

A point-in-time view is replayed using nodes accepted at or before a target timestamp.

Rules:

- Use the stable node acceptance time maintained by the implementation.
- Do not apply nodes accepted after the target time.
- Do not treat expired grants as active at a later target time.

## Branch Replay

Branch replay targets one head.

Rules:

- Apply only ancestors of the selected head.
- Preserve information that other heads exist when the caller asks for context heads.
- Do not auto-merge sibling branches.

## Merge Replay

Core replay MUST support latest-head replay for a linear append history. Merge replay is required only for implementations claiming the Branch Merge Profile.

A merge replay applies a `merge_context` node with multiple parents.

Rules:

- All merge parents MUST be valid applied heads.
- Conflicts in `payload.conflicts` MUST appear in the reconstructed `quality.conflicts` unless explicitly resolved by the merge payload.
- Claims added by the merge are treated like claims from `append_claims`.

## Verification Report

Replay should report:

- `schema_valid`;
- `hash_valid`;
- `signature_valid`;
- `trust_valid`;
- `parents_valid`;
- `log_valid`;
- `extensions_valid`;
- invalid node reasons.

The reference implementation may return this report as a simple JSON object before defining a richer audit format.
