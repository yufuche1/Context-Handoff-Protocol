# CHP Implementer Guide

This guide explains how to build a CHP-compatible implementation.

## Minimal Core Implementation

1. Validate `ContextPackage`.
2. Validate `ContextNode`.
3. Canonicalize JSON.
4. Compute payload hash.
5. Compute node id.
6. Verify signatures if claiming the Signing Profile.
7. Store nodes append-only.
8. Replay latest context deterministically.
9. Deny unknown required capabilities.
10. Deny implicit raw access.

## What Not To Build First

- UI
- full IAM
- full consent workflow
- merge replay
- point-in-time replay
- custom agent runtime

These are optional profiles or deployment concerns.

## Compatibility Checklist

- Run JSON Schema validation.
- Run core conformance.
- Run profile conformance only for claimed profiles.
- Document unsupported optional profiles.
