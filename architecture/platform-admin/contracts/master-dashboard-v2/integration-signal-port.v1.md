# MasterDashboardIntegrationSignalPort v1 (normative interface)

**Version:** 1.0.0-candidate  
**Consumer:** `master-dashboard-read-model` connectivity readers (**P6-PR4**)  
**Producer:** Platform Admin read adapters (Prisma observation queries + `DimoR9WebhookHealthService`) — **not** High Mobility business services

## Methods

All methods return `Promise<IntegrationSignalResult<T>>`.

| Method | Output | Notes |
|--------|--------|-------|
| `getDimoPollingObservation()` | `{ observedAt: string \| null }` | Newest successful `dimo_poll_logs.startedAt` (PAD-DEC-011 parity) |
| `getDimoR9WebhookObservation()` | `{ checkedAt: string \| null; overall: string; isStale: boolean }` | Provider-neutral projection of R9 webhook health cache |
| `getHighMobilityIngestionObservation()` | `{ lastReceivedAt: string \| null; configured: boolean }` | Max `last_received_at` across HM latest state mirrors; **BLOCKED_EXTERNAL** when HM dashboard gate closed |

## Gate

`verify-master-dashboard-hm-signal-gate.sh` pins SHA-256 of this file at P6-PR4 exit. HM ingestion returns `BLOCKED_EXTERNAL` until `HM_MASTER_DASHBOARD_SIGNAL_GATE_MODE=producer` and HM plan admission verified.