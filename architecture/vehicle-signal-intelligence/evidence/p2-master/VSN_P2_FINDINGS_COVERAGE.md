# VSN P2 — findings-to-phase coverage

Post-autonomy reconciliation: [`VSN_P2_AUTONOMY_RECONCILIATION.md`](VSN_P2_AUTONOMY_RECONCILIATION.md) · 48 subphases: [`VSN_P2_SUBPHASE_COVERAGE_MATRIX.md`](VSN_P2_SUBPHASE_COVERAGE_MATRIX.md).

| Finding | Severity | Binding G5? | Primary phase(s) | Evidence artifact |
|---------|----------|-----------|------------------|-------------------|
| VSN-P1R-01 | Medium | **Yes** | PH1.3, PH4.1, PH5.5, PH8.1 | Fail-closed materialization; M4 re-verify |
| VSN-P1R-04 | Medium | **Yes** | PH3.5, PH4.1, PH8.1 | Unit tests + profile schema |
| VSN-P1R-06 | Medium | **Yes** | PH2.3–4, PH7.2, PH8.1 | Import QA log + UNKNOWN rows |
| VSN-P1R-08 | Low | **Yes** | PH3.4, PH6.4, PH7.1, PH8.1 | Security specs |
| VSN-P1R-05 | Low | Watch | PH3.3 | Schema review |
| VSN-P1R-03 | Low | No | PH0, PH7, PH8 | No new gate IDs in charter |
| VSN-P1R-02 | Low | No | PH8 | Closeout SHA hygiene |
| VSN-P1R-07 | Low | No | PH5–6, PH8 | Strangler completion |
| VSN-P1R-09 | Info | No | PH6, PH8.4 | FEUX sign-off |
| VSN-P1R-10 | Info | No | PH2.3 | Pin-by-commit only |
| G-HM-01 … 06 | Gap | Policy | PH2, PH6.3 | Preserved in UI/registry |
| P0 G2 native OBSERVED | Blocker | Cert | PH8.2 | Production evidence |
| P0 G2 CH counts | Blocker | Cert | PH2.2, PH7.4, PH8.2 | CH attestation |
| P0 G2 HM parity | Blocker | Cert | PH1, PH8.2 | Deploy reconcile |
| P0 G2 UI runtime | Blocker | Cert | PH6, PH7.5, PH8.2 | E2E + Clerk env |
| P0 license plate | Defect | **OD-02** | PH6.5 | API contract tests |