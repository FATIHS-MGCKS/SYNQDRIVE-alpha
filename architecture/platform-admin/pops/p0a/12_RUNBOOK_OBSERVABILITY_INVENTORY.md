# POPS-P0A — Runbook & observability inventory

## Runbooks (`platform-ops.service.ts` `RUNBOOK_URLS`)

| Key | Path | Issue |
|-----|------|-------|
| postgresql, redis, bullmq | `docs/remediation/alertmanager.md` | Relative URL → browser requests `https://app.synqdrive.eu/docs/...` (F04) |
| clickhouse | `docs/remediation/clickhouse-remediation.md` | Same |
| backup | `docs/remediation/disaster-recovery-production-readiness.md` | Same |
| dimo | `docs/ui/master-admin-canonical-connected-vehicles-dimo-blueprint.md` | Blueprint not runbook |
| stripe | `docs/ui/master-admin-canonical-billing-blueprint.md` | Blueprint not runbook |

**Resilience tab:** optional `rpoRtoDocUrl` from API — separate from incident runbooks.

## Grafana / Prometheus / Alertmanager

| Asset | Location | Master Admin access |
|-------|----------|---------------------|
| Prometheus rules | `backend/.../prometheus`, VPS configs | Ops infrastructure reader |
| Grafana dashboards | Repo drafts + VPS deploy scripts | `tools` endpoint flags; draft PR #1004 |
| Alertmanager | `PlatformOpsAlertmanagerService` | Diagnostics alerts panel |
| Ops acceptance | `docs/remediation/observability-production-readiness.md` | Historical |

**Grafana Ops navigation (F05):** No first-class "Grafana Ops" route in `platform-ops-url`; likely Owner label for tools/diagnostics or external tunnel — P0B to map exact click path from screenshots.

## Diagnostic endpoints (authorized)

Listed in `architecture/platform-admin/inventories/API_ENDPOINT_MATRIX.md` — ops `*` routes plus `dimo-webhook-health`, communication operational health.

## Escalation

No in-product escalation workflow discovered in P0A; Alertmanager external.