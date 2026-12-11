# P3-PR2 — section readers (health / queue / connectivity)

| Acceptance | Evidence |
|------------|----------|
| P3-DOM-01 | `master-dashboard-domain-status.p3-pr2.spec.ts` |
| P3-SIG-01..03, 06, 10 | `master-dashboard-signal.mapper.spec.ts` + `MasterDashboardConnectivitySectionReader` |
| P3-ARC-01 | Single composer; readers injected (no duplicate evaluators in dashboard service) |

## Deliverables

- `master-dashboard-read-model/readers/**` — readiness, queue, DIMO token signals (rows 1–3, 6, 10)
- `MasterDashboardReadModelComposer.composeEnvelope` — `technical` section READY when readers succeed
- `PlatformDashboardService.previewMasterDashboardV2Envelope` — delegate-only (legacy path unchanged)
- `HealthService.checkReadiness` — adds `checkedAt` (P3-SIG-01 observation field)
- `computeDomainStatus` DIMO path — `mapDimoDeveloperTokenStatus` only (PAD-CON-006)

## Validation

```bash
cd backend && npm run test:master-dashboard-v2-contract
```