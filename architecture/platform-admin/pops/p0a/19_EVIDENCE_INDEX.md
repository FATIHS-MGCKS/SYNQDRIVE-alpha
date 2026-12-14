# POPS-P0A — Evidence index

| Evidence ID | Type | Description | Path / reference |
|-------------|------|-------------|------------------|
| EV-P0A-BASE | Git | Discovery baseline `origin/main` | `a75cd36a743d362789b9a49f17cb3dede5dfebad` |
| EV-P0A-PROD-SHA | SSH read-only | Current release SHA | `1f8e09136a367354eb57c309d3b20152e50e30f5` @ `20261207204716_v4994` |
| EV-OWNER-SCREEN | Description | Six screenshot narratives | Owner operation brief (no image files) |
| EV-CODE-OPS-SVC | Code | Ops orchestration | `backend/src/modules/platform-admin/platform-ops.service.ts` |
| EV-CODE-PROJ | Code | Incident projection | `backend/src/synq/platform-operational-status/platform-operational-dashboard-projection.ts` |
| EV-CODE-FE-HUB | Code | Ops hub UI | `frontend/src/master/platform-ops/PlatformOpsHub.tsx` |
| EV-CODE-DRAWER | Code | Incident drawer | `frontend/src/master/platform-ops/components/PlatformOpsIncidentDetailDrawer.tsx` |
| EV-DOC-UI8 | Doc | UI-8 acceptance | `docs/ui/master-admin-platform-operations-post-remediation.md` |
| EV-DOC-BLUEPRINT | Doc | Canonical blueprint | `docs/ui/master-admin-canonical-platform-operations-blueprint.md` |
| EV-DOC-PA | Authority | Platform Admin | `architecture/platform-admin/README.md` |
| EV-PLAN-MD | Doc | Dashboard V2 admission | `architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_PLAN_ADMISSION_RECORD.md` |
| EV-P3-PR3 | Evidence | Operational authority merge | `architecture/platform-admin/evidence/P3_PR3_OPERATIONAL_AUTHORITY_2026-12-11.md` |
| EV-SUB-B | Agent | Domain B backend report | Coordinator transcript bc-3f620a34 |
| EV-SUB-E | Agent | Domain E frontend report | Coordinator transcript bc-b5032443 |
| EV-SUB-A | Agent | Domain A dashboard report | Coordinator transcript bc-842dc1dd |
| EV-GH-MD | GitHub | Open master-dashboard PRs | #2710 attestation (post-merge of P6-PR3) |
| EV-GOV | Doc | Coordinator V1.1 | `architecture/CURSOR_PROJECTS_COORDINATOR.md` |

## Limitations

- No production UI session recordings in P0A.
- No Owner screenshot binary files attached.
- Production DB counts not re-queried in P0A (Nov baseline in `PRODUCTION_BASELINE.md`).