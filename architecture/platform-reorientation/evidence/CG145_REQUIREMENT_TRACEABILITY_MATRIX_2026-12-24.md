# CG145 requirement traceability matrix — Coordinator V1.4 / V1.5 (F01–F08 repair)

| Field | Value |
|-------|-------|
| Operation | `CG145` / `CG145_FINAL_SPECIFICATION_CONFORMANCE_REPAIR` |
| PR | [#2910](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2910) |
| Generated | 2026-12-24 |
| Autonomous merge | **DENIED** |

Legend: **COMPLETE** | **PARTIAL** | **MISSING**

**Axes (honest separation):**

| Axis | Meaning |
|------|---------|
| **Policy** | Normative text in `CURSOR_PROJECTS_COORDINATOR.md`, `AGENTS.md`, evidence |
| **Executable validation** | Offline scripts + JSON fixtures (RI / SC suites) |
| **External platform** | GitHub CI, labels, Cursor agent run metadata, Owner merge |

| Req ID | Requirement (summary) | Policy location | Executable validation | External platform | Status | Notes |
|--------|----------------------|-----------------|----------------------|-------------------|--------|-------|
| F01 | T0 `IN_SCOPE_PRIMARY`, T1 `SAFE_TECHNICAL_COMPANION` (T1.1–T1.4), T2 `PROTECTED_OR_FUNCTIONAL_EXPANSION`; pre-dispatch = §33.A not T0 | §31, §33.A, refs/tables | `scope-classification.mjs`, SC-01–SC-18 | Coordinator pre-dispatch | **COMPLETE** | Policy + mechanical SC |
| F02 | §34 P4 stall/recovery, P5 pre-merge verify+merge, P5.1 post-merge continuation (Supervisor meanings) | §34, §33.K | Doc checks (`P4 — stall / recovery`) | Supervisor execution | **COMPLETE** | Compatibility only; no new automation |
| F03 | Deterministic scope/companion validator; REVIEW_REQUIRED/UNKNOWN; examples doc; §31.4 admission aliases | §30.11, `governance-regression-examples.md` | `scope-classification.mjs` (`t0_globs` + `in_scope_primary_*` + `write_scope_globs`) + SC runner | — | **COMPLETE** | Not live GitHub diff |
| F04 | SC-01–SC-18 fixtures; RI vs SC reported separately | §30.11, §36 | RI 24 + SC 18 JSON | — | **COMPLETE** | RI scenarios unchanged |
| F05 | §33 lookahead, billing recovery, ledger consolidation strengthened | §33.D, §33.I, §33.F | MOI render/validate | `cursor-subscriptions` ops | **PARTIAL** | Billing/subscribe = platform behavior |
| F06 | MOI PROGRESS_LEDGER hash CI; merge `origin/main`; reconcile `ledger_base_sha` = PR base; no hand-edited generated block | `PROGRESS_LEDGER.md`, `reconcile-admissions/b7c8d9e0-…json` | `moi-ledger-render.mjs`, `moi-ledger-validate.mjs`, `moi-ledger-pr-policy.mjs` | GitHub `governance-core` on push | **COMPLETE** | i18n gate = external label |
| F07 | This matrix — honest COMPLETE/PARTIAL/MISSING | this file | Manual attestation | Owner review | **COMPLETE** | |
| F08 | Grok 4.7 independent review on exact FINAL impl HEAD; historical reviews preserved | §7.2, §30.7, attestations README | `classifyReviewArtifact` | PR comment + JSON file | **PARTIAL** | Filled at FINAL HEAD in final report |
| CG145-01–12 | V1.4 review integrity + ≥22 RI scenarios | §30 | RI-01–RI-24 | — | **COMPLETE** | |
| CG145-13–17 | V1.5 scope tiers + review scope verdict | §31, §31.5 | SC suite + doc checks | Independent review template | **PARTIAL** | §31.5 prose review on FINAL HEAD |
| CG145-18–31 | Ops A–M, §34–§36, `AGENTS.md` | §32–§36 | Doc + RI/SC | Coordinator SOP | **COMPLETE** | |
| CG145-34 | MOI reconcile admission | `reconcile-admissions/b7c8d9e0-…json` | moi-ledger-validate | governance-core CI | **COMPLETE** | Post–main-sync render |
| CG145-41 | i18n `i18n-governance-authority-change` | i18n policy | — | GitHub label on PR | **MISSING** (external) | Owner-only; `AGENTS.md` triggers gate |
| CG145-37 | Historical review @ 1372dbf | evidence markdown | — | — | **COMPLETE** | Preserved |
| CG145-38 | Prior remediation PASS @ 41f54e9be | remediation review append | `CG145_41f54e9be.json` | — | **COMPLETE** | Historical; superseded for gate by F08 HEAD |

## Regression index

| Suite | File | Count |
|-------|------|-------|
| RI | `governance-regression-scenarios.json` | 24 |
| SC | `governance-scope-regression-scenarios.json` | 18 |

```bash
node architecture/scripts/coordinator/validate-coordinator-governance.mjs --regression --report
node architecture/scripts/moi/moi-ledger-validate.mjs
```