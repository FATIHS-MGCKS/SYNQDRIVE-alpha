# VSN P2 — dependency DAG

**No new governance gate IDs** — relationships use existing G1–G6, G2a, G3a, G3b, G5, G6.

## Critical path

```text
PH0 → PH1 → PH2 → PH3 → PH5 → PH7 → PH8
              └→ PH4 ─┘
              └→ PH6 ─┘ (requires PH3.4 + G1b for full exit)
```

## External dependencies (blocking edges)

| From | To | Condition |
|------|-----|-----------|
| HM workstream | PH1, PH4 | HM-P4 **deployed** for HM empirical validation (declared metadata not blocked) |
| VO / HM | PH1, PH4, PH5 | Exclusive telemetry link policy implemented or explicit limitation mode |
| Owner | PH0, PH3, PH8 | G4, G3 scope, G5, deploy |
| FEUX Owner | PH6 exit | G1b sign-off |

## Parallel execution lanes (post-PH2)

| Lane A | Lane B | Constraint |
|--------|--------|------------|
| PH3.2 Mapping registry | PH2.1 DIMO inventory completion | B must finish before G3a |
| PH3.6 Consumer seed | PH3.2 | A needs PH3.1 |
| PH4 VSI evaluator | PH5.1 Registry audit | Both need PH3.2 |
| PH6.1 Shell scaffold | PH3.4 read APIs | APIs must exist before VSN data UI |
| PH5 module migrations | PH6 UI | UI can ship read-only before M4 |

## Certification acyclicity (preserved from P1)

```text
G3 (freeze)  ⇏  G2 (full OBSERVED cert)
G2           ⇏  G3
G5           →  scoped G2a / G3a only
G6           →  Owner deploy only
```

## Coordinator concurrency (optional V1.2)

| concurrency_group | Phases | Rule |
|-------------------|--------|------|
| `vsn-p2-reference` | PH2 | Single worker on import manifest |
| `vsn-p2-registry` | PH3 | No concurrent schema migrations |
| `vsn-p2-fe-master` | PH6 | One FE worker on `master/intelligence` |
| `vsn-p2-hm-readonly` | PH1 | Read-only; never write `backend/.../high-mobility/**` |