# POPS-P1 — Reproduction and runtime evidence reconciliation

**Sources:** `p0b/22_REPRODUCTION_AND_REGRESSION_COVERAGE_MATRIX.md`, P0A reproduction matrices

## Evidence tiers

| Tier | Description | P1 status |
|------|-------------|-----------|
| E1 Code trace | Static analysis + unit tests | **Complete** in P0B |
| E2 Local reproduction | Scripted/backend tests | **Partial** — 78 backend tests cited |
| E3 Production observation | Live VPS | **NOT_PERFORMED** P1 (`00_`) |
| E4 UI manual | Computer repro | **Partial** — F24 unverified |

## P0B → P1 reconciliation

| Area | P0B evidence | P1 architectural response | P2 evidence required |
|------|--------------|---------------------------|----------------------|
| Incident persistence absent | `07_` audit | `05_`–`08_`, `33_` | DB integration tests |
| Temporal defects | `08_` | `10_` | Timestamp stability tests |
| Dashboard conflicts | `06_` | `14_` | Cross-surface parity certification |
| Health divergence | `09_` | `15_`–`16_` | Golden aggregation tests |
| Runbook broken URLs | `15_` | `21_`–`22_` | E2E navigation tests |
| Security partial | `19_` | `29_`–`31_` | Authz matrix tests |

## Production parity

P0A/P0B production SHA documented; P1 **does not** claim production-verified behavior post-architecture.

## Runtime evidence plan (P2)

1. Staging-equivalent: local docker + seed incidents.
2. Dual-read M1 metrics collection.
3. Owner-authorized production read-only smoke after deploy.

## Certification linkage

`36_ACCEPTANCE_AND_REGRESSION_CERTIFICATION_REQUIREMENTS.md` enumerates mandatory re-runs.