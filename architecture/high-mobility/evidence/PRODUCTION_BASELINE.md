# PRODUCTION_BASELINE — High Mobility

| Field | Value |
|-------|-------|
| **PRODUCTION_ACCESS** | `VERIFIED_READ_ONLY` |
| **Audit** | [`HM_P8B_PRODUCTION_READ_ONLY_AUDIT_2026-12-22.md`](HM_P8B_PRODUCTION_READ_ONLY_AUDIT_2026-12-22.md) |
| **Deploy SHA** | `93b68c410fb1d845ca393e8881fcc7a6b8a624fc` |
| **VPS release** | `20261221012452_v4994` |
| **Repository baseline** | Same SHA on `origin/main` |
| **Drift** | **Not assessed** beyond SHA equality + migrate status |

## Sanitized runtime modes (2026-12-22)

| Key | Value |
|-----|-------|
| `NODE_ENV` | `production` |
| `HM_HEALTH_APP_ENV` | `live` |
| `HM_TELEMETRY_APP_ENV` | `live` |
| `HM_APP_*` keys | **0** |
| `VEHICLE_REGISTRATION_HM_ONLY_CANONICAL_ENABLED` | `true` |
| `STRIPE_ENVIRONMENT` | `test` |

## Fleet cohort (counts)

| Source | Count |
|--------|------:|
| Active `HIGH_MOBILITY` links | 0 |
| Active `DIMO` links | 4 |

Legacy inventory: [`HM_P8B_OWN6_LEGACY_FLEET_INVENTORY_2026-12-22.md`](HM_P8B_OWN6_LEGACY_FLEET_INVENTORY_2026-12-22.md).

## Non-claims

MQTT/OAuth per-replica enablement, HM stream lag, and credentialed simulator certification remain **NOT CLAIMED** until P8-D.