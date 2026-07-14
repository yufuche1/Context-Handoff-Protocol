# Sales Renewal Handoff Example

This example shows the default CHP handoff shape:

1. Agent A compiles `context-package.json` from CRM and support evidence.
2. Agent B receives the package, reads the current `head`, and sends `continuation-append-request.json` to `POST /contexts/{context_id}/nodes`.
3. Raw source content remains behind the RawRef resolver.

The handoff transfers claims, provenance, policy, and resolver pointers. It does not transfer raw ticket data.
`continuation-append-request.json` is an append operation request fragment; the context id comes from the URL, and the reference server mints parents, timestamps, and the mock-signed `ContextNode`.
