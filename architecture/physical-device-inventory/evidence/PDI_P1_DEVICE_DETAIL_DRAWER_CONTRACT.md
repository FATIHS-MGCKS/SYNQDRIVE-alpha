# PDI-P1 — Device detail drawer contract

**Pattern:** [`DetailDrawer`](../../../frontend/src/components/patterns/detail-drawer) (same as [`RoleDetailDrawer`](../../../frontend/src/master/security-access/components/RoleDetailDrawer.tsx))  
**Replaces:** `PhysicalDeviceDetailDialog` (modal) per PDI-F04 / OD-001

## Shell

| Property | Requirement |
|----------|-------------|
| Width | `lg` / ~560px desktop; full-width sheet mobile |
| Entry | Row click, query param, KPI drill-down |
| Focus | Focus trap, ESC close, return focus to triggering row |
| Deep link | `?pdiDeviceId=<uuid>` opens drawer; URL updates without losing hub state |

## Section hierarchy

1. **Identity** — model, internal inventory #, masked serial/IMEI, hardware IDs policy
2. **Lifecycle** — `inventoryStatus`, `identityStatus` (PDI), location, timestamps
3. **Ownership & assignment** — owner org chip; current vehicle chip; assigned org if distinct
4. **Identity alignment** (R1) — drift reason, last evaluation, DIMO mirror freshness, observed vs expected (masked)
5. **Hardware metadata** — firmware, notes, intake source
6. **Connections & providers** (read-only) — bindings panel (existing intelligence); **no** credential mutation
7. **VDC observations** (optional link) — link to connectivity view if authorized; no inline runtime state machine
8. **History** — tabs: Assignments \| Audit
9. **Actions** — sticky footer: verify, install (vehicle **typeahead** per PDI-SEC-GAP-003), uninstall, return, defective, lost, retire (flag-gated)

## Field contract (representative)

| Field | Canonical source | Contract | Display | Permission | Masking | Missing | Stale | i18n | Nav |
|-------|------------------|----------|---------|------------|---------|---------|-------|------|-----|
| `internalInventoryNumber` | `PhysicalDevice` | string | monospace | MASTER_ADMIN | none | em dash | n/a | yes | — |
| `serialNumber` | PDI API | masked string | masked | MASTER_ADMIN | server mask | — | n/a | yes | — |
| `inventoryStatus` | PDI enum | lifecycle enum | status badge | MASTER_ADMIN | — | — | n/a | yes | — |
| `currentVehicleId` | PDI assignment | uuid + projection | entity chip | MASTER_ADMIN + vehicle read | label not id | “Unassigned” | refresh on open | yes | vehicle detail |
| `licensePlate` | Vehicle projection | optional string | secondary line | **IAM field policy (PDI-SEC-GAP-001)** | **server omit** if unmapped | hidden | show cached+stale indicator | yes | — |
| `ownerOrganizationId` | PDI | uuid + projection | chip | MASTER_ADMIN | name | — | n/a | yes | org detail |
| `assignment.organizationId` | Assignment row | uuid + projection | chip | MASTER_ADMIN | name | — | n/a | yes | org detail |
| `drift.reasonCode` | Monitoring evaluator | enum | warning badge | MASTER_ADMIN | — | “Not evaluated” | show evaluatedAt | yes | — |
| `audit.eventKind` | Audit table | enum | localized label | MASTER_ADMIN | — | — | — | **yes keys** | — |

## Accessibility

- Section headings use `h3` in drawer context; `aria-labelledby` on sections.
- Action buttons: disabled state when mutation flags off with tooltip explaining production gate.
- Table history: sortable columns announced.

## Mobile

- Footer actions become vertical stack; history tabs scroll horizontally.