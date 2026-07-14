# Security Policy

## Supported Version

CHP `1.0.0` is the current stable protocol release. Security reports should target the current `main` branch unless a release branch exists.

## Reporting a Vulnerability

Report vulnerabilities privately through GitHub private vulnerability reporting before public disclosure. If private vulnerability reporting is unavailable, open a GitHub issue with the title prefix `SECURITY:` and include only a high-level impact summary; maintainers should move reproduction details to a private channel before discussing exploit specifics.

Include:

- affected file, endpoint, schema, or protocol rule;
- impact and preconditions;
- reproduction steps or a minimal example;
- suggested fix, if known.

## Scope

In scope:

- signature, hash, replay, or append-only history bypasses;
- authorization or RawRef resolver failures;
- policy, consent, revocation, or redaction mistakes;
- schema rules that allow unsafe ambiguity.

Out of scope:

- vulnerability reports against placeholder infrastructure not shipped by this repository;
- attacks that require changing trusted local test files before running tests;
- requests for raw data access outside the protocol resolver model.

## Disclosure Process

Maintainers should acknowledge reports, assess severity, prepare a fix, add or update conformance coverage when possible, and publish disclosure notes after users have a reasonable upgrade path.
