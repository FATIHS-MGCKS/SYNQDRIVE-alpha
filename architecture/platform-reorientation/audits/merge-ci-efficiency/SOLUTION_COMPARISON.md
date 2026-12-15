# Solution comparison — options A–E (Owner spec §6–10)

**Naming contract (binding for this audit):**

| Option | Owner spec label | Primary Owner decision IDs |
|--------|------------------|----------------------------|
| **A** | Conflict-free ledger (fragments-only) | OD-MCE-P0-01 |
| **B** | Deterministic conflict resolution utility | OD-MCE-P0-01 (render lane), OD-MCE-P0-03 |
| **C** | Native GitHub merge capabilities | OD-MCE-P0-04 |
| **D** | CI resource efficiency | OD-MCE-P0-02, OD-MCE-P0-05 |
| **E** | Minimal liveness recovery | OD-MCE-P0-03, OD-MCE-P0-06 |

**Constraints:** No new MOI orchestrator or DB service. Reuse `architecture/scripts/moi/*`, Coordinator V1.2, existing workflows.

---

## Option A — Conflict-free ledger (fragments-only)

| Aspect | Detail |
|--------|--------|
| **Intent** | Workstream PRs touch only `ledger/events/{WORKSTREAM}/**` JSON; **no** frozen snapshot edits; **no** committed generated-tail edits in ordinary PRs |
| **Resolves** | RC-01, RC-09 (#2717 `PROGRESS_LEDGER` conflict / HM row regression) |
| **Preserves** | Fragment history, `moi-ledger-validate` schema checks, duplicate `event_id` detection, fail-closed hash match |
| **Tools** | `moi-ledger-validate.mjs`, `moi-ledger-render.mjs`, `ledger-lib.mjs` |
| **CI impact** | Neutral to small (validate already path-filtered) |
| **Unknowns** | Policy enforcement mechanism for frozen zone (CI diff vs review-only) |

## Option B — Deterministic conflict resolution utility

| Aspect | Detail |
|--------|--------|
| **Intent** | When merge conflicts hit ledger surfaces, use **deterministic render** from merged fragment set + frozen `main` snapshot — not manual row surgery |
| **Resolves** | RC-01 reconciliation errors; complements A |
| **Mechanism candidates** | Rebase → `node architecture/scripts/moi/moi-ledger-render.mjs` → apply generated block only (Coordinator or dedicated reconcile PR); optional scripted merge driver (**not implemented** in this audit) |
| **Preserves** | Same validators as A |
| **Risk** | Operator error if render skipped after fragment merge |

## Option C — Native GitHub merge capabilities

| Aspect | Detail |
|--------|--------|
| **Intent** | Auto-merge, merge queue, rulesets, required checks — **GitHub-native** sequencing |
| **Resolves** | RC-07 green-unmerged (partially) |
| **Evidence** | [`GITHUB_NATIVE_CAPABILITY_MATRIX.md`](GITHUB_NATIVE_CAPABILITY_MATRIX.md) — admin state **UNKNOWN** |
| **Does not resolve** | File hotspots, CI fan-out |
| **Eligibility** | Merge queue on current plan: **UNKNOWN** (historical MOI Lite: LIKELY_INELIGIBLE on personal Free — not re-verified) |

## Option D — CI resource efficiency

| Aspect | Detail |
|--------|--------|
| **Intent** | Reduce redundant workflow fan-out (~**33** runs/impl push attested on #2717) via path filters, docs-only subsets, inventory-driven triggers |
| **Resolves** | RC-03, RC-04 |
| **Guardrail (OD-MCE-P0-02)** | **Not** all `architecture/**` is safe — normative contracts, admission/security authorities, execution manifests, CI/deploy authorities, schema/migration docs still require full certification; preserve check **names** and truthful job applicability |
| **Unknowns** | Median queue/execution time — not measured in this audit |

## Option E — Minimal liveness recovery

| Aspect | Detail |
|--------|--------|
| **Intent** | Coordinator §17.3 recovery + subscriptions/timer; **no** MOI reconcile watchdog |
| **Resolves** | RC-06, RC-10 (partial) |
| **Incident guidance** | OD-MCE-P0-03 — ordering and “rebase only when needed” |
| **Unknowns** | Cloud agent wake limits — **UNKNOWN** |

---

## Scoring (qualitative — no fabricated metrics)

| Criterion | A | B | C | D | E |
|-----------|---|---|---|---|---|
| Ledger conflict reduction | ●●● | ●●● | ○ | ○ | ○ |
| CI minutes / PR | ○ | ○ | ○ | ●● | ○ |
| Exact-HEAD fidelity | ●●● | ●●● | ●● | ●● | ●● |
| Merge latency / green-unmerged | ○ | ● | ●● | ○ | ●● |
| MOI retirement aligned | ●●● | ●●● | ●●● | ●●● | ●●● |

## Recommended package (audit opinion — Owner approval required)

| Phase | Options | Rationale |
|-------|---------|-----------|
| **P0** | **A + B** (+ targeted **D** via OD-MCE-P0-02) | Unblock #2717-class incidents without MOI |
| **P1** | **D** inventory (OD-MCE-P0-05) then selective path filters | Evidence before workflow cuts |
| **Conditional** | **C** after OD-MCE-P0-04 export | Close UNKNOWNs |
| **Ongoing** | **E** per Coordinator | Incident ordering only — no foreign branch writes in audit |

**Rejected:** Full P1 MOI queue engine (Owner retirement 2026-12-13).