# POPS-P0B — Evidence index

| Evidence | Path / command |
|----------|----------------|
| P0A inherited pack | `architecture/platform-admin/pops/p0a/` |
| P0B admission | `p0b/00_P0B_ADMISSION_AND_BASELINE.md` |
| Executive report | `p0b/01_P0B_EXECUTIVE_DEEP_AUDIT_REPORT.md` |
| Findings register | `p0b/03_COMPLETE_FINDINGS_REGISTER.md` |
| Dashboard cross-audit | `p0b/06_*` |
| Incident / temporal | `p0b/07_*`, `p0b/08_*` |
| Reproduction matrix | `p0b/22_*` |
| P1 decisions | `p0b/24_*` |
| Backend projection | `backend/src/synq/platform-operational-status/platform-operational-dashboard-projection.ts` |
| Ops service | `backend/src/modules/platform-admin/platform-ops.service.ts` |
| Frontend hub | `frontend/src/master/platform-ops/PlatformOpsHub.tsx` |
| Jest evidence | `cd backend && npm test -- --testPathPatterns='platform-ops|platform-operational|platform-dashboard'` (78 passed, 2026-12-14) |
| Predecessor PR | https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2712 @ `6d84fec88` |