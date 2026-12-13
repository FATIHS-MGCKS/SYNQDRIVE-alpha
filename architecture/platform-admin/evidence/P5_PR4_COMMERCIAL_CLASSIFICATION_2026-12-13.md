# P5-PR4 — Commercial classification + Stripe mode separation (OD7)

| Field | Value |
|-------|-------|
| Phase | P5 |
| Inventory | P5-PR4 |
| Acceptance | P5-FIN-06, P5-GATE-01 (regression) |
| Base | `main` @ `a251b69b4` (post P5-PR3 attest #2678) |
| PR | [#2679](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2679) |
| Verified PR HEAD | `3399b6c5a` |
| Merge on `main` | `5b412592e` |
| Production | **DENIED** |

## Deliverables

- `billing_snapshot` financial payload **v1.2.0**: typed `commercialScope` enum on money KPIs; `commercialClassification` platform context KPI.
- `normalizeMasterDashboardCommercialScope` (SANDBOX → TEST); parallel `getCommercialClassification(__SYNQDRIVE_PLATFORM_AGGREGATE__)`.
- P5-KPI-06 classification **does not gate** section availability (per-KPI `displayState` only).
- Port doc + gate SHA pin for commercial-classification sentinel note.

## Verification

```bash
cd backend && npm run test:master-dashboard-v2-contract
bash backend/scripts/ops/update-production-database-guard-bundle-manifest.sh  # package.json script list changed
```

Producer remains **BLOCKED_EXTERNAL** until Billing workstream certifies the port.