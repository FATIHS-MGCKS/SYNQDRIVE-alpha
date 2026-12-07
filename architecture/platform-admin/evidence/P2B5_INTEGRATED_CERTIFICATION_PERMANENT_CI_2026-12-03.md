# Master Dashboard V2 P2B.5 — integrated certification + permanent CI (OD-P2B-09 / PAD-DEC-024)

**Recorded at:** 2026-12-03 (Europe/Berlin)  
**Owner decision:** PAD-DEC-024 — dashboard P2A/P2B Playwright security regression in permanent CI  
**Baseline merge:** `origin/main` @ `0886d3a155ef67017380d46821918c9a28d31084` (P2B.4 merged #2555)

## Deliverables

| Artifact | Path |
|----------|------|
| Canonical certification entrypoint | `backend/scripts/test/master-dashboard-p2b5-certification.sh` |
| Fail-closed gate manifest | `backend/scripts/test/master-dashboard-p2b5-gate-suite-manifest.json` |
| Integrated contract (traceability + INT01–INT15) | `architecture/platform-admin/evidence/MASTER_DASHBOARD_P2B5_INTEGRATED_CERTIFICATION_CONTRACT.json` |
| Permanent CI workflow | `.github/workflows/master-dashboard-certification.yml` |
| Traceability spec | `backend/src/synq/master-dashboard/p2b5-certification-integrity.spec.ts` |
| Integrated adversarial (backend INT01–INT09) | `backend/src/modules/platform-admin/master-dashboard-p2b5-integrated-adversarial.p2b5.spec.ts` |

## Execution battery (agent VM)

| Gate | Result |
|------|--------|
| Traceability (`p2b5-certification-integrity`) | **20/20 PASS** (manifest schema v2) |
| Integrated adversarial (backend harness + unit) | **7/7 PASS** |
| Integrated adversarial (frontend vitest) | **6/6 PASS** |
| Fail-closed / execution-authority | **5/5 PASS** |
| Backend bounded matrix | **283/283 PASS** |
| Frontend dashboard vitest | **158/158 PASS** |
| Playwright `master-dashboard-p2a-r3` | **67/67 PASS**; screenshot manifest **64/64 PASS** |
| Mirror sync (master-dashboard + platform-operational-status) | **PASS** |
| `i18n:check:ci` | **PASS** (read-only; inventory not written) |
| Module registry validator | **PASS** |
| Local mandatory entrypoint @ `a9dbafb09…` (+ integrity-seal WIP tree) | **ALL_MANDATORY_GATES_PASS**; evidence `certification-evidence.json` |

## Execution + governance seal (FIX01–FIX07, 2026-12-03)

| Fix | Outcome |
|-----|---------|
| FIX01 disposable infra | Canonical `pdb_guard_assert_ephemeral_database_url`; strict Redis/ClickHouse URL authority parsing; diagnostics redact credentials; negative rejects non-loopback host (exit 41) and reserved DB name (exit 42) **without** network I/O |
| FIX02 execution evidence | `master-dashboard-p2b5-gate-evidence.mjs` records per-gate SHA, exit status, parsed jest/vitest/playwright counts, tails, screenshot manifest paths; `certification-evidence.json` aggregates **executed** gates only (`--write-evidence` local); CI `ci-gate` validates full job aggregate |
| FIX03 fail-closed authority | `assertWorkflowParity` enforces `ci-gate` `needs`, scalar YAML `needs: install-lockfile`, exec-gate shell markers; fail-closed negatives 8/8; `--negative-self-test` subprocess (no `process.exit` in try/catch) |
| FIX04 INT06/09/10/13 | HTTP INT06 uses billing `reconciliationDrifts` critical incident surviving platform-health timeout; frontend INT09 uses `projectionDto` (R2-06); INT10 failure/recovery; INT13 rendered `MasterDashboardView` |
| FIX05 CI triggers | `pull_request.paths` removed — workflow runs on **every** PR (unconditional certification admission) |
| FIX06 cross-workflow | i18n: reverted `frontend/package.json` certification scripts (shell gates in manifest); prod DB guard: authorized bundle SHA refresh via `update-production-database-guard-bundle-manifest.sh`; VO5B: **inherited** (no vehicle paths on PR branch — differential pending exact-head CI) |
| FIX07 local certification | `master-dashboard-p2b5-certification.sh` + evidence @ `/opt/cursor/artifacts/master-dashboard-p2b5-cert-evidence-exec` — Playwright **67/67**, manifest **64/64**, 10 local mandatory gates + fail-closed |

## Integrity seal (FIX01–FIX08, prior pass)

| Fix | Outcome |
|-----|---------|
| FIX01 CI triggers | Workflow `pull_request.paths` expanded (IAM, transport, mirrors, R9, i18n, lockfiles, certification scripts) |
| FIX02 single execution authority | `master-dashboard-p2b5-gate-orchestrator.mjs` + `master-dashboard-p2b5-exec-gate.sh`; workflow jobs invoke exec-gate only; `--validate` parity **PASS** |
| FIX03 INT01–INT15 | Behavioral specs restored (HTTP harness INT04/06; frontend INT02/03/09/10/13/14; backend INT07/08/12; fail-closed INT15) |
| FIX04 fail-closed negatives | Empty manifest, duplicate gate id, unknown exec-gate, non-loopback `DATABASE_URL` rejected |
| FIX05 disposable infra | Strict loopback guard (ClickHouse default `127.0.0.1` when unset); production host substring rejection |
| FIX06 artifacts | Playwright + cert evidence upload `if: always()`; orchestrator `--write-evidence` |
| FIX07 release isolation | `master-dashboard-p2b5-release-isolation-ci.sh` aligned with canonical ops/release selftests (CI job) |
| FIX08 local certification | Full entrypoint executed; CI-only gates (typecheck, build, nest-boot, release-isolation) marked `localCertification: false` |

## Scope boundaries

- Reuses authoritative P2A/P2B1–P2B4 suites — **no** duplicate acceptance authorities or weakened assertions.
- Distinguishes traceability validation (`p2b5-certification-integrity`) from behavioral execution (gate manifest npm scripts).
- **No** P2B.6, P2C, MFA, schema, merge, deploy, or production writes.
- Platform Admin registry remains **AUDIT_IN_PROGRESS**; PAD-DEC-011–025 preserved.

## INT01–INT15 matrix

| ID | Binding class | Primary executable evidence |
|----|---------------|----------------------------|
| INT01 | Backend Jest | Real-JWT 403 before `getOperationalDashboard` |
| INT02 | Frontend vitest | CACHE04 account-switch AbortSignal isolation |
| INT03 | Frontend vitest | TIME14 logout vs abort-ignoring transport |
| INT04 | Backend HTTP harness | Platform health hang; billing/support/connectivity preserved; `dimoTotal` null |
| INT05 | Backend Jest | Admission slot bounding under repeated timeouts |
| INT06 | Backend HTTP harness | Timeout + billing/support; aggregate not HEALTHY |
| INT07 | Backend Jest | Worker domain not ok when unknown; consumer DIMO counts omit null totals |
| INT08 | Backend Jest | Consumer projection excludes secrets through timeout/recovery |
| INT09 | Frontend vitest | R2-06 retained queue-monitoring clears on same-signal healthy evidence |
| INT10 | Frontend vitest | Dashboard vs sidebar badge parity (CACHE14 / R2-10 pattern) |
| INT11 | Backend Jest | SEC11 closeout diagnostic correlation (bounded gate) |
| INT12 | Backend Jest | SEC19 R9 sanitizer (bounded gate) |
| INT13 | Frontend vitest | Nine-locale module error keys |
| INT14 | Frontend vitest | Legacy module-error presentation mapping |
| INT15 | Backend Jest | Executable fail-closed negatives (manifest / exec-gate / infra guard) |

## CI resource posture

- Backend Jest: `--runInBand`, `NODE_OPTIONS=--max-old-space-size=6144` on bounded pattern.
- No `continue-on-error` on mandatory workflow jobs; aggregate `ci-gate` requires all listed jobs.
- Disposable Postgres/Redis only for `nest-boot-check` (workflow job).
- Path filters cover platform-admin, synq/master-dashboard, billing/auth shared guards, master frontend surfaces, i18n master-dashboard keys, and certification scripts.

## Final execution seal (FIX01–FIX07, 2026-12-03)

| Fix | Outcome |
|-----|---------|
| FIX01 evidence aggregation | Every certification job uploads `gate-*.json` into merged artifact `master-dashboard-p2b5-gate-evidence`; `ci-gate` fail-closed `--validate-evidence` (no WARN skip) |
| FIX02 structured validation | Jest `--json` reports + vitest/playwright JSON paths; mandatory gates require non-zero counts, zero skipped/failed, required SHA |
| FIX03 screenshots | `MASTER_DASHBOARD_P2A_EVIDENCE_DIR` under cert evidence; 64 files verified non-empty + manifest correspondence; screenshots uploaded in CI artifact |
| FIX04 nest boot | Root cause: missing `npm ci && prisma generate` before `GATE_NEST_BOOT`; aligned with canonical vehicle-detail workflow |
| FIX05 negatives | Fail-closed 10/10 including SHA mismatch and skipped-test rejection |
| FIX06 VO5B | Differential on `main` vs PR: identical local/postgres-integration failure signature without CI disposable infra — **inherited**, not PR-introduced |
| FIX07 | Pending exact-head CI after push |

## Terminal certification closeout (CLOSE01–CLOSE06, 2026-12-03)

| Close | Outcome |
|-------|---------|
| CLOSE01 artifact collision | Job-scoped uploads `p2b5-evidence-job-<slug>-run-<run_id>-attempt-<attempt>`; `ci-gate` downloads current attempt only via `P2B5_EVIDENCE_ARTIFACT_SCOPE`; partial reruns fail closed (see [`CI_P1_ARTIFACT_PROVENANCE_OD_CI_02_2026-12-06.md`](CI_P1_ARTIFACT_PROVENANCE_OD_CI_02_2026-12-06.md)) |
| CLOSE02 structured authority | Extension-discriminated JSON parsers; `.jest.json` / `.vitest.json` / `.playwright.json`; stdout counts rejected; mandatory `structuredReportRelative`; INT01–INT15 inventory from contract |
| CLOSE03 provenance | `ciRunIdentity` + SHA binding; canonical screenshot filename matrix (not count-only); stale structured report rejection at aggregate |
| CLOSE04 negatives | Fail-closed **13/13** (stdout counts, duplicate gate, CI identity mismatch, skip/SHA/missing gates) |
| CLOSE05 VO5B | `vo5b-p4a-offboard-postgres-differential.sh` added; **not executed on this agent** (Docker unavailable) — must run on CI disposable infra |
| CLOSE06 | `MANIFEST_AND_WORKFLOW_PARITY_OK`; traceability gate `jest-json` 20/20 @ worktree HEAD; full entrypoint + exact-head CI **pending post-push** |

## Final execution completion (2026-12-03)

| Item | Outcome |
|------|---------|
| INT inventory | Cross-gate exact binding match (Jest/Vitest/Playwright reports) — not title substring |
| Structured integrity | Per-test tally reconcile + PNG signature checks |
| Full local cert | `MASTER_DASHBOARD_P2B5_CERT_MODE=full` default — **ALL_FULL_LOCAL_MANDATORY_GATES_PASS** @ `122a5e736`; aggregate `--validate-evidence` **EVIDENCE_COMPLETE_OK**; Playwright **67/67**; screenshots **64/64** |
| VO5B | Script fixed (`REPO_ROOT`, stash, main+PR); **local Docker socket unavailable** at execution time — defer to GitHub CI disposable infra |

## Final CI repair (FIX01–FIX04, 2026-12-04)

| Fix | Outcome |
|-----|---------|
| FIX01 negative CI identity | Synthetic gate fixtures carry `ciRunId` / `ciRunAttempt` / `ciRunIdentity` aligned with `GITHUB_RUN_*` in CI; only mismatch test corrupts `ciRunIdentity` |
| FIX02 evidence strictness | Exact normalized `fileMatchesBinding`; PNG IHDR+IEND+viewport dimensions; `ingestMergedEvidence` rejects duplicate `gateId` before flatten; ci-gate validates `master-dashboard-p2b5-cert-evidence-aggregate` |
| FIX03 VO5B | Isolated git worktrees + `vo5b-disposable-infra-harness.sh` (no checkout of missing main-only guard scripts) |
| FIX04 | Full local cert + exact-head workflow re-run after push (**MERGE_HOLD** until green) |

## Residual / inherited

- ~~Exact-head GitHub `master-dashboard-certification` workflow: pending~~ — **VERIFIED** on `main` @ `19121e7c8` run **`47678085474`** (aggregate job `146181444039`, 12/12 jobs, 14/14 mandatory gates). See [`P2B_FINAL_GOVERNANCE_CLOSEOUT_2026-12-06.md`](P2B_FINAL_GOVERNANCE_CLOSEOUT_2026-12-06.md).
- Legal Documents job Node heap OOM (exit 134): rerun unchanged; no resource-policy change in this workstream.
- Playwright full entrypoint may flake if port `5173` is occupied by a stale dev server on shared agents — CI starts clean; local runs should free the port first.
- Inherited non-dashboard CI failures on `main` are **not** waived by this workstream.
- VO5B `vo5c-p4a-offboard` HTTP `body.code` discrepancy on PostgreSQL CI: **inherited debt** — PR #2556 one-time exception closed; **not** a permanent waiver (PAD-DEC-027).