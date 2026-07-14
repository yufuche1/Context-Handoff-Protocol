# CHP Core Conformance

This package contains the CHP v1.0 core/reference-profile suite (`1.0.0`). It is reusable by implementations through its `call` and `verifyHistory` adapters; it is not full external certification.

Coverage is organized by fixture category:

- schema;
- history;
- verification;
- rawref;
- replay;
- extension;
- errors.

This suite does not certify optional profiles unless a profile-specific fixture category is present. See `core-must-matrix.md` for current core coverage and known future profile work.
