# CHP A2A Profile

CHP is not dependent on A2A. This profile only defines how an A2A task, message, or artifact can carry a pointer to CHP context.

## Attachment Shape

Use a structured attachment named `chp_context`.

```json
{
  "name": "chp_context",
  "content_type": "application/chp+json;version=1.0",
  "data": {
    "context_id": "ctx_renewal_001",
    "head": "sha256:node_002",
    "schema": "sales.renewal_handoff.v1",
    "resolver": "https://ctx.example.com/raw/resolve"
  }
}
```

## Sender Requirements

- Attach `context_id`, `head`, `schema`, and resolver URL.
- Do not embed raw source data in the A2A message.
- Preserve the CHP policy and provenance in the referenced context.

## Receiver Requirements

- Verify the referenced context before use.
- Resolve raw refs through the resolver when policy allows it.
- Append new work as CHP nodes instead of overwriting prior context.

## Conformance

An implementation may claim `CHP-Profile-A2A` when it preserves the attachment fields above and still passes the claimed CHP core conformance levels.
