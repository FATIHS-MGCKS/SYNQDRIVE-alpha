# P0 independent technical review — High Mobility Integration

| Field | Value |
|-------|-------|
| **Reviewer role** | Independent technical reviewer (did not author audit) |
| **Reviewed at** | 2026-12-09 (UTC) |
| **Review branch** | `cursor/high-mobility-p0-audit-c431` |
| **Working tree** | Included committed + unstaged + untracked paths under `architecture/high-mobility/` (see Scope) |

## Verdict

**HOLD**

The P0 discovery content (findings, evidence narratives, sandbox assessment) is **directionally sound** against pinned `origin/main` repository sources on spot checks, and **no backend/frontend/migration/runtime diff** is present in the reviewed change set. The workstream is **not publishable for Owner/CI review** in its current git shape: almost the entire HM authority bootstrap exists only as **untracked** local files; registry and ledger updates are **modified but unstaged**; branch HEAD is only two small plan pins ahead of `main`. Correct citations and validator pass on a dirty tree do not substitute for an integrated docs-only PR head.

**Sandbox isolation verdict (`NOT_SAFE_YET`)** is **supported** by verified code paths (default live ENV, billing side effects on activation, non-production webhook skip, optional live fleet DELETE on offboarding, decoupled MQTT host default, absence of credentialed sandbox CI). One finding cross-reference error in the sandbox doc should be fixed before merge.

---

## Scope reviewed

### Git surfaces examined

| Surface | Command / method | Result |
|---------|------------------|--------|
| Remote main | `git fetch origin main` | `origin/main` @ `7d22e19dd29733bfeabced937f9135e99ea7e416` |
| Branch commits | `git log origin/main..HEAD` | 2 commits: `90db58e89` (P0_PLAN), `608d70096` (P0_ADMISSION) |
| Three-dot diff (committed) | `git diff origin/main...HEAD` | **Only** `architecture/high-mobility/plans/P0_ADMISSION.md`, `P0_PLAN.md` |
| Working tree vs main | `git diff origin/main --name-only` | Above + **unstaged** `architecture/SYNQDRIVE_RENTAL_ARCHITECTURE.md`, `architecture/platform-reorientation/PROGRESS_LEDGER.md` |
| Untracked | `git status architecture/high-mobility/` | **39** additional HM authority / evidence / graph / script files **not in git** |

### Paths read for substance

- `architecture/high-mobility/plans/P0_FINDINGS.md`, `P0_ADMISSION.md`, `P0_PLAN.md`
- `architecture/high-mobility/evidence/*` (index, sandbox, control/data plane, TSV inventories, provider contract, test matrix)
- `architecture/high-mobility/AUDIT_MANIFEST.md`, `CURRENT_STATE.md`, graph YAML, registry detail (unstaged)
- `architecture/platform-reorientation/PROGRESS_LEDGER.md` (unstaged HM row)

### Out of scope

- Architecture review B (`P0_INDEPENDENT_ARCHITECTURE_REVIEW.md`) — separate reviewer
- Production VPS read-only audit (correctly not claimed)
- Credentialed HM provider or Stripe live tests

---

## SHA pins

| Pin | SHA / ref | Notes |
|-----|-----------|-------|
| `origin/main` (audit baseline) | `7d22e19dd29733bfeabced937f9135e99ea7e416` | Matches `P0_ADMISSION.md`, `AUDIT_MANIFEST.md`, evidence headers |
| P0 plan contract pin | `90db58e8927af12d5d40aab23c448b8dd3aa60dc` | First commit on branch |
| Branch HEAD (at review) | `608d7009668dd1ca1e196dcc13af69d36d7210a5` | Does **not** include HM authority tree |
| `AUDIT_BRANCH_SHA` in manifest | `(set at PR push)` | **Unset** — accurate given unpublished state |

---

## Spot checks (code vs audit claims)

Three findings traced from `plans/P0_FINDINGS.md` to repository sources on `main` (not branch code changes).

### SC-1 — HM-F-001 (CRIT): default HM `ENV` is `live` when unset

**Claim:** Both app containers default to live API cluster when `${prefix}_ENV` is unset.

**Source:** `backend/src/config/high-mobility.config.ts` — `buildAppConfig()`:

```112:119:backend/src/config/high-mobility.config.ts
  const env = (e('ENV') || 'live') as 'live' | 'sandbox';
  // ...
  const rawApiBaseUrl =
    env === 'live'
      ? (e('API_BASE_URL') || 'https://api.high-mobility.com')
      : (e('API_BASE_URL') || 'https://sandbox.api.high-mobility.com');
```

**Result:** **CONFIRMED** — matches finding and supports sandbox assessment row for REST host.

### SC-2 — HM-F-007 (CRIT): activation dispatches billing with `retroactiveAuthorized: true`

**Claim:** Vehicle registry lifecycle outbox calls billing quantity with retroactive authorization on provision.

**Source:** `backend/src/modules/vehicle-onboarding/registry-lifecycle/vehicle-registry-lifecycle-outbox.processor.ts`:

```102:107:backend/src/modules/vehicle-onboarding/registry-lifecycle/vehicle-registry-lifecycle-outbox.processor.ts
        const quantityResult = await this.billingQuantityVehicle.onVehicleProvisioned({
          // ...
          retroactiveAuthorized: true,
```

Also echoed in `evidence/CONTROL_PLANE.md` and `SANDBOX_ISOLATION_ASSESSMENT.md` billing dimension.

**Result:** **CONFIRMED** — commercial side-effect path is real; sandbox safety depends on billing policy/mocks (as assessment states).

### SC-3 — HM-F-008 (HIGH): webhook signature verification skipped in non-production when secret missing

**Claim:** Non-production may accept webhooks without HMAC when app-container secret is unset.

**Source:** `backend/src/modules/high-mobility/high-mobility-webhook.service.ts` (comments + logic around lines 36–52): production rejects when secret missing; non-production logs warning and skips verification.

**Result:** **CONFIRMED** — aligns with sandbox assessment webhook row.

### Supplementary — HM-F-004 (HIGH): telemetry routing stubs

**Source:** `backend/src/modules/high-mobility/high-mobility-telemetry-routing.service.ts` — adapter methods log only (`TODO Phase 3`), no downstream trip/health consumers.

**Result:** **CONFIRMED** — supports downstream gaps HM-F-004 / HM-F-011 narrative.

### Mechanical census spot check

| Claim | Evidence file | Verified |
|-------|---------------|----------|
| 915 HM-tagged paths | `evidence/FILE_CENSUS.tsv` | **915** data rows (+ header) |
| 72 mounted HTTP routes | `evidence/HTTP.tsv`, `CONTROL_PLANE.md` | **72** data rows in TSV (+ header) — consistent |

---

## Findings ID consistency

| Check | Outcome |
|-------|---------|
| Register `HM-F-001` … `HM-F-024` | **Present** in `plans/P0_FINDINGS.md` (24 rows) |
| Hypotheses `HM-H-001`, `HM-H-002` | Declared under separate table — OK |
| Graph YAML references | `nodes.yaml` links `HM-GAP-SANDBOX` → **HM-F-002**, `HM-GAP-PROVIDER-DOCS` → **HM-F-003**, dedicated `HM-F-001` node — IDs exist in register |
| Cross-doc citations | **Defect:** `SANDBOX_ISOLATION_ASSESSMENT.md` Postgres row cites **HM-F-005** for “shared DB sandbox + live coexistence”; register **HM-F-005** is **ClickHouse/historical mirror** (different issue). See Defects |
| `KNOWLEDGE_GRAPH.md` summary | Lists `HM-F-001` as type `gap` while register severity **CRIT** — taxonomy label only, not an ID collision |

`bash architecture/high-mobility/scripts/validate-graph.sh` → **HM graph validation OK** (run on working tree including untracked files).

`bash architecture/scripts/validate-module-registry.sh` → **passed** (includes unstaged registry HM detail).

---

## Runtime / migration diff attestation

| Area | `git diff origin/main` (committed + unstaged) | Untracked HM tree |
|------|-----------------------------------------------|-------------------|
| `backend/` | **No changes** | N/A (docs only) |
| `frontend/` | **No changes** | N/A |
| `prisma/` / migrations | **No changes** | N/A |
| Architecture docs | Plans (committed); registry + ledger (unstaged); HM authority (untracked) | Docs-only |

**Aligned with P0 non-goals** (no runtime edits, migrations, or flag activation in the reviewed diff).

---

## Sandbox verdict review

**Stated verdict:** `NOT_SAFE_YET` (`evidence/SANDBOX_ISOLATION_ASSESSMENT.md`, ledger row).

| Supporting mechanism | Finding ID | Spot-check status |
|---------------------|------------|-------------------|
| Default live REST ENV | HM-F-001 | Verified (SC-1) |
| MQTT host default not ENV-coupled | HM-F-016 | Verified in config line 181 (`mqtt-v2.high-mobility.com` fallback) |
| Billing on activation | HM-F-007 | Verified (SC-2) |
| Live fleet DELETE when offboarding flag armed | HM-F-014 | Described in `CONTROL_PLANE.md`; not re-traced in this review |
| Webhook skip non-prod | HM-F-008 | Verified (SC-3) |
| No credentialed sandbox CI | HM-F-013 | Consistent with `TEST_MATRIX.md` |

**Conclusion:** Verdict is **evidence-backed** for unattended sandbox fleet certification. P0 correctly does **not** claim certification. Preconditions listed under HM-P2 are reasonable proposals, not implemented.

**Note:** HM-F-002 (“no runtime guard sandbox creds vs production DB”) was **not** independently re-proven by grep for a negative; absence of HM-specific boot guard is plausible in monolith pattern but remains **INFERRED** from config design — acceptable for P0 if labeled; graph ties `HM-GAP-SANDBOX` primarily to HM-F-002 while assessment emphasizes HM-F-001/007 — slightly inconsistent emphasis, not a false verdict.

---

## Defects

| ID | Severity | Description |
|----|----------|-------------|
| **REV-D-01** | **BLOCKER** | ~39-file HM P0 deliverable is **untracked**; `git diff origin/main...HEAD` does not include findings, evidence TSVs, graph, or validators. Branch cannot be reviewed or CI-gated as a complete P0 PR. |
| **REV-D-02** | **BLOCKER** | Registry transition (`NOT_STARTED` → `AUDIT_IN_PROGRESS`) and ledger row `HM-P0-COMPREHENSIVE-AUDIT` are **unstaged**; ledger claims findings and sandbox verdict that are not on committed HEAD. |
| **REV-D-03** | **MAJOR** | **HM-F-005** mis-cited in `SANDBOX_ISOLATION_ASSESSMENT.md` (shared Postgres coexistence vs ClickHouse mirror in register). |
| **REV-D-04** | **MINOR** | `AUDIT_MANIFEST.md` `AUDIT_BRANCH_SHA` unset; `AUDIT_COMPLETED_AT` still `IN_PROGRESS` — expected pre-merge but should be finalized at PR push. |
| **REV-D-05** | **MINOR** | `evidence/EVIDENCE_INDEX.md` references this file and architecture review B before they exist on branch — ordering OK once committed. |
| **REV-D-06** | **INFO** | `HM-F-021` marked “closed in PR” while PR body not yet integrated — OK after single docs PR lands. |

---

## Recommendations

1. **Stage and commit** the full `architecture/high-mobility/**` tree, unstaged registry detail, and ledger append as one docs-only changeset; push branch for exact-head CI.
2. **Fix REV-D-03:** either add a new finding for shared-DB tenant isolation (e.g. sandbox data class separation) or cite **HM-F-002** / a dedicated gap ID on the Postgres row in `SANDBOX_ISOLATION_ASSESSMENT.md`.
3. Set **`AUDIT_BRANCH_SHA`** and complete manifest validation row when PR head is known.
4. Re-run **`validate-graph.sh`** and **`validate-module-registry.sh`** on **committed** PR head; attach CI result to ledger evidence column.
5. Keep **MERGE_HOLD** per admission until Owner review; this review does **not** authorize merge.
6. Optional: align `HM-GAP-SANDBOX` graph `finding` field with primary CRIT drivers (HM-F-001 / HM-F-007) or document why HM-F-002 is the canonical gap anchor.

---

## Reviewer attestation

- I did not author or integrate the P0 audit artifacts.
- Spot checks used read-only inspection of `origin/main` equivalent sources in the workspace checkout.
- No production access, provider credentials, or runtime mutations were performed.