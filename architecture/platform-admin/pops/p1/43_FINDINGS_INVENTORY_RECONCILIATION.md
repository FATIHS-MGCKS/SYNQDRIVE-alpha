# POPS-P1 — Findings inventory reconciliation

**Authoritative source:** `p0b/03_COMPLETE_FINDINGS_REGISTER.md` (frozen on `main` via P0B merge)

## Count reconciliation (verified 2026-12-15)

| Metric | Count | Notes |
|--------|------:|-------|
| **Table rows in source register** | **57** | 26 `F` + 17 `AF` + 14 `P0B-AF` |
| **P0B summary “register rows”** | **53** | 43 inherited + 10 **non-duplicate** new P0B-AF rows |
| **Unique identifier strings** | **57** | Every ID appears once in source tables |
| **Duplicate cross-reference rows** | **9** | `F21`, `AF01`→F02, `AF14`→F04, `AF16`→F20, `AF17`→F23, `P0B-AF03`, `P0B-AF06`, `P0B-AF09`, `P0B-AF12` |
| **Independent findings (remediation subjects)** | **48** | 57 − 9 duplicate markers |
| **Inherited IDs retained** | **43** | 26 Owner + 17 additional (per P0A/P0B) |

**Interpretation:** **53** is the P0B **tracking row count** excluding duplicate-only cross-reference rows in the **new P0B-AF block (4 dup)** plus **5** duplicate rows in inherited blocks = aligns with “do not double-count” remediation work, while **57** is the complete ID inventory including explicit `DUPLICATE_CROSS_REFERENCE` entries (preserved for audit trail).

## Classification rollup (P0B classes — non-exclusive rows)

| Class | Approximate independent count |
|-------|------------------------------|
| CONFIRMED_DEFECT | 22 |
| CONFIRMED_CAPABILITY_GAP | 10 |
| ARCHITECTURAL_INCONSISTENCY | 8 |
| DESIGN_LIMITATION | 5 |
| PARTIAL | 9 |
| INTENTIONAL_BEHAVIOR | 1 (`AF10`) |
| UNVERIFIED | 1 (`F24`) |
| DUPLICATE_CROSS_REFERENCE | 9 (not independent) |

Exact per-ID classes remain in `p0b/03_` and `34_`.

## Traceability

Every **57** IDs mapped in `34_COMPLETE_FINDINGS_TO_ARCHITECTURE_TRACEABILITY_MATRIX.md`. No silent removals.

## Cross-workstream assigned (summary)

Billing ingress (`F11`, `F17`, `P0B-AF04`, `AF02`), MAD (`AF05`, `AF04`), Support (`AF02`), HM/OBS deferred to sibling workstreams — see `34_` per row.