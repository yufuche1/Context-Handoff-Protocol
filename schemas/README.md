# CHP Schemas

This directory contains JSON Schema 2020-12 schemas for CHP v1.0 (`1.0.0`). Existing `0.1` and `1.0-rc.1` packages remain valid during the v1.0 transition.

## Core Schemas

- `chp-package.schema.json`
- `chp-node.schema.json`
- `chp-claim.schema.json`
- `chp-rawref.schema.json`
- `chp-policy.schema.json`
- `chp-provenance.schema.json`

## Example Domain Schemas

- `examples/sales-renewal-handoff.v1.schema.json`

## Validation

Every schema and example in this repository is valid JSON.

The reference tooling should use Ajv v8 or another JSON Schema 2020-12 validator and load all schemas together so local `$ref` links resolve correctly.

## v1.0 Schema Rules

The schemas in this directory are v1.0 stable schemas. Breaking changes require a new schema id or a documented v1.x/v2 release decision.

Core schemas:

- `chp-package.schema.json`
- `chp-node.schema.json`
- `chp-claim.schema.json`
- `chp-rawref.schema.json`
- `chp-policy.schema.json`
- `chp-provenance.schema.json`
