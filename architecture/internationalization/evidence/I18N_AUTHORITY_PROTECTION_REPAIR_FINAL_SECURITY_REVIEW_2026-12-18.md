# Final security review — i18n Authority Protection repair (PR #2812)

| Field | Value |
|-------|-------|
| **Operation** | `I18N_REPAIR_FINAL_SECURITY_REVIEW` |
| **PR** | [#2812](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2812) |
| **Reviewed workflow (main baseline)** | `.github/workflows/i18n-authority-protection.yml` @ `148508909…` + PR delta |
| **Verdict** | **PASS WITH OWNER POLICY GATE** — enable `pull_request_target` only via scoped Actions policy after main workflow attestation |

## 1. Token permissions (least privilege)

| Job | PR #2812 permissions | Required for behavior | Review |
|-----|----------------------|------------------------|--------|
| `i18n-authority-protection` | `contents: read`, `pull-requests: write` | `gh api` read PR files/labels; `DELETE …/issues/{n}/labels/{name}` | **PASS** — `issues: write` **removed** (redundant with `pull-requests: write` per live token evidence #1555/#1557 and REST contract) |
| `i18n-authority-protection-dispatch-smoke` | `contents: read`, `pull-requests: read` | `GET /pulls/{n}` metadata only | **PASS** — no write scopes |

**Not granted (intentionally):** `contents: write`, `actions: write`, `packages: write`, `id-token: write`, secrets, `issues: write`.

Label invalidation uses the minimum write scope already certified on production-class runs (`pull-requests: write` only on main before PR #2812).

## 2. Failure metrics (reconciled, 2026-12-18 audit)

| Metric | Value | Notes |
|--------|-------|-------|
| Workflow total runs (`total_count`) | **5555** | Single workflow id `347503182` |
| Last run with **jobs executed** + `success` | [46918469658](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/46918469658) **run_number 4646** @ **2026-12-02 16:45:25 CET** | Boundary before scheduler block era |
| Runs after last success (run_number) | **4647…5555 → 909** | Not the same as “5552 consecutive” unless counting from run_number 1; use **909 post-success scheduling attempts** |
| Last **100** runs (API page) | **100/100** `startup_failure`, **0 jobs** | Representative of current era |
| `status=failure` filter `total_count` | **786** | Historical **in-job** gate failures (classifier FAIL), distinct from `startup_failure` |
| `status=success` filter `total_count` | **2500** | GitHub list API ceiling/filter — treat as **≥2500** historical successes, not an exact residual count |

**Date correction:** GitHub default `pull_request_target` block **GA 2026-12-02** (brownouts **2026-11-09** / **2026-11-16**). Earlier docs mistakenly used **2025-12-02** in prose; timestamps on runs are **2026**.

**Rejected metric:** “5552 consecutive startup failures” — not API-verified as one contiguous run_number span from first workflow run; use **909** runs since run_number **4646** plus **100/100** recent sample instead.

## 3. `workflow_dispatch` smoke vs Layer-0 enforcement

| Surface | What it proves | What it does **not** prove |
|---------|----------------|----------------------------|
| **Dispatch smoke job** | Policy allows workflow to **start**; `GITHUB_TOKEN` can **read** PR metadata (`GET /pulls/{n}`) | Authority path classification, label invalidation, mixed-change rules, trusted-actor `labeled` provenance |
| **`pull_request_target` job** (Layer-0) | Full inline classifier + fail-closed diagnostics (`I18N_AUTHORITY_PROTECTION`, `REASON=…`) | N/A — this is the enforcement surface |

**Post-policy verification order:**

1. Dispatch smoke on a known PR number (connectivity).
2. Open or sync a **non-authority** PR → expect Layer-0 **PASS** / `NO_GOVERNANCE_AUTHORITY_CHANGE`.
3. Authority-only canary **without** label → **FAIL** / `GOVERNANCE_AUTHORITY_CHANGE_REQUIRES_APPROVAL`.
4. Owner **`labeled`** on authority-only PR → **PASS** / `GOVERNANCE_AUTHORITY_APPROVED`.

Local harness (no GitHub policy): `i18n-authority-protection-invalidation.harness.sh` (**15/15**) exercises Layer-0 **logic** only.

## 4. Pre-enable attestation — workflow on `main` (security)

Reviewed trusted workflow contract before Owner enables `pull_request_target`:

| Control | Status |
|---------|--------|
| Trigger | `pull_request_target` only (+ PR adds `workflow_dispatch` smoke on merged file) |
| Workflow source | **Base branch** definition, not PR head |
| `actions/checkout` | **Absent** |
| `npm` / repo `node` scripts | **Absent** |
| Secrets referenced | **None** |
| Path data | Paginated `gh api` `pulls/{n}/files` only |
| Enumeration firewall | `changed_files >= 3000` → fail; count mismatch → fail |
| Mixed authority + product | **Fail closed** |
| Untrusted label application | Remove label + fail |
| Authority change after label + `synchronize` | Invalidate label + fail |
| Self-modification of workflow path | Classified as authority change (trusted base evaluates PR head diff via API) |
| Fork PR | Same policy block applies; when enabled, still base workflow — **no PR-head code execution** in job |

**Repository scope:** Grep confirms **only** `.github/workflows/i18n-authority-protection.yml` uses `pull_request_target` in this repo — policy path targeting is meaningful.

## 5. Owner instructions — narrowly scoped Actions event policy

**Do not** enable repo-wide `pull_request_target` for all workflows. **Do** scope to this file and list **every** trigger the file uses.

### UI (repository administrator)

1. **Settings** → **Actions** → **Policies** → **New policy**
2. **Name:** `Allow pull_request_target for i18n Layer-0 authority gate`
3. **Enforcement:** **Active** (use **Evaluate** first only if you want Policy insights dry-run)
4. **Target workflows:** include **only**  
   `.github/workflows/i18n-authority-protection.yml`
5. **Restrict events** → allowlist:
   - `pull_request_target`
   - `workflow_dispatch` (required after PR #2812 merges — otherwise dispatch smoke is blocked)
6. Save → open **Policy insights** → confirm blocked `startup_failure` runs disappear for this workflow only; other workflows unchanged.

### REST (optional, Administration scope)

```json
POST /repos/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/policies
```

```json
{
  "name": "Allow pull_request_target for i18n Layer-0 authority gate",
  "enforcement": "active",
  "conditions": {
    "workflow_path": {
      "include": [".github/workflows/i18n-authority-protection.yml"],
      "exclude": []
    }
  },
  "rules": [
    {
      "type": "restrict_action_events",
      "parameters": {
        "allowed_events": ["pull_request_target", "workflow_dispatch"]
      }
    }
  ]
}
```

**After PR #2812 merge:** if `workflow_dispatch` is not in the allowlist, manual dispatch smoke will be blocked even when PR events work.

**Agents:** must not create or edit policies; Owner only.

### Merge sequence (unchanged)

1. Owner policy **active** + insights clean for targeted workflow.
2. Apply label **`i18n-governance-authority-change`** on PR #2812.
3. Exact-head CI green → Owner merge.

## 6. Verdict

| Check | Result |
|-------|--------|
| Least-privilege tokens | **PASS** after `issues: write` removal |
| Governance contracts preserved | **PASS** |
| Blind `pull_request` replacement | **NOT DONE** |
| Repository policy modified by agent | **NO** |
| Merge authorized | **NO** — `STOP_AT_OWNER_REVIEW` |