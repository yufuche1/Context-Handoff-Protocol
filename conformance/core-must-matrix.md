# CHP Core MUST Matrix

This matrix maps the `1.0.0` core requirements to the current suite. It is implementation-neutral conformance coverage, not external certification.

| Core requirement | Current fixture/test coverage | Future profile work |
|---|---|---|
| Accept `0.1`, `1.0-rc.1`, and `1.0.0` packages | `schemas/chp-package.schema.json`; runner checks `create context`, `create 1.0-rc.1 context`, and `create 1.0.0 context` | None for v1.0. |
| Validate required package and node fields | `valid-minimal-package.json`, `errors/invalid-schema.json`, reference server smoke tests | Independent schema-validator adapters. |
| Validate signed-node envelope and deterministic hashes/node ids | `valid-signed-node.json`, `tampered-node.json`, `canonical-json.json`, `canonical-hash.json`, `verification/hash-mismatch.json` | Real JWS validation is Signing Profile work. |
| Reject unknown required capabilities and critical extensions | `unknown-critical-extension.json`, `verification/unknown-required-capability.json`, `errors/unsupported-required-capability.json` | Profile-specific extension suites. |
| Preserve append-only parent history and deterministic latest-head replay | `verification/unknown-mutation-target.json`, `replay-expected-output.json`, reference server smoke tests | Selected Head, Point-in-Time, and Branch Merge profiles. |
| Preserve RawRef references without implicit raw sharing | `valid-minimal-package.json`, `schemas/chp-rawref.schema.json` | RawRef Resolver Profile decision coverage. |
| Report minimum HTTP profile errors | `errors/*.json` and runner error checks | Full HTTP idempotency/profile certification. |

## Non-Core Profile Coverage

| Profile requirement | Current fixture/test coverage | Future profile work |
|---|---|---|
| Verify JWS signatures and trust registry keys | Reference mock signature/trust fixtures only | Signing Profile with real detached JWS and registry integration. |
| Resolve RawRefs and report resolver decisions | allowed, denied, expired, and revoked RawRef fixtures | External resolver and consent profiles. |
