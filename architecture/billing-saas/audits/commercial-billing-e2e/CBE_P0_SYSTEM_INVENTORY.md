# CBE P0 — System inventory (human summary)

**Machine-readable source of truth:** [`CBE_P0_SYSTEM_INVENTORY.json`](CBE_P0_SYSTEM_INVENTORY.json) — **112** items (`CBE-INV-0001` … `CBE-INV-0112`).

## Coverage method

1. Module walk: `billing`, `products`, `payments`, `invoices`, `voice-billing`, `platform-admin` KPI port.
2. Prisma: all `Billing*` models + collision models (`OrganizationProduct`, `OrgInvoice`).
3. Frontend: `master/**/billing*`, `rental/components/billing/**`, finance views boundary.
4. Architecture + admitted plans + open PRs #966–#974, #2571, #2573, #2628, #2602, #2701.
5. Independent review gap merge.

## Lifecycle summary (112 items)

| Lifecycle | Count |
|-----------|------:|
| ACTIVE | 99 |
| LEGACY | 5 |
| DEPRECATED | 1 |
| DEAD | 2 |
| UNVERIFIED | 5 |

## Allocation summary

See [`CBE_P0_SCOPE_ALLOCATION_MATRIX.md`](CBE_P0_SCOPE_ALLOCATION_MATRIX.md).

## Row schema

Each JSON item includes: `inventoryId`, `name`, `path`, `module`, `componentType`, `responsibility`, `lifecycle`, dependencies, `existingAuthority`, `historicalFindings`, `testReferences`, `evidenceReference`, `assignedDeepAuditOwner`, `discoveryStatus`, `outstandingVerification`, `scopeAllocation`.

**INVENTORY_ITEMS_WITH_EVIDENCE:** 112 (each row has `evidenceReference` or path proof).  
**INVENTORY_ITEMS_ALLOCATED:** 112 (closeout 2026-12-14 — see [`CBE_P0_INVENTORY_CLOSEOUT_DISPOSITIONS.md`](CBE_P0_INVENTORY_CLOSEOUT_DISPOSITIONS.md)).  
**INVENTORY_ITEMS_UNRESOLVED:** 0.