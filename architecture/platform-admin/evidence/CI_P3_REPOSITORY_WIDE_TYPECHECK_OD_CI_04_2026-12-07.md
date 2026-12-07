# CI P3 — Repository-wide typecheck standardization (OD-CI-04)

| Field | Value |
|-------|-------|
| Owner decision | **OD-CI-04** (standardize affected repository workflows to canonical bounded backend typecheck) |
| Inherited | **OD-CI-01** bounded authority; **OD-CI-02** artifact provenance unchanged; **OD-CI-03** no heap/runner increase |
| Base SHA | `47b9efc1975157cbc1ee7ac5c058402ca6164a30` (`main` after PR #2558 / #2559) |
| Implementation branch | `cursor/ci-p3-workflow-typecheck-standardization-90d9` |
| Prior merge | PR **#2559** (OD-CI-01) merged — GATE_TYPECHECK manifest only on that PR; this PR completes workflow/script migration |

## Canonical authority (single)

| Surface | Path |
|---------|------|
| CI entry | `npm run typecheck:bounded:ci` → `node backend/scripts/typecheck/bounded-typecheck.mjs --ci` |
| Shell wrapper | `backend/scripts/typecheck/run-bounded-backend-typecheck.sh` |
| Inventory | `backend/scripts/typecheck/workflow-typecheck-inventory.json` |
| Validator | `backend/scripts/typecheck/validate-workflow-typecheck-standard.mjs` |
| Coverage proof | `--ci` runs `verifyCoverageEquivalence` before partitions (9652/9652 root include parity per OD-CI-01 seal) |

No competing partition implementations. Production `nest build` / `tsconfig.build.json` CI paths unchanged.

## Workflow inventory (STD01)

| Consumer | Classification | Backend typecheck command |
|----------|----------------|---------------------------|
| `master-dashboard-certification.yml` | **MIGRATE** | Via `master-dashboard-p2b5-gate-suite-manifest.json` `GATE_TYPECHECK`: `npm run typecheck:bounded:ci` + frontend `npx tsc -b` |
| `vehicle-detail-production-readiness.yml` | **MIGRATE** | `npm run typecheck:bounded:ci` (removed monolithic `tsc` + `NODE_OPTIONS=6144`) |
| `legal-documents-production-readiness.yml` | **MIGRATE** | `npm run typecheck:bounded:ci` |
| `fsd-p5a-ci.yml` | **MIGRATE** | `npm run typecheck:bounded:ci` |
| `vsi03-p2c-postgres-integration.yml` | **PRESERVE** | `npx tsc -p tsconfig.build.json --noEmit` (production-build scope) |
| `usr-p3a-postgres-ci.yml` | **PRESERVE** | No monolithic `tsconfig.json` typecheck — Postgres gate script only |
| `vehicle-detail-backend-verify.sh` | **MIGRATE** | `run-bounded-backend-typecheck.sh` |
| `legal-documents-backend-verify.sh` | **MIGRATE** | bounded wrapper |
| `booking-backend-verify.sh` | **MIGRATE** | bounded wrapper |
| `battery-health-v2-verify.sh` | **MIGRATE** | bounded wrapper |
| `workflow-automation-backend-verify.sh` | **MIGRATE** | bounded wrapper |
| `document-intake-v2-verify.sh` | **PRESERVE** | `tsconfig.document-intake.json` scoped compile |

**OWNER_DECISION_REQUIRED:** none for this workstream (all consumers classified above).

## Migrations performed

- GitHub workflows: Vehicle Detail, Legal Documents, FSD P5A → `typecheck:bounded:ci`.
- Master Dashboard: manifest shell aligned to `typecheck:bounded:ci` (workflow YAML unchanged — gate exec authority).
- Local verify scripts aligned to `run-bounded-backend-typecheck.sh`.
- `test:master-dashboard:certification:fail-closed-negative` includes `master-dashboard-p2b5-ci-p3-workflow-typecheck-standard.p2b5.spec.ts`.
- Production Database Guard bundle SHA refreshed for legitimate `backend/package.json` script wiring.

## Coverage equivalence

- **Migrated consumers:** same effective compiler options and full root `tsconfig.json` source graph as OD-CI-01 (9652/9652 include inventory).
- **Preserved consumers:** intentionally narrower graphs (`tsconfig.build.json`, `tsconfig.document-intake.json`) — not replaced to avoid changing diagnostic scope.
- **Transitive graph limitation (explicit):** monolithic `tsc --listFiles` OOM at 6144 MiB; bounded union listFiles ≠ proven single transitive graph equivalence (inherited from P2 seal — not re-measured on P3).

## Resource requirements

- No additional `NODE_OPTIONS` heap on migrated workflows (Vehicle Detail 6144 MiB monolithic removed).
- No runner upgrade. Sequential partition execution unchanged from OD-CI-01 authority.
- Compiler failures: partitions fail closed; validator rejects monolithic patterns on migrated YAML paths.

## Acceptance matrix (STD01–STD15)

| ID | Status | Evidence |
|----|--------|----------|
| STD01 | PASS | This doc + `workflow-typecheck-inventory.json` |
| STD02 | PASS | Every consumer classified MIGRATE / PRESERVE |
| STD03 | PASS | Single `bounded-typecheck.mjs --ci` authority |
| STD04 | PASS | Vehicle Detail workflow + verify script migrated |
| STD05 | PASS | Legal Documents workflow + verify script migrated |
| STD06 | PASS | FSD + verify scripts + md manifest npm alias |
| STD07 | PASS | VSI03 build / USR-P3A / document-intake preserved |
| STD08 | PASS | No `nest build` or frontend production script changes |
| STD09 | PASS | Bounded runner propagates non-zero exit; validator + P2 MEM04–07 suite unchanged |
| STD10 | PASS | No heap/runner increase |
| STD11 | PASS | 14/14 gate manifest/orchestrator parity (`--validate`) |
| STD12 | PASS | ART01–ART14 / provenance workflow untouched |
| STD13 | PASS | Head `d3edf892d`: four **Typecheck** jobs **success** (Vehicle Detail, Legal Documents, FSD, Master Dashboard cert); FSD quality gate **success** |
| STD14 | PASS | CI/scripts/docs only — no runtime or schema |
| STD15 | PASS | **Production DB guard gate** **success** @ `d3edf892d` |

## Inherited failures (no new waivers)

- **VO5B** billing registry PostgreSQL failure: still outstanding after PR #2559 merge — tracked separately; not waived on this PR.
- **Vehicle Detail** long-running unit job / runner communication: environmental; not introduced by typecheck migration.

## Merge recommendation

**HOLD** — await STD13/STD15 exact-head CI on PR head. No merge, deploy, or production access in this workstream.