# Browser demo

**Live: https://abdelstark.github.io/flashprove-wasm-verifier/**

A static page that runs FlashProve's `cp_verify`, compiled to WebAssembly, on a proof in the browser. It shows the verdict, what was checked, upstream's eight caller-acceptance points, the raw output, the `result-v1` record and the provenance as separate results (R-API-2, R-API-3).

- **Published proof.** Two stored proofs from the pinned upstream examples: exact match (`YES`) and clipped gap (`WITHIN LIMITS`). A third choice flips one byte of the exact-match proof, and the verifier rejects it (`NO: proof-refused`).
- **Your proof.** Drop a folder laid out like an upstream example (`config/`, `ivk/`, `*.req`, `*.y`, `*.proof`, `ID.txt`), or only some files. Files you do not supply come from a stored commitment you choose. You enter the commitment ID and the policy you accept; the page never takes them from the proof. Files stay in the page.

`make demo` writes the bundle to `build/demo`: `index.html`, `demo.js`, `worker.js`, `cp_verify.wasm`, `manifest.json` and `fixtures/`. The script checks every fixture file against upstream's `SHA256SUMS` and the module against the audited build checksum. The manifest records the upstream commit, the module SHA-256, the source build digest, the release version and signing-key fingerprint, and each file's SHA-256. Fixture bytes are generated, never committed.

At load the page fetches the manifest, the module, the worker and both stored proofs, and checks each fixture digest. The module and worker are then served from blob URLs, so verification needs no network. `createVerifier` checks the module digest again before compiling, and each call runs in a fresh dedicated worker.

## Deployment

The **Pages** workflow runs on every push to `main`. It builds the module and bundle from the pins, runs `conformance/demo-test.mjs` on that exact bundle, and deploys it to GitHub Pages.

## Locally

Serve the directory over HTTP. Browsers restrict `fetch` and workers on `file:` URLs.

```sh
make demo
python3 -m http.server --bind 127.0.0.1 --directory build/demo 8000
```

Keyboard: Tab to the proof choice, arrow keys to choose, Tab to Verify, Enter or Space to run. Status changes are announced through a polite live region.

In the published-proof mode, the acceptance expectations come from the stored example and the manifest, standing in for values a real caller holds before it sends a prompt. The demo counts proof of work and accepts the theorem on codes, because both examples need them. The full-size examples are not stored: their request stage needs about 3.5 GiB of linear memory, which browsers may refuse.

`make demo-test` runs the bundle in Chromium, turns the network off after loading, verifies both stored proofs and the tampered one by keyboard, and fails on any request that leaves the page.
