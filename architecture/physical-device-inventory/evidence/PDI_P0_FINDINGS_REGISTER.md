# PDI-P0 — Findings register

**Verification legend:** `VERIFIED` | `PARTIAL` | `UNVERIFIED` | `NOT_REPRODUCIBLE`

Severity: **P0** critical/blocking · **P1** high · **P2** medium · **P3** low

---

## Owner-reported findings

### PDI-F01 — Unintuitive two-tab division

| Field | Value |
|-------|-------|
| Severity | P2 |
| Classification | IA / UX |
| Verification | **VERIFIED** |
| Observed | Hub uses `MasterPageTabs` with `stock` vs `monitoring` ([`PhysicalDeviceInventoryHub.tsx`](../../../frontend/src/master/physical-device-inventory/PhysicalDeviceInventoryHub.tsx) L296–314) |
| Expected | Coherent inventory IA aligned with Master Admin fleet mental model |
| Root cause | Monitoring shipped as separate operational concern (R1 DIMO drift) under same nav item as warehouse stock |
| Evidence | Code inspection; screen matrix lists single hub ([`MASTER_SCREEN_MATRIX.md`](../../frontend-ui-ux/products/master-admin/inventories/MASTER_SCREEN_MATRIX.md)) |
| Resolution direction | Unified page with sections or secondary filter; Owner decision PDI-GAP-002 |
| Owner decision | YES |

### PDI-F02 — Redundant tab information/functionality

| Field | Value |
|-------|-------|
| Severity | P2 |
| Classification | IA |
| Verification | **PARTIAL** |
| Observed | Both tabs show device-related tables/metrics; monitoring shows vehicle labels/plates not in stock table |
| Expected | No unnecessary duplication |
| Root cause | Partial overlap (installed counts, serial masking) but distinct primary workflows |
| Evidence | [PDI_P0_TAB_FEATURE_PARITY_MATRIX.md](PDI_P0_TAB_FEATURE_PARITY_MATRIX.md) |
| Resolution direction | Merge metrics into one dashboard; link monitoring rows to device detail |
| Owner decision | YES (IA option selection) |

### PDI-F03 — Fragmented navigation

| Field | Value |
|-------|-------|
| Severity | P2 |
| Classification | IA |
| Verification | **VERIFIED** |
| Observed | Identity alignment requires tab switch; no monitoring→detail navigation |
| Root cause | Split panels without cross-links |
| Evidence | Monitoring `DataTable` has no `onRowClick` ([`PhysicalDeviceIdentityMonitoringPanel.tsx`](../../../frontend/src/master/physical-device-inventory/PhysicalDeviceIdentityMonitoringPanel.tsx) L205–209) |
| Resolution direction | Deep links + unified layout |
| Owner decision | YES |

### PDI-F04 — Device detail below Master Admin UX standard

| Field | Value |
|-------|-------|
| Severity | P1 |
| Classification | FEUX |
| Verification | **VERIFIED** |
| Observed | `PhysicalDeviceDetailDialog` uses `Dialog` `max-w-xl` stack of bordered sections; Security & Access uses `DetailDrawer` pattern |
| Expected | Master page framework: drawer/sheet density, hierarchy, entity chips |
| Root cause | P1B incremental dialog implementation |
| Evidence | Compare [`PhysicalDeviceDetailDialog.tsx`](../../../frontend/src/master/physical-device-inventory/PhysicalDeviceDetailDialog.tsx) vs [`RoleDetailDrawer.tsx`](../../../frontend/src/master/security-access/components/RoleDetailDrawer.tsx) |
| Resolution direction | Refactor to `DetailDrawer` / structured sections; reuse entity reference components |
| Owner decision | NO |

### PDI-F05 — Assigned vehicle not human-identifiable

| Field | Value |
|-------|-------|
| Severity | P1 |
| Classification | Data projection |
| Verification | **VERIFIED** |
| Observed | Detail shows raw `currentVehicleId` UUID ([`PhysicalDeviceDetailDialog.tsx`](../../../frontend/src/master/physical-device-inventory/PhysicalDeviceDetailDialog.tsx) L265–266); stock table omits vehicle column |
| Expected | Make/model label + optional plate per policy; link to Connected Vehicle |
| Root cause | List/detail DTO exposes only `currentVehicleId`; no vehicle projection join on inventory API |
| Evidence | [`physical-device-inventory.types.ts`](../../../frontend/src/lib/physical-device-inventory.types.ts) · backend `toListItem` ([`physical-device-inventory.service.ts`](../../../backend/src/modules/physical-device-inventory/physical-device-inventory.service.ts) L480–498) |
| Resolution direction | Add read-model projection via existing vehicle read contract (minimal fields) |
| Owner decision | YES (plate visibility) |

### PDI-F06 — Assigned organization not human-identifiable

| Field | Value |
|-------|-------|
| Severity | P2 |
| Classification | Data projection |
| Verification | **PARTIAL** |
| Observed | Stock table resolves `ownerOrganizationId` via `organizations` prop; detail/history use UUIDs only |
| Expected | Consistent org display + assignment org context |
| Root cause | Partial frontend mapping; assignment history lacks org name enrichment |
| Evidence | Hub `orgNameById` L107–113 vs detail `renderSummary` |
| Resolution direction | Backend or shared Master projection for org/vehicle labels on detail + history |
| Owner decision | NO |

### PDI-F07 — GDPR / security boundaries for vehicle/org display

| Field | Value |
|-------|-------|
| Severity | P1 |
| Classification | POLICY_DECISION_REQUIRED |
| Verification | **PARTIAL** |
| Observed | Monitoring tab shows plate; stock/detail generally avoid plates but expose UUIDs |
| Expected | Documented minimization matrix per role |
| Root cause | No PDI-specific privacy decision record |
| Evidence | [PDI_P0_SECURITY_PRIVACY_MATRIX.md](PDI_P0_SECURITY_PRIVACY_MATRIX.md) |
| Resolution direction | Owner approves field matrix; implement consistent masking |
| Owner decision | **YES** |

---

## Additional discovered findings

### PDI-P0-F-008

| Field | Value |
|-------|-------|
| Severity | P2 |
| Classification | CONFIRMED_DEFECT (test harness / fixture staleness) |
| Verification | **VERIFIED** |
| Title | `PdiIdentityMonitoringService` unit test failure on baseline |
| Observed | `matchCount` expected 1 received 0 — [`pdi-identity-monitoring.service.spec.ts`](../../../backend/src/modules/physical-device-inventory/pdi-identity-monitoring.service.spec.ts) |
| Root cause confidence | **HIGH** — fixture `mirror_synced_at` fixed at `2026-10-22`; evaluator treats mirror older than `PDI_IDENTITY_DRIFT_MIRROR_MAX_AGE_MS` (25h) as stale vs real `Date.now()` at test run ([`pdi-identity-drift-shadow.evaluator.ts`](../../../backend/src/modules/physical-device-inventory/pdi-identity-drift-shadow.evaluator.ts) L64–66). Yields `IDENTITY_UNCONFIRMED`, not `MATCH`. |
| Baseline attribution | **Pre-existing on `origin/main` @ `33e456a13`** — reproduced on clean `main` checkout; **not introduced by PR #2604** (docs-only). |
| Evidence | Local Jest 2026-12-10; seal re-run on `main` 2026-12-10 — same failure |
| Impact | Monitoring service unit signal unreliable on main over calendar time; may or may not surface in CI matrices that execute this spec |
| Remediation (PDI-P3) | **PDI-T-008** on **PDI-PR-003A-F008** — injectable `PdiIdentityMonitoringClock`; expanded spec (fresh / 25h inclusive boundary / stale / missing); see [`PDI_P3_PR003A_F008_IMPLEMENTATION_EVIDENCE.md`](PDI_P3_PR003A_F008_IMPLEMENTATION_EVIDENCE.md). **Closure:** pending merge to `main`. |

### PDI-P0-F-009

| Field | Value |
|-------|-------|
| Severity | P2 |
| Classification | MISSING_CAPABILITY |
| Verification | **VERIFIED** |
| Title | Stock summary metrics under-utilize API |
| Observed | Only 2 of 4 metric cards; `byStatus`/`byModel` not surfaced |
| Source | Hub L194–202 vs [`getStockSummary`](../../../backend/src/modules/physical-device-inventory/physical-device-inventory.service.ts) |

### PDI-P0-F-010

| Field | Value |
|-------|-------|
| Severity | P2 |
| Classification | MISSING_CAPABILITY |
| Verification | **VERIFIED** |
| Title | No list pagination in UI |
| Observed | API supports limit/offset; UI never passes offset |

### PDI-P0-F-011

| Field | Value |
|-------|-------|
| Severity | P3 |
| Classification | CONFIRMED_DEFECT (UX) |
| Verification | **VERIFIED** |
| Title | List load errors show intake error toast |
| Source | Hub `load` catch → `intakeError` key L97 |

### PDI-P0-F-012

| Field | Value |
|-------|-------|
| Severity | P2 |
| Classification | ARCHITECTURE_GAP |
| Verification | **VERIFIED** |
| Title | No registry module authority before PDI-P0 |
| Observed | Only VO change ledger entries; VDC owns runtime `PhysicalDeviceState` separately |
| Resolution | Bootstrap `architecture/physical-device-inventory/` (this PR) |

### PDI-P0-F-013

| Field | Value |
|-------|-------|
| Severity | P2 |
| Classification | SECURITY_POLICY_GAP |
| Verification | **PARTIAL** |
| Title | PDI intelligence read API without MFA step-up |
| Source | [`pdi-master-intelligence-read.controller.ts`](../../../backend/src/modules/physical-device-inventory/pdi-master-intelligence-read.controller.ts) |

### PDI-P0-F-014

| Field | Value |
|-------|-------|
| Severity | P2 |
| Classification | MISSING_CAPABILITY |
| Verification | **VERIFIED** |
| Title | Audit history UI shows raw `eventKind` enum strings |
| Source | Detail dialog L495–498 — not localized |

### PDI-P0-F-015

| Field | Value |
|-------|-------|
| Severity | P3 |
| Classification | SUSPECTED_UNVERIFIED |
| Verification | **UNVERIFIED** |
| Title | Playwright / responsive UI coverage for device-inventory |
| Observed | No E2E grep hit for `device-inventory` in Playwright trees (repo search) |

### PDI-P0-F-016

| Field | Value |
|-------|-------|
| Severity | P2 |
| Classification | EVIDENCE_GAP |
| Verification | **VERIFIED** |
| Title | Production baseline not established for PDI flags and data volume |
| Source | [PRODUCTION_BASELINE.md](PRODUCTION_BASELINE.md) |

---

## Counts (this register)

| Severity | Count |
|----------|------:|
| P0 | 0 |
| P1 | 3 (PDI-F04, F05, F07) |
| P2 | 11 (PDI-F01, F02, F03, F06; PDI-P0-F-008 … F-010, F-012, F-013, F-014, F-016) |
| P3 | 2 (PDI-P0-F-011, F-015) |
| **Total** | **16** |

**Distribution check:** 0 + 3 + 11 + 2 = 16.