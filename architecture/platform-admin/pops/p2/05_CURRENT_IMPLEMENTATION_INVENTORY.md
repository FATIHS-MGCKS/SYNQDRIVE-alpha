# POPS-P2 — Current implementation inventory

**Method:** Bounded repository discovery (2026-12-15). No guessed paths.

## Summary

| Area | IST state | Plan direction |
|------|-----------|----------------|
| Incident persistence | **Projection-only** via `buildDashboardIncidents` | POPS-P4 Prisma authority |
| Ops UI | 7 sections → target **5 tabs** (NAV-02) | POPS-P7 |
| Health global chip | `computeGlobalState` in `platform-ops.service.ts` | Deprecate; HEALTH-01 publisher P5 |
| IAM | `MASTER_ADMIN` role gate | OD-14 granular slugs P3/P6 |
| Runbooks | `RUNBOOK_URLS` relative doc paths | RUN-01 registry P8 |
| Grafana | Config flag + static panel label | OBS deeplinks P9 |

## Key backend paths

| Component | Path |
|-----------|------|
| Ops orchestration | `backend/src/modules/platform-admin/platform-ops.service.ts` |
| Ops HTTP | `backend/src/modules/platform-admin/platform-admin.controller.ts` |
| Dashboard composer | `backend/src/modules/platform-admin/platform-dashboard.service.ts` |
| Incident projection | `backend/src/synq/platform-operational-status/platform-operational-dashboard-projection.ts` |
| Health evaluator | `backend/src/synq/platform-operational-status/platform-operational-evaluation.ts` |
| Action Center | `backend/.../master-dashboard-action-center-section.reader.ts` |
| MAD composer | `backend/.../master-dashboard-read-model.composer.ts` |

## Key frontend paths

| Component | Path |
|-----------|------|
| Ops hub | `frontend/src/master/platform-ops/PlatformOpsHub.tsx` |
| URL contract | `frontend/src/master/platform-ops/platform-ops-url.ts` |
| Incident drawer | `frontend/src/master/platform-ops/components/PlatformOpsIncidentDetailDrawer.tsx` |
| Master nav | `frontend/src/master/navigation/master-nav.config.ts` |
| Legacy dashboard | `frontend/src/master/components/MasterDashboardView.tsx` |

## Prisma

No `PlatformIncident` model today — billing/stripe/dimo poll tables remain **signal sources** only.

## Tests / certification

`backend/package.json` → `test:master-dashboard:certification*`; `platform-ops.service.spec.ts`; `p2a-acceptance-criteria-ac01-ac22.spec.ts`.

**Full tables:** P2 discovery pass archive in coordinator transcript; expand during P3.1 if paths drift.