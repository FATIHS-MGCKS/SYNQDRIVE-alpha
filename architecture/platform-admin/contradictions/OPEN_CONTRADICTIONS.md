# Platform Admin — open contradictions

| ID | Contradiction | Current code | Target (proposed) |
|----|---------------|--------------|-------------------|
| PAD-CON-001 | Platform Ops imports `computeDomainStatus` / `buildDashboardIncidents` from dashboard service | `platform-ops.service.ts` imports dashboard | Evaluator owned by Ops; dashboard consumes |
| PAD-CON-002 | Readiness `degraded` mapped to dashboard `critical` | `computeDomainStatus` | Per-check severity; DEGRADED not CRITICAL |
| PAD-CON-003 | Backup ok/stale thresholds 26h/72h vs Prometheus `DatabaseBackupStale` 48h | resilience service vs alerts-infra.yml | Owner OD4 |
| PAD-CON-004 | Queue thresholds code (failed>10) vs alerts (>10 warning, >25 critical) | queue-monitoring vs alerts | Owner OD5 |
| PAD-CON-005 | Scaling Process: workers on all replicas vs queue idle when workers disabled locally | queue-monitoring + health | Required coverage INCOMPLETE, not N/A |
| PAD-CON-006 | `tokenHealth.status` checked but `TokenHealthSnapshot` has no top-level status | dashboard, ops, vehicles | Map `developer.status` explicitly |
| PAD-CON-007 | Historical billing FAILED count forces technical `critical` when >0 | dashboard overall override | Commercial attention separate (OD7) |
| PAD-CON-008 | Generic 5m stale in frontend cache and Ops resilience `STALE_MS` | operational-cache, platform-ops | Source-specific or UNKNOWN (OD3) |