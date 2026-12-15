# Owner decision proposals (evidence-backed)

Binding admission follows existing OD / PAD patterns — proposals only.

---

## OD-MCE-P0-01 — Ledger frozen snapshot edit ban (feature PRs)

| Field | Proposal |
|-------|----------|
| **Decision** | Feature PRs **must not** edit lines between `MOI_LEDGER_FROZEN_SNAPSHOT_BEGIN` and `MOI_LEDGER_FROZEN_SNAPSHOT_END` except Coordinator-owned reconcile PRs |
| **Rationale** | RC-01 — #2717 HM row regression |
| **Mechanism** | Extend `moi-ledger-validate` or add CI diff scanner (reuse `architecture/scripts/moi/*`) |
| **Default if declined** | Continue manual conflict resolution (status quo) |

---

## OD-MCE-P0-02 — Docs-only CI fast path scope

| Field | Proposal |
|-------|----------|
| **Decision** | Arm Coordinator §29 `DOCS_ONLY_FAST_PATH` with explicit path globs (`architecture/**/*.md`, `docs/**`, ledger fragments without backend) and reduced P2B.5 job matrix |
| **Rationale** | RC-03 — full P2B.5 on planning PRs (#2730–#2734) |
| **Guardrail** | Any `backend/` or `frontend/` change → full gate |
| **Evidence required** | One measured before/after workflow run count on canonical docs-only PR |

---

## OD-MCE-P0-03 — Incident PR reconcile order

| Field | Proposal |
|-------|----------|
| **Decision** | Rebase and merge **#2732** → **#2727** → resolve **#2717** ledger before further BILLING-KPI work |
| **Rationale** | Rising conflict cost; #2717 blocks dirty merge |
| **Non-goals** | No production deploy |

---

## OD-MCE-P0-04 — GitHub admin export for branch protection

| Field | Proposal |
|-------|----------|
| **Decision** | Owner exports ruleset / branch protection JSON for `main` into `architecture/dsrg/evidence/` (read-only attestation) |
| **Rationale** | Close UNKNOWN cells in [`GITHUB_NATIVE_CAPABILITY_MATRIX.md`](GITHUB_NATIVE_CAPABILITY_MATRIX.md) |
| **Unlocks** | Informed choice on Option E (merge queue) |

---

## OD-MCE-P0-05 — CI fan-out inventory PR (read-only follow-up)

| Field | Proposal |
|-------|----------|
| **Decision** | Admit a **read-only** workflow inventory pass classifying each of 37 PR workflows into always / path / never for generic impl PRs |
| **Rationale** | RC-04 — ~33 runs without numeric job-minute totals |
| **Out of scope** | Changing workflows in same pass as inventory |

---

## OD-MCE-P0-06 — Retain MOI retirement; no orchestrator resurrection

| Field | Proposal |
|-------|----------|
| **Decision** | Reaffirm [`DECISION_MOI_RETIREMENT_2026-12-13.md`](../../../merge-orchestration-infrastructure/decisions/DECISION_MOI_RETIREMENT_2026-12-13.md); pursue Options B/C/D/E instead of MOI Normal Mode |
| **Rationale** | Audit scope constraint; retirement CI baseline already merged |