# SUB P1 — Unverified risks register

Runtime and production evidence **not** closed in SUB P1 (static audit complete). Each risk has a stable ID, evidence gap, closure condition, and ownership.

| ID | Linked finding / OBS / SC | Gap summary | Closure condition | Owner |
|----|---------------------------|-------------|-------------------|-------|
| **UR-001** | SUB-F-030, OBS-001–011 | F.S Mobility Services commercial/root-cause class **not proven** without org-scoped trace | Owner-authorized read-only production trace **or** designated isolated test org replaying OBS scenarios | Owner + SUB/STI runtime cert |
| **UR-002** | SUB-F-021, OBS-009, SC-13/14 | Tenant invoice detail / hosted URL / PDF chain fail risk **unmeasured** | Stripe test mirror + tenant Playwright on invoice open/PDF | **STI-P1** + SUB UX acceptance |
| **UR-003** | SUB-F-010, OBS-008 | `BillingTab` cold-load / duplicate fetch performance **inferred**, not profiled | HAR or automated perf budget on tenant billing tab | SUB implementation tranche |
| **UR-004** | SUB-F-016, OBS-004/005, SC-11 | 100% discount → invoice amount **not** runtime-proven end-to-end | Scripted Master discount + billing period + Stripe invoice assertion | SUB + STI mirror |
| **UR-005** | SUB-F-003, SC-15/16 | Post-cancel subscription with ACTIVE `OrganizationProduct` **access drift** unverified HTTP | Contract tests: cancelled sub + ACTIVE org product → Rental API denial/allow per Owner policy | **SUB-P2** + entitlement decision |
| **UR-006** | HF-005, OBS-011 | Deployed production SHA / holistic readiness **not** attested for SUB scope | Separate deploy authorization + P1R delta if Owner arms | Owner deploy gate |
| **UR-007** | SUB-F-022, OBS-010, SC-12 | Tenant add-PM limited to Customer Portal; SetupIntent path **unexercised** in UI | Portal + optional SetupIntent parity tests | **STI-P1** |
| **UR-008** | `SUB_P1_E2E_SCENARIO_MATRIX.md` (SC-01–SC-20) | **0/20** scenarios runtime-verified in SUB P1 | Designated test org + scripted SC matrix after SUB-P1/STI-P1 merge | Owner designates org → joint runtime cert |

`UNVERIFIED_RISKS_TRACEABILITY`: **PASS** — eight rows; no aggregate-only closure.