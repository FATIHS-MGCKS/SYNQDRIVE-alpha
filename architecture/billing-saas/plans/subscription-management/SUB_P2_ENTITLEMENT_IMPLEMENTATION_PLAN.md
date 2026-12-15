# SUB-P2 — Entitlement implementation plan

**Authorities:** OD-CBE-P2-001 (Entitlement Bridge), OD-CBE-P2-002 (Conditional Product Activation).

## EntitlementBridgeService (PR-010)

- Single read model for guards: `commercialAccessState`, `productiveEntitlement`, `billingSubscriptionStatus`, `opsAssignOverlay`.
- Inputs: subscription resolver, org product assignments, dunning/grace (OPD-01), free-license markers (OPD-02).
- **Fail-closed default:** missing contract → deny paid features unless explicit ops path documented.

## Conditional product activation (PR-011)

- Master `products.service` / subscription controller paths: activate Rental (etc.) only when bridge returns `productiveEntitlement=true` per OD-002.
- Migration PR-013: shadow-compare legacy vs bridge for org cohorts; expand/contract without dual-write in production.

## Guard alignment (PR-012)

- Update `ProductLicenseGuard` consumers to call bridge API — not raw billing status alone.
- Close F-001–F-004 P0/P1 access coupling findings.

## Dependencies

- **CBE-GATE-SF1** before PR-010 (outbox + lifecycle ingress stable).
- STI mirrors must not write subscription rows (read-only for bridge).

## Acceptance

- SC-01, SC-02, SC-03, SC-10  
- CAT-03 entitlement consistency (post-bridge)