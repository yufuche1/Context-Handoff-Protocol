# CHP Extension Model

CHP v1.0 separates the stable core envelope from domain schemas and enterprise extensions.

```text
CHP Core Envelope
  + Domain Schema
  + Enterprise Extension
```

Core interoperability depends on core fields keeping the same meaning across implementations.

## Core Fields Are Reserved

The following core concepts cannot be redefined by domain schemas or enterprise extensions:

- `ContextPackage`
- `ContextNode`
- `Claim`
- `RawRef`
- `Policy`
- `Provenance`
- `Quality`
- history and replay semantics
- authorization and RawRef resolution semantics
- revocation and degradation semantics

An extension MAY add data, but it MUST NOT change what a core field means.

## Domain Schemas

A domain schema defines business-specific expectations layered on top of the CHP core package.

Example:

```json
{
  "schema": "sales.renewal_handoff.v1",
  "purpose": "renewal_risk_analysis"
}
```

Domain schemas should constrain or add business meaning without weakening CHP core validation.

## Enterprise Extensions

Enterprise extensions live under the `extensions` object.

Extension names MUST use this pattern:

```text
x-{org}-{name}
```

Examples:

```json
{
  "extensions": {
    "x-acme-priority-score": 87,
    "x-acme-routing-group": "enterprise-renewals"
  }
}
```

Extension names are scoped by organization to reduce collisions.

## Non-Critical Extensions

Unknown non-critical extensions may be ignored.

Rules:

- A consumer may process the context without understanding the extension.
- Ignoring the extension MUST NOT change core CHP semantics.
- Producers MUST NOT hide required authorization, provenance, replay, or revocation behavior in a non-critical extension.

## Critical Extensions

Critical extensions MUST be declared through `requires`.

Example:

```json
{
  "requires": [
    "chp.rawref.v1",
    "chp.provenance.v1",
    "x-acme-regulated-claim-review.v1"
  ]
}
```

Rules:

- If a consumer does not understand every required capability, it MUST reject the package or node.
- Critical extensions MUST be versioned.
- Critical extensions MUST define their failure behavior.

## Versioning

Schema identifiers MUST include a major version.

Examples:

```text
sales.renewal_handoff.v1
legal.contract_review.v1
support.escalation_summary.v1
```

Breaking changes require a new major version. A change is breaking if it:

- removes a required field;
- changes the meaning of an existing field;
- narrows an enum in a way that rejects previously valid data;
- changes replay, authorization, provenance, or revocation behavior;
- turns a previously optional capability into a required one.

Non-breaking additions may use the same major version when existing consumers can safely ignore them.

## Compatibility Floor

A CHP-Core consumer MUST:

- validate core fields;
- ignore unknown non-critical `extensions`;
- reject unknown `requires`;
- preserve unknown non-critical extensions when forwarding if possible;
- never treat extension data as a substitute for core provenance, policy, RawRef, or history fields.

## Publication Expectations

Public domain schemas and critical extensions should publish:

- schema id;
- owner or issuer;
- version;
- JSON Schema;
- examples;
- conformance fixtures if behavior affects replay, authorization, or verification.
