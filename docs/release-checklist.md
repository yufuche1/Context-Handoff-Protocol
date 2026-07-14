# CHP v1.0 Release Checklist

## Required

- [x] `SPEC.md` uses normative language.
- [x] Core/profile boundary is documented.
- [x] Core schemas are frozen.
- [x] Canonical JSON fixtures pass.
- [x] Hash fixtures pass.
- [x] Signed-node envelope and deterministic hash/node-id checks pass.
- [x] Signing Profile JWS and trust checks are deterministic when claimed.
- [x] Trust registry profile is documented.
- [x] RawRef conformance covers allowed, denied, expired, and revoked.
- [x] Verification conformance covers schema, hash, signature, trust, parent, extension, and semantic failures.
- [x] Error conformance covers required error codes.
- [x] `conformance/core-must-matrix.md` maps each current core MUST to fixture/test coverage or future profile work.
- [x] Reference server passes core conformance.
- [x] JavaScript SDK smoke test passes.
- [x] Python SDK smoke test passes.
- [x] Examples validate as JSON.
- [x] Reference limitations are documented.
- [x] No Critical or Important review findings remain.
- [x] `node scripts/check-v1-consistency.mjs` passes.

## Optional Future Profile Work

- [ ] Branch Merge Profile conformance exists.
- [ ] Consent Profile conformance exists.
- [ ] Point-in-Time Replay Profile conformance exists.
