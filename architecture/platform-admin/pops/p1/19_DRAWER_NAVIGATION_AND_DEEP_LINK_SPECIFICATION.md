# POPS-P1 — Drawer navigation and deep link specification

**Owner binding:** NAV-01 (B), NAV-02 (C)

## URL contract

Base pattern (query param preservation):

```
?view=platform-ops&opsTab=incidents&incidentId={publicId}
```

Optional context params (restored on close):

| Param | Purpose |
|-------|---------|
| `severityFilter` | List filter |
| `sourceFilter` | List filter |
| `incidentSort` | List sort |
| `scrollToken` | Restore scroll position (encoded) |

## Drawer behavior

| Rule | Rationale |
|------|-----------|
| Overlay — not route replace | Overview section remains mounted (NAV-01) |
| Close removes `incidentId` only | Preserves tab + filters (F03) |
| Browser back closes drawer | History entry per open |
| Direct load with `incidentId` | Opens drawer on incidents tab |

## Anti-patterns (forbidden)

- `navigate({ section: 'incidents' })` destroying parent context (F03)
- Full page navigation replacing Ops shell
- Re-fetching entire `loadContext` on drawer open when incident API exists

## Data loading

1. List endpoint: lightweight `OperationalIncidentReadV1[]`
2. Drawer: `GET /incidents/{id}` + on-demand diagnostics (`11_`)

Detail fetch must **not** recompose timestamps (P0B-AF01).

## Cross-links

| From | To |
|------|-----|
| Overview attention chip | Opens drawer with same `publicId` |
| System queue row | Incident drawer if linked incident |
| Grafana (OBS-01) | External new tab — `25_` |

## Regression suite (mandatory)

Documented scenarios in `36_`:

- Open drawer → close → filters unchanged
- Share URL → recipient sees same incident
- Switch tab with drawer open → policy: auto-close with toast (configurable — default close to reduce stale context)