# CI P2 — Bounded TypeScript compilation (OD-CI-01)

| Field | Value |
|-------|-------|
| Owner decision | **OD-CI-01** (preserve full TypeScript coverage via bounded compilation units) |
| Related | **OD-CI-02** artifact provenance unchanged; **OD-CI-03** no heap/runner increase |
| Base SHA | `5da55faa7ec5cc06aef93cfd9a72cc1b43863bed` |
| Implementation branch | `cursor/ci-p2-bounded-typescript-90d9` |

## Problem (measured)

- Master Dashboard **GATE_TYPECHECK** ran monolithic `npx tsc --noEmit -p backend/tsconfig.json` with `NODE_OPTIONS=--max-old-space-size=6144`.
- GitHub Actions evidence (e.g. run `47711670339` attempt 1): **FATAL ERROR: Reached heap limit** (~6046 MB RSS), exit **134**; attempt 2 succeeded without code changes (flaky memory).

## Architecture

**Mode:** `sequential-noEmit-partitions` (seven independent `tsc --noEmit` processes, same effective compiler options as root `tsconfig.json`).

| Partition | Role |
|-----------|------|
| `platform` | `shared`, `config`, `synq`, `workers`, `scripts`, `prisma`, `src/*.ts`, `src/test`, `test` |
| `modules-shard-1` … `6` | Alphabetical `src/modules/*` chunks (~13 modules each) |

**Codegen:** `backend/scripts/typecheck/generate-bounded-typecheck-config.mjs` from `bounded-typecheck-partitions.json`.

**CI entry:** `node backend/scripts/typecheck/bounded-typecheck.mjs --ci` (coverage gate + sequential partitions).

**GATE_TYPECHECK manifest shell** updated in `master-dashboard-p2b5-gate-suite-manifest.json` only (no repository-wide workflow migration).

**Explicit non-goals (binding):** no `tsconfig.build.json` substitution; no relaxed strictness beyond baseline (`skipLibCheck` remains as in root); no `NODE_OPTIONS` increase; production `nest build` unchanged.

## Coverage equivalence

- Executable: `bounded-typecheck.mjs --verify-coverage` + Jest `master-dashboard-p2b5-bounded-typecheck-coverage.p2b5.spec.ts` (MEM01–MEM07).
- Baseline inventory: `compiler-inventory.mjs` / `--inventory-baseline` → **9652** resolved `.ts` paths under root `tsconfig.json`.
- Bounded union of partition includes: **9652** files, **0** missing (strictness fingerprint match on `platform` partition).

## Memory and timing

See **[F01–F04 evidence seal](CI_P2_BOUNDED_TYPESCRIPT_EVIDENCE_SEAL_2026-12-07.md)** — process-tree + `tsc` RSS, all-partition compiler parity, bounded negative tests, 3× seal runs, resolved vs root inventory.

| Metric | Baseline (monolithic) | Bounded (optimized) |
|--------|----------------------|---------------------|
| Peak tsc RSS | **6358.1** MB local measure; **~6046** MB CI OOM | **4054.1** MB max partition (**36.3%** reduction) |
| Wall clock | **140.6 s** local monolithic | **88.5 s** sequential 7 partitions |

## Certification integration

- All **14** mandatory Master Dashboard gates unchanged; **GATE_TYPECHECK** shell only.
- ART01–ART14 / attempt-scoped artifacts: no contract change.
- Fail-closed suite includes bounded coverage spec via `test:master-dashboard:certification:fail-closed-negative`.

## Acceptance matrix (MEM01–MEM14)

| ID | Status | Evidence |
|----|--------|----------|
| MEM01 | PASS | Baseline inventory + Jest |
| MEM02 | PASS | Coverage equivalence |
| MEM03 | PASS | Strictness fingerprint |
| MEM04 | PASS | Negative fixture in `synq` (bounded) |
| MEM05 | PASS | Negative fixture in `test/` (root graph) |
| MEM06 | PASS | Platform + 6 shards cover cross-module graph |
| MEM07 | PASS | `prisma` in platform partition; module inventory |
| MEM08 | PASS | Measured reduction vs CI OOM baseline |
| MEM09 | PASS | `bounded-typecheck-3x.log`: PASS_1/2/3 |
| MEM10 | PASS | `nest build` / manifest GATE_PRODUCTION_BUILD untouched |
| MEM11 | PASS | No gate removals |
| MEM12 | PASS | Run `47786585104` @ `b737e98fa` (Typecheck + md ci-gate) |
| MEM13 | PASS | OD-CI-02 artifacts unchanged |
| MEM14 | PASS | No runtime / schema changes |

## VO5B

Inherited billing registry PostgreSQL failure — tracked separately; no PR2558 merge exceptions.

## Non-blocking branch CI noise (2026-12-07)

| Workflow | Run | Outcome | Notes |
|----------|-----|---------|-------|
| Master Dashboard P2B.5 | `47786585104` | **success** | **In scope** — bounded GATE_TYPECHECK verified on CI |
| VO-5B PostgreSQL | `47786585225` | failure | Inherited (out of scope) |
| Vehicle Detail production readiness | `47786585514` | failure | **Backend unit tests** job: runner lost communication @ 52m on `test:vehicle-detail:verify:unit` (infra), not md-cert |