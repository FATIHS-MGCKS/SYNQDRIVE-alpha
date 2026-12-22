# OWN-6 legacy fleet inventory — production counts (read-only)

| Field | Value |
|-------|-------|
| **Query pack** | [`../../vehicle-onboarding/evidence/V2B_PR9A_LEGACY_FLEET_INVENTORY_QUERIES.sql`](../../vehicle-onboarding/evidence/V2B_PR9A_LEGACY_FLEET_INVENTORY_QUERIES.sql) |
| **Executed** | 2026-12-22 (Europe/Berlin) |
| **Deploy SHA** | `93b68c410fb1d845ca393e8881fcc7a6b8a624fc` |
| **Database** | `synqdrive` via `sudo -u postgres psql` on production VPS |
| **Policy** | `SELECT` counts only; no row export; no writes |

## Cohort counts

| Cohort | Description | Count |
|--------|-------------|------:|
| **A** | ACTIVE vehicles with `dimo_vehicle_id` | **4** |
| **B** | COMPLETED onboarding cases `source_mode = HIGH_MOBILITY` | **0** |
| **C** | HM legacy inline REGISTERED mirror without completed HM case | **1** |
| **D** | ACTIVE missing model/year | **0** |
| **E** | ACTIVE without active HIGH_MOBILITY or DIMO link | **0** |
| **F** | Active HM link missing `connectionIdentity` metadata | **0** |
| **G** | HM registration_state inconsistent with vehicle link | **0** |
| **H** | Duplicate VIN within org (ACTIVE) | **0** |
| **I** | ACTIVE HM link without `VEHICLE_ACTIVATED` outbox | **0** |
| **J** | OFFBOARDED / ARCHIVED vehicles | **5** |

## Interpretation (bounded)

- Production fleet connectivity is **DIMO-heavy** (4 active DIMO links; 0 active HM links).
- **Cohort C = 1** indicates a legacy HM mirror row worth reconciliation in a future **write** workstream — **not** repaired in this read-only closeout.
- **Cohort H = 0** — no duplicate-VIN cutover blockers among ACTIVE vehicles.

## VO gate 4 (F-023)

**MET (inventory executed)** for deploy `93b68c41` — counts only; Owner disposition for cohort C reconciliation remains a separate task.