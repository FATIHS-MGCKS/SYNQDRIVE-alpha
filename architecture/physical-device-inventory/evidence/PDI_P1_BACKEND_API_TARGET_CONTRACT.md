# PDI-P1 — Backend and API target contract

**Scope:** Read-model extensions and serialization rules for PDI V2. **No schema change required** for minimum viable target (see § Schema).

## Existing surfaces (baseline)

| Endpoint | Role |
|----------|------|
| `GET admin/physical-device-inventory/devices` | List + filters + pagination |
| `GET admin/physical-device-inventory/devices/:id` | Detail |
| `GET admin/physical-device-inventory/summary` | Stock summary |
| `GET admin/physical-device-inventory/identity-monitoring/live-snapshot` | R1 drift snapshot |
| `GET admin/master-intelligence/pdi/*` | Read-only intelligence aggregates |
| POST lifecycle routes | Mutations (flag-gated) |

## Target read models

### List item (`PhysicalDeviceListItemV2` — conceptual)

Extends current list DTO with optional **authorized** projections:

```ts
// Documentation-only shape — not implemented in P1
type VehicleDisplayProjection = {
  vehicleId: string;
  displayLabel: string; // make/model or vehicleName
  licensePlate?: string | null; // omitted when unauthorized
};
type OrganizationDisplayProjection = {
  organizationId: string;
  displayName: string;
};
type IdentityMonitoringProjection = {
  driftReasonCode: PdiIdentityDriftReasonCode | null;
  evaluatedAt: string | null;
  dimoTokenId?: number | null;
};
```

- **Stable sort:** default `internalInventoryNumber` asc; documented alternates (status, updatedAt).
- **Filters:** existing query DTO + optional `driftReason` multi (server-side join to monitoring evaluation or materialized snapshot).
- **Pagination:** `limit` (≤200), `offset`, response `total` + `hasMore`.

### Detail (`PhysicalDeviceDetailV2`)

- Embeds same projections for current assignment + hardware owner.
- **Assignment history:** each row includes `vehicle` and `organization` projections when authorized.
- **Audit history:** `eventKind` remains enum in API; UI localizes — optional future `eventKindLabel` **not** required if i18n maps enum.

### Summary aggregation

- Unchanged service computation; UI consumes full `byStatus`, `byModel`, `byWarehouseLocation`.
- Optional `identitySummary` block on summary endpoint (match/drift counts) to avoid double-fetch — **preferred** single hub load.

## Authorization-aware serialization

- Projection fields **omitted** (not null placeholders) when caller lacks permission — fail-closed default for plate and raw serial.
- Reuse existing `maskDeviceSerial` / `maskDeviceImei` for hardware identifiers.
- Vehicle/org joins via existing Master Admin read services (vehicle registry, organization directory) — **no new tables**.

## Errors

- Preserve typed domain errors (`physical-device-inventory.errors.ts`).
- 403 for role failure; 404 device not found; no org/vehicle existence leakage across tenants (Master scope).

## Performance

- List projection: batch `vehicleId` / `organizationId` lookups (single `IN` query per type), not N+1.
- Indexes: existing on `PhysicalDevice.ownerOrganizationId`, `currentVehicleId` — verify explain on large fleet in disposable Postgres perf test.
- Monitoring join: evaluate R1 installed set in monitoring service; list endpoint may call shared evaluator with shared `now` clock.

## Cache

- No client-side cache of list across pages beyond React query staleTime 0 for ops accuracy.
- Server: no Redis requirement for P2; optional short TTL on summary only if measured need.

## Vehicle install search (PDI-SEC-GAP-003)

**Proposed:** `GET admin/physical-device-inventory/vehicle-install-search`

| Param | Purpose |
|-------|---------|
| `q` | Server-side search string (debounced client) |
| `page` / `limit` | Bounded pagination (max limit TBD ≤ 50) |
| `organizationId` | Optional scope filter |

**Response:** Minimal projection: `vehicleId`, `displayLabel`, `organizationId`, `organizationName`, optional `licensePlate` **only** if IAM permits (default omit).

**Implementation:** Delegate to Vehicle Onboarding operational read (`admin/vehicles/operational`) or shared VO service — **VO coordination** if eligibility filter missing. **IMPLEMENTATION_PENDING** in PDI-P1.

**Mutations:** Install POST unchanged path; **must** revalidate vehicle/device independent of search results.

## Backward compatibility

- Additive JSON fields only; existing clients ignore new fields.
- UI V2 requires new fields — version gate in frontend only.
- `licensePlate` may disappear from monitoring JSON when serializer enforced — breaking for clients relying on plate; acceptable under Owner default-deny policy.

## Schema change assessment

| Change | Required? |
|--------|-----------|
| New columns on `PhysicalDevice` for display | **NO** — projections |
| Materialized drift on device row | **NO** for MVP — compute on read |
| New tables | **NO** |

If future materialized drift snapshot is proposed: separate Owner decision + migration workstream coordination ([PDI_P1_CROSS_WORKSTREAM_ISOLATION_CONTRACT.md](PDI_P1_CROSS_WORKSTREAM_ISOLATION_CONTRACT.md)).