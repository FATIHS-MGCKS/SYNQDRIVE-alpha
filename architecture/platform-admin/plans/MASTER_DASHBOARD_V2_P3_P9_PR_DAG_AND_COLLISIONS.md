# Master Dashboard V2 P3–P9 — PR DAG, collisions, parallel tracks

**Canonical source:** [`MASTER_DASHBOARD_V2_P3_P9_CANONICAL_INVENTORY.json`](MASTER_DASHBOARD_V2_P3_P9_CANONICAL_INVENTORY.json) — **37** implementation PRs, **96** acceptance IDs (derived, not target-optimized).

## Parallel execution tracks

| Track | Parallel branches | Merge serialization |
|-------|-------------------|---------------------|
| T3-core | P3-PR1→PR7 | strict |
| T4-exec | P4-* after P3-PR7 | serial on collision files |
| T5-fin | prep only while billing blocked | merge frozen until bilateral amendment + gate |
| T6-tech | P6-PR1,2,3,5,6 without HM | P6-PR4 BLOCKED_EXTERNAL |
| T7-hist | P7 after P6-PR3 | schema lock owner |
| T8-ui | P8-PR1+shell after P4-PR4; sections per API readiness | P8-PR4 financial BLOCKED if P5 blocked |

## File-level collision ownership

Unchanged — see inventory `writeScope` per PR.

## Mermaid DAG (phase exits)

```mermaid
flowchart LR
  P3e[P3 exit]
  P4e[P4 exit]
  P5e[P5 exit]
  P6e[P6 exit]
  P7e[P7 exit]
  P8e[P8 exit]
  P9e[P9 RELEASE_READY]
  P3e --> P4e
  P3e --> P6e
  P4e --> P5e
  P4e --> P8e
  P5e --> P8e
  P6e --> P7e
  P7e --> P8e
  P8e --> P9e
```

P9 cannot certify RELEASE_READY while P5 mandatory financial capabilities remain `BLOCKED_EXTERNAL` (explicit row in P9-CERT-04).