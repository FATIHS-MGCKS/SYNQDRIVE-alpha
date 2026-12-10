# PDI — PR decomposition and write ownership

**Branch prefix:** `cursor/pdi-v2-*-b41f` or coordinator-assigned per admission.

| Proposed PR | Phase | Primary owner | Allowed paths | Conflicts |
|-------------|-------|---------------|---------------|-----------|
| PDI-PR-003A-F008 | P3 | Backend worker | `pdi-identity-monitoring*.ts`, specs | None |
| PDI-PR-003B-READ-MODELS | P3 | Backend worker | `physical-device-inventory.service.ts`, DTOs, types | VO read-only imports |
| PDI-PR-004A-SERIALIZER | P4 | Security worker | PDI serializers, list/detail mappers | IAM if paired |
| PDI-PR-004B-INTEL-MFA | P4 | Security + IAM coord | `pdi-master-intelligence-read.controller.ts` | IAM module if shared |
| PDI-PR-004C-INSTALL-SEARCH | P4 | Backend worker | New search endpoint + VO delegate | VO module extension PR |
| PDI-PR-005-HUB-UI | P5 | FE worker | `PhysicalDeviceInventoryHub.tsx`, i18n keys | MAUX shared components read-only |
| PDI-PR-006-DRAWER-TYPEAHEAD | P6 | FE worker | Dialog→Drawer, picker components | None |
| PDI-PR-007-CERT | P7 | Test agent | `*.spec.ts`, Playwright specs | CI config **forbidden** |
| PDI-PR-008-CLOSEOUT | P8 | Coordinator | `architecture/physical-device-inventory/**`, ledger | — |

**PROPOSED_IMPLEMENTATION_PRS:** 9 (may merge 003A+003B if CI budget allows).

**Rule:** One writer per file per open PR; Coordinator integrates on integration branch `cursor/pdi-v2-integration-b41f` if needed before merge to `main`.