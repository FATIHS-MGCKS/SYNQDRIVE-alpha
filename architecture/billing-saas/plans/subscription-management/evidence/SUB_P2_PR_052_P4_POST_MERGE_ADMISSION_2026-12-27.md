# SUB-P2-PR-052 — P4 post-merge admission (merged #2939)

**Main after merge:** `373045dbad1486ec978265749cb550dda4aa3bd6`  
**Merge parents:** `f4812319edd33585fe7a90aadeef12c7d15510cb` (live main at merge) · `a82c528663bfa106ce93f5fe245d4110eccb733f` (#2939 HEAD, pre-rebase onto f4812319)

## MCE reconcile admission

| Field | Value |
|-------|--------|
| Reservation | `e8f62b1292d34d5aa8007926fd795998` |
| `admission_id` | `e8f62b12-92d3-4d5a-a800-7926fd795998` |
| `target_pull_request` | **2939** (merged) |
| `ledger_base_sha` | `f4812319edd33585fe7a90aadeef12c7d15510cb` |
| Payload mirror | `SUB_P2_PR_052_MCE_RECONCILE_ADMISSION_e8f62b12.json` |

Merge-commit reconcile: `ledger_base_sha` pins the **first parent** of merge `373045dba`, matching the PR base #2939 should have used before Supervisor P5 merge.

## CG-V1.5 T0/T2 owner_ack (t51s1736)

**Owner:** Serin Fatih  
**Scope:** seven direct-child files under `backend/src/modules/billing/test-mode/` on #2939 only (one-off; not governance amendment)  
**Record:** `/cursor/stores/store-1ede4d7d-e574-44e7-852c-c88470cd992d/owner_decisions/SUB_P2_PR_052_T0T2_OWNER_ACK_t51s1736.md`

## Gates (unchanged)

- `STRIPE_TEST_ADMISSION_REQUIRED` — no live Stripe / no Stripe Test Mode execution
- Prior Grok §30.7 PASS on `a82c5286` is **stale**; fresh §7.2 on follow-up HEAD if this attestation PR opens

## Not claimed

- T3 financial-truth closure (SUB-F-030 / JA-OBS-011)
- Canonical `reconcile-admissions/` file promotion unless Supervisor runs MOI reconcile PR