# CHP Trust Registry Profile

A trust registry describes which issuers, keys, agents, and schema issuers are trusted for CHP verification.

For the Signing Profile, each trusted key record MUST identify its `issuer`, `kid`, and `alg`, and MUST provide exactly one key source: an inline public `jwk` or a `jwks_uri`. A verifier MUST select the record by `issuer`, `kid`, and `alg`, retrieve the key material from that record, and reject a signature whose envelope or protected JWS header values do not match it.

## Minimal Registry Object

```json
{
  "trusted_issuers": [],
  "trusted_keys": [
    {
      "issuer": "issuer:example",
      "kid": "key-1",
      "alg": "EdDSA",
      "jwk": {}
    }
  ],
  "schema_issuers": [],
  "revoked_issuers": [],
  "revoked_keys": []
}
```

The empty `jwk` above is a shape placeholder. A real Signing Profile registry MUST publish a valid public JWK or `jwks_uri` for each trusted key record.

Verifiers MUST reject signatures from revoked issuers or revoked keys.
Signing Profile verifiers MUST reject signatures from unknown issuers. Local policy MAY define additional trusted issuers only by publishing trust-registry records that still provide matching `issuer`, `kid`, `alg`, and key material.
