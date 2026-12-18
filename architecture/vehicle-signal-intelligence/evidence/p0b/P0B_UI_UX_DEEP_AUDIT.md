# P0B Master VSI UI/UX deep audit (no implementation)

| Field | Value |
|-------|-------|
| **Date** | 2026-12-18 |
| **Scope** | `VsiMasterIntelligenceView.tsx` + API contracts + design-system alignment |
| **Visual capture** | **NOT PERFORMED** in P0B (no production Clerk session on agent VM) |
| **Implementation** | **FORBIDDEN** (audit-only) |

## Owner-reported themes — findings

### Missing license plates

| Layer | Finding |
|-------|---------|
| Frontend | `vehicleOptions` label: `[v.make, v.model, v.licensePlate].filter(Boolean).join(' · ')` |
| Frontend files | `VsiMasterIntelligenceView.tsx:164-166`, `ApdsMasterIntelligenceView.tsx:76-78` |
| API | `api.vehicles.listByOrg` → `/organizations/:orgId/vehicles` (`frontend/src/lib/api.ts:4722-4723`) |
| Backend | Prisma `licensePlate` → DTO field **`license`** in `mapToVehicleData` (`vehicles.service.ts:1075`); list path `findByOrganization` → `mapToVehicleData` (`1645-1653`) |
| **Root cause class** | **API contract mismatch** (`license` vs `licensePlate`), not missing DB column |
| i18n (tabs) | Tab labels use `t('master.intelligence.vsi.tabs.*')` — keys present in all **9** `master.intelligence.{locale}.ts` files for core tabs; extended copy in `master.intelligence.vsi-v2.*` bundles — full parity not certified by `i18n:check` in this audit |

### Misleading evidence timestamps

| Component | Behavior |
|-----------|----------|
| `EvidenceTimestamp.tsx` | UTC + locale-relative patterns |
| `formatUtcProvenance` in VSI view | Parallel UTC formatting |
| Risk | Users may see **multiple time representations** without clear “evidence observed at” vs “UI rendered at” |

### Declared vs proven signal presentation

| UI surface | Semantics |
|------------|-----------|
| P3A / catalog axes | **Declared** LISTED/NOT_LISTED |
| FSD evidence tab | **Observed** production FSD states |
| Overlap | Same native names may appear in **FSD** and **Signal Ledger** with different proof grades — **duplicate cognitive load** |

### FSD ↔ Signal Ledger overlap

Seven-tab shell exposes overlapping concepts (`fsd`, ledger, provider axes). Owner target: **2 tabs (VSI + VSN)** — current **7** (`tabs` array in `VsiMasterIntelligenceView.tsx`).

### Excessive technical terminology

Internal enums (`evidence_state`, `canonical_signal_key`, provider native names) surfaced without Owner-tier glossary.

### Locale / time formatting

Platform i18n: 9 locales required (`frontend/src/i18n/locales.ts`). VSI strings partially hardcoded English in master intelligence subtree — **i18n debt**.

### Design-system inconsistencies

| Issue | Reference |
|-------|-----------|
| Mixed L2/L3 cards vs `SHARED_DESIGN_SYSTEM.md` | Not re-validated pixel-perfect without live UI |
| Master shell vs rental FEUX contracts | `architecture/frontend-ui-ux/products/master-admin/` |

## API contract inventory (VSI page)

| Endpoint / hook | Purpose |
|-----------------|--------|
| `api.vehicles.listByOrg` | Vehicle picker |
| VSI profile / capability / FSD / VLS routes | Per-tab data |
| Source link attribution | `vehicle_data_source_links` |

**Production behavior:** Not runtime-verified in P0B (no signed-in master session).

## Two-tab architecture mapping (preserve functionality)

| Current tab / feature | Intended VSI tab | Intended VSN tab (greenfield) |
|----------------------|------------------|-------------------------------|
| Overview / health summary | VSI operational summary | — |
| Provider catalog / P3A | VSI declared capability | VSN normalization catalog |
| FSD discovery | VSI observed evidence | VSN ingest proof |
| Signal ledger | VSI audit trail | VSN lineage |
| HM compat (read-only) | VSI external reference | VSN provider matrix |
| Settings / flags | VSI admin | VSN policy |
| APDS overlap patterns | Shared pickers — consolidate | — |

## Completeness

| Dimension | Status |
|-----------|--------|
| Component-level static trace | **COMPLETE** (primary view + license plate bug) |
| Live visual evidence | **BLOCKED** (auth) |
| Full i18n string inventory | **DEFERRED** (large grep — partial in P0) |

```
P0B_UI_UX_AUDIT_COMPLETENESS=HIGH_STATIC_MED_RUNTIME
```