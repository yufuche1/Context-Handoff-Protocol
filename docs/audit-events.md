# CHP Audit Events

CHP audit events record important context, authorization, raw access, consent, revocation, and merge activity.

The envelope is CloudEvents-style but intentionally small for v1.0.

The optional Enterprise Context Gateway Profile adds gateway resolve and short-lived grant audit metadata without requiring raw content to be shared downstream.

## Audit Event Envelope

| Field | Required | Meaning |
|---|---:|---|
| `id` | yes | Unique event id. |
| `type` | yes | Event type. |
| `source` | yes | Context or service URI. |
| `time` | yes | Event timestamp. |
| `actor` | yes | User, agent, or service responsible for the event. |
| `context_id` | yes | Context id. |
| `node_id` | no | Node id when event is tied to a node. |
| `data_schema` | no | Schema id for `data`. |
| `data` | yes | Event-specific payload. |

Example:

```json
{
  "id": "evt_001",
  "type": "chp.context.node.appended",
  "source": "ctx://ctx_renewal_001",
  "time": "2026-07-12T10:00:00Z",
  "actor": {
    "agent": "agent:crm-context-compiler"
  },
  "context_id": "ctx_renewal_001",
  "node_id": "sha256:node_create_001",
  "data_schema": "chp.audit.node_appended.v1",
  "data": {
    "operation": "create_context"
  }
}
```

## Required Audit Events

| Event type | When emitted |
|---|---|
| `chp.context.created` | Context is created. |
| `chp.context.node.appended` | Any node is appended. |
| `chp.raw.resolve.requested` | RawRef resolution is requested. |
| `chp.raw.resolve.allowed` | RawRef resolution returns data. |
| `chp.raw.resolve.denied` | RawRef resolution is denied. |
| `chp.raw.resolve.expired` | A grant, token, policy, or reference is expired. |
| `chp.raw.resolve.unavailable` | Source system or raw object cannot be reached. |
| `chp.consent.requested` | Human/admin approval is requested. |
| `chp.consent.granted` | Consent is granted. |
| `chp.consent.denied` | Consent is denied. |
| `chp.raw.revoked` | Raw access is revoked. |
| `chp.claim.invalidated` | Claim is invalidated or degraded. |
| `chp.context.merged` | Branches are merged. |

## Enterprise Context Gateway Audit Events

The candidate Enterprise Context Gateway Profile defines gateway-specific audit metadata. These events are required only for implementations that claim that profile after profile conformance tests exist.

| Event type | When emitted |
|---|---|
| `chp.gateway.grant.issued` | A short-lived gateway grant is issued. |

## Downstream Invalidation Event

When raw revocation or claim invalidation affects existing consumers, emit:

```json
{
  "type": "chp.claim.invalidated",
  "data": {
    "claim_ids": ["claim_001"],
    "raw_ref_ids": ["raw_ticket_8841"],
    "effect": "claims_require_reverification",
    "new_status": "source_revoked"
  }
}
```

Downstream consumers SHOULD treat affected claims as degraded after receiving this event, even before their next replay.

## Subscription API

Endpoint:

```http
POST /subscriptions
```

Request body:

```json
{
  "context_id": "ctx_renewal_001",
  "event_types": [
    "chp.context.node.appended",
    "chp.raw.revoked",
    "chp.claim.invalidated"
  ],
  "delivery": {
    "type": "webhook",
    "url": "https://consumer.example.com/chp/events"
  }
}
```

Response body:

```json
{
  "subscription_id": "sub_001",
  "status": "active"
}
```

CHP `1.0.0` specifies webhook delivery first. SSE or event streaming can be added later as a profile.

## Audit Requirements

Implementations MUST:

- emit audit events for required event types;
- include actor, context id, and event time;
- avoid including raw content in audit events unless explicitly authorized;
- preserve audit events even when normal context access is revoked;
- link node events to `node_id` when available.
