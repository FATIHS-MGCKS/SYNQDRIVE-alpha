# MOI Lite — Acceptance and certification matrix

**Traceability:** OWNER_DECISION → REQUIREMENT → PACKAGE → WRITE_SCOPE → ACCEPTANCE → TEST → EVIDENCE

**Coverage targets:** OWNER_DECISIONS **15/15** · AMENDMENTS **1/1** · P0 RC **6/6** · REMAINING_BLOCKERS **10/10**

**Non-waivable (no `ACCEPTED_RISK`):** exclusive merge, ruleset enforcement, mode exclusivity, runtime zero-cost guard, mandatory LITE-04 certification failures, security negative tests. Normal Mode activation remains **fail-closed** until these **CLOSE**.

---

## Owner decisions (MOI-OD-001 … MOI-OD-015)

| ID | Requirement (summary) | Package | Acceptance criterion | Test | Evidence class |
|----|----------------------|---------|----------------------|------|----------------|
| OD-001 | Technical central merge exclusivity (Normal) | LITE-02–04 | No competing merges in Normal | Negative merge attempts | LITE04-EXCLUSIVE |
| OD-002 | Repo-native; free tier; no migration | All | No paid infra introduced | Config audit | COST-00 |
| OD-003 | Dual PR HEAD + integration SHA attestation | LITE-02 | Artifact lists both SHAs | Shadow integration | LITE02-DUAL |
| OD-004 | App executor + auditable intents | LITE-02–03 | Intent chain + merge audit log | Trace review | LITE02-AUDIT |
| OD-005 | Coordinated base sync | LITE-01–03 | O-08 + Coordinator branch update | Integration dirty→clean | LITE01-SYNC |
| OD-006 | Event ledger + generated view | LITE-01 | Deterministic hash | Validator + hash test | LITE01-LEDGER |
| OD-007 | Watchdog liveness (honest limits) | LITE-03–04 | Reconcile + notify; wake ceiling documented | Stall simulation | LITE03-WATCH |
| OD-008 | Zero incremental cost | LITE-04 | O-02 + runtime meters unchanged | Load + billing check | LITE04-COST |
| OD-009 | Ruleset enforcement demonstrated | LITE-04 | O-01 + enforcement tests | Ruleset negative | LITE04-RULE |
| OD-010 | ≥10 WS; fair queue (**AMD-001**) | LITE-02–04 | Intents + concurrency; no starvation | Load harness | LITE04-LOAD |
| OD-011 | Coordinator alignment; V1.2 at activation | LITE-04 | V1.2 binding before Normal | Governance checklist | LITE04-GOV |
| OD-012 | Admitted master plan | **This plan** | Owner pins SHA | Admission op | PLAN-ADMIT |
| OD-013 | Legacy Fallback; one authority | LITE-03–04 | Mode transition drills | Kill switch test | LITE04-MODE |
| OD-014 | No prod VPS MOI runtime | All | Workflows hosted on GitHub | Scope audit | SCOPE-00 |
| OD-015 | CI governance / selective recert | LITE-01 | Supersede policy + matrix hook | CI diff test | LITE01-CI |

## Amendment MOI-AMD-001

| Requirement | Package | Acceptance | Test |
|-------------|---------|------------|------|
| Persistent intents + native `queue: max` | LITE-02 | Cancel/overflow retains intent | LITE02-INTENT-DURABILITY |
| Admission age preserved | LITE-02 | Recovery ordering | LITE02-FAIRNESS |
| Backpressure at >native queue | LITE-02–04 | No silent drop | LITE04-OVERFLOW |
| Min 10 WS certification | LITE-04 | Harness passes | LITE04-10WS |

---

## P0 root causes (100% mapped)

| RC | Owner coverage | Package | Evidence |
|----|----------------|---------|----------|
| RC-1 Ledger conflicts | OD-006 | LITE-01 | LITE01-LEDGER |
| RC-2 No exclusivity | OD-001,002,008,004 | LITE-04 | LITE04-EXCLUSIVE |
| RC-3 Stale green CI | OD-003,015 | LITE-01–02 | LITE02-DUAL |
| RC-4 Main churn / contention | OD-001,010,015 | LITE-02–04 | LITE04-LOAD |
| RC-5 Branch reconciliation | OD-003,005 | LITE-01–03 | LITE01-SYNC |
| RC-6 `allow_update_branch` off | OD-005 | LITE-03 (O-08) | Owner O-08 record |

---

## Remaining technical blockers

| Blocker ID | Package | Owner prereq | Positive test | Negative test | Activation block | Waivable |
|------------|---------|--------------|---------------|---------------|------------------|----------|
| BLK-EXCLUSIVE-MERGE | LITE-04 | O-06,O-10 | App merge only in Normal | Direct bot merge fails | **YES** until LITE-04 pass | **NO** |
| BLK-INTENT-DURABILITY | LITE-02 | — | Cancel run → intent remains | Delete intent without auth | LITE-03 shadow | NO |
| BLK-QUEUE-OVERFLOW | LITE-02–04 | — | Overflow reconcile | Dropped intent | LITE-04 | NO |
| BLK-FAIRNESS | LITE-02–04 | — | Starvation bound | Infinite defer | LITE-04 | NO |
| BLK-RULESET-ENFORCE | LITE-04 | O-01 done; O-06 | Enforced context | Wrong actor merge | **YES** Normal | **NO** |
| BLK-COST-RUNTIME | LITE-04 | O-02 | $0 meters under load | Spend limit trip | Fail → Legacy | **NO** |
| BLK-CURSOR-WAKE | LITE-03–04 | — | Documented fallback | Claim 24/7 wake | **NO** (ceiling) | YES (documented) |
| BLK-MODE-EXCLUSIVITY | LITE-04 | O-09 | Single authority | Dual merge | **YES** Normal | **NO** |
| BLK-LEDGER-DETERMINISM | LITE-01 | — | Hash stable | Hand edit fail | LITE-02 merge | NO |
| BLK-CRASH-MERGE | LITE-02–04 | — | Reconcile ambiguous | Double merge | LITE-04 | NO |

---

## LITE-04 integrated scenarios (minimum)

| # | Scenario | Pass condition |
|---|----------|----------------|
| 1 | 10+ concurrent admitted integration requests | Backpressure; no starvation beyond bound |
| 2 | Native queue saturation | Overflow reconciliation |
| 3 | Workflow canceled mid-merge | Intent recoverable |
| 4 | PR HEAD changes after admission | Fail closed; no merge |
| 5 | Integration candidate changes | Fail closed |
| 6 | Failed mandatory CI | No merge |
| 7 | Invalid / expired review | No merge |
| 8 | Untrusted intent write | Rejected |
| 9 | Governance self-authorization attempt | Rejected |
| 10 | Competing direct merge (Normal) | Blocked |
| 11 | Crash after merge API | Reconcile tree vs intent |
| 12 | Stale App token / workflow | Fenced |
| 13 | Merged content ≠ certified integration | Detected |
| 14 | Ledger render mismatch | CI fail |
| 15 | Mode transition Legacy ↔ Normal | Exclusive; recertify |
| 16 | Runtime cost guard | Within O-02 limits |

---

## Independent review checklist (plan + implementation)

- [ ] Architecture: minimal scope vs full-MOI rejection
- [ ] Security: intent trust model, secret isolation, untrusted PR code
- [ ] Governance: V1.1 during build; V1.2 only at LITE-04 gate
- [ ] Historical integrity: frozen ledger rows untouched
- [ ] Zero cost policy explicit fail-closed

**Plan-phase attestation:** [`evidence/MOI_LITE_MASTER_PLAN_INDEPENDENT_REVIEW_2026-12-12.md`](evidence/MOI_LITE_MASTER_PLAN_INDEPENDENT_REVIEW_2026-12-12.md)