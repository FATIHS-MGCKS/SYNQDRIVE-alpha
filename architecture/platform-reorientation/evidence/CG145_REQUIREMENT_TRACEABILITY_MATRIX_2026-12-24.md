# CG145 requirement traceability matrix — Coordinator V1.4 / V1.5

| Field | Value |
|-------|-------|
| Operation | `CG145` / `SYNQDRIVE_COORDINATOR_GOVERNANCE_V1_4_V1_5` |
| PR | [#2910](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2910) |
| Generated | 2026-12-24 |
| Autonomous merge | **DENIED** |

Legend: **COMPLETE** | **PARTIAL** | **MISSING**

| Req ID | Original requirement (summary) | Implementation location | Governance § | Validator / verification | Status | Limitations |
|--------|--------------------------------|-------------------------|--------------|--------------------------|--------|-------------|
| CG145-01 | V1.4 review integrity binding text | `architecture/CURSOR_PROJECTS_COORDINATOR.md` §30 | §30, §15.5 | `validate-coordinator-governance.mjs` doc checks | COMPLETE | Owner merge required for ACTIVE on `main` |
| CG145-02 | Mandatory attestation fields | §30.1 | §30.1 | RI-02, RI-20 scenarios | COMPLETE | Markdown tables not auto-parsed |
| CG145-03 | False PASS prohibition | §30.2 | §30.2 | RI-01 | COMPLETE | |
| CG145-04 | Implementer / remediation / reviewer identity | §30.3 | §30.3 | RI-09, RI-10 | COMPLETE | Does not inspect git blame |
| CG145-05 | Immutable FAIL + append-only re-review | §30.4 | §30.4 | Process + historical header on prior review | COMPLETE | Not enforced in git hooks |
| CG145-06 | Model provenance | §30.5 | §30.5 | RI-17, RI-24 → REVIEW_REQUIRED | COMPLETE | Slug allowlist is heuristic |
| CG145-07 | Finding lifecycle OPEN/CLOSED/WAIVED | §30.6 | §30.6 | RI-13, RI-21 | COMPLETE | WAIVED Owner id not validated offline |
| CG145-08 | Durable exact-HEAD attestations | §30.7, `evidence/coordinator-exact-head-attestations/README.md` | §30.7 | §14.1 `EXACT_HEAD_ATTESTATION_URI` | COMPLETE | PR comment channel used at Owner option |
| CG145-09 | Tampering / contradiction handling | §30.8 | §30.8 | Coordinator policy | PARTIAL | Human reconciliation for contradictions |
| CG145-10 | No recursive review-only SHA churn | §30.9 | §30.9 | Process | COMPLETE | |
| CG145-11 | Supervisor duties | §30.10, §33.M | §33.M | Closeout template §14.1 | COMPLETE | |
| CG145-12 | Mechanical validator ≥22 scenarios | §30.11 | §30.11 | `governance-regression-scenarios.json` (24) | COMPLETE | No live GitHub HEAD fetch |
| CG145-13 | V1.5 T0/T1/T2 (not two-layer only) | §31.1 | §31 | Doc checks T0/T1/T2 strings | COMPLETE | Tier enforcement on diffs is Coordinator-run |
| CG145-14 | Protected / uncertain fail closed | §31.2 | §31.2 | P5.1 text + Coordinator | PARTIAL | Not a CI job on PR paths |
| CG145-15 | Default T2 companions | §31.3 | §31.3 | Architectur-Updates | COMPLETE | |
| CG145-16 | `companion_scope_globs` manifest | §31.4 | §31.4 | Doc check | COMPLETE | Optional manifest |
| CG145-17 | Review scope verdict (T1/T2/protected) | §31.5 | §31.5 | Independent review template | PARTIAL | Remediation review pending final HEAD |
| CG145-18 | V1.4/V1.5 governance refresh | §32 | §32 | §15.5–§15.6 headers | COMPLETE | |
| CG145-19 | Ops A pre-dispatch validation | §33.A | §33 | Coordinator SOP | COMPLETE | |
| CG145-20 | Ops B contradiction register | §33.B | §33 | Project store reports | PARTIAL | Register not a committed DB |
| CG145-21 | Ops C equivalent-path ambiguity | §33.C | §33 | Policy text | COMPLETE | |
| CG145-22 | Ops D three-unit lookahead | §33.D | §33 | Policy text | COMPLETE | |
| CG145-23 | Ops E bundled Owner decisions | §33.E | §33 | Policy text | COMPLETE | |
| CG145-24 | Ops F ledger consolidation | §33.F | §33 | MOI reconcile admission on PR | COMPLETE | See CG145-34 |
| CG145-25 | Ops G duplicate milestones | §33.G | §33 | MOI policy | COMPLETE | |
| CG145-26 | Ops H §10 phase alignment | §33.H | §33 | STOP=AWAIT_OWNER | COMPLETE | |
| CG145-27 | Ops I billing/subscription recovery | §33.I | §33 | `cursor-subscriptions` | COMPLETE | No GrokBot config changes |
| CG145-28 | Ops J stale lock / duplicate worker | §33.J | §33 | Policy §21 | COMPLETE | |
| CG145-29 | Ops K P4/P5/P5.1 docs | §34 | §34 | This matrix pointer | COMPLETE | |
| CG145-30 | Ops L repo vs platform separation | §35 | §35 | §14.1 URIs | COMPLETE | |
| CG145-31 | Ops M supervisor | §33.M | §33.M | Final report | COMPLETE | |
| CG145-32 | Incident replay #2900–#2909 | §36, regression JSON | §36 | RI-01, RI-05, RI-23 | COMPLETE | Representative fixtures only |
| CG145-33 | `AGENTS.md` V1.3 ACTIVE reconciliation | `AGENTS.md`, §15.4 | §15.4 | Doc check `d5d41be8…` | COMPLETE | |
| CG145-34 | MOI reconcile admission (exactly one new file) | `reconcile-admissions/b7c8d9e0-…json` | §33.F | MOI ledger render CI | COMPLETE | Verified on branch @ `c7eb4d8b5` |
| CG145-35 | Validator JSON + human `--report` | `validate-coordinator-governance.mjs` | §30.11 | `--regression --report --json` | COMPLETE | |
| CG145-36 | states VALID/INVALID/UNKNOWN/REVIEW_REQUIRED | `classifyReviewArtifact` | §30.11 | All 24 scenarios | COMPLETE | UNKNOWN reserved |
| CG145-37 | Independent review Grok 4.7 @ 1372dbf (historical) | `…INDEPENDENT_TECHNICAL_REVIEW_2026-12-24.md` | §7.2 | Header HISTORICAL | COMPLETE | Not merge gate post-remediation |
| CG145-38 | Independent review on final remediation HEAD | `…_REMEDIATION_INDEPENDENT_REVIEW_2026-12-24.md` (append @ `41f54e9be`) | §30 | `CG145_41f54e9be.json`; reviewer `bc-d66cf236…` | COMPLETE | PASS on `41f54e9be`; PR HEAD may advance with review commit |
| CG145-39 | Requirement traceability matrix (this file) | this path | §34 | Owner review | COMPLETE | |
| CG145-40 | No product runtime / CI weaken / workflows | PR diff scope | Boundaries | Diff audit | COMPLETE | |
| CG145-41 | i18n label `i18n-governance-authority-change` | N/A (GitHub label) | i18n policy | CI `AGENTS.md` gate | PARTIAL | Owner must apply label; reported in final report |
| CG145-42 | PROGRESS_LEDGER + evidence companions | `PROGRESS_LEDGER.md`, amendment evidence | Architectur-Updates | MOI render | COMPLETE | Append-only rows |

## Regression scenario index

| Scenario | Replays |
|----------|---------|
| RI-01 | #2900 false PASS |
| RI-05 | #2905 stale HEAD |
| RI-09 | Self-review |
| RI-23 | #2909 incomplete attestation |

Run: `bash architecture/scripts/coordinator/validate-coordinator-governance.sh --regression --report`