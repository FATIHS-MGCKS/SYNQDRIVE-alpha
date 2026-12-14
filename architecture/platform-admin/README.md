# Platform Admin — architecture authority (`AUDIT_IN_PROGRESS`)

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_PLATFORM_ADMIN_P1_AUTHORITY_BOOTSTRAP_PR` |
| **Predecessor** | `SYNQDRIVE_PLATFORM_ADMIN_AND_OBSERVABILITY_P0_MODULE_AUTHORITY_AUDIT` (read-only) |
| **Registry coverage status** | `AUDIT_IN_PROGRESS` (from `NOT_STARTED`, 2026-11-29) |
| **Authority-native status** | Repository audit **COMPLETE** for declared scope · Production **`VERIFIED_READ_ONLY`** (bounded) |
| **Related dashboard work** | P2A–P2C.6 on `main` @ `e7c86ae2e` · P3–P9 plan pack [`plans/`](plans/) **candidate / NOT_ADMITTED** |

## Purpose

Core **Master Admin platform operations**: operational health composition, Platform Operations hub APIs, cross-tenant admin controls hosted under `backend/src/modules/platform-admin/`, and Master Dashboard/sidebar **consumers** of operational status.

## Scope (OD1 — owner-approved bootstrap)

| In scope (documented) | Owner |
|----------------------|--------|
| Platform Admin module entrypoints and composition | Platform Admin |
| Platform Operations (`platform-ops*`) | Platform Admin — Operations sub-domain |
| Operational dashboard DTO assembly (`PlatformDashboardService`) | Platform Admin (composition only) |
| Observability signal producers used by platform health (`observability/*`) | Documented **child surface**; see Observability registry proposal |
| Health/readiness producer (`HealthService`) | Health module (producer); Platform Admin consumes |
| Queue/worker monitoring producer | Observability + Scaling Process |
| Scheduler leadership semantics | Scaling Process (`AUTHORITY_ACTIVE`) — Platform Admin consumes diagnostics |
| Backup/resilience status reader | Platform Admin |
| Master Dashboard + sidebar status **consumption** | Master Admin UI/UX (`AUDIT_IN_PROGRESS`) consumes; does not own evaluation |

## Explicit non-scope

- Security & Access user governance implementation (`security-governance*` → **Users & Invites**)
- Battery V2 admin inspection surfaces (`battery-v2-*admin*` → **Battery V2**)
- DIMO R9 webhook health evaluator internals → **Trip Detection & Lifecycle**
- Vehicle logbook mutations → logbook domain
- Billing business workflows → **Billing** (Platform Admin consumes overview snapshots only)
- Product catalog, entitlements, IAM policy engines
- **Implementation** of proposed `shared/platform-operational-status/` in this authority PR (documentation only)

## Neighboring authorities

| Module | Relationship |
|--------|----------------|
| [Master Admin UI/UX](../frontend-ui-ux/products/master-admin/) | Primary UI consumer; sidebar badges |
| [Scaling Process](../scaling-process/) | Replica topology, workers-on-all-replicas, scheduler leader election |
| [Users & Invites](../users-and-invites/) | Owns `/admin/security/*` services physically co-located in module |
| [Internationalization](../internationalization/) | Safety copy for dashboard status (P2A) |
| Flat `architecture/MASTER_ADMIN_*` memos | **Supporting evidence only** — not canonical authority |

## Observability registry proposal (PAD-DEC-010)

Central registry row **Observability (platform signals)** added as `NOT_STARTED` / inventory only (2026-11-29). **Proposal:** defer separate `AUDIT_IN_PROGRESS` at `architecture/observability/` until owner approves split from Platform Admin. Until then, signal producers are documented under this authority `operations/` matrices with explicit producer ownership.

## POPS workstream (Platform & Operations)

Discovery and audit artifacts: [`pops/README.md`](pops/README.md) (POPS-P0A complete pending Owner review; P0B not authorized).

## Mandatory entry documents

- [AUDIT_MANIFEST.md](AUDIT_MANIFEST.md)
- [CURRENT_STATE.md](CURRENT_STATE.md)
- [AGENT_CONTRACT.md](AGENT_CONTRACT.md)
- [KNOWLEDGE_GRAPH.md](KNOWLEDGE_GRAPH.md)
- [decisions/DECISION_REGISTER.md](decisions/DECISION_REGISTER.md)
- [evidence/EVIDENCE_INDEX.md](evidence/EVIDENCE_INDEX.md)
- [evidence/PRODUCTION_BASELINE.md](evidence/PRODUCTION_BASELINE.md)
- [operations/STATUS_CONTRACT.md](operations/STATUS_CONTRACT.md)
- [operations/SOURCE_FRESHNESS_AUTHORITY_MATRIX.md](operations/SOURCE_FRESHNESS_AUTHORITY_MATRIX.md)
- [operations/COVERAGE_MATRIX.md](operations/COVERAGE_MATRIX.md)
- [consumers/CONSUMER_MATRIX.md](consumers/CONSUMER_MATRIX.md)
- [inventories/API_ENDPOINT_MATRIX.md](inventories/API_ENDPOINT_MATRIX.md)

## Validation

```bash
bash architecture/platform-admin/scripts/validate-graph.sh
bash architecture/scripts/validate-module-registry.sh
bash architecture/frontend-ui-ux/products/master-admin/scripts/validate-graph.sh
```