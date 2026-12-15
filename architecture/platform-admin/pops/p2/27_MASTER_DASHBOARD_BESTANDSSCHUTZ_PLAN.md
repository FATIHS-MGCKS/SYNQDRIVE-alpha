# POPS-P2 — Master Dashboard Bestandsschutz and regression plan

**Owner decision:** XWS-01 Option B — separate surfaces, **shared** canonical read authorities.

## Preserved capabilities (non-regression)

Executive overview, financial/business/technical KPIs, Action Center, Attention Aggregator, section readers, KPI ports, navigation — per P1 `13_` and MAD certification harnesses.

## Four inherited conflicts — implementation package

| Conflict | Work package | Subphase |
|----------|--------------|----------|
| XWS-01 Billing ingress | Single billing snapshot adapter; no null KPI suppression | P5.1, P11.3 |
| XWS-02 Support | Replace `supportCriticalOpen: 0` with authoritative support input | P5.2 |
| XWS-03 Action Center health | Full `PlatformHealthReadV1` into aggregator | P11.1 |
| XWS-04 Global health narrative | Retire `computeGlobalState` as authority | P5.6 |

## Regression suite

- Existing `test:master-dashboard:certification` backend + frontend integrated adversarial tests
- Comparable canonical identity tests (incident id, severity, lifecycle, timestamps)
- Contextual navigation from dashboard → `platform-ops` (AC20)
- **Do not** retire legacy adapters until P11.4 bilateral PASS

## Shared contracts

`OperationalIncidentReadV1`, `PlatformHealthReadV1`, `OperationalAttentionReadV1` — implement in P3.2, consume in P11.