# POPS-P1 — Diagnostic provider architecture

**Owner binding:** INC-03 (C)

## Pattern: modular providers

```mermaid
flowchart TB
  ORCH[Diagnostic Orchestrator]
  ORCH --> BP[BillingProvider]
  ORCH --> MP[MonitoringProvider]
  ORCH --> TP[TelemetryProvider]
  ORCH --> QP[QueueWorkerProvider]
  ORCH --> SP[SupportProvider]
  ORCH --> RP[ResilienceProvider]
  BP --> BAS[BillingAdminService]
  MP --> MAS[Monitoring alerts service]
```

## Provider interface (logical)

```typescript
interface IncidentDiagnosticProvider {
  readonly providerId: string;
  readonly supportedSources: IncidentSourceSystem[];
  canHandle(incident: IncidentReadV1): boolean;
  fetchDiagnostics(
    ctx: ProviderContext,
    incident: IncidentReadV1,
  ): Promise<IncidentDiagnosticBundleV1>;
}
```

`ProviderContext` carries: `operatorId`, `permissionSet`, `stepUpVerified`, `correlationId`, `cachePolicy`.

## Orchestrator responsibilities

1. Select provider chain by `source_system` + domain refs.
2. Enforce **timeout budget** (default 3s per provider, 8s total).
3. Merge sections with stable ordering.
4. Apply **classification redaction** (`30_`) before response.
5. Cache **auth-aware** snapshots (TTL short; key includes permission hash).

## Domain ownership boundaries

| Provider | Must not |
|----------|----------|
| Billing | Mutate Stripe or reconciliation state |
| Telemetry | Redefine trip boundaries (DIMO segments authority) |
| Monitoring | Create incidents directly (ingestion only) |

Billing CBE-P2 audit artifacts are **read** for integration status — provider cites Billing module authority.

## Expensive diagnostics

On-demand only: historical signal pull, large log excerpts, multi-org rollups — require explicit operator click + step-up if restricted (SEC-01).

## P0B gaps addressed

| Finding | Provider behavior |
|---------|-------------------|
| F12 stubs | Real `fetchDiagnostics` or explicit `unavailable` |
| P0B-AF10 empty relatedAlerts | MonitoringProvider populates `relatedEntities` |
| F17 drift count only | BillingProvider exposes row samples (redacted) |
| F15 vehicle | Telemetry/Monitoring providers set `vehicleId` |

## Registration

NestJS multi-provider injection table in platform-admin module; feature flags per provider for phased rollout (`33_`).

## Testing

Contract tests per provider with golden fixtures; no network in CI — domain services mocked at boundary.