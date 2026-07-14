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
- [x] RawRef core rules prevent implicit raw sharing; RawRef Resolver Profile conformance covers allowed, denied, expired, and revoked decisions.
- [x] Verification conformance covers schema, hash, signature, trust, parent, extension, and semantic failures.
- [x] Error conformance covers required error codes.
- [x] `conformance/core-must-matrix.md` maps each current core MUST to fixture/test coverage or future profile work.
- [x] Reference server passes core conformance.
- [x] JavaScript reference client smoke test passes.
- [x] Python reference client smoke test passes.
- [x] Examples validate as JSON.
- [x] Reference limitations are documented.
- [x] Public-release review findings are fixed or explicitly documented before announcement.
- [x] `node scripts/check-v1-consistency.mjs` passes.

## Optional Future Profile Work

- [ ] Branch Merge Profile conformance exists.
- [ ] Consent Profile conformance exists.
- [ ] Point-in-Time Replay Profile conformance exists.
