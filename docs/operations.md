# CHP ContextNode Operations

Every `ContextNode.operation` value MUST come from this vocabulary in CHP v1.0. Unknown operations are invalid unless a future extension explicitly marks them as supported through `requires`.

Implementations MUST reject unknown operation names unless an accepted required capability explicitly defines that operation.
Implementations MUST reject operation payloads that omit required fields.
Implementations MUST NOT mutate existing nodes when applying an operation.

Each operation defines:

- required payload fields;
- affected object types;
- replay effect;
- audit event mapping;
- failure modes.

`merge_context` is a Branch Merge Profile operation. `request_consent`, `grant_consent`, and `deny_consent` are Consent Profile operations in v1.0 unless moved into core by a future release decision.

## Operation Table

| Operation | Required payload fields | Affected object types | Replay effect | Audit event | Failure modes |
|---|---|---|---|---|---|
| `create_context` | `package` | `ContextPackage` | Initializes a new context view and first head. | `chp.context.created` | Context already exists; invalid package; missing policy. |
| `append_claims` | `claims` | `Claim` | Adds claims to the current view. | `chp.claims.appended` | Duplicate claim id; invalid claim; missing provenance. |
| `add_raw_ref` | `raw_refs` | `RawRef` | Adds raw references to the current view. | `chp.raw_refs.added` | Duplicate raw ref id; invalid resolver; invalid access hint. |
| `update_quality` | `quality` | `Quality` | Updates package-level quality summary. | `chp.quality.updated` | Quality references unknown claims or raw refs. |
| `request_consent` | `request_id`, `raw_ref_ids`, `requested_actions`, `purpose`, `requested_by` | `RawRef`, `Policy` | Records a pending consent request. | `chp.consent.requested` | Unknown raw ref; purpose not allowed by package policy. |
| `grant_consent` | `request_id`, `grant_id`, `scope`, `expires_at`, `granted_by` | `Policy`, `RawRef` | Marks consent as granted for scoped access. | `chp.consent.granted` | Unknown request; grant wider than requested; expired grant. |
| `deny_consent` | `request_id`, `reason`, `denied_by` | `Policy`, `RawRef` | Marks consent as denied and leaves raw unresolved. | `chp.consent.denied` | Unknown request; already granted or denied. |
| `revoke_raw_access` | `raw_ref_ids`, `reason`, `revoked_by` | `RawRef`, `Claim`, `Quality` | Marks raw access revoked and triggers dependent claim degradation during replay. | `chp.raw.revoked` | Unknown raw ref; revocation actor not authorized. |
| `revoke_context_access` | `subject`, `reason`, `revoked_by` | `Policy`, `ContextPackage` | Prevents future access for the subject or scope. | `chp.context_access.revoked` | Unknown subject; revocation actor not authorized. |
| `supersede_claim` | `old_claim_id`, `new_claim` | `Claim` | Marks old claim as `superseded` and adds replacement claim. | `chp.claim.superseded` | Unknown old claim; replacement lacks provenance. |
| `invalidate_claim` | `claim_ids`, `reason`, `invalidated_by` | `Claim`, `Quality` | Marks claims as `unverified`, `unsupported`, or `source_revoked` according to reason. | `chp.claim.invalidated` | Unknown claim; invalid status transition. |
| `merge_context` | `merged_heads`, `merge_policy`, `claims_added`, `conflicts` | `ContextPackage`, `Claim`, `Quality` | Creates a new head from multiple parents and preserves conflicts. | `chp.context.merged` | Unknown head; missing parent; silent conflict resolution. |
| `tombstone_context` | `reason`, `tombstoned_by`, `retain_audit_hash` | `ContextPackage`, `Policy`, `Quality` | Marks context unavailable for normal consumption while preserving audit proof. | `chp.context.tombstoned` | Tombstone actor not authorized; missing retention rule. |

## create_context

Purpose: create the genesis view for a context.

Required payload fields:

- `package`

Replay effect: initializes the context view and sets the node as the first head.

Audit event: `chp.context.created`.

Failure modes: context already exists, package is invalid, package policy is missing.

## append_claims

Purpose: add one or more claims.

Required payload fields:

- `claims`

Replay effect: appends claims to the current view. Duplicate `claim_id` values fail replay unless the later operation is `supersede_claim`.

Audit event: `chp.claims.appended`.

Failure modes: duplicate claim id, invalid claim, missing provenance.

## add_raw_ref

Purpose: add references to raw source data.

Required payload fields:

- `raw_refs`

Replay effect: appends raw refs to the current view.

Audit event: `chp.raw_refs.added`.

Failure modes: duplicate raw ref id, invalid resolver, invalid access hint.

## update_quality

Purpose: update package-level quality summary.

Required payload fields:

- `quality`

Replay effect: replaces the current package-level quality summary with the new summary.

Audit event: `chp.quality.updated`.

Failure modes: quality references unknown claims or raw refs.

## request_consent (Consent Profile operation)

Purpose: record that raw access needs user or administrator approval.

Required payload fields:

- `request_id`
- `raw_ref_ids`
- `requested_actions`
- `purpose`
- `requested_by`

Replay effect: records pending consent for the referenced raw refs.

Audit event: `chp.consent.requested`.

Failure modes: unknown raw ref, purpose not allowed by package policy.

## grant_consent (Consent Profile operation)

Purpose: grant scoped raw access.

Required payload fields:

- `request_id`
- `grant_id`
- `scope`
- `expires_at`
- `granted_by`

Replay effect: marks the consent request as granted for a limited scope and time.

Audit event: `chp.consent.granted`.

Failure modes: unknown request, grant wider than requested, expired grant.

## deny_consent (Consent Profile operation)

Purpose: deny scoped raw access.

Required payload fields:

- `request_id`
- `reason`
- `denied_by`

Replay effect: marks the consent request as denied.

Audit event: `chp.consent.denied`.

Failure modes: unknown request, request already granted or denied.

## revoke_raw_access

Purpose: revoke access to raw references.

Required payload fields:

- `raw_ref_ids`
- `reason`
- `revoked_by`

Replay effect: marks raw refs as revoked. Claims derived from those raw refs degrade during replay.

Audit event: `chp.raw.revoked`.

Failure modes: unknown raw ref, revocation actor not authorized.

## revoke_context_access

Purpose: revoke future context access for a subject or scope.

Required payload fields:

- `subject`
- `reason`
- `revoked_by`

Replay effect: updates access state so the subject or scope cannot consume the context going forward.

Audit event: `chp.context_access.revoked`.

Failure modes: unknown subject, revocation actor not authorized.

## supersede_claim

Purpose: replace an earlier claim with a new claim without deleting history.

Required payload fields:

- `old_claim_id`
- `new_claim`

Replay effect: marks the old claim as `superseded` and adds the new claim.

Audit event: `chp.claim.superseded`.

Failure modes: unknown old claim, replacement lacks provenance.

## invalidate_claim

Purpose: mark one or more claims as no longer reliable.

Required payload fields:

- `claim_ids`
- `reason`
- `invalidated_by`

Replay effect: marks claims as `unverified`, `unsupported`, or `source_revoked` according to the reason.

Audit event: `chp.claim.invalidated`.

Failure modes: unknown claim, invalid status transition.

## merge_context

Purpose: create a new head from multiple branch heads.

Required payload fields:

- `merged_heads`
- `merge_policy`
- `claims_added`
- `conflicts`

Replay effect: creates a merged context view from multiple parents. Conflicts are preserved unless the merge policy explicitly records a resolution.

Audit event: `chp.context.merged`.

Failure modes: unknown head, missing parent, silent conflict resolution.

## tombstone_context

Purpose: mark a context unavailable for normal use while preserving audit proof.

Required payload fields:

- `reason`
- `tombstoned_by`
- `retain_audit_hash`

Replay effect: records `quality.tombstone` so consumers can disable normal consumption while retaining audit proof.

Audit event: `chp.context.tombstoned`.

Failure modes: tombstone actor not authorized, missing retention rule.
