# CBE-P2 — Implementation sequencing proposal (non-admitted)

**Does not modify admitted plans.** Ordering for future coordinated implementation only.

## Phase 0 — Owner decisions (blocking)

Resolve `CBE_P2_OWNER_DECISION_REGISTER.md` items **OD-CBE-P2-001** through **007**.

## Phase 1 — Sync correctness (P0/P1 safety)

1. **RCG-001:** Outbox `aggregateId` + webhook write path vs lifecycle (STI-F003, SUB-F-006).
2. **RCG-001b:** Redundant push / ordering (STI-F002) with idempotency tests.
3. Stripe API version explicit pin (STI-F001) before invoice shape work.

## Phase 2 — Entitlement / cancel policy

4. **RCG-002/006:** Productive access after cancel + scheduled cancel (SUB-F-012–014, STI-F021) per OD-001/002.

## Phase 3 — Financial semantics

5. **RCG-003:** Discount → Stripe coupon policy (STI-F004, SUB-F-016–019).
6. **RCG-007:** Arm catalog v2 consumer only with Pricebook milestone (OD-006).

## Phase 4 — Payments & invoices

7. **RCG-004/005:** SetupIntent/portal (STI-F010–011), invoice mirrors (STI-F012–015, SUB-F-021).

## Phase 5 — UX / Master surfaces

8. **RCG-010:** Master Admin consistency (STI-F020/F028, SUB-F-004–008).

## Phase 6 — Joint acceptance

9. Execute `CBE_P2_JOINT_ACCEPTANCE_MATRIX.md` with real Stripe Test Mode (STI-F024, SUB-F-030).

**PRICEBOOK / DASHBOARD / KPI plan integrity:** **PRESERVED** — sequencing references gates, does not reschedule admitted Pricebook or KPI merges.