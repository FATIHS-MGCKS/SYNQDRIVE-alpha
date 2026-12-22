# PDI — Change ledger (append-only)

| Date | Change | Scope |
|------|--------|-------|
| 2026-12-10 | **PDI-P0** — Full discovery audit; new `architecture/physical-device-inventory/` authority bootstrap (`AUDIT_IN_PROGRESS`); findings register; collision matrix; no runtime code changes | Documentation only · baseline `33e456a13` |
| 2026-12-10 | **PDI-P0 final seal** — Findings P2 count reconciled (11); final seal evidence; monitoring test root-cause attribution; i18n workflow discrepancy resolved; VDC boundary cross-links | Documentation only · PR #2604 HEAD `6a363269e` |
| 2026-12-10 | **PDI-P0 merged** — PR #2604 → main `ae68a7f51713c54e210d448df42cfca48fcb8c0a` | Documentation only |
| 2026-12-10 | **PDI-P1** — Target architecture; Owner decision register; findings traceability (16); unified IA; drawer/API/security/FEUX contracts; P2 decomposition; F-008 test design | Documentation only · branch `cursor/pdi-p1-target-architecture-b41f` |
| 2026-12-10 | **PDI-P1 security seal** — SEC-GAP-001–003 Owner decisions; security contract reconciliation; additional reqs; negative test design; final seal artifact | Documentation only · PR #2605 merged `b44955985` |
| 2026-12-10 | **PDI-P2** — Master Implementation Plan (P3–P8), Coordinator contract, merge matrix, findings coverage, admission record (not admitted) | Documentation only |
| 2026-12-10 | **PDI-P2 final seal** — 13-task inventory, normative bundle manifest, PDI-T-303/P4 security sequencing, certification lifecycle, renewal independent review PASS, PR #2608 | Documentation only |
| 2026-12-11 | **PDI-P2 plan merged** — PR #2608 → main `eda00ed23`; bundle `9171603406…fcf1` verified on merge | Documentation only |
| 2026-12-11 | **PDI-OD-PLAN-ADMIT** — Final Owner admission record; decision register; startup contract; evidence (admission PR pending) | Documentation only |
| 2026-12-21 | **PDI-P3 / PDI-PR-003A-F008** — PDI-T-008 deterministic identity-monitoring tests; injectable clock on monitoring service; F-008 fresh/stale/boundary/missing cases | Backend unit tests + authority evidence · merged PR #2858 |
| 2026-12-21 | **PDI-P3 / PDI-PR-003B-READ-MODELS** — Backend list/detail/summary read projections; stable sort + `hasMore` pagination; PDI-T-303 plate omission tests | `backend/…/physical-device-inventory/*`, `frontend/…/physical-device-inventory.types.ts` |
| 2026-12-21 | **PDI-P4 / PDI-PR-004A-SERIALIZER** — PDI-T-401 monitoring live-snapshot central serializer; omit `licensePlate` on `identity-monitoring/live-snapshot`; leakage unit tests | `pdi-read-response.serializer.*`, `pdi-identity-monitoring.service.*` |
| 2026-12-21 | **PDI-P4 / PDI-PR-004B-INTEL-MFA** — PDI-T-402 intelligence read `MasterAdminMfaGuard` + `MASTER_AUDIT_EXPORT` step-up on `admin/master-intelligence/pdi/*`; controller security spec | `pdi-master-intelligence-read.controller.*` |
| 2026-12-21 | **PDI-P4 / PDI-PR-004C-INSTALL-MUTATIONS** — PDI-T-403 install mutation revalidation + `VEHICLE_PDI_INSTALL_OCCUPIED`; PDI-T-404 `vehicle-install-search` (VO delegate, plate omit) | `pdi-install-mutation-revalidation.*`, `pdi-vehicle-install-search.*`, controller/module |
| 2026-12-21 | **PDI-P5 / PDI-PR-005-HUB-UI** — PDI-T-501 unified Master Admin hub; KPI/filters/pagination; OD-001 tab removal; 9-locale hub i18n | `PhysicalDeviceInventoryHub.tsx`, `master.physicalDeviceInventory.*`, `App.tsx` drilldown |
| 2026-12-21 | **PDI-P6 / PDI-PR-006-DRAWER-TYPEAHEAD** — PDI-T-601 `PhysicalDeviceDetailDrawer` (DetailDrawer pattern); PDI-T-602 vehicle-install typeahead + localized audit enums; removed `listAll(300)` | `PhysicalDeviceDetailDrawer.tsx`, `PdiVehicleInstallTypeahead.tsx`, `pdi-inventory-url.ts`, hub wire-up |
| 2026-12-22 | **PDI-P7 / PDI-PR-007-CERT** — PDI-T-701 Playwright hub/drawer certification; execution state P7; drawer `data-testid`; closes F-015 Playwright partial | `frontend/e2e/master-physical-device-inventory-p7-cert.spec.ts`, `master-pdi-p7-fixtures.ts`, evidence + MOI fragment |
| 2026-12-22 | **PDI-P7 merged** — PR #2882 → main `e85b38d9fe53a39b92290c3994d098a3b701bbf2` | Merged implementation |
| 2026-12-22 | **PDI-P8 / PDI-PR-008-CLOSEOUT** — PDI-T-801 repository certification closeout; evidence index; production handoff (F-016); DEFERRED_CI_WIRE; MOI fragment | `architecture/physical-device-inventory/evidence/PDI_P8_*`, `PDI_EXECUTION_STATE.json`, ledger fragment |
| 2026-12-22 | **PDI-P8 merged** — PR #2885 → main `548070c333ad527fc089a2ef20b9fabd7b08ba1a`; `CERTIFIED_REPOSITORY_SCOPE` on main; independent review PASS in-repo | Governance reconciliation |
