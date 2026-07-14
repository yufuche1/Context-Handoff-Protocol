# Raw Revocation Example

This example shows the smallest revocation flow:

1. `context-package.json` has one active claim derived from `raw_ticket_8841`.
2. `revoke-raw-append-request.json` is sent to `POST /contexts/{context_id}/nodes` to revoke that raw reference.
3. `replay-after-revocation.json` shows the replayed claim degraded to `source_revoked`.

Revocation changes future trust and resolution. It does not erase prior claims or raw ref metadata.
`revoke-raw-append-request.json` is an append operation request fragment; the context id comes from the URL, and the reference server mints parents, timestamps, and the mock-signed `ContextNode`.
