# CHP Enterprise Context Gateway Profile

The Enterprise Context Gateway Profile is an OPTIONAL CHP profile for enterprise-safe context handoff.

Core CHP lets a receiver consume a portable, verifiable context package. This profile defines how that package can remain useful in enterprise environments where raw sources stay inside governed systems and are resolved only through audited, short-lived, policy-bound gateway grants.

This profile does not define a storage layer, UI layer, IAM system, consent service, or agent runtime.

## Profile Identifier

Implementations claiming this profile use:

```text
chp.profile.enterprise_context_gateway.v1
```

This is a candidate optional profile until Enterprise Context Gateway conformance tests are published. Implementations MAY follow this document for interoperability, but MUST NOT claim support for this profile until they also pass the profile's conformance tests.

## Package Layers

Enterprise handoff packages SHOULD separate these layers:

| Layer | Purpose |
|---|---|
| `envelope` | Packet id, task id, workspace, CHP version, hash, and routing metadata. |
| `preview` | Redacted summary, steps, decisions, risks, and source cards safe to display without raw access. |
| `raw_refs` | Enterprise source pointers without embedded raw content. |
| `policy` | Who may resolve which sources, for what purpose, and until when. |

The `preview` layer MUST be carried in `ContextPackage.extensions` under the extension key `x-chp-display-manifest-v1` when this profile is used.

## Display Manifest

Receivers need useful context before resolving raw data. Implementations following this profile MUST provide a display manifest at `ContextPackage.extensions["x-chp-display-manifest-v1"]` with:

| Field | Meaning |
|---|---|
| `title` | Human-readable context title. |
| `summary` | Redacted working summary. |
| `key_decisions` | Decisions already made. |
| `next_steps` | Suggested continuation steps. |
| `risks` | Known blockers, uncertainty, compliance concerns, or missing evidence. |
| `source_cards` | Redacted source descriptions linked to `raw_ref_id` values. |
| `agent_step_manifest` | Redacted list of agent actions or workflow steps needed to understand the handoff. |

Display manifest content MUST NOT include raw content unless that content is already authorized for the receiver and safe for the package audience.

Example:

```json
{
  "title": "Renewal risk review for account 1842",
  "summary": "The renewal appears at risk because support volume increased and pricing approval is pending.",
  "key_decisions": ["Do not offer discount until procurement confirms seat count."],
  "next_steps": ["Review support trend source card.", "Ask account owner for updated procurement timeline."],
  "risks": ["Support ticket details require enterprise access."],
  "source_cards": [
    {
      "raw_ref_id": "raw_ticket_8841",
      "source_type": "ticket",
      "label": "Support trend summary",
      "status": "restricted",
      "available_modes": ["metadata", "redacted_excerpt"]
    }
  ],
  "agent_step_manifest": [
    {
      "step_id": "step_001",
      "actor": "agent:renewal-risk-agent",
      "summary": "Compared renewal notes with recent support trend metadata.",
      "source_refs": ["raw_ticket_8841"]
    }
  ]
}
```

## Gateway Resolver Modes

RawRef `resolver` values identify a Context Gateway service or service id, not a reusable raw URL or secret.

Gateway resolution requests MUST declare one or more modes:

| Mode | Meaning |
|---|---|
| `metadata` | Return source metadata only. |
| `redacted_excerpt` | Return policy-minimized excerpts or fields. |
| `step_detail` | Return details needed to inspect a specific agent or workflow step. |
| `full_raw` | Return full source data when explicitly authorized. |

Gateways MUST return the least revealing mode that satisfies the authorized request.

Requests declare modes with `requested_modes`:

```json
{
  "context_id": "ctx_renewal_001",
  "raw_ref_ids": ["raw_ticket_8841"],
  "requested_actions": ["resolve_raw"],
  "requested_modes": ["metadata", "redacted_excerpt"],
  "purpose": "renewal_risk_analysis"
}
```

`requested_modes` refines the existing RawRef resolver request shape. `requested_actions` states the authorized action category, while `requested_modes` states the maximum reveal modes requested for that action.

## Short-Lived Grants

Downstream agents MUST NOT receive permanent raw pointers. A Context Gateway MAY issue a short-lived grant after evaluating policy, requester identity, agent identity, task, purpose, and source state.

A grant MUST include:

| Field | Meaning |
|---|---|
| `grant_id` | Unique grant identifier. |
| `subject` | User or scoped subject. |
| `agent` | Authorized agent. |
| `task_id` | Task or workflow id bound to the grant. |
| `purpose` | Allowed purpose. |
| `raw_ref_ids` | RawRefs covered by the grant. |
| `modes` | Allowed resolver modes. |
| `expires_at` | Expiry timestamp. |
| `issuer` | Gateway, policy service, or consent service that issued the grant. |
| `audit_id` | Audit event id for issuance. |

Grants MUST NOT exceed the source policy, package policy, requested purpose, or original approval scope.

## Gateway Responses

Gateways MUST use the RawRef resolver statuses defined in `docs/authorization.md`.

Denied or degraded responses SHOULD use stable reason strings:

| Reason | Meaning |
|---|---|
| `source_restricted` | Source exists but is not visible to this requester. |
| `grant_expired` | Grant or policy has expired. |
| `purpose_not_allowed` | Requested purpose is outside policy. |
| `enterprise_access_required` | Receiver needs enterprise authentication or approval. |
| `source_unavailable` | Source system or object cannot be reached. |

## Audit Metadata

Every gateway resolve request and outcome MUST emit audit metadata without raw content unless raw inclusion is explicitly authorized for audit workflows.

Audit metadata SHOULD include:

- `audit_id`;
- `context_id`;
- `raw_ref_id`;
- `source_type`;
- `requested_mode`;
- `granted_mode`;
- `actor`;
- `agent`;
- `task_id`;
- `purpose`;
- `decision`;
- `reason`;
- `created_at`.

Downstream tools may receive audit ids and decision metadata without receiving raw source content.

Gateway-specific event types, such as `chp.gateway.grant.issued`, are required only for implementations claiming this profile after conformance tests exist.

## Degradation Behavior

Receivers MUST be able to use the redacted package when the gateway is unavailable or raw access is denied.

Recommended display states:

| State | Meaning |
|---|---|
| `source_restricted` | Source exists but is not visible under current authorization. |
| `source_expired` | Source or grant expired. |
| `enterprise_access_required` | Enterprise sign-in, approval, or network access is required. |
| `source_unavailable` | Gateway or source system is unavailable. |

When raw data cannot be resolved, receivers SHOULD show the display manifest, source cards, and degradation state instead of failing the whole handoff.

## Compatibility

This profile requires no CHP v1.0 core schema or reference server changes. The display manifest uses `ContextPackage.extensions`, and gateway fields extend the RawRef resolver profile for implementations that opt into this candidate profile.
