# OCTO AI V6 — development checkpoint

Status: Alpha 1 foundation; not released. Base: d6c4b39d849a262859846f77ed270421ca866d47 (main, PR #32 merged). Existing package version remains 5.1.0-rc.1 until coordinated version migration.

## Verified baseline (2026-12-18)
- Android native Capacitor Kotlin plugin uses LiteRT-LM 0.18.0, local .litertlm import, 3 GiB limit, GPU initialization with CPU fallback. No bundled weights or model downloader documented.
- Import currently deletes previous model before rename; prioritize atomic replacement with rollback, checksum and storage checks. No verified device inference or thermal benchmarks yet.
- Open PRs: #24 native PDF bridge, #28 provider diagnostics, #29 desktop dependency, #30 Python GGUF prototype, #33 inference latency, #34 PDF sharing/printing. Review overlapping changes before integration; no main merge authorized.
- PR #34 Android and Windows builds passed; backend Docker failed (run 49905281208). Diagnose before integration.

## V6 sequence
1. Harden native model import and lifecycle; preserve old model on failure, expose real status, tests for cancellation and low storage. Review #33 before overlapping edits.
2. Add model catalog with pinned provenance, explicit download consent, checksum verification and license metadata; local-only inference remains network-free.
3. Device benchmarks: airplane mode, real GPU/CPU backend, first-token and total latency, memory and thermal behavior. Do not claim results without measurements.
4. Add local knowledge/RAG, research and document tools, coding and voice in independently tested increments.
5. Release packaging: COMPLETE.zip with verified platform artifacts, source, Python, docs, model setup, licenses and SHA256SUMS. Model weights separate unless redistribution permitted. Exclude credentials and untested builds.

## Release gates
No merge to main, production deployment or release without explicit approval. No fake telemetry or simulated offline inference. Review CI, regression tests and physical device acceptance before stable release.
