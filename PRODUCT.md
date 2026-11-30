# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Technical evaluators: engineers and researchers in zero-knowledge proofs, verifiable inference and AI infrastructure, often arriving from a post. In about a minute they should see a real FlashProve proof pass, see a tampered proof fail, and come away trusting that the page runs the real verifier. A smaller group returns with their own proof files to check.

## Product Purpose

flashprove-wasm-verifier compiles FlashProve's verifier, `cp_verify`, to WebAssembly without changing what it checks, and exposes it as a Node CLI, a TypeScript library and a browser worker. The public demo page lets anyone run that verifier on a stored or uploaded proof in the browser. Success: a visitor understands what was verified and what acceptance additionally requires, without reading the docs.

## Positioning

The same verifier as native, not a reimplementation: byte-identical verdicts on every published call, 99 altered proofs and 1,000 fuzz seeds, reproducible module bytes, a signed v1.0.0 release. It runs entirely in the page; a verdict is kept distinct from the caller's acceptance decision.

## Operating Context

Desktop and phone browsers. A full stored-proof verification takes about 2 to 5 seconds and runs in a dedicated worker. Visitors compare against the upstream FlashProve repository and examples.

## Capabilities and Constraints

- Stored proofs: exact match (`YES`), clipped gap (`WITHIN LIMITS`), and a tampered copy (`NO`).
- Custom proofs: files or a folder; missing files come from a stored commitment; the visitor supplies the commitment ID and policy.
- Results: verdict, exit code, time, coverage, eight acceptance points, raw output, `result-v1` record, provenance.
- Every asset is self-hosted, including fonts: no third-party requests, so "files never leave the page" and "works offline once loaded" stay literal.
- `conformance/demo-test.mjs` depends on element IDs (`status`, `results`, `acceptance`, `exit`, `failure`, `verdict-line`) and on keyboard flow through the stored-proof radios and the Verify button.
- Full-size proofs are not offered in the browser (about 3.5 GiB of memory).

## Brand Commitments

Its own identity as an open-source project by AbdelStark, distinct from FlashProve's and from any company brand. FlashProve is named as the upstream it ports.

## Evidence on Hand

Conformance and fuzz results, the reproducibility check and the v1.0.0 signed release, all in the repository and its CI. No testimonials, users or benchmarks beyond the measured ones in `conformance/README.md` and ADRs; do not invent any.

## Product Principles

- Show the real thing working before explaining it.
- A verdict is not acceptance; never blur them.
- Every claim on the page is one the repository can back.
- Fail closed, visibly: a rejection or refusal is as legible as a pass.

## Accessibility & Inclusion

Keyboard operable end to end, announced status changes, readable in light and dark, usable at phone width, reduced motion respected.
