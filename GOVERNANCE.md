# CHP Governance

## Current Status

CHP is a stable v1.0 protocol (`1.0.0`). Existing v0.1 and `1.0-rc.1` wire artifacts remain accepted during the v1.0 transition.

## Versioning Policy

CHP uses semantic protocol versions.

- Patch versions clarify wording, examples, and non-breaking schema constraints.
- Minor versions add optional fields, operations, profiles, or conformance levels.
- Major versions may change required fields, replay semantics, signature input, or authorization rules.

`chp_version` identifies the protocol version used by a context package. Implementations MUST reject unsupported major versions.

## Conformance Levels

CHP defines conformance levels so implementers can claim precise compatibility instead of broad, vague support.

| Level | Required capability |
|---|---|
| CHP-Core | Create, read, append, validate, verify, and replay core context packages and nodes. |
| CHP-RawRef | Resolve RawRefs with `allowed`, `denied`, `auth_required`, `expired`, `revoked`, and `unavailable` outcomes. |
| CHP-Provenance | Preserve claim-level provenance from claims to raw refs, agents, models, and runs. |
| CHP-History | Support append-only DAG history, branch heads, merge nodes, replay, revocation, and degradation. |
| CHP-Profile-A2A | Carry CHP context pointers through A2A task, message, or artifact structures. |
| CHP-Profile-MCP | Expose CHP create, get, append, verify, replay, and resolve operations as MCP tools. |

Reference conformance fixtures live in `conformance/fixtures/`. The first conformance runner lives in `conformance/tests/`.

The current runner is a v1.0 core/reference-profile suite. It exercises create, append, verify, critical-extension rejection, replay, and source-revoked degradation, plus RawRef Resolver Profile decisions for the reference server. Its current coverage and future profile work are mapped in `conformance/core-must-matrix.md`; it is not an external certification authority.

An implementation should only claim a level when it passes fixtures and tests that explicitly cover that level.

## CHIP Process

Context Handoff Improvement Proposals, CHIP, are the change process for protocol semantics.

A CHIP should include:

- problem statement;
- affected objects, schemas, APIs, and conformance levels;
- compatibility impact;
- security and privacy impact;
- examples and test fixture updates.

Accepted CHIPs MUST update the relevant docs and conformance fixtures in the same change.

## Schema Registry

Core schemas live in `schemas/`. Domain schemas live under `schemas/examples/` until a formal registry exists.

Rules:

- core schemas use the `chp-*` prefix;
- domain schemas use reverse-domain or product-scoped names;
- schema changes MUST state whether they are additive or breaking;
- unknown `x-*` fields follow `docs/extensions.md`.

## Extension Review

Extensions may add fields under `x-*` or optional capabilities under `requires`.

Extensions MUST NOT redefine core fields, bypass RawRef authorization, weaken signature verification, or change replay results without a new protocol version.

## Security Disclosure

Security reports follow `SECURITY.md`. Fixes that affect protocol behavior MUST include updated docs and, when practical, conformance fixtures.

## Initial Rule

Core CHP semantics MUST remain stable across implementations. Domain schemas and enterprise extensions MAY evolve, but they MUST NOT redefine core fields such as `ContextPackage`, `ContextNode`, `Claim`, `RawRef`, `Policy`, `Provenance`, history, authorization, or replay semantics.

## v1.0 Release Gate

A v1.0 final release tag cannot be created until:

- all core conformance tests pass against the reference server;
- every core MUST has at least one positive or negative conformance fixture;
- optional profiles are marked as optional and do not block core conformance;
- known reference implementation limitations are documented;
- at least one full repository review finds no Critical or Important protocol blockers.

The v1.0 release checklist lives in `docs/release-checklist.md`.
