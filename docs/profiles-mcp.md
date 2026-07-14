# CHP MCP Profile

CHP is not dependent on MCP. This profile defines a small MCP tool surface for exposing CHP operations.

## Tools

| Tool | CHP API |
|---|---|
| `chp.create` | `POST /contexts` |
| `chp.get` | `GET /contexts/{context_id}` |
| `chp.append` | `POST /contexts/{context_id}/nodes` |
| `chp.verify` | `POST /verify` |
| `chp.replay` | `POST /contexts/{context_id}/replay` |
| `chp.resolve_raw` | `POST /raw/resolve` |

## Tool Inputs

Tools should use the same `data` shapes as `docs/api-conventions.md`.

Minimum input examples:

```json
{
  "context_id": "ctx_renewal_001",
  "head": "sha256:node_002"
}
```

```json
{
  "context_id": "ctx_renewal_001",
  "raw_ref_ids": ["raw_ticket_8841"],
  "requested_actions": ["read_excerpt"],
  "purpose": "renewal_risk_analysis",
  "requester": {
    "agent": "agent:renewal-risk-agent"
  }
}
```

## Requirements

- Return CHP response envelopes or equivalent structured tool results.
- Preserve CHP errors, especially authorization and RawRef statuses.
- Do not expose raw content unless `chp.resolve_raw` returns `allowed`.
- Emit or preserve audit ids when the backing CHP service provides them.

## Conformance

An implementation may claim `CHP-Profile-MCP` when each tool maps to the API above and the backing CHP service passes the claimed core conformance levels.
