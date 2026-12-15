# POPS-P1 — Grafana deep link and authorized log access contract

**Owner binding:** OBS-01 (C), SEC-01 (C)

## Grafana deep links

### Template

```
https://{grafanaHost}/d/{dashboardUid}/{slug}?var-org={orgId}&var-incident={publicId}&from={from}&to={to}
```

| Variable | Source |
|----------|--------|
| `from` / `to` | `firstDetectedAt` .. `now` padded |
| `var-incident` | Incident `publicId` |
| Contextual queue/worker | System tab selection when applicable |

### Requirements (fix AF15)

- Link opens **correct** dashboard (not mislabeled Core/Processing default)
- Generated server-side with operator permission check
- `target=_blank` with `rel=noopener`

## Authorized log access

| Control | Policy |
|---------|--------|
| Max rows | 500 per request default |
| Time window | Max 24h unless step-up |
| PII/secrets | Redaction pipeline (`30_`) |
| Query audit | SEC-01 central audit log |

## API: `ObservabilityQueryV1`

```typescript
interface ObservabilityQueryRequestV1 {
  incidentId?: string;
  queryKind: 'logs' | 'metrics_link' | 'traces_link';
  timeRange: { from: string; to: string };
}
```

Fail closed on missing permission `platform.ops.observability.query`.

## UI placement

Observability tab + incident diagnostics actions — not fake path strings in DTO.