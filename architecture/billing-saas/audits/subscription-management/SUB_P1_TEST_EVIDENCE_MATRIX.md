# SUB P1 — Test evidence matrix

| Layer | Coverage | Gaps |
|-------|----------|------|
| Backend characterization | Multi-tenant access, billing controller security, master subscription security, billing resolver boundaries | No full lifecycle Playwright |
| Backend unit | Lifecycle transitions, discount calculator, entitlement resolver | markPastDue HTTP absent |
| Frontend unit | billing hooks isolation tests | Tenant BillingTab untested in e2e |
| Playwright | MA pricebook P6, MA org→subscription navigation | **No tenant billing** (HF-013) |
| Stripe sandbox matrix | Backend matrix file exists | Not executed in SUB P1 |
| P7 integrated certification | Merged #2628 | Does not replace tenant UX / dual-plane acceptance |

`TEST_COVERAGE_VERDICT`: **INSUFFICIENT_FOR_OWNER_ACCEPTANCE**