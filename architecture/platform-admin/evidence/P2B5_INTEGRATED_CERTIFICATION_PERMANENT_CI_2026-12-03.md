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

## Execution battery (agent VM, post-implementation)

| Gate | Result |
|------|--------|
| Traceability (`p2b5-certification-integrity`) | **19/19 PASS** |
| Integrated adversarial Jest | **6/6 PASS** |
| Backend bounded matrix | **264/264 PASS** |
| Frontend dashboard vitest | **152/152 PASS** |
| Playwright `master-dashboard-p2a-r3` | **67/67 PASS**; screenshot manifest **64/64 PASS** |
| Mirror sync | **PASS** (via backend gate) |
| `i18n:check:ci` | **PASS** (read-only; inventory not written) |
| Module registry validator | **PASS** |
| Full entrypoint `master-dashboard-p2b5-certification.sh` | **ALL_MANDATORY_GATES_PASS** (Playwright requires loopback :5173 free before run) |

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
| INT04 | Backend Jest | Admission + caller deadline (ADV04 pattern) |
| INT05 | Backend Jest | Admission slot bounding under repeated timeouts |
| INT06 | Backend Jest | Critical snapshot retains unrelated module error |
| INT07 | Backend Jest | P2A AC01 producer (bounded backend gate) |
| INT08 | Backend Jest | Consumer-safe timeout + ops alert projection |
| INT09 | Backend Jest | Distinct poll-failure source keys (SNAPSHOT vs VEHICLE_SYNC) |
| INT10 | Frontend vitest | TIME21 / SEC14 hook parity |
| INT11 | Backend Jest | SEC11 closeout diagnostic correlation (bounded gate) |
| INT12 | Backend Jest | SEC19 R9 sanitizer (bounded gate) |
| INT13 | Frontend vitest | Nine-locale module error keys |
| INT14 | Frontend vitest | Legacy module-error presentation mapping |
| INT15 | Traceability | Gate manifest `failClosed` + no `allowSkip` |

## CI resource posture

- Backend Jest: `--runInBand`, `NODE_OPTIONS=--max-old-space-size=6144` on bounded pattern.
- No `continue-on-error` on mandatory workflow jobs; aggregate `ci-gate` requires all listed jobs.
- Disposable Postgres/Redis only for `nest-boot-check` (workflow job).
- Path filters cover platform-admin, synq/master-dashboard, billing/auth shared guards, master frontend surfaces, i18n master-dashboard keys, and certification scripts.

## Residual / inherited

- Exact-head GitHub workflow run on PR branch: **pending push** (owner verification).
- Playwright full entrypoint may flake if port `5173` is occupied by a stale dev server on shared agents — CI starts clean; local runs should free the port first.
- Inherited non-dashboard CI failures on `main` are **not** waived by this workstream.