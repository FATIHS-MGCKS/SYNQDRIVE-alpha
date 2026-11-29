# Platform Admin — evidence index

| ID | Type | Description | Source |
|----|------|-------------|--------|
| PAD-EV-P0 | HISTORICAL | P0 read-only audit conclusions (F01–F13, six evaluators, production partial) | Agent transcript `bc-01a203d0` / operation P0 |
| PAD-EV-REPO-MAIN | CONFIRMED | Repository inspection @ `aa1e105e9d85ddec1077038b60cc5dea843c4d39` | git show origin/main |
| PAD-EV-PROD-RELEASE | CONFIRMED | Production release path + SHA | SSH 2026-11-29T16:56Z |
| PAD-EV-PROD-READY | CONFIRMED | Readiness both replicas | curl :3001 :3002 |
| PAD-EV-PROD-PROM | CONFIRMED | Prometheus targets + worker_runtime | :9090 query |
| PAD-EV-PROD-AM | CONFIRMED | Alertmanager active alerts | :9093 v2 API |
| PAD-EV-PROD-BACKUP | CONFIRMED | Backup textfile timestamp | `/opt/synqdrive/shared/node-exporter-textfile/synqdrive_backup.prom` |
| PAD-EV-PROD-DB | CONFIRMED | Bounded SQL aggregates | read-only psql 2026-11-29 |
| PAD-EV-PR2547 | HISTORICAL | Proposed contract on branch `cursor/master-dashboard-p2a-status-safety-90d9` @ `103dc367` | not canonical |

## Supporting flat memos (non-authoritative)

- `architecture/MASTER_ADMIN_OBSERVABILITY_ARCHITECTURE_2026-07-26.md`
- `architecture/MASTER_ADMIN_ALERTMANAGER_2026-07-26.md`
- `docs/remediation/alertmanager.md`