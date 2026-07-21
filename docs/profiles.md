# CHP Profiles

CHP v1.0 separates core requirements from optional profiles.

## Core

Core CHP implementations MUST support:

- ContextPackage validation;
- ContextNode validation;
- canonical JSON hashing;
- signed-node envelope validation and deterministic `payload_hash` and `node_id` validation;
- append-only node history;
- latest-head replay;
- RawRef references without implicit raw sharing;
- required capability rejection;
- critical extension rejection.

## HTTP+JSON Profile

Implementations that expose HTTP APIs MUST follow `docs/api-conventions.md`.

## RawRef Resolver Profile

Implementations that resolve raw data MUST follow `docs/authorization.md`.

## Enterprise Context Gateway Profile

The Enterprise Context Gateway Profile is a candidate OPTIONAL profile in CHP v1.0. Implementations MAY follow `docs/profiles-enterprise-context-gateway.md` for enterprise-safe handoff, but MUST NOT claim support until profile conformance tests exist and pass.

This profile defines enterprise-safe display manifests, gateway resolver modes, short-lived grants, audit metadata, and degraded display behavior. It does not define an enterprise gateway product, storage layer, UI, IAM system, consent service, or agent runtime.

## Signing Profile

Core requires the signed-node envelope and deterministic hash/node-id validation. Implementations claiming the Signing Profile MUST validate the detached JWS and resolve trust-registry metadata as defined in `docs/security.md` and `docs/trust-registry.md`. Reference mock signatures are reference-server behavior, not a Signing Profile implementation.

## Selected Head Replay Profile

The Selected Head Replay Profile is OPTIONAL in CHP v1.0. Implementations claiming it MUST replay the selected `head` deterministically without merging sibling branches.

## Branch Merge Profile

The Branch Merge Profile is OPTIONAL in CHP v1.0. Core CHP implementations MAY reject `merge_context` with `chp.invalid_operation` unless they claim this profile.

## Consent Profile

The Consent Profile is OPTIONAL in CHP v1.0. Core CHP implementations MAY reject `request_consent`, `grant_consent`, and `deny_consent` unless they claim this profile.

`request_consent`, `grant_consent`, and `deny_consent` are OPTIONAL for v1.0 unless this profile is claimed.

## Point-in-Time Replay Profile

The Point-in-Time Replay Profile is OPTIONAL in CHP v1.0. Core replay only requires deterministic latest-head replay.

Replay by timestamp is OPTIONAL for v1.0 unless this profile is claimed.
