# Owner decision proposals (evidence-backed)

> **ADOPTED (binding):** all OD-MCE-P0-01 … P0-06 recorded in [`OWNER_DECISIONS_RECORD.md`](OWNER_DECISIONS_RECORD.md) @ 2026-12-15 Europe/Berlin. Sections below remain P0 evidence; do not delete proposal history.

Primary IDs: **OD-MCE-P0-01 … OD-MCE-P0-06**. Solution options **A–E** mapping: [`SOLUTION_COMPARISON.md`](SOLUTION_COMPARISON.md).

---

## OD-MCE-P0-01 — Ledger decoupling (Option **A** + **B**)

| Field | Proposal |
|-------|----------|
| **Decision** | Ordinary workstream PRs **must not** (1) edit `PROGRESS_LEDGER.md` **frozen snapshot** (`MOI_LEDGER_FROZEN_SNAPSHOT_*`), **nor** (2) commit **generated-tail** edits (`MOI_LEDGER_GENERATED_*`) — only append **`ledger/events/{WORKSTREAM}/**/*.json`** fragments that pass `moi.ledger.event.v1` |
| **Controlled render** | Regenerated tail lands via **separate** Coordinator reconcile PR or post-merge job using `moi-ledger-render.mjs` — not bundled with feature code unless single reconcile workstream |
| **Rationale** | Four distinct surfaces caused #2717: (i) manual frozen edits, (ii) generated tail drift, (iii) fragment/schema validation, (iv) mandatory hash consistency (`validateLedgerAgainstFragments`) |
| **Preserves** | Event history, deterministic sort/render, duplicate detection, fail-closed validator |
| **Tools** | Existing `architecture/scripts/moi/ledger-lib.mjs`, `moi-ledger-validate.mjs`, `moi-ledger-render.mjs` |
| **Option B angle** | Document deterministic reconcile playbook: merge `main` snapshot + union fragments → render → single tail commit |
| **Default if declined** | Status quo manual `PROGRESS_LEDGER` edits (high conflict) |

### Ledger surfaces (reference)

| Surface | Who may write | Validated by |
|---------|---------------|--------------|
| Frozen snapshot rows | Coordinator reconcile only (proposed) | Manual review + merge-tree |
| `ledger/events/**` fragments | Owning workstream namespace | `validateEventSchema` + path ownership |
| Generated tail | Render output only (proposed) | SHA256 + body match vs fragments |
| Invalid ad-hoc JSON | — | `Unsupported schema` / UUID / path errors (CI **49537201047**) |

---

## OD-MCE-P0-02 — Docs-only fast path boundaries (Option **D**)

| Field | Proposal |
|-------|----------|
| **Decision** | Classify **explicit non-runtime documentation** eligible for reduced P2B.5 matrix under Coordinator §29 — **not** a blanket `architecture/**/*.md` or `*.json` exemption |
| **Always full certification** | Normative contracts; admission / security authorities; execution manifests; CI & deploy authorities; schema / migration docs; module registry rows; ledger fragments (`ledger/events/**`); anything binding runtime behavior |
| **Rationale** | RC-03 — docs-only **planning** PRs still hit ~33 workflows when touching only safe paths is mis-stated |
| **Guardrails** | Preserve required check **identities** (`ci-gate`, etc.); labels must truthfully state which jobs ran |
| **Evidence** | Before/after run count on one qualified docs-only PR — **UNKNOWN** until measured |
| **Default if declined** | Full P2B.5 on every PR |

---

## OD-MCE-P0-03 — Incident recovery order (Options **B** + **E**)

**Live GitHub poll:** 2026-12-15 ~13:35 Europe/Berlin · `origin/main` = `5a5ca6df51fa069efd5eb0fcc12b300d2efb3ae8`.

| PR | Head | Base (PR) | Behind `main` | `mergeable_state` (API) | Notes |
|----|------|-----------|---------------|------------------------|-------|
| [#2732](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2732) | `d189a637` | `11283883` | **7** commits | `unknown` (computing) | Docs-only; was `clean` at prior poll |
| [#2727](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2727) | `19c13f0f` | `9ec187df` | **9** commits | `unknown` | Impl; prior `unstable` |
| [#2717](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2717) | `953c28fe` | `e2a27746` | **3** commits | `unknown` | **`PROGRESS_LEDGER` merge-tree conflict** persists |

| Field | Proposal |
|-------|----------|
| **Merge / reconcile priority** | **(1)** [#2732](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2732) if exact-head CI green on current head — **do not rebase** solely for drift if checks certify head and branch protection does not force update; **(2)** [#2727](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2727) after refresh or when CI stable — rebase only if BEHIND invalidates certification; **(3)** [#2717](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2717) **last** — requires Option **B** ledger reconcile (not autonomous rebase-only) |
| **Non-goals** | No writes to foreign workstream branches by this audit; no production deploy |
| **Exact-head** | After any rebase, mandatory P2B.5 re-run on new head |

---

## OD-MCE-P0-04 — GitHub admin export (Option **C**)

| Field | Proposal |
|-------|----------|
| **Decision** | Owner exports branch protection / ruleset JSON for `main` → `architecture/dsrg/evidence/` |
| **Rationale** | Auto-merge, merge queue, required checks — **UNKNOWN** without export |
| **Unlocks** | Informed Option **C** |

---

## OD-MCE-P0-05 — CI fan-out inventory (Option **D**)

| Field | Proposal |
|-------|----------|
| **Decision** | Read-only inventory: classify 37 PR-triggered workflows (always / path / never for generic impl) |
| **Rationale** | RC-04 — ~33 runs/PR; job-minute totals **UNKNOWN** |
| **Out of scope** | Workflow edits in same pass |

---

## OD-MCE-P0-06 — Retain MOI retirement (all options)

| Field | Proposal |
|-------|----------|
| **Decision** | Reaffirm MOI runtime retirement; implement **A–E** only — no Normal Mode, no merge-integration App |
| **Rationale** | [`DECISION_MOI_RETIREMENT_2026-12-13.md`](../../../merge-orchestration-infrastructure/decisions/DECISION_MOI_RETIREMENT_2026-12-13.md) |
| **Liveness** | Coordinator + Option **E** — not MOI watchdog |