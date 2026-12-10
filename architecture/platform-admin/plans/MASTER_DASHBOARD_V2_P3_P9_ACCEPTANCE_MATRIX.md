# Master Dashboard V2 P3–P9 — acceptance matrix (R2 canonical)

**Status:** `CANDIDATE_R2` — **96** acceptance IDs; authoritative list in [`MASTER_DASHBOARD_V2_P3_P9_CANONICAL_INVENTORY.json`](MASTER_DASHBOARD_V2_P3_P9_CANONICAL_INVENTORY.json).

**Verification ownership:** Each ID maps to exactly one introducing PR in the inventory. CI binding per [`MASTER_DASHBOARD_V2_P3_P9_CI_GATE_CONTRACT.md`](MASTER_DASHBOARD_V2_P3_P9_CI_GATE_CONTRACT.md).

## P2 preserved (non-regression)

15 mandatory P2B.5 gates — `EVIDENCE_COMPLETE_OK` every `main` merge affecting dashboard surfaces.

## Acceptance by phase (expanded)

### P3 (35 IDs)

`P3-ARC-01` … `P3-ARC-03`, `P3-CON-01`, `P3-SIG-01` … `P3-SIG-19`, `P3-COV-01` … `P3-COV-04`, `P3-CACHE-01` … `P3-CACHE-02`, `P3-PERF-01` … `P3-PERF-03`, `P3-POLL-01`, `P3-DOM-01`, `P3-LEG-01`.

### P4 (13 IDs)

`P4-KPI-01` … `P4-KPI-06`, `P4-ORG-01` … `P4-ORG-02`, `P4-ID-01` … `P4-ID-02`, `P4-FLT-01`, `P4-CON-01`, `P4-PERF-01`.

### P5 (13 IDs)

`P5-GATE-01`, `P5-FIN-01` … `P5-FIN-06`, `P5-KPI-07` … `P5-KPI-08`, `P5-PRD-01`, `P5-IAM-01` … `P5-IAM-03`.

### P6 (12 IDs)

`P6-ACT-01` … `P6-ACT-02`, `P6-INC-01`, `P6-SEP-01` … `P6-SEP-03`, `P6-QUE-01` … `P6-QUE-02`, `P6-BAK-01` … `P6-BAK-02`, `P6-HM-01` … `P6-HM-02`.

### P7 (10 IDs)

`P7-HIS-01`, `P7-AGG-01`, `P7-MISS-01`, `P7-RET-01`, `P7-SCHED-01`, `P7-MIG-01` … `P7-MIG-04`, `P7-PRIV-01`.

### P8 (7 IDs)

`P8-IA-01`, `P8-UX-01` … `P8-UX-02`, `P8-I18N-01`, `P8-A11Y-01`, `P8-FEUX-01`, `P8-PERM-01`.

### P9 (6 IDs)

`P9-CERT-01` … `P9-CERT-04`, `P9-REL-01`, `P9-NO-01`.

## Phase exit gates

See [`MASTER_DASHBOARD_V2_P3_P9_PHASE_CERTIFICATION.md`](MASTER_DASHBOARD_V2_P3_P9_PHASE_CERTIFICATION.md) — activated on last PR of each phase per CI gate contract.