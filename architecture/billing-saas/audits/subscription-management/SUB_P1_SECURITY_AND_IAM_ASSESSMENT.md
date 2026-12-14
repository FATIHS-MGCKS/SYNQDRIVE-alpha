# SUB P1 — Security and IAM (SUB-A12)

## Controls observed

- Master routes: `MasterBillingGuard` (MASTER_ADMIN or live `master-billing` grant), `MasterAdminMfaGuard`, `MasterBillingDelegateMfaGuard` (feature-flagged), step-up `MASTER_SUBSCRIPTION` / `MASTER_BILLING`.
- Tenant billing: `resolveOrgScope` forbids cross-org `orgId` spoof for non-master users (characterization specs).
- Commands: idempotency scoped per organization.
- Financial mutations: billing command + audit service on canonical path.

## Risks

| Risk | Severity | Finding |
|------|----------|---------|
| Legacy master-only `POST /billing/subscriptions` without inbox | P1 | SUB-F-005 |
| Delegate cross-org targeting by design on Master APIs | P2 | documented; requires MFA when enabled |
| Discount itemId not validated | P2 | SUB-F-018 |
| Dual plane allows commercial bypass of intended contract gating | P0 | SUB-F-001 |

`IAM_AND_SECURITY_VERDICT`: **ADEQUATE_ON_CANONICAL_PATH**  
`TENANT_ISOLATION_VERDICT`: **PASS** (code + characterization tests; runtime not re-run)