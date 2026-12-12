# VAI P2 — Evidence gate and authorization matrix

**DEFERRAL_GATE_COVERAGE=6/6** · **DEFERRALS_WAIVED=0**

Lifecycle **A–F** per [`p1/EVIDENCE_GATE_RECONCILIATION.md`](../p1/EVIDENCE_GATE_RECONCILIATION.md). RO-VAI package: [`evidence/READ_ONLY_AUTHORIZATION_PACKAGE_RO-VAI.md`](../evidence/READ_ONLY_AUTHORIZATION_PACKAGE_RO-VAI.md).

| Deferral | Owning subphase(s) | Lifecycle gate | RO-VAI | Owner auth | Closure evidence |
|----------|-------------------|----------------|--------|------------|------------------|
| DEFERRAL-01 | J-01, B-01 prod enable | C/F | 01 | DSRG read-only SSH | Redacted env key + flag attestation |
| DEFERRAL-02 | J-02, I-02 prod | D | 02 | DB read grant | Aggregate count SQL attestation |
| DEFERRAL-03 | B-05, I-03, J-03 | C/E/F | 03 | Provider read API | Inventory drift report |
| DEFERRAL-04 | I-04, J-04 | E/F | — | `VAI-OD-PSTN-CANARY` | E2E runbook record |
| DEFERRAL-05 | D-05, J-05 paid | C/F | 04 | Billing owner + Stripe read | Approved mapping table |
| DEFERRAL-06 | C-05 | C | 05 | Staging Playwright | Screenshot pack |

**Planning (lifecycle A):** Allowed without closure — this master plan.  
**Plan admission (B):** `VAI-OD-PLAN-ADMIT` — not recorded in this operation.