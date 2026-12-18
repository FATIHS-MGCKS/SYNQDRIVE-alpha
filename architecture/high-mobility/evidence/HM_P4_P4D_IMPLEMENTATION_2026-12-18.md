# HM-P4 P4-D implementation slice

| Field | Value |
|-------|-------|
| **Phase** | HM-P4 P4-D |
| **Branch** | `cursor/hm-p4d-implementation-29cb` |
| **Prerequisite** | Reviews #2794 merged @ `0ac7b92dee7ee08a60c4b5ca7ab61068d3f798a7`; cert `548c7ffb659d70edae002a15258b49291c4ed9ae` |
| **Scope** | #2793 @ `6844f76b10f950871c8b9e1953f2a182f37faf21` |
| **MCE** | MOI fragments only |

## Delivered

1. **Retention** — `RETENTION_HM_STATUS_HISTORY_DAYS` + scheduler target `high_mobility_status_history` (default disabled).
2. **ClickHouse tenant delete** — `deleteObservationsForTenantLink(orgId, linkId)` with `mutations_sync`.
3. **CI** — PG gate `test:high-mobility:p4d-retention-delete:postgres`; CH gate via `hm-p4d-clickhouse-delete-ci.sh` in VO-5B harness.

## Tests

| Suite | Gate |
|-------|------|
| `high-mobility-p4d-retention-delete.postgres.integration.spec.ts` | `HM_P4D_RETENTION_DELETE_PG=1` |
| `high-mobility-p4d-clickhouse-delete.integration.spec.ts` | `HM_P4D_CLICKHOUSE_DELETE=1` + `CLICKHOUSE_URL` |

## Out of scope

P4-E DIMO matrix, HM-P4 phase exit, production deploy, live fleet delete.