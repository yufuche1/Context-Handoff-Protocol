# CHP Quickstart

This quickstart is for first-time readers who want to understand CHP before reading the full specification.

## What CHP Is

CHP is a protocol for handing off working context between agents, users, and systems.

It answers:

- What context is being handed off?
- Which claims are included?
- Which evidence supports those claims?
- Which raw data is only referenced, not copied?
- Who is allowed to resolve that raw data?
- How can another implementation verify the handoff?

## What CHP Is Not

CHP is not:

- an agent runtime;
- a UI;
- a database;
- a full identity system;
- a consent service;
- a blockchain or CRDT system.

Deployments still provide their own identity, storage, policy, and production security systems.

## The Smallest Mental Model

A CHP handoff has four layers:

1. `ContextPackage`: the current view of useful task context.
2. `Claim`: a statement the next system may rely on.
3. `RawRef`: a pointer to source data that is not copied by default.
4. `ContextNode`: an append-only history event that records how the context changed.

Consumers verify the package and nodes, then replay history to reconstruct the current view.

## Minimal Flow

1. A producer creates a `ContextPackage`.
2. The package includes claims and RawRefs.
3. A consumer validates the package shape.
4. The consumer verifies hashes and node ids.
5. If raw evidence is needed, the consumer calls the RawRef resolver.
6. The resolver returns a status such as `allowed`, `denied`, `auth_required`, `expired`, `revoked`, or `unavailable`.
7. Later changes are appended as new nodes, not edited into old nodes.

## What To Read Next

Read in this order:

1. `docs/profiles.md` for what is Core and what is optional.
2. `docs/implementer-guide.md` for the smallest implementation checklist.
3. `SPEC.md` when you need the normative map of the full protocol.
4. `README.md` when you want repository layout and verification commands.

## First Local Check

From a fresh clone, install the reference server dependencies first:

```powershell
cd reference/server
npm ci
npm test
```

Then continue with the full verification block in `README.md`.
