# CHP Core Conformance

This package contains the CHP v1.0 core conformance fixtures and adapter-first runner (`1.0.0`). Implementations provide `call` and `verifyHistory` adapters; reference-server integration lives in `reference/server/test/`. This package is not full external certification.

Coverage is organized by fixture category:

- schema;
- history;
- verification;
- rawref;
- replay;
- extension;
- errors.

This suite does not certify optional profiles unless a profile-specific fixture category is present. See `core-must-matrix.md` for current core coverage and known future profile work.
