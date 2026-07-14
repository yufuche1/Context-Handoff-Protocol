# CHP Reference Server

Minimal CHP reference vertical slice for CHP `1.0.0`, using the v1.0 media type while accepting v0.1 and `1.0-rc.1` package artifacts during the v1.0 transition.

## Stack

- Node.js 22+
- Built-in `http` server
- Built-in `node:test`
- Ajv for JSON Schema 2020-12 validation
- `ajv-formats` for timestamp formats
- Local JSON file storage by default; in-memory storage for tests

No web framework is used.

## Scope

Implemented:

- `GET /health`
- `POST /contexts`
- `GET /contexts/{context_id}`
- `POST /contexts/{context_id}/nodes`
- `GET /contexts/{context_id}/heads`
- `POST /verify`
- `POST /contexts/{context_id}/replay`
- `POST /raw/resolve`

The smoke test covers create, append, verify, revoke, raw resolve, replay, and `source_revoked` degradation.

RawRef resolution is deny-by-default in the reference server. The mock resolver only returns `allowed` when the raw ref exists, the requester agent matches package policy, the purpose matches package policy and the raw ref access hint, and requested actions are allowed by the raw ref access hint.

Current reference limitations: no persisted idempotency records, no selected-head or point-in-time replay, no merge replay, no consent engine, and no production policy engine. Unsupported governance replay operations are rejected instead of accepted as no-ops.

The reference server does not yet claim the v1.0 HTTP+JSON write API profile.

## Signature Note

This vertical slice uses a deterministic mock JWS value of `mock:{node_id}` and a fixed trusted issuer/key.

Real JWS signing and trust registry integration are intentionally deferred. The reference server still verifies that payload hash, node id, and mock signature binding match.

The genesis node payload keeps the pre-hash `heads` placeholder so the mock-signed node remains hash-verifiable. The response `head` and replayed context `heads` are authoritative after minting.

`/verify` includes v0.1 check names for API shape compatibility. In this reference slice, log and revocation checks are placeholders; they are not a substitute for production append-only log inclusion, issuer revocation, or policy engines.

## Commands

```powershell
npm install
npm test
npm start
```
