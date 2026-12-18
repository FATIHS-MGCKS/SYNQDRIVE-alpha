# i18n Authority Protection — `startup_failure` repair record

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_I18N_AUTHORITY_PROTECTION_REPAIR` |
| **Workflow** | `.github/workflows/i18n-authority-protection.yml` |
| **Verified** | 2026-12-18 (Europe/Berlin) |
| **Repository** | `FATIHS-MGCKS/SYNQDRIVE-alpha` (public) |

## 1. Symptom (verified)

| Metric | Value |
|--------|-------|
| Workflow total runs (API) | **5553+** @ audit time |
| Last **100** runs sampled (API) | **100/100** `startup_failure` |
| Latest run | [#5554](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50298461362) — `startup_failure`, **0 jobs** |
| Representative PR (no workflow edits) | [#2811](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2811) — docs-only; still `startup_failure` |
| Last observed **success** (API filter) | Run [46918469658](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/46918469658) @ **2025-12-02T16:45:25+01:00**, run_number **4646** |
| Runs with `failure` (job executed) | **786** (historical gate failures — distinct from `startup_failure`) |
| Runs with `success` | **2500** (predominantly pre–2025-12-02) |

`startup_failure` means GitHub **never created a job** (`jobs` API `total_count: 0`, check suite `latest_check_runs_count: 0`). This is **not** a classifier logic failure inside the shell gate.

## 2. Root cause (GitHub policy — not YAML defect)

**Primary cause:** GitHub’s **default restriction on `pull_request_target` for public repositories** (general availability **2025-12-02**; brownouts **2025-11-09** and **2025-11-16**). The repository has **no Actions event policy** explicitly allowing `pull_request_target`.

Evidence alignment:

- Symptom matches GitHub’s documented block: `conclusion: startup_failure`, zero jobs, misleading CLI hint (“workflow file issue”).
- Affects **same-repository** PRs (not only forks).
- Workflow YAML on `main` is unchanged vs last authority commit (`24c2632a1`) and passed **YAML schedulability** repair (#1556).

**Rejected hypotheses:**

| Hypothesis | Disposition |
|------------|-------------|
| Broken workflow YAML on `main` | **No** — file stable; harness classifier case 1 passes |
| PR modified workflow file only | **No** — #2811 does not touch `.github/workflows/*` |
| Missing `issues: write` only | **No** — would fail inside a job, not at startup |
| MOI / MCE regression | **No** — pre-existing across unrelated SHAs |

Canonical references:

- [GitHub changelog: `pull_request_target` restrictions](https://github.blog/changelog/2025-11-02-upcoming-changes-to-github-actions-for-public-repository-workflow-runs-triggered-by-pull-requests/)
- Layer-0 contract: [`I18N_GOVERNANCE_WORKFLOW_AUTHORITY_PROTECTION_P2_3_4_2026-09-01.md`](../../I18N_GOVERNANCE_WORKFLOW_AUTHORITY_PROTECTION_P2_3_4_2026-09-01.md)

## 3. Intended security behavior (unchanged)

Layer-0 **`pull_request_target`** gate must remain because:

- Workflow definition executes from **trusted base** (`main`), not PR head.
- **No checkout** / **no PR-head code execution** — API-only path classification.
- **Fail-closed** authority-path rules, enumeration completeness, mixed-change blocking.
- **Label `i18n-governance-authority-change`**: trusted actor only (`FATIHS-MGCKS`); auto-invalidation on `synchronize` when authority paths change.
- **Minimum token scope:** `contents: read` + label mutation (`issues: write` and/or `pull-requests: write` per REST contract).

**Not an acceptable repair:** replacing Layer-0 with plain `pull_request` on a mutable PR-head workflow (weakens trust anchor; violates P2.3.4 architecture).

## 4. Required remediation (Owner — repository settings)

**Owner approval required** (not mergeable by workflow change alone):

1. GitHub → **Settings** → **Actions** → **Policies** (or **General** → workflow permissions, per current GitHub UI).
2. Create or update an **Actions event policy** for this repository (or account) that **explicitly allows** the event: **`pull_request_target`**.
3. Scope narrowly: this repository only; do **not** globally disable other protections.

**Merge order (chicken-and-egg):**

1. Apply policy **first** (restores Layer-0 runs).
2. Merge repair PR with Owner label **`i18n-governance-authority-change`** (authority workflow path touched).

## 5. In-repository changes (this repair PR)

- Workflow header documents policy dependency (no trigger model change).
- Permissions documented: `issues: write` + `pull-requests: write` (label invalidation REST contract).
- `workflow_dispatch` smoke hook for post-policy verification (optional PR number input).

## 6. Post-policy verification checklist

After policy allow:

| Case | Expected |
|------|----------|
| PR with **no** authority paths | `I18N_AUTHORITY_PROTECTION=PASS`, `REASON=NO_GOVERNANCE_AUTHORITY_CHANGE` |
| Authority-only PR **without** label | `FAIL`, `GOVERNANCE_AUTHORITY_CHANGE_REQUIRES_APPROVAL` |
| Authority-only PR + Owner **`labeled`** | `PASS`, `GOVERNANCE_AUTHORITY_APPROVED` |
| Untrusted actor applies authority label | Label removed; `UNTRUSTED_AUTHORITY_APPROVAL_ACTOR` |
| `synchronize` with authority diff + label present | Label removed; `AUTHORITY_REAPPROVAL_REQUIRED_AFTER_HEAD_CHANGE` |
| Mixed authority + product paths | `MIXED_GOVERNANCE_AUTHORITY_AND_PRODUCT_CHANGE` |

Local regression (no GitHub policy):

```bash
bash .cursor/scripts/i18n-authority-protection-classifier.harness.sh
bash .cursor/scripts/i18n-authority-protection-invalidation.harness.sh
```

## 7. Security posture

| Item | Status |
|------|--------|
| Fail-closed while blocked | **YES** — gate does not spuriously PASS |
| Bypass CI matrix gates | **NO** — unrelated workflows unchanged |
| Additional infrastructure | **NO** |
| MOI runtime | **RETIRED** (unchanged) |