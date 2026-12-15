# SUB-P2 phase and PR register

**Implementation PRs:** 31  
**Boundary PRs:** 1 (`SUB-P2-PR-099`)  
**Total planned PR artifacts:** 32  
**Subphases:** 20 identifiers — see `SUB_P2_EXECUTION_PHASE_REGISTER.json`  
**Combined SUB/STI graph:** `SUB_P2_COMBINED_SUB_STI_DEPENDENCY_GRAPH.json`

| PR | Phase | Title |
|----|-------|-------|
| SUB-P2-PR-001 | PH-A-CONTRACT | Seal CBE shared contracts and SUB type exports |
| SUB-P2-PR-002 | PH-A-LIFE | Canonical lifecycle command ingress and validation |
| SUB-P2-PR-003 | PH-A-LIFE | Retire legacy subscription creation bypass |
| SUB-P2-PR-004 | PH-A-OUTBOX | Atomic subscription-changed outbox with UUID aggregateId |
| SUB-P2-PR-005 | PH-A-SF1 | SF1 joint certification evidence (CAT-01/02) |
| SUB-P2-PR-010 | PH-B-BRIDGE | EntitlementBridgeService effective decision path |
| SUB-P2-PR-011 | PH-B-CPA | Conditional product activation and assign path convergence |
| SUB-P2-PR-012 | PH-B-GUARD | Product guards: Rental, Fleet, expiration enforcement |
| SUB-P2-PR-013 | PH-B-MIG | Entitlement shadow compare and legacy path retirement |
| SUB-P2-PR-014 | PH-B-BRIDGE | Trial semantics alignment across resolver and guards |
| SUB-P2-PR-015 | PH-B-IAM | Billing financial permission enforcement matrix |
| SUB-P2-PR-020 | PH-B-DUN | Grace period and dunning state (OPD-01) |
| SUB-P2-PR-021 | PH-B-DUN | Idempotent dunning notifications schedule |
| SUB-P2-PR-022 | PH-B-FREE | Free-license governance (OPD-02) |
| SUB-P2-PR-029 | PH-C-DISC | Discount projection command foundation |
| SUB-P2-PR-030 | PH-C-DISC | Commercial discount commands and lifecycle |
| SUB-P2-PR-031 | PH-C-DISC | Discount stacking and replacement policy enforcement |
| SUB-P2-PR-032 | PH-C-DISC | Financial previews for contract and discount changes |
| SUB-P2-PR-033 | PH-C-PRICE | Pricebook consumption and billable-vehicle as-of consistency |
| SUB-P2-PR-040 | PH-D-UX | Unified commercial read-state APIs |
| SUB-P2-PR-041 | PH-D-UX | Master Admin cross-surface lifecycle consistency |
| SUB-P2-PR-042 | PH-D-UX | Contract Actions Drawer mutation invalidation |
| SUB-P2-PR-043 | PH-D-UX | Integrated payment method UX orchestration |
| SUB-P2-PR-044 | PH-D-UX | Invoice list, detail, hosted invoice and PDF surfaces |
| SUB-P2-PR-045 | PH-D-UX | Tenant BillingTab performance (T4) |
| SUB-P2-PR-046 | PH-D-I18N | Organization BillingTab nine-locale copy |
| SUB-P2-PR-047 | PH-D-UX | Remove superseded Master billing loaders |
| SUB-P2-PR-050 | PH-E-E2E | Playwright Master and Organization billing coverage |
| SUB-P2-PR-051 | PH-E-SEC | Security and tenant isolation regression bundle |
| SUB-P2-PR-052 | PH-E-ACC | Joint STI/SUB Stripe Test Mode harness |
| SUB-P2-PR-053 | PH-E-REL | Migration rehearsal and production admission evidence pack |
| SUB-P2-PR-099 | PH-0-DOC | Documentation authority reconciliation (no runtime) |

Per-PR specifications: `SUB_P2_PULL_REQUEST_SPECIFICATIONS.json`.