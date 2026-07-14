# CHP Consumer Guide

A consumer reads CHP context and decides whether to continue work.

## Consumer Responsibilities

- Verify package and node schema.
- Verify hashes and signatures when the Signing Profile is claimed.
- Respect policy and purpose.
- Treat RawRefs as references, not raw data.
- Call the resolver before reading raw data.
- Treat `source_revoked`, `unsupported`, and `unverified` claims carefully.
- Append corrections instead of editing old nodes.
