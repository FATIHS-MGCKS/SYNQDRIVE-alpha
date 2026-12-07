# CI P2 — Bounded TypeScript evidence seal (F01–F04)

| Field | Value |
|-------|-------|
| PR | [#2559](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2559) |
| Expected head | `8326219053c06bbdfc6ea2694c74e35327561fb2` (pre-seal); seal commits follow |
| Exact-head md-cert | Run [`47806426710`](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/47806426710) **green** |

## F01 — Memory measurement (process tree + tsc)

**Method:** `bounded-typecheck.mjs` invokes `node node_modules/typescript/bin/tsc` (not `npx`) and samples **Linux `/proc` process-tree** RSS via `memory-proc-tree.mjs`:

- `peakTreeRssKb` — sum of VmRSS across root spawn + descendants
- `peakTscRssKb` — max VmRSS among processes whose cmdline matches `typescript/bin/tsc` / `tsc.js`

| Mode | Wall time | Peak tsc RSS (MB) | Peak tree RSS (MB) | Notes |
|------|-----------|-------------------|--------------------|--------|
| **Baseline monolithic** `--measure-baseline` | 140.6 s | **6358.1** | **6358.1** | `tsconfig.json` single program @ 6144 MiB cap |
| **Optimized bounded** `--measure-bounded` | 88.5 s | **4054.1** | **4054.1** | Max across 7 sequential partitions |
| CI OOM reference | — | **~6046** | — | Run `47711670339` attempt 1 (historical) |

**Reduction (comparable local baseline vs optimized max partition):** **36.3%** — \((6358.1 - 4054.1) / 6358.1\).

Raw: `backend/typecheck/evidence/baseline-monolithic-measure.json`, `optimized-bounded-measure.json` (gitignored; reproduced by measure flags).

### Per-partition peaks (optimized run)

| Partition | Wall ms | Peak tsc MB |
|-----------|---------|-------------|
| platform | 13569 | 3644.6 |
| modules-shard-1 | 12573 | 3301.3 |
| modules-shard-2 | 11659 | 3283.8 |
| modules-shard-3 | 11391 | 3285.0 |
| modules-shard-4 | 11978 | 3398.9 |
| modules-shard-5 | 15876 | **4054.1** |
| modules-shard-6 | 11482 | 3192.8 |

## F02 — Compiler option parity (all partitions)

`coverage-equivalence.mjs` compares **effective** `EFFECTIVE_PARITY_KEYS` + `paths` for **every** partition vs root `tsconfig.json`.

**Allowed partition-only overrides:** `noEmit`, `outDir`, `composite`, `declaration`, `emitDeclarationOnly`, `rootDir`, `tsBuildInfoFile`, `incremental`, `configFilePath`, `pathsBasePath`.

**Result:** `compilerOptionParity.allPartitionsMatch === true` for platform + 6 module shards (Jest MEM02–MEM03).

## F03 — Negative behavioral evidence (bounded)

| Test | Behavior |
|------|----------|
| MEM04 | `--partition platform` → **TS2322** on `__bounded_typecheck_mem04__.ts` |
| MEM05 | `--partition platform` → **TS2322** on `test/__bounded_typecheck_mem05__.ts` |
| MEM06 | `--partition modules-shard-1` → **TS2322** cross-import `@modules/vehicles/...` `RegistrationState` |
| MEM07 | `--partition platform` → **TS2559/TS2322** on `prisma/__bounded_typecheck_mem07__.ts` vs `Prisma.UserWhereInput` |

All via `master-dashboard-p2b5-bounded-typecheck-coverage.p2b5.spec.ts` (fail-closed certification suite).

## F04 — Reproducibility (3× bounded + resolved graph)

**Three consecutive full bounded runs:** `node scripts/typecheck/bounded-typecheck.mjs --seal-evidence` → `BOUNDED_SEAL_EVIDENCE_OK 3`

Artifact: `/opt/cursor/artifacts/bounded-typecheck-seal-runs.json` (per-run + per-partition wall ms and peak tsc/tree MB).

| Inventory kind | Count | Meaning |
|----------------|-------|---------|
| **Root include inventory** | **9652** | tsconfig `include` resolution (no transitive graph) |
| **Baseline monolithic `tsc --listFiles`** | **OOM** @ 6144 | SIGABRT — cannot materialize full graph in one process |
| **Bounded union `tsc --listFiles`** | **12704** | Union across 7 partitions (overlapping path-resolved deps) |

Artifact: `/opt/cursor/artifacts/resolved-graph-inventory.json`

## Inherited / out of scope (recorded separately)

- **VO-5B** registry billing PostgreSQL — inherited failure
- **Vehicle Detail** production readiness — runner OOM / lost communication on `test:vehicle-detail:verify:unit` (not md-cert regression)

## MEM01–MEM14 (seal attestation)

| ID | Status |
|----|--------|
| MEM01–MEM07 | PASS (inventory, parity all partitions, bounded negatives) |
| MEM08 | PASS (F01 measured reduction) |
| MEM09 | PASS (3× seal evidence) |
| MEM10–MEM11 | PASS |
| MEM12 | PASS (47806426710) |
| MEM13–MEM14 | PASS |

**MERGE_RECOMMENDATION:** HOLD per operation scope (no merge/deploy).