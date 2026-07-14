# CHP API Conventions

The reference server uses HTTP+JSON for the current v1.0 implementation.

The HTTP+JSON API is a CHP v1.0 profile. Implementations that claim this profile MUST follow the media type, envelope, error, and idempotency rules in this document.

## Media Type and Versioning

For the v1.0 HTTP+JSON profile, clients should send:

```http
Content-Type: application/chp+json;version=1.0
Accept: application/chp+json;version=1.0
```

Servers may also accept `application/chp+json;version=0.1` for legacy wire compatibility and `application/json` during reference implementation development, but conforming v1.0 clients should use the v1.0 CHP media type.

## Authentication Headers

CHP does not define a new authentication scheme.

Deployments may use OAuth2/OIDC bearer tokens, mTLS, signed requests, or service credentials.

Requests should include:

```http
Authorization: Bearer <token>
```

When mutating state, clients should include:

```http
Idempotency-Key: <stable-client-key>
```

## Request Envelope

Request bodies use operation-specific JSON. Shared metadata may be included under `meta`.

```json
{
  "meta": {
    "request_id": "req_001",
    "correlation_id": "corr_001"
  },
  "data": {}
}
```

## Response Envelope

Responses use:

```json
{
  "data": {},
  "meta": {
    "request_id": "req_001",
    "correlation_id": "corr_001",
    "audit_id": "audit_001"
  }
}
```

Errors use:

```json
{
  "error": {
    "code": "chp.invalid_node",
    "message": "Node verification failed.",
    "details": {}
  },
  "meta": {
    "request_id": "req_001",
    "correlation_id": "corr_001",
    "audit_id": "audit_001"
  }
}
```

## Error Codes

Minimum error codes:

| Code | Meaning |
|---|---|
| `chp.invalid_request` | Request shape is invalid. |
| `chp.invalid_schema` | JSON Schema validation failed. |
| `chp.invalid_operation` | Operation is unknown or unsupported by the claimed profile. |
| `chp.invalid_node` | Node hash, signature, parent, or operation validation failed. |
| `chp.unknown_context` | Context id is unknown. |
| `chp.unknown_head` | Requested head is unknown. |
| `chp.unauthorized` | Requester is not authenticated or not authorized. |
| `chp.raw_denied` | RawRef resolution denied. |
| `chp.raw_auth_required` | RawRef resolution requires approval. |
| `chp.raw_revoked` | RawRef was revoked. |
| `chp.raw_unavailable` | Source system or raw object unavailable. |
| `chp.conflict` | Request conflicts with current history or idempotency record. |
| `chp.unsupported_required_capability` | Unknown `requires` capability. |

## v1.0 Error Mapping

| Situation | HTTP status | Error code |
|---|---:|---|
| Missing `data` envelope | 400 | `chp.invalid_request` |
| Invalid JSON Schema object | 400 | `chp.invalid_schema` |
| Unknown operation | 400 | `chp.invalid_operation` |
| Unknown context | 404 | `chp.unknown_context` |
| Duplicate context | 409 | `chp.conflict` |
| Unsupported required capability | 400 | `chp.unsupported_required_capability` |

## Idempotency

Idempotency is REQUIRED for implementations that claim the HTTP+JSON write API profile.

Object-only CHP implementations that do not expose HTTP write APIs are not required to implement HTTP idempotency records.

Reference compatibility note: the mock server does not persist idempotency records yet. Treat this section as the protocol contract, not current reference-server behavior.

Rules:

- Same key and same request body return the original response.
- Same key and different request body returns `chp.conflict`.
- Idempotency records should be scoped to requester and endpoint.

## Pagination

List endpoints use cursor pagination:

```json
{
  "data": [],
  "page": {
    "next_cursor": "cursor_002",
    "has_more": true
  }
}
```

## Timestamps

Timestamps use RFC 3339 date-time strings in UTC.

Example:

```text
2026-07-12T10:00:00Z
```

## Core HTTP APIs

### POST /contexts

Creates a context with a genesis `create_context` node.

Reference compatibility note: the mock-signed genesis node payload preserves its pre-hash `heads` placeholder. The response `head` and replayed context `heads` carry the minted node id.

Request `data`:

```json
{
  "package": {},
  "created_by": {}
}
```

Response `data`:

```json
{
  "context_id": "ctx_renewal_001",
  "head": "sha256:node_create_001",
  "node": {}
}
```

### GET /contexts/{context_id}

Returns the current context view for a selected head.

Reference compatibility note: the mock server currently returns the latest replayed view and ignores `head` and `at` selectors.

Query parameters:

- `head`
- `at`

`head` selection and `at` timestamp replay are required only for implementations claiming the selected-head or point-in-time replay profiles.

Response `data`:

```json
{
  "context": {},
  "head": "sha256:node_create_001"
}
```

### POST /contexts/{context_id}/nodes

Appends an operation without mutating existing nodes.

The reference server accepts an operation request and mints a mock-signed `ContextNode`. A future client-signed intake profile may accept a full signed `node`.

Reference compatibility note: the mock server rejects `merge_context` and unsupported governance replay operations; it does not implement merge-head validation, merge-claim replay, or a consent engine.

Request `data`:

```json
{
  "operation": "append_claims",
  "payload": {},
  "created_by": {}
}
```

Response `data`:

```json
{
  "node_id": "sha256:node_002",
  "heads": ["sha256:node_002"],
  "node": {}
}
```

### GET /contexts/{context_id}/heads

Lists current branch heads.

Response `data`:

```json
{
  "heads": [
    {
      "node_id": "sha256:node_002",
      "created_at": "2026-07-12T10:00:00Z"
    }
  ]
}
```

### POST /verify

Protocol target: verifies schema, hashes, signatures, trust, parent links, log state, revocation state, and required capabilities.

Reference compatibility note: the mock server verifies node hash, mock signature, fixed trust, parent order, and required capabilities. `log_valid` and `revocation_valid` are placeholder check names.

Request `data`:

```json
{
  "context_id": "ctx_renewal_001",
  "head": "sha256:node_002"
}
```

Response `data`:

```json
{
  "valid": true,
  "checks": {
    "schema_valid": true,
    "hash_valid": true,
    "signature_valid": true,
    "trust_valid": true,
    "parents_valid": true,
    "log_valid": true,
    "extensions_valid": true,
    "revocation_valid": true
  }
}
```

### POST /contexts/{context_id}/replay

Reconstructs a context view at a selected head or timestamp.

Reference compatibility note: the mock server currently replays the latest stored history and ignores `head` and `at` selectors.

Request `data`:

```json
{
  "head": "sha256:node_002",
  "at": null
}
```

Response `data`:

```json
{
  "context": {},
  "verification": {},
  "applied_nodes": ["sha256:node_create_001", "sha256:node_002"]
}
```

### POST /raw/resolve

Defined in `docs/authorization.md`.

### POST /subscriptions

Defined in `docs/audit-events.md`.
