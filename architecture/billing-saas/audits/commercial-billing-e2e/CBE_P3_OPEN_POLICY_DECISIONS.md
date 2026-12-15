# CBE-P3 — Open policy decisions (not Owner-approved)

**Preserved OPD-01–05.** None approved in this closeout.

## Classification

| Class | Meaning |
|-------|---------|
| **COMMERCIAL_POLICY** | Owner must set business rules |
| **TECHNICAL_LIMIT** | Documented design constraint / Stripe mapping |
| **AUTHORITY_DEPENDENCY** | Blocked on another module’s admitted plan |
| **PRODUCTION_RELEASE_GATE** | Blocks prod arm only — **not** Test Mode planning |

| ID | Topic | Class | Blocks implementation planning? | Blocks Test Mode prep? | Blocks prod release? |
|----|-------|-------|--------------------------------|------------------------|----------------------|
| OPD-01 | Dunning grace duration & access during grace | COMMERCIAL_POLICY | Partial (payment-failure UX final) | **No** | Partial |
| OPD-02 | Free-license grant workflow | COMMERCIAL_POLICY | Partial (free-access UX final) | **No** | Partial |
| OPD-03 | Item-level discount Stripe mapping gaps | TECHNICAL_LIMIT | **No** (document limits) | **No** | Partial |
| OPD-04 | Catalog **consumer** production activation | PRODUCTION_RELEASE_GATE | **No** | **No** (isolated Test Mode + manifest dry-run allowed) | **Yes** for prod consumer flag |
| OPD-05 | KPI revenue vs invoice timing | AUTHORITY_DEPENDENCY | **No** for STI/SUB core | **No** | KPI track only |

**OPEN_POLICY_DECISIONS_PRESERVED:** 5/5  
**OPEN_POLICY_DECISIONS_BLOCKING (prod-only):** OPD-04 for production consumer; OPD-01/02 for final commercial UX policy numbers.

**No Stripe writes or production activation authorized by this document.**