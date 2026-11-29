# P2A-R1 CI-R1 build packaging repair — 2026-11-29

Status: **IMPLEMENTED on PR #2547; not merged, deployed, or production-verified**

## Root cause and correction

The backend adapter imported `shared/platform-operational-status/` through a
relative path outside `backend/src`. TypeScript therefore inferred the
repository root as its common source root and emitted the Nest application under
`dist/backend/src/` instead of the release contract `dist/src/`.

The repair follows the existing evaluations shared-contract integration pattern:

- `shared/platform-operational-status/` remains the canonical cross-runtime
  source and ownership boundary.
- `backend/src/synq/platform-operational-status/` contains the backend build
  mirror required to keep all Nest compilation inputs under `backend/src`.
- `platform-operational-status-shared-mirror.sync.spec.ts` requires the canonical
  and backend mirror texts to remain identical.
- Runtime consumers import the backend barrel; no status semantics, deployment
  entry point, or release path was changed.

No post-build copy, alternate deployment path, schema change, Jest/heap/workflow
change, or duplicated independently maintained implementation was introduced.

## Local release evidence

From an empty `backend/dist`:

- Backend production build: **PASS**.
- Canonical entry point `dist/src/main.js`: **PRESENT**.
- Unexpected `dist/backend/`: **ABSENT**.
- Physical-state schema-validation, verifier, and `ops-lib.cjs`: **PRESENT**.
- ClickHouse SQL migration assets: **PRESENT**.
- Compiled operational-status barrel import and evaluator export: **PASS**.
- `npm run test:physical-state:runtime-assets`: **PASS**.
- Backend typecheck: **PASS**.
- Frontend typecheck and production build: **PASS**.
- Operational status mirror test: **3/3 PASS**.
- Operational status regression and service-path runners: **PASS**.
- Canonical release-isolation shell and Node self-tests: **PASS**.

The local Nest boot gate was invoked but could not provision its disposable
PostgreSQL container because this Cloud Agent has no Docker daemon. This is a
local infrastructure limitation, not a bypass; the exact-head CI Nest boot job
remains the required certification.

## Lifecycle and scope

- Registry coverage remains `AUDIT_IN_PROGRESS`.
- Status semantics remain unchanged.
- Production is untouched.
- Merge and deployment are not authorized by this record.
- CI-R2 OOM/concurrency stabilization remains deferred pending exact-head CI
  reassessment.
