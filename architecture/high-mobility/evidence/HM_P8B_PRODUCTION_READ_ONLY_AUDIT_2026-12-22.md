# HM-P8-B — Production read-only audit attestation

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_HM_P8_OPERATIONAL_CLOSEOUT` (P8-B slice) |
| **Audit date** | 2026-12-22 (Europe/Berlin) |
| **Transport** | SSH `synqdrive-admin@srv1374778.hstgr.cloud` (Path A); **read-only** |
| **Owner deploy SHA** | `93b68c410fb1d845ca393e8881fcc7a6b8a624fc` |
| **VPS release** | `/opt/synqdrive/releases/20261221012452_v4994` → `current` |
| **Policy** | No writes, restarts, migrations, provider calls, queue replay, or credential export |

## Verdict (P8 vocabulary)

**`P8-B_ATTESTED_READ_ONLY_SCOPE`** — formal production read-only evidence archived on `main`. **Does not** claim `HM_SIMULATOR_CERTIFIED_*`, full HM-P8 exit, or `production_validated=YES` (reserved for P8-D).

## Preflight

| Step | Result |
|------|--------|
| `bash .cursor/scripts/cloud-agent-ssh-preflight.sh` | **PASS** |
| `current` → release symlink + `git rev-parse HEAD` | **PASS** — SHA matches Owner pin |
| Public `https://app.synqdrive.eu/api/v1/health` | **PASS** — `status: ok` |

## Deployed revision and replicas

| Check | Result |
|-------|--------|
| Release directory | `20261221012452_v4994` |
| Git HEAD | `93b68c410fb1d845ca393e8881fcc7a6b8a624fc` |
| PM2 | `synqdrive` :3001 **online**; `synqdrive-b` :3002 **online** |
| Local health | `:3001` / `:3002` `GET /api/v1/health` → **200** (note: `/api/v1/health/liveness` → 404 on this release) |
| Readiness | `:3002` `/api/v1/health/readiness` → postgres/redis/clickhouse/workers **ok** |

## Environment modes (sanitized — no secret values)

| Key | Observed mode |
|-----|----------------|
| `NODE_ENV` | `production` |
| `HM_HEALTH_APP_ENV` | `live` |
| `HM_TELEMETRY_APP_ENV` | `live` |
| `HM_APP_*` unified keys | **0** keys present |
| `VEHICLE_REGISTRATION_HM_ONLY_CANONICAL_ENABLED` | `true` |
| `STRIPE_ENVIRONMENT` | `test` |
| `STRIPE_ALLOW_TEST_IN_PRODUCTION` | `true` |

## Database / migration

| Check | Result |
|-------|--------|
| `npx prisma migrate status` @ deploy tree | **476** migrations; **Database schema is up to date** |
| OWN-6 legacy fleet inventory (counts) | [`HM_P8B_OWN6_LEGACY_FLEET_INVENTORY_2026-12-22.md`](HM_P8B_OWN6_LEGACY_FLEET_INVENTORY_2026-12-22.md) |

## HM cohort (production)

| Metric | Count |
|--------|------:|
| Active `HIGH_MOBILITY` links | **0** |
| Active `DIMO` links | **4** |
| Dual active DIMO + HM | **0** |

## ClickHouse / retention (partial)

| Check | Result |
|-------|--------|
| ClickHouse readiness | **available** |
| `schemaDrift` | Checksum mismatch warnings on migrations 001–003 (observed in readiness JSON); **not** blocking liveness |
| HM telemetry stream proof | **Not observed** — no active HM links |

## P8-B checklist (master plan)

| Item | Result | Notes |
|------|--------|-------|
| Deployed revision | **PASS** | Owner SHA = VPS HEAD |
| Replicas / leadership | **PASS** | Both replicas healthy; leader role on `:3002` per prior ops evidence |
| Environment / mode | **RECORDED** | Live HM Health + Telemetry apps; Stripe **TEST** |
| DB schema / migration | **PASS** | Migrate up to date; OWN-6 counts executed |
| ClickHouse | **PARTIAL** | Available; drift warnings documented |
| HM links / cohort | **PASS** | Counts recorded |
| Stripe TEST | **PASS** | Mode recorded |
| Test tenant dry-run | **NOT EXECUTED** | Out of closeout scope |
| Unrelated pending releases | **FLAG** | Coupled release documented in P8-C attestation |

## HOLD / observe (actionable)

| ID | Severity | Reason |
|----|----------|--------|
| **H-01** | **HOLD (P8-D)** | Production HM apps **`live`** — default P8-D simulator policy expects sandbox scope; see [`plans/HM_P8D_SIMULATOR_EXECUTION_PLAN_2026-12-22.md`](../plans/HM_P8D_SIMULATOR_EXECUTION_PLAN_2026-12-22.md) |
| **H-04** | **OBSERVE** | ClickHouse migration checksum drift 001–003 |
| **H-05** | **OBSERVE** | Canonical HM-only flag **on**; operational HM fleet still **empty** |

## Finding disposition (this slice)

| ID | Disposition |
|----|-------------|
| **HM-F-012** | **CLOSED (P8-B read-only scope)** — production env modes + cohort + migrate status recorded; does **not** close credentialed simulator leg (P8-D) |
| **HM-F-023** | **PARTIAL** — gate 4 legacy inventory counts executed; ten-gate attestation archived in P8-C; gate 10 (simulator/smoke) **OPEN** |

## Explicit non-claims

- No redeploy performed in this operation
- No HM provider mutations, paid activation, or Stripe LIVE
- No `production_validated` / `HM_SIMULATOR_CERTIFIED_WITHIN_DECLARED_SCOPE`

## Validators

| Command | Record |
|---------|--------|
| `bash architecture/scripts/validate-module-registry.sh` | Run on closeout PR |
| `bash architecture/high-mobility/scripts/validate-graph.sh` | Run on closeout PR |