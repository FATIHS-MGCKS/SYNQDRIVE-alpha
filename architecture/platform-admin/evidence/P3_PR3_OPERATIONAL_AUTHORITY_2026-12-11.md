# P3-PR3 — operational authority (PAD-DEC-011/012 + P3-ARC-03)

| Acceptance | Evidence |
|------------|----------|
| P3-ARC-03 | `master-dashboard-arch-boundary.spec.ts` — ops imports `synq/.../platform-operational-dashboard-projection` |
| PAD-DEC-011 | `getNewestSuccessfulPollObservation`; `monitoringCollectedInComposition`; `master-dashboard-monitoring-observation.p3.spec.ts` |
| PAD-DEC-012 | `evaluateBackendReplicaCoverage`; Prometheus `up{job="synqdrive-backend"}`; `expected-backend-targets.json` |
| P3-COV-01 | `backend-replica-coverage.spec.ts` — empty expected membership never COMPLETE |
| P3-SIG-04..09, 11, 12, 17 | `operational-signal-row-registry.ts` + `master-dashboard-signal-contract.p3.spec.ts` (19-row traceability) |

## Deliverables

- `backend/src/synq/platform-operational-status/**` — shared projection (`computeDomainStatus` / incidents), replica coverage, signal registry, expected-target resolver
- `platform-operational-status.projection.ts` — deprecation shim only
- `PlatformAdminService.composePlatformHealthSnapshot` — live DIMO poll observation + backend replica coverage in canonical evaluation
- `PlatformOpsInfrastructureService.queryBackendReplicaUpSamples` — Prometheus vector for replica `up`
- Removed monitoring observation fallback from historical poll failures in `buildPlatformOperationalEvaluationInput` (F05)

## Validation

```bash
cd backend && npm run test:master-dashboard-v2-contract
```