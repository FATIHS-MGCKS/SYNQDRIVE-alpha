# P6-PR4 — Provider-neutral HM/DIMO signal consumption

| Field | Value |
|-------|-------|
| Phase | P6 |
| Inventory | P6-PR4 (MAD-38) |
| Acceptance | P3-SIG-13, P6-HM-01, P6-HM-02; regression P3-SIG-11, P3-SIG-12 via connectivity reader |
| Predecessor | P6-PR3 merged on `main` @ `a75cd36a7` |
| Base | `main` @ `57dfc081ab46feae75385dbe8ae8f541e32a4cfa` |
| Production | **DENIED** |

## Deliverables

- `MasterDashboardIntegrationSignalPort` + `integration-signal-port.v1.md` contract.
- `MasterDashboardIntegrationSignalProducerAdapter` — Prisma DIMO poll observation, `DimoR9WebhookHealthService` projection, HM `last_received_at` mirrors (no HM business-service imports).
- HM gate: `HM_MASTER_DASHBOARD_SIGNAL_GATE_MODE` default `blocked_external`; `verify-master-dashboard-hm-signal-gate.sh`.
- Connectivity reader rows **11–13** via signal mappers (`dimo_polling`, `dimo_r9_webhook`, `high_mobility`).
- Tests: `master-dashboard-connectivity.p6-pr4.spec.ts`, `integration-signal-gate.p6-pr4.spec.ts`, mapper extension.

## Verification

```bash
cd backend && npm run test:master-dashboard-v2-contract
bash backend/scripts/ci/verify-master-dashboard-hm-signal-gate.sh
bash architecture/scripts/validate-module-registry.sh
```

Independent review: attestation PR after feature merge.