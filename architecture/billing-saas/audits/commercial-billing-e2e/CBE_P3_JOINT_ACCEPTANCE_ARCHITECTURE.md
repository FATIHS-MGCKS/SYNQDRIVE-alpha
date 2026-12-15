# CBE-P3 — Joint acceptance architecture

Inherits **OBS-001–011** and **SC-01–20** from `CBE_P2_JOINT_ACCEPTANCE_MATRIX.md` (tiers T0–T5). P3 adds **architecture acceptance gates** per future phase.

## Coverage

| Source | Count | Mapped |
|--------|-------|--------|
| Owner observations | 11 | YES — same JA-OBS-* ids |
| SUB E2E scenarios | 20 | YES — same JA-SC-* ids |
| Source findings | 58 | `CBE_P3_FINDINGS_ARCHITECTURE_TRACEABILITY.json` |

## Phase acceptance bundles

| Bundle | Decisions | Evidence |
|--------|-----------|----------|
| A — Lifecycle integrity | OD-005 | T1 concurrency + T3 webhooks SC-18 |
| B — Entitlement | OD-001/002 | T2 E2E SC-02,03,09,10 |
| C — Discounts | OD-003 | T3 SC-04,05,06 |
| D — Payments/invoices | OD-004 | T3 SC-07,08,13; T2 OBS-009 |
| E — IAM | OD-007 | T1 SC-14 |
| F — Catalog | OD-006 | T0/T1 until Owner consumer auth |
| G — Dunning/grace | OPD-01 | T1 grace state machine + T3 payment failure/settlement + T2 notification UX |
| H — Free-license | OPD-02 | T1 IAM enforcement + T2 audit/MFA flows; fail-closed delegation |

## Evidence distinction (preserved)

| Type | Use |
|------|-----|
| Local unit/integration | T1 — guards, lifecycle, scope |
| App E2E mocked Stripe | T2 — UX consistency |
| Genuine Stripe Test Mode | T3 — financial truth |
| Production read-only | T5 — OBS symptoms only |

**JOINT_ACCEPTANCE_ARCHITECTURE_READY:** YES