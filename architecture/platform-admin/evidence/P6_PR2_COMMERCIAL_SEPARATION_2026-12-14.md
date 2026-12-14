# P6-PR2 — Commercial vs technical attention separation

| Field | Value |
|-------|-------|
| Phase | P6 |
| Inventory | P6-PR2 |
| Acceptance | P3-SIG-14, P3-SIG-15, P6-SEP-01, P6-SEP-02, P6-SEP-03 |
| Predecessor | P6-PR1 on `main` @ `1551c1f0ebe74c22da04032e48cd1249424c0aa7` |
| PR | [#2697](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2697) (MAD-32) |
| Verified PR HEAD | `e420efd56` |
| Merge on `main` | `59104ebfe` (#2697 squash) |
| Production | **DENIED** |

## Deliverables

- Action Center contract **v1.1.0**: `summary.channelRollup` + `summary.technicalAttentionPeak` (schema + fixture).
- `BillingDashboardKpiPort.getBillingIncidentProjection()` — consumer prep; producer remains **BLOCKED_EXTERNAL** until bilateral producer admission.
- `MasterDashboardActionCenterSectionReader` loads billing projection via port only → `buildDashboardIncidents` commercial branch (**P6-SEP-02**); `null` when blocked (**P6-SEP-03**).
- Channel rollup util: commercial severities do not elevate `technicalAttentionPeak` (**P6-SEP-01** / PAD-CON-007).
- Tests: `master-dashboard-action-center.p6-pr2.spec.ts`, `master-dashboard-action-center-channel-rollup.util.spec.ts`; aggregation + P6-PR1 regression updated for v1.1.0.

## Architecture boundaries

- Read-model: no `BillingAdminService`; billing inputs only through `BILLING_DASHBOARD_KPI_PORT`.
- Shared projection `buildDashboardIncidents` unchanged; separation enforced in action-center aggregation + summary peak.

## Verification

```bash
cd backend && npm test -- --testPathPatterns='master-dashboard-action-center|action-center-aggregation|action-center-channel-rollup'
bash backend/scripts/ci/verify-billing-dashboard-kpi-gate.sh
bash architecture/scripts/validate-module-registry.sh
```

Independent review: attestation PR (post-merge).