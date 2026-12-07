# CI-P1 — Artifact provenance and rerun safety (OD-CI-02)

**Date:** 2026-12-06  
**Owner decisions:** OD-CI-01 (approved, deferred), **OD-CI-02 (implemented)**, OD-CI-03 (approved, no heap increase), OD-CI-04 (approved, subsequent increments)  
**Scope:** Master Dashboard P2B.5 certification workflow and evidence orchestrator only — no application runtime changes, no typecheck scope changes.

## Problem

Partial GitHub workflow re-runs incremented `GITHUB_RUN_ATTEMPT` while successful jobs retained prior-attempt artifacts. `ci-gate` downloaded static artifact names (`p2b5-evidence-job-*`), merging heterogeneous `ciRunIdentity` values and failing closed with `evidence_ci_run_identity_mismatch` (for example `GATE_BACKEND_BOUNDED:47684439306:1!=47684439306:5`).

## Canonical lifecycle (binding)

| Event | Behavior |
|-------|----------|
| **Upload** | Each evidence job uploads `p2b5-evidence-job-<slug>-run-<run_id>-attempt-<run_attempt>` via env `P2B5_EVIDENCE_ARTIFACT_SCOPE`. |
| **Download** | `ci-gate` downloads only `p2b5-evidence-job-*-run-<run_id>-attempt-<current_attempt>`. |
| **Ingest** | Rejects malformed JSON, wrong `ciRunId`, wrong `ciRunIdentity` for current attempt, duplicate `gateId`. |
| **Aggregate** | Preserves `ciRunIdentity === <run_id>:<attempt>`, `testedCodeSha === git HEAD`, mandatory 14-gate inventory, duplicate rejection, structured report and screenshot contracts. |
| **Full rerun** | All jobs re-execute; only current-attempt artifacts exist for download; aggregate passes when all gates pass. |
| **Partial rerun** | Skipped jobs do not upload current-attempt artifacts → `evidence_missing_gates` with `operator_guidance` (fail closed — no greenwash). |
| **Fresh workflow** | New `run_id`; prior-run evidence is not downloaded and ingest rejects wrong `ciRunId` if present. |

## Operator guidance

When certification fails with `evidence_incomplete_current_attempt` or `evidence_missing_gates` after a **Re-run failed jobs** action:

1. Use **Re-run all jobs** on the same workflow run, or  
2. Start a **new workflow** on the target commit.

Do not expect aggregate certification to pass when only a subset of jobs produced current-attempt evidence.

## Adversarial certification (ART01–ART14)

Executable matrix: `backend/src/synq/master-dashboard/master-dashboard-p2b5-artifact-provenance.p2b5.spec.ts` (runs under `test:master-dashboard:certification:fail-closed-negative`).

## Production DB guard bundle (PR #2558 closeout)

Legitimate `backend/package.json` change: `test:master-dashboard:certification:fail-closed-negative` includes `master-dashboard-p2b5-artifact-provenance.p2b5.spec.ts` (CI script wiring only — no Prisma/deploy surface change). Bundle SHA refreshed via `bash backend/scripts/ops/update-production-database-guard-bundle-manifest.sh` (`backend/package.json` → `14987e84…`). GitHub run `47705159505` (head `00dc1c944`) **success** — gate checks PASS (no hash mismatch).

## GitHub certification attestation (closeout)

| Event | Run / head | Outcome |
|-------|------------|---------|
| Fresh workflow (post-guard) | `47705159525` / `00dc1c944` | Typecheck **success** (no OOM on this run); 10 evidence artifacts scoped `run-47705159525-attempt-1`; backend matrix failed — ART07/INT15 leaked live `GITHUB_RUN_ID` (fixed `6009c19e8`). |
| Production DB guard (failed) | `47701693482` / `11b79900` | `ABORT: hash mismatch backend/package.json` (resolved by manifest regen). |
| VO-5B (tracked separately) | PR check on `00dc1c944` | `VO-5B registry billing PostgreSQL` **failure** — inherited; out of PR #2558 scope; no PR2556 merge exception. |

**Exact-head green (head `2dc6ee535`):** run `47711670339` **attempt 2** — all jobs including `CI gate (Master Dashboard certification)` **success**. Attempt 1 (`47711665762`) failed `GATE_TYPECHECK` OOM exit 134 → `ci-gate` `upstream_failed:typecheck`; attempt 2 full rerun passed with artifacts scoped `run-47711670339-attempt-2` only (10 uploads). VO-5B remains inherited red (out of scope).

## Authorities

- `.github/workflows/master-dashboard-certification.yml`
- `backend/scripts/test/master-dashboard-p2b5-gate-evidence.mjs`
- `backend/scripts/test/master-dashboard-p2b5-gate-orchestrator.mjs` (`assertWorkflowParity`, ingest, validate)