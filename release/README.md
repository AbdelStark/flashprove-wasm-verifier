# Release signing key

`signing-key.pub.pem` is the Ed25519 public key that verifies every release manifest from v1.0.0 on. Its fingerprint, the SHA-256 of the DER public key, is:

```text
9b6c503988a90950048f0a18e715271fc223c17d6c8d414ba2a4bc8f2cb9803c
```

Compare it with the copy the maintainer publishes outside this repository before you trust a release. A copy found only here proves nothing on its own. [Releasing](../RELEASING.md)
