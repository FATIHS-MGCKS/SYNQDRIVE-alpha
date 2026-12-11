# PDI — PR decomposition and write ownership

**Branch prefix:** `cursor/pdi-v2-*-b41f` or coordinator-assigned per admission.

**Task registry:** [`PDI_IMPLEMENTATION_TASK_INVENTORY.md`](PDI_IMPLEMENTATION_TASK_INVENTORY.md) (13 unique tasks).

| Proposed PR | Phase | Tasks | Primary owner | Allowed paths | Serialize when |
|-------------|-------|-------|---------------|---------------|----------------|
| PDI-PR-003A-F008 | P3 | PDI-T-008 | Backend worker | `pdi-identity-monitoring*.ts`, specs | — |
| PDI-PR-003B-READ-MODELS | P3 | PDI-T-301, PDI-T-302, **PDI-T-303** | Backend worker | PDI service, DTOs, mappers, `physical-device-inventory.types.ts` | VO read-only imports |
| PDI-PR-004A-SERIALIZER | P4 | PDI-T-401 | Security worker | PDI serializers / response mappers (all surfaces) | IAM paired PR if hook added |
| PDI-PR-004B-INTEL-MFA | P4 | PDI-T-402 | Security + IAM coord | `pdi-master-intelligence-read.controller.ts` | IAM module if shared |
| PDI-PR-004C-INSTALL-MUTATIONS | P4 | **PDI-T-403**, PDI-T-404 | Backend worker | Search endpoint + install mutation paths | VO extension PR (read contract) |
| PDI-PR-005-HUB-UI | P5 | PDI-T-501 | FE worker | Hub, hub i18n keys | `PhysicalDeviceInventoryHub.tsx` single writer |
| PDI-PR-006-DRAWER-TYPEAHEAD | P6 | PDI-T-601, PDI-T-602 | FE worker | Drawer, picker, audit i18n | After PDI-PR-004C merged for live search |
| PDI-PR-007-CERT | P7 | PDI-T-701 | Test agent | `*.spec.ts`, Playwright specs | CI workflow files **forbidden** |
| PDI-PR-008-CLOSEOUT | P8 | PDI-T-801 | Coordinator | `architecture/physical-device-inventory/**`, ledger | — |

**PROPOSED_IMPLEMENTATION_PRS:** **9**

**MUTATION_REVALIDATION_PR_OWNER:** **PDI-PR-004C-INSTALL-MUTATIONS** (PDI-T-403).

**Security serializer ownership:** **PDI-T-303** → PDI-PR-003B (minimum, merge-blocking); **PDI-T-401** → PDI-PR-004A (complete contract).

**Rule:** One writer per file per open PR; Coordinator integrates on `cursor/pdi-v2-integration-b41f` if needed before merge to `main`. Substantive implementation PRs require **genuine independent review** before admitted autonomous merge.