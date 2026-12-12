# MOI Lite Hybrid (A+C) — architecture simplification review

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_MOI_P1R_LITE_HYBRID_SIMPLIFICATION_REVIEW` |
| **Target variant** | `MOI_LITE_HYBRID_A_PLUS_C` |
| **Mode** | Review only — **not** binding implementation authority |
| **Predecessors** | P0 [#2626](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2626) · P1 [#2630](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2630) |
| **Owner decisions** | **15/15** unchanged — see [`MOI_LITE_HYBRID_OWNER_DECISION_MATRIX.md`](MOI_LITE_HYBRID_OWNER_DECISION_MATRIX.md) |
| **Implementation** | **NOT AUTHORIZED** |
| **Owner architecture decision** | **MOI_LITE_HYBRID_A_PLUS_C — OWNER_APPROVED** (2026-12-12) |
| **Binding target (post-merge)** | [`MOI_LITE_HYBRID_TARGET_ARCHITECTURE.md`](MOI_LITE_HYBRID_TARGET_ARCHITECTURE.md) |

## 1. Executive summary

Full P1 MOI (git-backed queue engine, lease/fencing controller, multi-component certification platform) is **defensible** but **likely over-scoped** relative to root causes. **MOI Lite Hybrid** achieves the same **required outcomes** by:

1. **Native GitHub Actions concurrency** (`group: synqdrive-main-integration`, `queue: max`) for **integration mutex** — replaces custom scheduler, lease service, and fencing generation for serialization.
2. **Thin merge workflow** (MOI GitHub App) for exclusive merge execution + dual attestation — reuses existing CI workflows and compare/tree APIs.
3. **Minimal durable merge intent** — append-only trusted records under MOI authority (not labels alone) so canceled workflow runs do not erase authorized work.
4. **P1 ledger contract unchanged in substance** — event fragments + deterministic render (LITE-01 first).
5. **Coordinator V1.1** for in-scope conflict recovery; **minimal** scheduled reconciliation (LITE-03) without duplicating coordinator.

**Not in scope:** GitHub native **Merge Queue** (`merge_group`) — remains **LIKELY_INELIGIBLE** on current personal Free repo (P0 finding); Lite Hybrid uses **Actions queue**, not Merge Queue.

## 2. Original problems → mechanism mapping

| Root cause | Required outcome | Full P1 mechanism | Lite Hybrid |
|------------|------------------|-------------------|-------------|
| Concurrent merges | Single merge authority | App ruleset + controller SM | App ruleset + **one** merge workflow job (concurrency group) |
| Ledger tail conflicts | No shared manual tail | Event fragments + controller commit | Same fragments; merge workflow commits generated tail |
| Stale green CI / dirty merge | Fail-closed merge | Certification engine | Revalidate in merge job; Coordinator §17–§18 |
| Redundant CI | Measurable reduction | CI governance + recert matrix | Reuse workflows; supersede cancel; integration mutex reduces parallel integration fan-out |
| Workstream stalls | Detection + recovery path | Extensive watchdog matrix | Coordinator + `schedule` reconciliation + issues |
| Owner intervention | Bounded escalation | Full watchdog | Same detection stack, smaller automation surface |

## 3. Native GitHub Actions queue (verified documentation)

**Source:** [Control workflow concurrency](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency) (fetched 2026-12-12).

| Property | Documented behavior | Lite Hybrid use |
|----------|---------------------|-----------------|
| `queue: max` | Up to **100** pending in group; **FIFO** by wait start (ordering **not guaranteed**) | Integration serialization |
| Queue full | Additional runs **canceled** | Backpressure + intent reconciliation |
| `cancel-in-progress` | Conflicts with `queue: max` | **Must not** set on integration group |
| Durability | **Not** an application queue store | **Intent log** required for authorized requests |
| Free tier / public repo | Documented feature | `DOCUMENTED_CAPABILITY` + `REPOSITORY_ENTITLEMENT_SUPPORTED`; live concurrency behavior: `IMPLEMENTATION_TEST_REQUIRED` |

**Classification**

| Item | Class |
|------|-------|
| Integration mutex | `NATIVELY_AVAILABLE` |
| Strict durable FIFO | `UNAVAILABLE` (documented FIFO is best-effort) |
| >100 pending intents | `CONDITIONAL` — overflow policy required |

**Custom queue engine required?** **NO** for serialization mutex. **YES (minimal)** for **authorized merge intent persistence** across canceled runs — implemented as **append-only intent records**, not a second scheduler.

## 4. Recommended minimal architecture

```
Workstream PR ready
  → admission (workflow_dispatch / trusted path) writes intent record + enqueues integration workflow
  → concurrency group synqdrive-main-integration (queue: max) — one active integration
  → merge workflow: verify plan auth, exact HEAD, reviews, CI, build integration candidate, integration CI
  → MOI App merge + post-merge tree equivalence
  → ledger event + generated PROGRESS_LEDGER tail in same commit
Legacy: MOI_MODE=legacy — workflow disabled; ruleset restores Coordinator merges; ledger render CI only
```

### Component classification (P1 → Lite)

| P1 component | Disposition |
|--------------|-------------|
| `queue.jsonl` + projection engine | **SIMPLIFIED** → `intents/*.json` append-only |
| `controller.json` lease/fencing | **REDUNDANT** for mutex (concurrency provides) |
| Merge controller state machine (9 states) | **SIMPLIFIED** → linear workflow steps + idempotency keys |
| Separate certification “platform” | **REUSABLE** — existing PR + reusable workflows |
| Watchdog matrix (many detectors) | **SIMPLIFIED** → schedule + GitHub events + Coordinator |
| Gov V1.2 full activation | **DEFERRABLE** until Lite certified |
| Git-backed dual-mode SM | **SIMPLIFIED** — kill switch var + ruleset profile A/B |

### Minimum merge authority components (retained)

1. **MOI GitHub App** (merge + contents on integration paths only).
2. **Ruleset** — App-only merge on `main` in Normal Mode (after shadow certification).
3. **`moi-merge-integration.yml`** — privileged, `concurrency: { group: synqdrive-main-integration, queue: max }`.
4. **Intent store** — append-only JSON under MOI authority path.
5. **Dual attestation steps** — PR HEAD + integration ref (reuse CI).
6. **Audit trail** — workflow logs + intent IDs + merge SHA record.

## 5. Security and exclusive merge

**Concurrency alone ≠ merge exclusivity.** Ruleset must block `cursor[bot]`, Owner PAT merges, and `GITHUB_TOKEN` from PR workflows on `main` in Normal Mode. App must **not** hold bypass of required checks.

Shadow mode: workflow dry-run + merge permission **not** restricted until negative tests pass.

## 6. Progress ledger (simplified)

Retain MOI-OD-006 **B+** without amendment if:

- Workstream-owned event fragments unchanged from P1 contract.
- Generated view committed **only** by merge workflow (Normal) or deterministic render job (Legacy).

LITE-01 can land ledger fragments **before** merge orchestration — highest ROI, lowest risk.

## 7. CI efficiency comparison (qualitative + grounded)

| Approach | New long-running workflows | Integration parallelism | Expected duplicate CI |
|----------|----------------------------|-------------------------|------------------------|
| Full P1 MOI | Controller + integration + watchdog + render | 1 (forced) | Medium reduction via recert matrix |
| Option C only | Render + optional cancel | Unbounded merges | Small reduction (ledger only) |
| Lite Hybrid | Merge integration + render + light schedule | 1 (native queue) | **Largest** reduction on integration fan-out without new parallel merge paths |

**No numeric % savings claimed** — P8 must measure against P0 baseline (`MOI_P0_CI_REEXECUTION_QUANTIFICATION_2026-12-11.md`).

## 8. Effort comparison (repository-grounded)

Assumptions: existing `.github/workflows/` (34 files), no paid runners, Owner performs App + ruleset admin.

| Track | Planning phases | Workflows (est.) | Scripts (est.) | Notes |
|-------|-----------------|------------------|----------------|-------|
| **Full MOI P1 path** | MOI-P3…MOI-P10 (**8** numbered implementation phases) | 6–9 | 8–12 | queue + controller + audit |
| **Option C** | LITE-01 only | 1–2 | 2–3 | fragments only |
| **Lite Hybrid** | LITE-01…04 (**4** packages) | 3–5 | 4–6 | intents + fragments |

**Relative reduction (estimate):** ~**55–65%** fewer **bespoke state-machine and lease logic components** vs full P1 — **not** measured total dev effort, cost savings, or proven CI savings.

**Certification target:** minimum **10** concurrent workstreams — **not** a hard architecture ceiling; backpressure applies at native queue limits.

## 9. Certification deviation reconciliation (#2630)

| Issue | Status |
|-------|--------|
| #2630 merged with `MOI-P1-TARGET-ARCHITECTURE` still **OPEN** on ledger | **Deviation** — documented |
| Corrective PR [#2631](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2631) | **OPEN**, `mergeable_state: dirty` vs current `main` |
| P1R PR | Appends frozen P1 OPEN + **MOI-P1-MERGED** + **MOI-P1R** row; Owner should **close or rebase #2631** after P1R to avoid duplicate ledger edits |

## 10. P2 full-MOI planning

**MOI-P2 not admitted.** `p1/P2_IMPLEMENTATION_HANDOFF.md` preserved as historical input. **Suspend** full-MOI master plan until Owner accepts Lite Hybrid or reaffirms full P1.

## 11. Remaining technical blockers

| ID | Lite Hybrid |
|----|-------------|
| Ruleset visibility | **OPEN** — Owner export O-01 still required |
| Cursor 24/7 wake | **OPEN** — unchanged |
| Queue >100 pending | **NEW** — overflow reconciliation policy |
| Cost | **CONDITIONAL** — Owner billing attestation |
| Negative merge tests | **IMPLEMENTATION_TEST_REQUIRED** |

## 12. Next action after Owner review

1. Owner decision: **Adopt Lite Hybrid** vs **retain full P1** vs **Option C only**.
2. Resolve optional **MOI-AMD-001** (OD-010 queue semantics).
3. Merge P1R docs PR + reconcile #2631.
4. **Do not** start implementation until **Lite master plan** admitted (replacement for suspended full P2).

**Related:** [`MOI_LITE_HYBRID_OWNER_DECISION_MATRIX.md`](MOI_LITE_HYBRID_OWNER_DECISION_MATRIX.md) · [`MOI_LITE_HYBRID_PROPOSED_ROADMAP.md`](MOI_LITE_HYBRID_PROPOSED_ROADMAP.md)