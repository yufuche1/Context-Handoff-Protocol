# CHP Authorization

This document defines CHP v1.0 effective access, RawRef resolution, consent, and redaction rules.

Implementations that resolve raw data MUST claim the RawRef Resolver Profile. Consent operations are OPTIONAL for v1.0 unless the Consent Profile is claimed.

Consent flow is part of the optional Consent Profile. Core RawRef resolution still MUST deny access when required authorization is missing.

Enterprise deployments that expose gateway-mediated display, resolver modes, and short-lived grants may also claim the optional Enterprise Context Gateway Profile defined in `docs/profiles-enterprise-context-gateway.md`.

## Policy Data Contract

A `Policy` describes intended access constraints for context package and raw reference usage.

| Field | Required | Meaning |
|---|---:|---|
| `subject` | yes | User or scoped subject associated with the access. |
| `agent` | yes | Agent identity allowed by the policy. |
| `organization` | no | Organization boundary. |
| `tenant` | no | Tenant boundary. |
| `actions` | yes | Allowed action names. |
| `purpose` | yes | Allowed use purpose. |
| `scope` | yes | Context, claim, raw ref, span, or field scope. |
| `expires_at` | no | Expiry timestamp. |
| `constraints` | no | Additional structured constraints. |

Raw data permissions are not inherited from a context handoff. Effective access is the intersection of source policy, package policy, requester identity, agent identity, purpose, time, tenant, and revocation status.

## Effective Access Algorithm

Raw access is never inherited automatically from receiving a context package.

Effective access is:

```text
source_policy
INTERSECT package_policy
INTERSECT requester_identity_policy
INTERSECT agent_identity_policy
INTERSECT purpose_policy
INTERSECT tenant_policy
INTERSECT time_policy
INTERSECT revocation_state
```

An implementation MUST deny or require authorization when any input is missing and the missing input is required for the requested action.

Minimum inputs:

| Input | Meaning |
|---|---|
| `source_policy` | Policy from the raw source system. |
| `package_policy` | Policy carried by `ContextPackage.policy`. |
| `requester_identity` | User, scoped subject, agent, service, organization, and tenant making the request. |
| `agent_identity` | Agent acting directly or through delegation. |
| `purpose` | Declared use purpose for the request. |
| `action` | Requested action, such as `read_excerpt`, `read_full`, or `resolve_raw`. |
| `scope` | Context id, raw ref ids, spans, fields, or max reveal level. |
| `now` | Evaluation time. |
| `revocation_state` | Raw, claim, context, issuer, key, and consent revocation state. |

Decision order:

1. Resolve requester and agent identity.
2. Validate delegation chain.
3. Check tenant and organization boundaries.
4. Check requested action.
5. Check requested purpose.
6. Check source and package scopes.
7. Check expiry.
8. Check revocation state.
9. Determine reveal level: none, metadata, excerpt, redacted, or full.

The most restrictive result wins.

## RawRef Resolver API

Endpoint:

```http
POST /raw/resolve
```

Purpose: resolve one or more `RawRef` objects through scoped authorization. The context package MUST NOT embed a reusable raw secret.

Request body:

```json
{
  "context_id": "ctx_renewal_001",
  "raw_ref_ids": ["raw_ticket_8841"],
  "requested_actions": ["read_excerpt"],
  "purpose": "renewal_risk_analysis",
  "requester": {
    "user": "subject:acct_team_scoped",
    "agent": "agent:renewal-risk-agent",
    "tenant": "tenant:example-prod"
  },
  "delegation_chain": [],
  "max_scope": "quoted_spans_only"
}
```

Response statuses:

| Status | Meaning | Response data |
|---|---|---|
| `allowed` | Request is authorized. | Raw, excerpt, or redacted data. |
| `denied` | Request is not authorized. | Denial reason, no raw data. |
| `auth_required` | Human or admin approval is required. | Consent request id and approval URI or service hint. |
| `expired` | Required grant, token, policy, or reference expired. | Expiry reason. |
| `revoked` | Raw ref, consent, context access, issuer, or key is revoked. | Revocation reason. |
| `unavailable` | Source system or raw object cannot be reached. | Availability reason. |

Allowed response body:

```json
{
  "status": "allowed",
  "context_id": "ctx_renewal_001",
  "resolved": [
    {
      "raw_ref_id": "raw_ticket_8841",
      "reveal": "excerpt",
      "content": "Ticket excerpt visible to this requester.",
      "content_hash": "sha256:ticket8841hash",
      "redactions": []
    }
  ],
  "audit_id": "audit_001"
}
```

Denied-like response body:

```json
{
  "status": "denied",
  "context_id": "ctx_renewal_001",
  "raw_ref_id": "raw_ticket_8841",
  "reason": "purpose_not_allowed",
  "audit_id": "audit_002"
}
```

## Consent Flow

Consent is required when policy allows possible access but requires a human or administrator decision.

Flow:

1. Consumer calls `POST /raw/resolve`.
2. Resolver returns `auth_required`.
3. Resolver or policy service appends `request_consent`.
4. User or admin approves or denies.
5. Approval appends `grant_consent`; denial appends `deny_consent`.
6. Resolver issues or recognizes a short-lived scoped grant.
7. Consumer retries `POST /raw/resolve`.
8. Resolver emits audit events for request and decision.

Consent grants MUST include:

- `grant_id`;
- approved subject or agent;
- raw ref ids;
- actions;
- purpose;
- scope;
- expiry;
- approver identity.

Consent grants MUST NOT exceed the original request or source policy.

## Redaction Model

Resolvers may return less than full raw data.

Reveal levels:

| Reveal | Meaning |
|---|---|
| `none` | No raw content returned. |
| `metadata` | Only source metadata returned. |
| `excerpt` | Quoted spans or selected fields returned. |
| `redacted` | Content returned with masking. |
| `full` | Full raw object returned. |

The Enterprise Context Gateway Profile refines these reveal levels into resolver modes such as `metadata`, `redacted_excerpt`, `step_detail`, and `full_raw`.

Enterprise gateway requests use `requested_modes` to declare those resolver modes while retaining `requested_actions` for the authorization action category.

Redaction reasons:

- PII masking;
- field-level policy;
- purpose-based minimization;
- tenant boundary;
- source system rule;
- legal or compliance hold.

Redacted responses should include enough metadata for audit:

```json
{
  "raw_ref_id": "raw_ticket_8841",
  "reveal": "redacted",
  "content": "Customer reported [REDACTED] performance issue.",
  "redactions": [
    {
      "type": "pii",
      "field": "customer_identifier",
      "reason": "not_needed_for_purpose"
    }
  ]
}
```

## Resolver Requirements

A conforming resolver MUST:

- evaluate effective access at request time;
- return one of the required statuses;
- never rely only on a hint inside `RawRef`;
- emit audit events for resolve requests and outcomes;
- avoid returning full raw when excerpt or redacted data satisfies the policy;
- treat revoked raw refs as unavailable for future resolve, except for authorized audit workflows.
