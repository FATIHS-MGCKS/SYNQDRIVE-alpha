# CBE-P3 — Open policy decisions (not Owner-approved)

Explicit gaps **not** invented in target architecture. Implementation planning must not treat these as decided.

| ID | Topic | Why open | Blocking? |
|----|-------|----------|-----------|
| OPD-01 | Dunning grace period duration & productive access during grace | OD-002 requires explicit policy; numbers not approved | **Yes** for payment-failure UX |
| OPD-02 | Free-license exception approval workflow (who can grant) | OD-002 requires audit trail; workflow not specified | **Yes** for free access |
| OPD-03 | Item-level discount Stripe mapping when `applies_to` insufficient | OD-003 requires documented limits | Partial — design allows fallbacks |
| OPD-04 | Catalog consumer production arm timing | OD-006 separate Owner auth | **Yes** for catalog sync prod |
| OPD-05 | KPI revenue recognition vs Stripe invoice timing | Billing KPI plan | No for core billing |

**OPEN_POLICY_DECISIONS_TOTAL:** 5  
**OPEN_POLICY_DECISIONS_BLOCKING:** 3 (OPD-01, OPD-02, OPD-04)