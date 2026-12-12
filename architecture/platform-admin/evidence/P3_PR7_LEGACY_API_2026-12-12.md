# P3-PR7 — legacy API compatibility (P3-LEG-01)

| Acceptance | Evidence |
|------------|----------|
| P3-LEG-01 | `master-dashboard-legacy-api.p3.spec.ts` — legacy operational route unchanged; V2 envelope HTTP + cache identity |
| GATE_PHASE_P3_EXIT | `GATE_PHASE_P3_EXIT` in `master-dashboard-p2b5-gate-suite-manifest.json`; `test:master-dashboard-p3-phase-exit` |

## Deliverables

- `platform-dashboard.routes.ts` — canonical route constants
- `GET /admin/dashboard/read-model/v2/envelope` — `previewMasterDashboardV2Envelope` with `resolveMasterDashboardCacheIdentityFromRequestUser`
- `GET /admin/dashboard/operational` — unchanged legacy composition path
- `master-dashboard-cache-identity.resolver.ts` — permission fingerprint + MASTER_ADMIN_FULL delegate scope

## Validation

```bash
cd backend && npm run test:master-dashboard-v2-contract
cd backend && npm run test:master-dashboard-p3-phase-exit
node backend/scripts/test/master-dashboard-p2b5-gate-orchestrator.mjs --validate
```