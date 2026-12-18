# i18n Authority Protection — `startup_failure` repair record

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_I18N_AUTHORITY_PROTECTION_REPAIR` |
| **Workflow** | `.github/workflows/i18n-authority-protection.yml` |
| **Verified** | 2026-12-18 (Europe/Berlin) |
| **Repository** | `FATIHS-MGCKS/SYNQDRIVE-alpha` (public) |
| **Final security review** | [`I18N_AUTHORITY_PROTECTION_REPAIR_FINAL_SECURITY_REVIEW_2026-12-18.md`](I18N_AUTHORITY_PROTECTION_REPAIR_FINAL_SECURITY_REVIEW_2026-12-18.md) |

## 1. Symptom (verified)

| Metric | Value |
|--------|-------|
| Workflow total runs (API `total_count`) | **5555** @ 2026-12-18 audit |
| Last **100** runs sampled (API) | **100/100** `startup_failure`, **0 jobs** |
| Latest representative run | [#5554](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50298461362) — `startup_failure`, **0 jobs** |
| Representative PR (no workflow edits) | [#2811](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2811) — docs-only; still `startup_failure` |
| Last **job-executing** `success` | [46918469658](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/46918469658) — **run_number 4646** @ **2026-12-02 16:45:25 CET** |
| Runs after last success (by run_number) | **909** (4647…5555) — current-era sample 100% `startup_failure` |
| In-job `failure` runs (`status=failure` filter) | **786** (classifier FAIL with jobs — not scheduler block) |
| Historical `success` runs (API filter) | **`total_count` 2500** (list ceiling — use run_number **4646** as scheduling boundary) |

`startup_failure` means GitHub **never created a job** (`jobs` API `total_count: 0`). This is **not** a classifier logic failure inside the shell gate.

**Metric hygiene:** Do not cite “5552 consecutive startup failures” without a defined run_number span; use **909 post-success scheduling attempts** + **100/100** recent sample instead.

## 2. Root cause (GitHub policy — not YAML defect)

**Primary cause:** GitHub’s **default restriction on `pull_request_target` for public repositories** (GA **2026-12-02**; brownouts **2026-11-09** and **2026-11-16**). No Actions event policy explicitly allows `pull_request_target` for this workflow path.

Evidence alignment:

- Symptom matches GitHub’s documented block: `conclusion: startup_failure`, zero jobs, misleading CLI hint (“workflow file issue”).
- Affects **same-repository** PRs (not only forks).
- Workflow YAML on `main` matches last i18n authority commit (`24c2632a1`) and passed **YAML schedulability** repair (#1556).

**Rejected hypotheses:**

| Hypothesis | Disposition |
|------------|-------------|
| Broken workflow YAML on `main` | **No** — harness classifier case 1 passes |
| PR modified workflow file only | **No** — #2811 does not touch `.github/workflows/*` |
| Missing `issues: write` only | **No** — would fail inside a job; `pull-requests: write` is sufficient (#1557) |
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
- **Minimum token scope:** `contents: read` + `pull-requests: write` (label invalidation REST contract).

**Not an acceptable repair:** replacing Layer-0 with plain `pull_request` on a mutable PR-head workflow (weakens trust anchor; violates P2.3.4 architecture).

## 4. Required remediation (Owner — repository settings)

See **§5** of [`I18N_AUTHORITY_PROTECTION_REPAIR_FINAL_SECURITY_REVIEW_2026-12-18.md`](I18N_AUTHORITY_PROTECTION_REPAIR_FINAL_SECURITY_REVIEW_2026-12-18.md) for **workflow-path-scoped** policy JSON/UI steps.

**Merge order:**

1. Attest main workflow (security review §4) → apply **scoped** policy.
2. Merge PR #2812 with Owner label **`i18n-governance-authority-change`**.
3. Layer-0 enforcement verification (not dispatch smoke alone) per security review §3.

Agents **must not** modify repository policies.

## 5. In-repository changes (PR #2812)

- Workflow header documents policy dependency (no trigger model change).
- **`pull-requests: write` only** on Layer-0 job (no redundant `issues: write`).
- `workflow_dispatch` **read-only** smoke job (`pull-requests: read`) — **not** a substitute for Layer-0 enforcement tests.

## 6. Post-policy verification checklist

**Layer-0 (`pull_request_target` job)** — required:

| Case | Expected |
|------|----------|
| PR with **no** authority paths | `I18N_AUTHORITY_PROTECTION=PASS`, `REASON=NO_GOVERNANCE_AUTHORITY_CHANGE` |
| Authority-only PR **without** label | `FAIL`, `GOVERNANCE_AUTHORITY_CHANGE_REQUIRES_APPROVAL` |
| Authority-only PR + Owner **`labeled`** | `PASS`, `GOVERNANCE_AUTHORITY_APPROVED` |
| Untrusted actor applies authority label | Label removed; `UNTRUSTED_AUTHORITY_APPROVAL_ACTOR` |
| `synchronize` with authority diff + label present | Label removed; `AUTHORITY_REAPPROVAL_REQUIRED_AFTER_HEAD_CHANGE` |
| Mixed authority + product paths | `MIXED_GOVERNANCE_AUTHORITY_AND_PRODUCT_CHANGE` |

**Dispatch smoke** — optional first step: `I18N_AUTHORITY_PROTECTION_DISPATCH_SMOKE=OK` only.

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