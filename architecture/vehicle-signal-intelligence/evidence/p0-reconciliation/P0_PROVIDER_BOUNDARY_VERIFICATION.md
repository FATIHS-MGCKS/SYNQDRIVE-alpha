# P0 reconciliation — one-active-provider boundary verification

| Field | Value |
|-------|-------|
| **Policy name (Owner)** | **HM-OWN-04:** at most one active **telemetry provider** per vehicle (binding admitted HM plan) |
| **HM alignment** | [`P0_HM_ARCHITECTURE_ALIGNMENT.md`](P0_HM_ARCHITECTURE_ALIGNMENT.md) |
| **Verification** | Schema + integration tests + production aggregate (2026-12-18) |

## Database enforcement

| Mechanism | Location | Effect |
|-----------|----------|--------|
| One active row per `(vehicle_id, source_type, coalesce(source_subtype,''))` | `20260930140000_vehicle_onboarding_vo2_1_integrity/migration.sql:113-115` | Prevents duplicate **active** links in same scope |
| One active DIMO row per `dimo_vehicle_id` | `20260825180000_dimo_provider_link_dimo_vehicle_fk/migration.sql:22-26` | Prevents same DIMO vehicle on multiple active links |
| Provider reference CHECK | same migration `provider_reference_check` | HM vs DIMO column invariants |
| Prisma comment | `schema.prisma:18134-18135` | Documents partial unique index |

### Legacy schema vs HM target (reconciled)

**Target (binding):** **HM-OWN-04** — no simultaneous telemetry providers; **HM-OWN-10** — one HM app per environment (Health + Telemetry scopes consolidated). See [`P0_HM_ARCHITECTURE_ALIGNMENT.md`](P0_HM_ARCHITECTURE_ALIGNMENT.md).

**Legacy implementation:** Partial unique indexes still allow **multiple active** `VehicleDataSourceLink` rows when `source_type` / `source_subtype` differ (e.g. DIMO + HM subtypes, or split HM Health/Telemetry). That is **repository/production legacy**, not approved end-state. VSN P1 normalization **must assume exclusive telemetry authority per vehicle** under HM target; legacy multi-row vehicles require **HM-P3/P8 cohort disposition**, not an open Owner re-decision on HM-OWN-04.

## Production observation (read-only)

Active links per vehicle (sample): each of **4** fleet vehicles with active DIMO links shows **count = 1** active link in aggregate query. No vehicle with `count(*) > 1` active links returned in reconciliation SQL.

## Application lifecycle

| Path | File | Behavior |
|------|------|----------|
| Offboarding deactivates links | `vehicle-offboarding.service.ts` ~218-242 | Sets `isActive: false`, `deactivatedAt` |
| Audited DIMO deactivation | `dimo-source-link-audited-deactivation.service.ts` | FSD invalidation + VSI `SOURCE_LINK_DEACTIVATED` enqueue |
| Activation identity persist | `vehicle-onboarding-activation.service.ts` | Connection identity on active links |
| Regression: second active DIMO on same `dimo_vehicle_id` | `vo-sig-01-b1-legacy-reconciliation.postgres.integration.spec.ts:232` | Expects DB rejection |

## Ingestion boundaries (bypass risk)

| Surface | VSI-aware? | Notes |
|---------|------------|-------|
| `DimoSnapshotProcessor` → VLS | Partial | Feeds VSI materialization paths; not sole consumer |
| Domain modules (Battery, Tires, DI) | Often **direct** DIMO/VLS reads | See `P0_RECONCILIATION_CONSUMER_TRACE.json` |
| FSD orchestration | Provider dispatch | Separate from profile truth |
| APDS shadow polling | Read-only correlation | Must not declare LISTED without catalog proof |
| Reference capture / EXP021 | Research paths | Not product VSI profiles |

## Reconciled verdict

| Claim | Status |
|-------|--------|
| DB prevents duplicate active link **per scope** | **CONFIRMED** |
| DB prevents duplicate active **DIMO vehicle** mapping | **CONFIRMED** |
| Product never reads telemetry except via VSI | **FALSE** — direct domain paths documented |
| Owner one-provider rule equals single DB row | **FALSE for legacy** — schema allows typed multi-bindings; **TRUE as product rule** under HM-OWN-04 target |
| HM Health + HM Telemetry as separate active integrations | **TARGET: forbidden** (HM-OWN-10); **LEGACY: may exist in code/config** until HM-P2 convergence |

**Owner decision:** **Not reopened** — HM-OWN-04/10/11 admitted. VSN treats simultaneous telemetry providers and dual HM app integrations as **violations of target architecture** and **legacy debt** where still present in repository or production.