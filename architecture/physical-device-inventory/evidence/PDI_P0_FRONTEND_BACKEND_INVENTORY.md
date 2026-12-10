# PDI-P0 — Frontend & backend component inventory

## Frontend routes & navigation

| Item | Location |
|------|----------|
| Nav entry | [`master-nav.config.ts`](../../../frontend/src/master/navigation/master-nav.config.ts) `device-inventory` |
| URL param | `view=device-inventory` · deep link `pdiDeviceId` \| `physicalDeviceId` |
| App switch | [`App.tsx`](../../../frontend/src/master/App.tsx) L543–546 |

## Frontend components

| Component | Role |
|-----------|------|
| `PhysicalDeviceInventoryHub.tsx` | Page container, tabs, stock table, intake dialog |
| `PhysicalDeviceDetailDialog.tsx` | Modal detail + lifecycle actions + intelligence |
| `PhysicalDeviceIdentityMonitoringPanel.tsx` | Tab 2 drift snapshot |
| `PhysicalDeviceIntelligencePanel.tsx` | Provider bindings + cross-nav |
| `PdiProviderBindingsSection.tsx` | Multi-binding selection |
| `usePdiMasterIntelligenceData.ts` | Intelligence fetch hook |
| Types/API | [`physical-device-inventory.types.ts`](../../../frontend/src/lib/physical-device-inventory.types.ts) · [`api.ts`](../../../frontend/src/lib/api.ts) `admin.physicalDeviceInventory` |

## Backend controllers & services

| File | Role |
|------|------|
| `physical-device-inventory.controller.ts` | CRUD + lifecycle HTTP |
| `physical-device-inventory.service.ts` | Core domain logic |
| `pdi-identity-monitoring.service.ts` | Live drift snapshot |
| `pdi-master-intelligence-read.controller.ts` | Read intelligence |
| `pdi-master-intelligence-read.service.ts` | Episode/binding assembly |
| `physical-device-*-writes.ts` / engines | P1B verify/install/lifecycle |
| `pdi-identity-drift-shadow.*` | DIMO mirror observation |
| `physical-device-identifier.normalize.ts` / `.mask.ts` | Identifier hygiene |

## DTOs / queries

`dto/manual-intake-physical-device.dto.ts`, `list-physical-devices-query.dto.ts`, verify/install/uninstall/return/defective/lost/retire DTOs.

## Data flow (read path)

```mermaid
flowchart LR
  MA[Master Admin UI] --> API[admin/physical-device-inventory]
  API --> SVC[PhysicalDeviceInventoryService]
  SVC --> PG[(physical_devices)]
  SVC --> PG
  MON[Monitoring tab] --> API2[identity-monitoring/live-snapshot]
  API2 --> DIMO[DIMO mirror loader]
  DETAIL[Detail intelligence] --> API3[admin/master-intelligence/pdi]
```

## Data flow (write path — flag gated)

Manual intake → audit event → assignment on install → lifecycle transitions update status + append assignment/audit rows. Does **not** mutate DIMO/VDC tables (firewall tests).