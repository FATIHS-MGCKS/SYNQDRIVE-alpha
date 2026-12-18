# VSN P2 — dependency DAG (post-autonomy reconciliation)

**No new governance gate IDs** — G1–G6, G1b, G1c, G2a, G3a, G3b only. See [`VSN_P2_AUTONOMY_RECONCILIATION.md`](VSN_P2_AUTONOMY_RECONCILIATION.md).

## Critical path (no DIMO-only shortcut)

```text
PH0 → PH1 → PH2 (all subphases) → PH3 → PH5 → PH7 → PH8
                        └→ PH4 ─┘
                        └→ PH6 ─┘ (after PH3.4; G1b at PH6 merge exit)
```

## External dependencies (blocking edges)

| From | To | Condition |
|------|-----|-----------|
| HM workstream closeout | PH3+ | [`VSN_P2_PH1_IMPLEMENTATION_START_GATE.md`](VSN_P2_PH1_IMPLEMENTATION_START_GATE.md) **PASS**; **no deferral** |
| Production baseline | PH3+ | Same gate (PH1.2 + PH1.4 executed) |
| VO / HM | PH4 materialization, PH5 M4 | **VSN-P1R-01** fail-closed; VO/HM link authority; re-verify at M4 |
| Owner | PH0.2, G3, PH8.5 | Unified admission; catalog scope; deploy only |
| FEUX Owner | PH6 **merge** | **G1b** (not PH6.1 entry) |

## Parallel execution lanes (allowed)

| Lane A | Lane B | Constraint |
|--------|--------|------------|
| PH2.1 DIMO inventory | PH2.3 HM import design | Both must finish before **any** PH3 |
| PH3.6 Consumer seed | PH3.2 mappings | After PH3.1 only |
| PH4 VSI evaluator | PH5.1 registry audit | After PH3.2 |
| PH6.6 VSI tab work | PH6.2 VSN table | PH6.6 requires **PH4.6**; PH6.2 requires PH3.4 only |
| PH5 module migrations | PH6 UI | Read-only VSN may ship before M4 |

## Forbidden parallel (reconciliation)

| Pattern | Reason |
|---------|--------|
| PH3.* before PH2.6 exit | **No DIMO-only bypass** |
| Product code before PH1 exit | HM + prod recon prerequisite |
| Autonomous deploy on merge | DSRG Owner-only |

## Certification acyclicity (preserved from P1)

```text
G3 (freeze)  ⇏  G2 (full OBSERVED cert)
G2           ⇏  G3
G5 (once)    →  scoped G2a / G3a only
G6           →  Owner deploy only
```

## Coordinator concurrency (optional V1.2)

| concurrency_group | Phases | Rule |
|-------------------|--------|------|
| `vsn-p2-reference` | PH2 | Single worker on import manifest |
| `vsn-p2-registry` | PH3 | No concurrent schema migrations |
| `vsn-p2-fe-master` | PH6 | One FE worker on `master/intelligence` |
| `vsn-p2-hm-readonly` | PH1 | Read-only; never write `backend/.../high-mobility/**` |