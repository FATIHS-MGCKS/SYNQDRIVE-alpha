# CBE-P2 — Consolidated findings register

This register **does not replace** source registers. All **58** finding IDs remain authoritative in:

- **STI:** `../stripe-integration/STI_P1_FINDINGS_REGISTER.json` (28)
- **SUB:** `../subscription-management/SUB_P1_FINDINGS_REGISTER.md` (30)

## Summary

| Source | P0 | P1 | P2 | P3 | Total |
|--------|----|----|----|----|-------|
| STI | 0 | 4 | 18 | 6 | **28** |
| SUB | 4 | 11 | 13 | 2 | **30** |
| **Combined** | 4 | 15 | 31 | 8 | **58** |

**Severity** = defect / risk class in source audits. **Implementation priority** = cross-workstream ordering in `CBE_P2_IMPLEMENTATION_SEQUENCING_PROPOSAL.md` (may differ).

## Shared root-cause / reconciliation groups (CBE-P2-RCG-*)

See `CBE_P2_FINDINGS_TRACEABILITY_MATRIX.json` for machine-readable row links.

| Group | Relationship | Members (high level) | Consolidated remediation theme |
|-------|--------------|----------------------|--------------------------------|
| CBE-P2-RCG-001 | Shared root cause | STI-F002/F003, SUB-F-006 | Webhook path + outbox `aggregateId` vs lifecycle-synced local subscription |
| CBE-P2-RCG-002 | Authority boundary + conflicts | STI-F026, SUB-F-001–003, F-013–014 | `OrganizationProduct` vs `BillingSubscription` / license plane |
| CBE-P2-RCG-003 | Shared root cause | STI-F004, SUB-F-016–019 | Discount catalog vs Stripe coupon attach |
| CBE-P2-RCG-004 | Dependent defects | STI-F010/F011, SUB-F-009, F-022, F-024 | Payment method consent and APIs |
| CBE-P2-RCG-005 | Shared root cause | STI-F012–015, SUB-F-021 | Invoice mirror + org UI / tenant isolation |
| CBE-P2-RCG-006 | Duplicate observation | STI-F021, SUB-F-007/F008/F-012 | Scheduled cancel / productive access messaging |
| CBE-P2-RCG-007 | Intentional release gate | STI-F005/F017/F023 | `BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED` / Pricebook |
| CBE-P2-RCG-008 | Runtime evidence gap | STI-F001/F014 | Stripe API version / invoice shape verification |
| CBE-P2-RCG-009 | Runtime evidence gap | STI-F024/F025, SUB-F-026/F-030 | Real Stripe Test Mode vs mocks |
| CBE-P2-RCG-010 | Dependent defects | STI-F020/F028, SUB-F-004–008, F-023 | Master Admin vs billing command surfaces |

## Un grouped STI findings (independent or STI-scoped)

STI-F006–F009, F016–F019, F022, F027 — see traceability matrix (`cbeGroupId`: null). Each retained with original ID; treat as independent or provider-scope per STI register.

## Ungrouped SUB findings

SUB-F-010, F-011, F-015, F-020, F-025, F-027–F-029 — retained; see SUB register for classification (e.g. command auth, UX, tests).

## Cross-reference rule

- **Never delete** a source finding.
- Add **CBE-P2-RCG-*** group IDs only as integration lens.
- Owner decisions: `CBE_P2_OWNER_DECISION_REGISTER.md`.

## Future dispositions (per-finding handoff)

Each of **58** source findings has explicit `futureDispositions` and `primaryHandoff` in `CBE_P2_FINDINGS_TRACEABILITY_MATRIX.json` (schema **v2**).

- **Ungrouped** findings (`cbeGroupId: null`) remain independently traceable.
- **RCG themes** do **not** imply only ten remediation tasks — multiple work items per finding are expected where dispositions include both `COORDINATED_SHARED_IMPLEMENTATION` and planning tags.