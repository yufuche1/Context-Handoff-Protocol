# CHP Producer Guide

A producer creates CHP context.

## Producer Responsibilities

- Create claims with clear text.
- Link active claims to RawRefs.
- Avoid embedding raw data by default.
- Set package policy.
- Record provenance.
- Set quality fields honestly.
- Append nodes instead of editing old nodes.

## Producer Must Not

- invent RawRefs that cannot be resolved;
- mark unsupported claims as active;
- hide required behavior in non-critical extensions;
- claim optional profile support without conformance.
