# EMI — Subphase authorization manifest (Owner admission)

**Source of truth for identifiers:** frozen `PHASE_EXECUTION_MATRIX.md` @ P2 merge [`73d556ceb`](../../evidence/ADMITTED_PLAN_INTEGRITY_MANIFEST.sha256) (36 rows).  
**Authorization:** All identifiers below are within **EMI-P3…P8** scope authorized **after Owner merge** of [#2638](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2638).  
**Count verification:** 36 = 6 + 5 + 6 + 6 + **7** + 6 (P7 includes **P7-S7** nine-locale i18n).

## Complete identifier list

| Phase | Subphases |
|-------|-----------|
| EMI-P3 | P3-S1, P3-S2, P3-S3, P3-S4, P3-S5, P3-S6 |
| EMI-P4 | P4-S1, P4-S2, P4-S3, P4-S4, P4-S5 |
| EMI-P5 | P5-S1, P5-S2, P5-S3, P5-S4, P5-S5, P5-S6 |
| EMI-P6 | P6-S1, P6-S2, P6-S3, P6-S4, P6-S5, P6-S6 |
| EMI-P7 | P7-S1, P7-S2, P7-S3, P7-S4, P7-S5, P7-S6, **P7-S7** |
| EMI-P8 | P8-S1, P8-S2, P8-S3, P8-S4, P8-S5, P8-S6 |

## Administrative UI coverage (P7)

| Surface | Subphases | Contract |
|---------|-----------|----------|
| Master Admin EMC | P7-S1, P7-S2, P7-S3 | `MASTER_ADMIN_UI_CONTRACT.md` — Integrations → Email → Resend |
| Organization CC Email | P7-S4, P7-S5, P7-S6, **P7-S7** | `ORGANIZATION_COMMUNICATION_CENTER_CONTRACT.md` — Communication Center → Channels → Email |

## Reconciliation note (2026-12-12)

Coordinator final admission response incorrectly summarized P7 as `P7-S1..P7-S6` (35 subphases if applied to all phases). **Admission records and certified plan always had 36;** P7-S7 was present in P2 certification (`REQUIREMENTS_TRACEABILITY_MATRIX.md` EMI-F-009 → P7-S7). This manifest corrects **reporting only**; immutable normative plan unchanged.