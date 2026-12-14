# P6-PR3 — Queue & worker intelligence (processing section)

| Field | Value |
|-------|-------|
| Phase | P6 |
| Inventory | P6-PR3 |
| Acceptance | P6-QUE-01 (primary), P6-QUE-02 (regression / PAD-CON-004) |
| Predecessor | P6-PR2 stack closed on `main` @ `c0e3e5ec6e134ff1e1456a080d210daf13619ea3` |
| MAD | MAD-35 |
| PR | [#2705](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2705) |
| Verified PR HEAD | `4c0aee3f8` |
| Merge on `main` | `a75cd36a7` (#2705 squash) |
| CI | **67/67** @ `4c0aee3f8` |
| Production | **DENIED** |

## Deliverables

- Master Dashboard V2 envelope section **`processing`** contract **v1.0.0** (schema + fixture).
- `MasterDashboardProcessingSectionReader` — reads `QueueMonitoringService` + `RuntimeStatusRegistry` only (no billing / legacy platform-dashboard coupling).
- Shared thresholds module `queue-monitoring-thresholds.ts` (50 / 10 / 100) used by monitoring service and presentation `thresholdPolicy` (**P6-QUE-02** / OD-MD-QUEUE-THRESHOLD-ALIGN option A).
- **`workerRuntime.state`** derived from monitoring availability / workers flag — not from queue depth alone (**P6-QUE-01** / signal contract §1.5).
- Composer + Redis cache slot `processing` (30s maxStale, same as `technical` / `action_center`).
- Tests: `master-dashboard-processing.p6-pr3.spec.ts`, mapper spec, extended `queue-monitoring.service.spec.ts`.

## Architecture boundaries

- Read-model does not import `PlatformDashboardService` or `BillingAdminService`.
- Queue severity remains authoritative in `QueueMonitoringService`; processing section maps presentation only.

## Verification

```bash
cd backend && npm test -- --testPathPatterns='processing|p6-pr3|queue-monitoring'
npm test -- --testPathPatterns='master-dashboard-v2-contract|master-dashboard-cache-security'
bash architecture/scripts/validate-module-registry.sh
```

Independent review: attestation PR post-merge.