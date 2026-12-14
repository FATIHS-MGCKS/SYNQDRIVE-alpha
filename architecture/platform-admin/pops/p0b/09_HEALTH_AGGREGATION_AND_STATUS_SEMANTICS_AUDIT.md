# POPS-P0B — Health aggregation and status semantics audit

**Baseline:** `main` @ `6d84fec88dfb85afda4ad5e947ba5ae1e37bb23f`  
**Status:** Independent code + test verification; no production health UI repro.

## Scope

Health chain from evaluators → operational contracts → `PlatformOpsService` → dashboard attention surfaces.

## Verdict

| Verdict axis | Result |
|--------------|--------|
| **HEALTH_AGGREGATION** | **MULTIPLE_AUTHORITIES_DIVERGENT** |
| **STATUS_SEMANTICS** | **PARTIAL** — unknown/unconfigured gaps, threshold precedence unclear |

## Verified behavior

- `evaluatePlatformOperationalStatus`, domain calculators, and POPS global state can disagree with queue/worker signals (P0A F14, F18, F25; **CONFIRMED** in P0B).
- Edge domain often **`unknown`**; support domain **`unknown`** in Ops composer while incidents may still list support-shaped items.
- Resilience evaluator may receive **`null`** inputs while resilience incidents are still emitted from projection.
- BullMQ “zero failed” / worker “healthy” can coexist with **critical** overall state when backlog/enrichment thresholds fire.

## Root causes (verified where marked)

| ID | Root cause | Confidence |
|----|------------|------------|
| F14 / AF* | Enrichment pending threshold in monitoring alert path vs worker tab “green” semantics | CONFIRMED_DEFECT |
| F18 | Severity/precedence not documented in UI; mixed warning in “critical signals” | CONFIRMED_DEFECT |
| F25 | “Unconfigured” vs “disabled” vs “unknown” not distinguished consistently | ARCHITECTURAL_INCONSISTENCY |

## Evidence

- `backend` platform operational evaluators (traced in `02_P0B_DOMAIN_AUDIT_BUNDLE.md` §09).
- Backend tests: `platform-operational`, `platform-dashboard` suites (**78 passed** coordinator run).
- P0A: `p0a/09_HEALTH_AGGREGATION_STATUS_SEMANTICS.md`.

## P1 decisions (candidate)

See `24_CANDIDATE_P1_OWNER_DECISION_REGISTER.md` — health canonical authority, threshold ownership, UI explanation vs new enums.

## Limitations

Production-signed evaluation of live thresholds not performed; measured queue depths not captured in P0B pass.