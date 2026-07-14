# CHP v1.0.0 Release Notes

`v1.0.0` is the first stable release of the Context Handoff Protocol.

## Included

- Normative CHP specification entry point.
- Core/profile boundary definitions.
- Frozen core schema set.
- Core conformance fixtures and runner.
- Canonical JSON and tagged hash fixtures.
- RawRef resolver conformance coverage.
- Signing and trust profile specification.
- Implementer, producer, consumer, and release-checklist docs.
- Reference server and reference client smoke coverage.

## Compatibility

Existing `0.1` and `1.0-rc.1` wire artifacts remain accepted during the v1.0 transition.

## Verification

When cloning this annotated tag directly, Git may print a detached HEAD message or say the tag is not a commit before checking out the tagged commit. That is normal for release inspection.

The release is verified by:

```powershell
cd reference/server
npm ci
npm test

cd ../../conformance
npm test

cd ..
node --test conformance/tests/*.test.js

cd reference/sdk-js
npm test

cd ../sdk-python
python -m unittest discover -s . -p '*test*.py' -v

cd ../..
node scripts/check-v1-consistency.mjs
git diff --check
```

GitHub Actions runs the same checks on pull requests and pushes to `main`.

## Known Limits

- The reference server is not a production platform.
- Real JWS verification is specified by the Signing Profile but not implemented by the reference server.
- Full IAM, consent service, merge replay, and point-in-time replay are outside Core.
- Conformance coverage is a core suite, not an external certification authority.

## Next

- Add real Signing Profile vectors and reference checks.
- Expand third-party conformance adapter documentation.
